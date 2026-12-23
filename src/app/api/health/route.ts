import { NextResponse } from "next/server";
import { isMarketOpen } from "@/lib/market/service";
import { modelStatus } from "@/lib/status";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/** What works on this deployment, and what each missing piece needs. */
export async function GET() {
  const [marketOpen, models] = await Promise.all([isMarketOpen(), modelStatus()]);
  return NextResponse.json({ market: marketOpen ? "ok" : "run supabase/market.sql", ...models });
}
