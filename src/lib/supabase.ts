import "server-only";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import {
  allowsMemoryOnlyPersistence,
  isProductionRuntime,
  isRateLimitEnabled,
} from "@/lib/runtime";
import type { AuditResult, LeadCapture, SummarySource } from "@/types";

function getPublicUrl(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
}

function getAnonKey(): string {
  return process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
}

function getServiceKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getPublicUrl() && getAnonKey());
}

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(getPublicUrl() && getServiceKey());
}

let supabaseClientMemo: SupabaseClient | null | undefined;
let supabaseAdminMemo: SupabaseClient | null | undefined;

/** Lazy-init public client (anon key). */
export function getSupabaseClient(): SupabaseClient | null {
  if (supabaseClientMemo === undefined) {
    supabaseClientMemo = isSupabaseConfigured()
      ? createClient(getPublicUrl(), getAnonKey())
      : null;
  }
  return supabaseClientMemo;
}

/** Lazy-init admin client (service role). Only use in API routes. */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (supabaseAdminMemo === undefined) {
    supabaseAdminMemo = isSupabaseAdminConfigured()
      ? createClient(getPublicUrl(), getServiceKey())
      : null;
  }
  return supabaseAdminMemo;
}

/** Dev fallback when Supabase is not configured. Global, since dev bundles each route separately. */
const store = globalThis as { memoryAudits?: Map<string, AuditResult> };
const memoryAudits = (store.memoryAudits ??= new Map<string, AuditResult>());

type AuditRow = {
  id: string;
  input: AuditResult["input"];
  recommendations: AuditResult["recommendations"];
  total_monthly_savings: number;
  total_annual_savings: number;
  ai_summary: string | null;
  summary_source: string | null;
  is_high_savings: boolean;
  created_at: string;
};

function parseSummarySource(value: string | null | undefined): SummarySource {
  return value === "ai" ? "ai" : "template";
}

function rowToAudit(row: AuditRow): AuditResult {
  return {
    id: row.id,
    input: row.input,
    recommendations: row.recommendations,
    totalMonthlySavings: Number(row.total_monthly_savings),
    totalAnnualSavings: Number(row.total_annual_savings),
    aiSummary: row.ai_summary ?? "",
    summarySource: parseSummarySource(row.summary_source),
    isHighSavings: row.is_high_savings,
    createdAt: row.created_at,
  };
}

/**
 * Persist audit. When Supabase admin is configured, DB is source of truth.
 * Returns false if configured but insert failed.
 */
export async function saveAudit(audit: AuditResult): Promise<boolean> {
  memoryAudits.set(audit.id, audit);

  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    if (isSupabaseConfigured() && !getServiceKey()) {
      console.warn(
        "Supabase URL/anon key set but SUPABASE_SERVICE_ROLE_KEY missing — audits will not persist across instances. Add service role key from Supabase → Settings → API."
      );
    } else {
      console.warn("Supabase not configured — audit kept in memory only");
    }
    return allowsMemoryOnlyPersistence();
  }

  const { error } = await supabaseAdmin.from("audits").insert({
    id: audit.id,
    input: audit.input,
    recommendations: audit.recommendations,
    total_monthly_savings: audit.totalMonthlySavings,
    total_annual_savings: audit.totalAnnualSavings,
    ai_summary: audit.aiSummary,
    summary_source: audit.summarySource,
    is_high_savings: audit.isHighSavings,
  });

  if (error) {
    console.error("saveAudit error:", error.message, error.details);
    return false;
  }

  return true;
}

export async function getAudit(id: string): Promise<AuditResult | null> {
  const supabaseClient = getSupabaseClient();
  if (supabaseClient) {
    const { data, error } = await supabaseClient
      .from("audits")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!error && data) {
      const audit = rowToAudit(data as AuditRow);
      memoryAudits.set(id, audit);
      return audit;
    }

    if (error) {
      console.error("getAudit error:", error.message);
    }
  }

  return memoryAudits.get(id) ?? null;
}

export async function saveLead(lead: LeadCapture): Promise<boolean> {
  const supabaseAdmin = getSupabaseAdmin();
  if (!supabaseAdmin) {
    if (isSupabaseConfigured()) {
      console.warn(
        "Supabase URL/anon set but SUPABASE_SERVICE_ROLE_KEY missing — leads will not persist."
      );
      return false;
    }
    console.warn("Supabase not configured — lead accepted but not persisted");
    return allowsMemoryOnlyPersistence();
  }

  const { error } = await supabaseAdmin.from("leads").insert({
    email: lead.email,
    company_name: lead.companyName ?? null,
    role: lead.role ?? null,
    team_size: lead.teamSize ?? null,
    audit_id: lead.auditId,
  });

  if (error) {
    console.error("saveLead error:", error.message);
    return false;
  }

  return true;
}

const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;

type RateLimitRow = {
  count: number;
  window_start: string;
};

/**
 * Max 10 requests per IP per hour. true = allowed. Fail-closed in production.
 *
 * Each write is a compare-and-swap: it only applies if the row still holds the
 * values we read, so parallel requests cannot all spend the same slot. A loser
 * re-reads and tries again. Every lost round means another request took a slot,
 * so RATE_LIMIT_MAX + 2 rounds (one extra each for the first insert and a window
 * reset) always reaches an answer.
 */
export async function checkRateLimit(ip: string): Promise<boolean> {
  if (!isRateLimitEnabled()) {
    return true;
  }

  const supabaseAdmin = getSupabaseAdmin();
  const onError = !isProductionRuntime();

  if (!supabaseAdmin) {
    return onError;
  }

  try {
    for (let round = 0; round < RATE_LIMIT_MAX + 2; round++) {
      const { data, error: selectError } = await supabaseAdmin
        .from("rate_limits")
        .select("count, window_start")
        .eq("ip", ip)
        .maybeSingle();
      if (selectError) {
        console.error("checkRateLimit select:", selectError.message);
        return onError;
      }

      const now = new Date();

      if (!data) {
        const { error } = await supabaseAdmin.from("rate_limits").insert({
          ip,
          count: 1,
          window_start: now.toISOString(),
        });
        if (!error) return true;
        if (error.code === "23505") continue; // another first request won
        console.error("checkRateLimit insert:", error.message);
        return onError;
      }

      const row = data as RateLimitRow;
      const expired =
        now.getTime() - new Date(row.window_start).getTime() >=
        RATE_LIMIT_WINDOW_MS;
      if (!expired && row.count >= RATE_LIMIT_MAX) return false;

      const { data: updated, error: updateError } = await supabaseAdmin
        .from("rate_limits")
        .update(
          expired
            ? { count: 1, window_start: now.toISOString() }
            : { count: row.count + 1 }
        )
        .eq("ip", ip)
        .eq("count", row.count)
        .eq("window_start", row.window_start)
        .select("ip");
      if (updateError) {
        console.error("checkRateLimit update:", updateError.message);
        return onError;
      }
      if (updated.length > 0) return true;
    }

    return false;
  } catch (e) {
    console.error("checkRateLimit error:", e);
    return onError;
  }
}
