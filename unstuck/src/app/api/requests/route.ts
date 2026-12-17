import { NextResponse, after, connection } from "next/server";
import { createRequest, listRequests, stats } from "@/lib/store";
import { runAIAttempt } from "@/lib/ai";

export async function GET() {
  await connection(); // live data: never prerender
  return NextResponse.json({ requests: listRequests().map(publicView), stats: stats() });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const str = (k: string, max: number) =>
    typeof body?.[k] === "string" ? (body[k] as string).trim().slice(0, max) : "";
  const title = str("title", 140);
  const tool = str("tool", 40) || "Other";
  const details = str("details", 2000);
  const errorLog = str("errorLog", 6000);
  const builderName = str("builderName", 40) || "Builder";
  if (title.length < 8) {
    return NextResponse.json({ error: "Describe the problem in at least a few words." }, { status: 400 });
  }
  const { request, builderToken } = createRequest({ title, tool, details, errorLog, builderName });
  after(() => runAIAttempt(request));
  return NextResponse.json({ id: request.id, builderToken });
}

// Strip nothing secret (tokens live elsewhere) but keep payloads small for lists.
function publicView(r: ReturnType<typeof listRequests>[number]) {
  const { messages, ...rest } = r;
  return { ...rest, messageCount: messages.length };
}
