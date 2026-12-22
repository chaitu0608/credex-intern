import { NextRequest, NextResponse } from "next/server";
import { readBill } from "@/lib/agent";
import { getClientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/supabase";

export const maxDuration = 30;

/** Turns pasted invoice text into subscription lines. Nothing is stored. */
export async function POST(request: NextRequest) {
  try {
    if (!(await checkRateLimit(`read:${getClientIp(request)}`))) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }
    const { text } = (await request.json()) as { text?: unknown };
    if (typeof text !== "string" || !text.trim() || text.length > 20_000) {
      return NextResponse.json(
        { error: "Paste up to 20,000 characters of text" },
        { status: 400 }
      );
    }
    return NextResponse.json(await readBill(text));
  } catch (error) {
    console.error("POST /api/read error:", error);
    return NextResponse.json({ error: "Could not read that" }, { status: 500 });
  }
}
