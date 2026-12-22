import { nanoid } from "nanoid";
import { NextRequest, NextResponse } from "next/server";
import { auditUsage, summarize } from "@/lib/agent";
import { HIGH_SAVINGS_THRESHOLD_MONTHLY, runAudit } from "@/lib/auditEngine";
import { getClientIp } from "@/lib/client-ip";
import { checkRateLimit, saveAudit } from "@/lib/supabase";
import {
  isHoneypotTriggered,
  toPersistedAuditInput,
  validateAuditInput,
} from "@/lib/validation";
import type { AuditInput, AuditResult } from "@/types";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const allowed = await checkRateLimit(ip);
    if (!allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = (await request.json()) as AuditInput;

    if (isHoneypotTriggered(body.website)) {
      return NextResponse.json({
        success: true,
        id: `fake-${nanoid(6)}`,
        totalMonthlySavings: 0,
        totalAnnualSavings: 0,
        isHighSavings: false,
      });
    }

    const validation = validateAuditInput(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const persisted = toPersistedAuditInput(body);
    const seats = runAudit(persisted);
    if (persisted.usage) {
      try {
        persisted.tokenPlan = await auditUsage(persisted.usage);
      } catch (error) {
        console.error("Live prices unavailable:", error);
        return NextResponse.json(
          { error: "Couldn't load today's model prices. Try again in a minute." },
          { status: 503 }
        );
      }
    }

    // The headline only counts what looks safe today. Dropping or switching a
    // tool needs the team's agreement, so it is listed but not counted.
    const plan = persisted.tokenPlan;
    const safeSeats = seats.recommendations
      .filter((r) => r.recommendationType !== "switch-tool")
      .reduce((sum, r) => sum + r.savings, 0);
    const monthly =
      Math.round(
        (safeSeats + (plan?.confirmed ?? 0) + (plan?.subscription?.savings ?? 0)) * 100
      ) / 100;
    const auditData = {
      ...seats,
      totalMonthlySavings: monthly,
      totalAnnualSavings: Math.round(monthly * 12),
      isHighSavings: monthly > HIGH_SAVINGS_THRESHOLD_MONTHLY,
    };
    const { summary, source } = await summarize(auditData);

    const audit: AuditResult = {
      ...auditData,
      input: persisted,
      id: nanoid(10),
      aiSummary: summary,
      summarySource: source,
      createdAt: new Date().toISOString(),
    };

    const saved = await saveAudit(audit);
    if (!saved) {
      return NextResponse.json(
        {
          error:
            "Could not save audit. Check Supabase env vars and that schema.sql was applied.",
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      id: audit.id,
      totalMonthlySavings: audit.totalMonthlySavings,
      totalAnnualSavings: audit.totalAnnualSavings,
      isHighSavings: audit.isHighSavings,
    });
  } catch (error) {
    console.error("POST /api/audit error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
