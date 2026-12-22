import { NextResponse, after } from "next/server";
import { currentUser } from "@/lib/auth";
import { afterEscalate } from "@/lib/ai";
import { safeToPublish } from "@/lib/decide";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import * as store from "@/lib/store";

const tokenFrom = (req: Request, body?: Record<string, unknown>) =>
  req.headers.get("x-unstuck-token") || (typeof body?.token === "string" ? body.token : null);

export async function GET(req: Request, ctx: RouteContext<"/api/requests/[id]">) {
  const { id } = await ctx.params;
  const found = await store.getForViewer(id, { token: tokenFrom(req), user: await currentUser() });
  if (!found) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(found);
}

export async function POST(req: Request, ctx: RouteContext<"/api/requests/[id]">) {
  const { id } = await ctx.params;
  const b = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const v = { token: tokenFrom(req, b), user: await currentUser() };
  const s = (k: string, max: number) => (typeof b[k] === "string" ? (b[k] as string).trim().slice(0, max) : "");

  let result: store.ActionResult;
  switch (b.type) {
    case "escalate": {
      result = await store.escalate(id, v);
      if (result.ok) {
        const found = await store.getForViewer(id, v);
        const r = found!.request;
        after(() =>
          afterEscalate({ ...r, category: r.triage?.category, level: r.triage?.level }).catch((e) =>
            console.error("afterEscalate", e)
          )
        );
      }
      break;
    }
    case "ai-solved":
      result = await store.aiSolved(id, v);
      break;
    case "claim":
      result = await store.claim(id, v.user);
      break;
    case "message": {
      const text = s("text", 4000);
      if (!text) return NextResponse.json({ error: "Empty message" }, { status: 400 });
      if (!(await rateLimit(`msg:${id}:${clientIp(req)}`, 60, 60))) {
        return NextResponse.json({ error: "Slow down a little" }, { status: 429 });
      }
      result = await store.postMessage(id, v, text);
      break;
    }
    case "solve": {
      const resolution = s("resolution", 2000);
      const consent = b.publish !== false;
      const safe = consent ? await safeToPublish(resolution) : { probability: 0 };
      result = await store.solve(id, v, resolution, consent, safe.probability);
      break;
    }
    case "set-public":
      result = await store.setPublic(id, v, b.isPublic === true);
      break;
    case "rate": {
      const stars = Number(b.stars);
      if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
        return NextResponse.json({ error: "Rating must be 1 to 5" }, { status: 400 });
      }
      result = await store.rate(id, v, stars);
      break;
    }
    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
