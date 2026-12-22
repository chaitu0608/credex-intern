import "server-only";
import { db } from "./db";

/** Atomic fixed-window limiter shared by all instances. Returns true when allowed. */
export async function rateLimit(key: string, limit: number, windowSeconds: number) {
  const [row] = await db()`
    insert into rate_limits (key, count, window_start) values (${key}, 1, now())
    on conflict (key) do update set
      count = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                          then now() else rate_limits.window_start end
    returning count`;
  return (row.count as number) <= limit;
}

export function clientIp(req: Request) {
  // On Vercel, x-forwarded-for is set by the platform (not client-spoofable).
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "local";
}
