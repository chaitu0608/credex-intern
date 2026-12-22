import { NextResponse } from "next/server";
import { startLogin } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as { email?: string; next?: string };
  const email = (b.email ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
    return NextResponse.json({ error: "Enter a valid email" }, { status: 400 });
  }
  if (!(await rateLimit(`login:${clientIp(req)}`, 10, 900)) || !(await rateLimit(`login:${email}`, 5, 900))) {
    return NextResponse.json({ error: "Too many sign-in attempts. Try again in 15 minutes." }, { status: 429 });
  }
  // Only allow same-site relative paths as the post-login destination.
  const next = typeof b.next === "string" && /^\/(?!\/)/.test(b.next) ? b.next : "/";
  const r = await startLogin(email, next);
  return NextResponse.json({ ok: true, ...r });
}
