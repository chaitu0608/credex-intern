import { NextResponse } from "next/server";
import { isProductionRuntime } from "@/lib/runtime";
import { isSupabaseAdminConfigured, isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Reports which integrations are configured (never their values), so the
 * fallbacks are visible: memory store instead of Supabase, template summary
 * instead of OpenAI, rules-based chat answers without a key.
 */
export async function GET() {
  const supabase = isSupabaseAdminConfigured()
    ? "configured"
    : isSupabaseConfigured()
      ? "read-only (service role key missing)"
      : "not configured — memory store";
  const openai = process.env.OPENAI_API_KEY?.trim()
    ? "configured"
    : "not configured — template summaries, rules-based chat";

  return NextResponse.json({
    status: "ok",
    environment: isProductionRuntime() ? "production" : "development",
    persistence: supabase,
    ai: openai,
    email: process.env.RESEND_API_KEY?.trim() ? "configured" : "not configured",
    time: new Date().toISOString(),
  });
}
