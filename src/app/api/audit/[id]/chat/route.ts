import { NextRequest, NextResponse } from "next/server";
import { answerWhatIf } from "@/lib/agent";
import { getClientIp } from "@/lib/client-ip";
import { checkRateLimit, getAudit } from "@/lib/supabase";

const UNAVAILABLE_REPLY =
  "The assistant is unavailable right now. The plan on this page doesn't depend on it, so every number still stands.";

const MAX_HISTORY = 12;
const MAX_CONTENT_LENGTH = 2000;

type ClientMessage = { role: "user" | "assistant"; content: string };

export const maxDuration = 60;

function isValidMessages(body: unknown): body is { messages: ClientMessage[] } {
  if (!body || typeof body !== "object") return false;
  const messages = (body as { messages?: unknown }).messages;
  if (!Array.isArray(messages) || messages.length === 0) return false;
  if (messages.length > MAX_HISTORY) return false;
  return messages.every(
    (m) =>
      m &&
      typeof m === "object" &&
      (m.role === "user" || m.role === "assistant") &&
      typeof m.content === "string" &&
      m.content.trim().length > 0 &&
      m.content.length <= MAX_CONTENT_LENGTH
  );
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const ip = getClientIp(request);
    const allowed = await checkRateLimit(`chat:${ip}`);
    if (!allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const auditId = (await params).id.trim();
    if (!auditId) {
      return NextResponse.json({ error: "Invalid audit id" }, { status: 400 });
    }

    const audit = await getAudit(auditId);
    if (!audit) {
      return NextResponse.json({ error: "Audit not found" }, { status: 404 });
    }

    const body = await request.json();
    if (!isValidMessages(body)) {
      return NextResponse.json({ error: "Invalid messages" }, { status: 400 });
    }

    const answer = await answerWhatIf(audit, body.messages);
    return NextResponse.json(answer ?? { reply: UNAVAILABLE_REPLY });
  } catch (error) {
    console.error("POST /api/audit/[id]/chat error:", error);
    return NextResponse.json({ reply: UNAVAILABLE_REPLY });
  }
}
