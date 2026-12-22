import "server-only";
import { cookies, headers } from "next/headers";
import { createWallet, findWallet } from "@/lib/market/service";
import { MarketError } from "@/lib/market/store";
import { checkRateLimit } from "@/lib/supabase";

/** The browser keeps its wallet key in a cookie that page scripts cannot read. */
const COOKIE = "wallet";
const YEAR = 60 * 60 * 24 * 365;

export async function currentWallet(): Promise<string | null> {
  const key = (await cookies()).get(COOKIE)?.value;
  return key ? findWallet(key) : null;
}

export async function rememberWallet(key: string): Promise<void> {
  (await cookies()).set(COOKIE, key, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: YEAR,
    path: "/",
  });
}

export async function limit(action: string): Promise<void> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!(await checkRateLimit(`${action}:${ip}`))) {
    throw new MarketError("That's a lot in one hour. Try again a little later.", 429);
  }
}

/** The visitor's wallet, opened on first use so posting a job needs no sign-up. */
export async function ensureWallet(): Promise<string> {
  const existing = await currentWallet();
  if (existing) return existing;
  await limit("wallet");
  const { walletId, key } = await createWallet();
  await rememberWallet(key);
  return walletId;
}

export async function requireWallet(): Promise<string> {
  const walletId = await currentWallet();
  if (!walletId) throw new MarketError("Open a wallet first.", 401);
  return walletId;
}
