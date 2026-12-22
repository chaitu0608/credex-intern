import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { getAppUrl } from "@/lib/app-url";
import { getClientIp } from "@/lib/client-ip";
import { checkRateLimit, getAudit, saveLead } from "@/lib/supabase";
import { usd } from "@/lib/usage";
import { isHoneypotTriggered, validateLeadInput } from "@/lib/validation";
import type { LeadCapture } from "@/types";

export async function POST(request: NextRequest) {
  try {
    const ip = getClientIp(request);
    const allowed = await checkRateLimit(`lead:${ip}`);
    if (!allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = (await request.json()) as LeadCapture & {
      companyName?: string;
    };

    if (isHoneypotTriggered(body.phone)) {
      return NextResponse.json({ success: true });
    }

    const validation = validateLeadInput(body);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const audit = await getAudit(body.auditId);
    if (!audit) {
      return NextResponse.json({ error: "Audit not found" }, { status: 400 });
    }

    const saved = await saveLead({
      email: body.email,
      companyName: body.companyName,
      role: body.role,
      teamSize: body.teamSize,
      auditId: body.auditId,
    });

    if (!saved) {
      return NextResponse.json(
        { error: "Could not save lead. Check Supabase configuration." },
        { status: 503 }
      );
    }

    const shareUrl = `${getAppUrl()}/audit/${audit.id}`;
    const savings = audit.totalMonthlySavings;

    const subject =
      savings > 0
        ? `Your AI bill audit: ${usd(savings)}/mo to save now`
        : "Your AI bill audit: nothing obvious to cut";

    let text = `Here is your report: ${shareUrl}\n\n`;
    if (savings > 0) {
      text += `Safe to save now: ${usd(savings)}/month (${usd(audit.totalAnnualSavings)}/year).\n`;
    } else {
      text += "We found nothing obvious to cut from what you gave us.\n";
    }

    let emailSent = false;
    const resendKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM;
    if (resendKey && from) {
      try {
        const resend = new Resend(resendKey);
        const { error } = await resend.emails.send({
          from,
          to: body.email,
          subject,
          text,
        });
        emailSent = !error;
        if (error) {
          console.error("Resend error:", error);
        }
      } catch (emailError) {
        console.error("Resend error:", emailError);
      }
    }

    return NextResponse.json({ success: true, emailSent });
  } catch (error) {
    console.error("POST /api/leads error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
