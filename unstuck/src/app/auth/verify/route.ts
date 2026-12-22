import { NextResponse } from "next/server";
import { appUrl, finishLogin } from "@/lib/auth";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token") ?? "";
  const next = token ? await finishLogin(token) : null;
  return NextResponse.redirect(new URL(next ?? "/login?error=expired", appUrl()));
}
