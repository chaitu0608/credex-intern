import { NextResponse } from "next/server";
import { act, getRequest } from "@/lib/store";

export async function GET(_req: Request, ctx: RouteContext<"/api/requests/[id]">) {
  const { id } = await ctx.params;
  const r = getRequest(id);
  if (!r) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ request: r });
}

export async function POST(req: Request, ctx: RouteContext<"/api/requests/[id]">) {
  const { id } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as Record<string, string>;
  const token = b.token ?? "";
  let result;
  switch (b.type) {
    case "escalate":
    case "ai-solved":
      result = act(id, { type: b.type, token });
      break;
    case "claim": {
      const helperName = (b.helperName ?? "").trim().slice(0, 40);
      if (!helperName) return NextResponse.json({ error: "Name required" }, { status: 400 });
      result = act(id, { type: "claim", helperName });
      break;
    }
    case "message": {
      const text = (b.text ?? "").trim().slice(0, 4000);
      if (!text) return NextResponse.json({ error: "Empty message" }, { status: 400 });
      const role = b.role === "helper" ? "helper" : "builder";
      result = act(id, { type: "message", role, token, text });
      break;
    }
    case "solve":
      result = act(id, { type: "solve", token, resolution: (b.resolution ?? "").trim().slice(0, 2000) });
      break;
    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
