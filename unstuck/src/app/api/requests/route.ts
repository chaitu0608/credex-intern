import { NextResponse, after, connection } from "next/server";
import { currentUser } from "@/lib/auth";
import { afterCreate } from "@/lib/ai";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { createRequest, helperQueue, publicFixes, stats } from "@/lib/store";

export async function GET() {
  await connection();
  const user = await currentUser();
  const [s, fixes, queue] = await Promise.all([
    stats(),
    publicFixes(),
    user?.helper ? helperQueue(user) : Promise.resolve(null),
  ]);
  return NextResponse.json({ stats: s, fixes, queue });
}

export async function POST(req: Request) {
  if (!(await rateLimit(`create:${clientIp(req)}`, 10, 3600))) {
    return NextResponse.json({ error: "Too many requests. Try again in a bit." }, { status: 429 });
  }
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const str = (k: string, max: number) =>
    typeof body?.[k] === "string" ? (body[k] as string).trim().slice(0, max) : "";
  const input = {
    title: str("title", 140),
    tool: str("tool", 40) || "Other",
    details: str("details", 2000),
    errorLog: str("errorLog", 6000),
    builderName: str("builderName", 40) || "Builder",
  };
  if (input.title.length < 8) {
    return NextResponse.json({ error: "Describe the problem in at least a few words." }, { status: 400 });
  }
  const user = await currentUser();
  const { id, builderToken } = await createRequest(input, user);
  after(() => afterCreate({ id, ...input }));
  return NextResponse.json({ id, builderToken });
}
