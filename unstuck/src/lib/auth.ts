import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";
import { hashToken, newToken } from "./tokens";

const COOKIE = "unstuck_session";
const SESSION_DAYS = 30;

export type User = {
  id: string;
  email: string;
  helper: null | {
    displayName: string;
    skills: string[];
    bio: string;
    rating: number | null;
    ratingCount: number;
    solves: number;
  };
};

export const appUrl = () => (process.env.APP_URL || "http://localhost:3457").replace(/\/+$/, "");

/** Create a one-time login link and email it (or log it in dev). */
export async function startLogin(email: string, nextPath: string) {
  const token = newToken();
  await db()`
    insert into login_tokens (token_hash, email, next_path, expires_at)
    values (${hashToken(token)}, ${email}, ${nextPath}, now() + interval '15 minutes')`;
  const link = `${appUrl()}/auth/verify?token=${encodeURIComponent(token)}`;

  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Unstuck <onboarding@resend.dev>",
        to: email,
        subject: "Your Unstuck sign-in link",
        text: `Sign in to Unstuck: ${link}\n\nThis link expires in 15 minutes. If you didn't ask for it, ignore this email.`,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Email failed (${res.status})`);
    return { sent: true as const };
  }
  console.log(`[unstuck] sign-in link for ${email}: ${link}`);
  return { sent: false as const, devLink: process.env.NODE_ENV === "production" ? undefined : link };
}

/** Consume a login link; returns where to go next, or null if invalid/expired/used. */
export async function finishLogin(token: string) {
  const sql = db();
  const [row] = await sql`
    update login_tokens set used_at = now()
    where token_hash = ${hashToken(token)} and used_at is null and expires_at > now()
    returning email, next_path`;
  if (!row) return null;
  const [user] = await sql`
    insert into users (email) values (${row.email})
    on conflict (email) do update set email = excluded.email
    returning id`;
  const session = newToken();
  await sql`
    insert into sessions (token_hash, user_id, expires_at)
    values (${hashToken(session)}, ${user.id}, now() + make_interval(days => ${SESSION_DAYS}))`;
  (await cookies()).set(COOKIE, session, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
  return (row.next_path as string) || "/";
}

export async function signOut() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await db()`delete from sessions where token_hash = ${hashToken(t)}`;
  jar.delete(COOKIE);
}

export async function currentUser(): Promise<User | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const [r] = await db()`
    select u.id, u.email, h.display_name, h.skills, h.bio, h.rating_sum, h.rating_count, h.solves, h.user_id as helper_id
    from sessions s join users u on u.id = s.user_id
    left join helper_profiles h on h.user_id = u.id
    where s.token_hash = ${hashToken(t)} and s.expires_at > now()`;
  if (!r) return null;
  return {
    id: r.id,
    email: r.email,
    helper: r.helper_id
      ? {
          displayName: r.display_name,
          skills: r.skills,
          bio: r.bio,
          rating: r.rating_count ? Math.round((r.rating_sum / r.rating_count) * 10) / 10 : null,
          ratingCount: r.rating_count,
          solves: r.solves,
        }
      : null,
  };
}

export async function saveHelperProfile(userId: string, p: { displayName: string; skills: string[]; bio: string }) {
  await db()`
    insert into helper_profiles (user_id, display_name, skills, bio)
    values (${userId}, ${p.displayName}, ${p.skills}, ${p.bio})
    on conflict (user_id) do update set display_name = excluded.display_name, skills = excluded.skills, bio = excluded.bio`;
}
