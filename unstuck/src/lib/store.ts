import "server-only";
import type { User } from "./auth";
import { db } from "./db";
import type { Triage } from "./decide";
import { publish } from "./realtime";
import { redactSecrets } from "./redact";
import { hashToken, newToken, shortId, tokenMatches } from "./tokens";

/** Postgres-backed store. All writes NOTIFY so every server instance updates its clients. */

export type Status = "ai" | "waiting" | "live" | "solved" | "hidden";
export type Author = "builder" | "helper" | "ai" | "system";
export type Role = "builder" | "helper" | "prospect" | "public";

export type Message = { id: string; from: Author; name: string; text: string; at: number };

export type HelpRequest = {
  id: string;
  title: string;
  tool: string;
  details: string;
  errorLog: string;
  builderName: string;
  status: Status;
  triage: Triage | null;
  createdAt: number;
  escalatedAt?: number;
  claimedAt?: number;
  solvedAt?: number;
  solvedBy?: "ai" | "helper";
  helperName?: string;
  resolution?: string;
  isPublic: boolean;
  rating?: number;
  priorityUntil?: number;
  messages: Message[];
};

const HELPER_ONLINE_SECONDS = 45;
const PRIORITY_WINDOW_SECONDS = 20;

const ms = (d: Date | null | undefined) => (d ? new Date(d).getTime() : undefined);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toRequest(r: any, messages: Message[] = []): HelpRequest {
  return {
    id: r.id,
    title: r.title,
    tool: r.tool,
    details: r.details,
    errorLog: r.error_log,
    builderName: r.builder_name,
    status: r.status,
    triage: r.triage,
    createdAt: ms(r.created_at)!,
    escalatedAt: ms(r.escalated_at),
    claimedAt: ms(r.claimed_at),
    solvedAt: ms(r.solved_at),
    solvedBy: r.solved_by ?? undefined,
    helperName: r.helper_name ?? undefined,
    resolution: r.resolution ?? undefined,
    isPublic: r.is_public,
    rating: r.rating ?? undefined,
    priorityUntil: ms(r.priority_until),
    messages,
  };
}

async function messagesFor(id: string): Promise<Message[]> {
  const rows = await db()`
    select id::text, author, name, body, created_at from messages where request_id = ${id} order by id`;
  return rows.map((m) => ({ id: m.id, from: m.author, name: m.name, text: m.body, at: ms(m.created_at)! }));
}

async function addMessage(id: string, from: Author, name: string, text: string) {
  await db()`insert into messages (request_id, author, name, body) values (${id}, ${from}, ${name}, ${text})`;
}

export async function createRequest(
  input: { title: string; tool: string; details: string; errorLog: string; builderName: string },
  builder: User | null
) {
  const id = shortId();
  const builderToken = newToken();
  const sql = db();
  await sql.begin(async (tx) => {
    await tx`
      insert into requests (id, builder_id, builder_name, builder_token_hash, title, tool, details, error_log, status)
      values (${id}, ${builder?.id ?? null}, ${input.builderName}, ${hashToken(builderToken)},
              ${redactSecrets(input.title)}, ${input.tool}, ${redactSecrets(input.details)},
              ${redactSecrets(input.errorLog)}, 'ai')`;
    await tx`insert into messages (request_id, author, name, body)
             values (${id}, 'system', 'Unstuck', 'Request posted. AI is taking a first pass…')`;
  });
  await publish({ id });
  return { id, builderToken };
}

/** Load a request as seen by this viewer, or null if they may not see it. */
export async function getForViewer(id: string, viewer: { token?: string | null; user: User | null }) {
  const [r] = await db()`select * from requests where id = ${id}`;
  if (!r) return null;
  const uid = viewer.user?.id;
  const isBuilder = tokenMatches(viewer.token, r.builder_token_hash) || (!!uid && uid === r.builder_id);
  const isHelper = !!uid && uid === r.helper_id;

  if (isBuilder || isHelper) {
    return { role: (isBuilder ? "builder" : "helper") as Role, request: toRequest(r, await messagesFor(id)) };
  }
  if (viewer.user?.helper && r.status === "waiting" && canSeeQueued(r, uid!)) {
    return { role: "prospect" as Role, request: toRequest(r) };
  }
  if (r.status === "solved" && r.is_public) {
    const pub = toRequest(r);
    pub.details = "";
    pub.builderName = "A builder";
    return { role: "public" as Role, request: pub };
  }
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function canSeeQueued(r: any, uid: string) {
  if (r.builder_id === uid) return false;
  const until = ms(r.priority_until);
  return !until || Date.now() >= until || (r.priority_helper_ids as string[]).includes(uid);
}

/** Waiting requests this helper may claim (priority-aware) plus their own live rooms. */
export async function helperQueue(user: User) {
  const sql = db();
  const waiting = await sql`
    select * from requests
    where status = 'waiting' and builder_id is distinct from ${user.id}
      and (priority_until is null or priority_until <= now() or ${user.id} = any(priority_helper_ids))
    order by escalated_at asc limit 50`;
  const mine = await sql`
    select * from requests where status = 'live' and helper_id = ${user.id} order by claimed_at desc`;
  return {
    waiting: waiting.map((r) => ({ ...toRequest(r), prioritized: (r.priority_helper_ids as string[]).includes(user.id) })),
    mine: mine.map((r) => toRequest(r)),
  };
}

export async function publicFixes(limit = 12) {
  const rows = await db()`
    select * from requests where status = 'solved' and is_public order by solved_at desc limit ${limit}`;
  return rows.map((r) => ({ ...toRequest(r), details: "", builderName: "A builder" }));
}

/** Full-text search over published fixes: the knowledge flywheel for the AI first pass. */
export async function similarFixes(text: string, limit = 3) {
  const words = [...new Set(text.toLowerCase().match(/[a-z][a-z0-9_]{3,}/g) ?? [])].slice(0, 30);
  if (!words.length) return [];
  const query = words.join(" | ");
  const rows = await db()`
    select title, resolution, ts_rank(search, to_tsquery('english', ${query})) as rank
    from requests
    where status = 'solved' and is_public and resolution is not null
      and search @@ to_tsquery('english', ${query})
    order by rank desc limit ${limit}`;
  return rows.filter((r) => r.rank > 0.05).map((r) => ({ title: r.title as string, resolution: r.resolution as string }));
}

export async function stats() {
  const [s] = await db()`
    select
      (select count(*) from helper_profiles where last_seen > now() - make_interval(secs => ${HELPER_ONLINE_SECONDS}))::int as helpers_online,
      (select count(*) from requests where status = 'waiting')::int as waiting,
      (select count(*) from requests where status = 'live')::int as live,
      (select count(*) from requests where status = 'solved' and solved_at > now() - interval '24 hours')::int as solved_today,
      (select percentile_cont(0.5) within group (order by extract(epoch from claimed_at - escalated_at))
         from requests where claimed_at is not null and escalated_at > now() - interval '7 days') as median_claim`;
  return {
    helpersOnline: s.helpers_online,
    waiting: s.waiting,
    live: s.live,
    solvedToday: s.solved_today,
    medianClaimSeconds: s.median_claim == null ? null : Math.round(Number(s.median_claim)),
  };
}

export async function addAIMessage(id: string, text: string) {
  await addMessage(id, "ai", "Unstuck AI", text);
  await publish({ id });
}

export async function setTriage(id: string, t: Triage) {
  const hide = t.abusive >= 0.8;
  await db()`
    update requests set triage = ${db().json(t)}, status = case when ${hide} then 'hidden' else status end
    where id = ${id}`;
  if (hide) await addMessage(id, "system", "Unstuck", "This post was flagged as spam and hidden. If that's wrong, post again with the actual error.");
  await publish({ id });
}

export async function onlineHelpers() {
  const rows = await db()`
    select user_id, display_name, skills, rating_sum, rating_count, solves from helper_profiles
    where last_seen > now() - make_interval(secs => ${HELPER_ONLINE_SECONDS})`;
  return rows.map((h) => ({
    id: h.user_id as string,
    displayName: h.display_name as string,
    skills: h.skills as string[],
    rating: h.rating_count ? h.rating_sum / h.rating_count : null,
    solves: h.solves as number,
  }));
}

export async function setPriority(id: string, helperIds: string[]) {
  await db()`
    update requests set priority_helper_ids = ${helperIds},
      priority_until = now() + make_interval(secs => ${helperIds.length ? PRIORITY_WINDOW_SECONDS : 0})
    where id = ${id} and status = 'waiting'`;
  await publish({ id });
}

export async function heartbeat(userId: string) {
  await db()`update helper_profiles set last_seen = now() where user_id = ${userId}`;
}

export type ActionResult = { ok: true; isPublic?: boolean } | { ok: false; error: string; status: number };
const fail = (status: number, error: string): ActionResult => ({ ok: false, status, error });

type Viewer = { token?: string | null; user: User | null };

async function loadRole(id: string, v: Viewer) {
  const [r] = await db()`select * from requests where id = ${id}`;
  if (!r) return null;
  const uid = v.user?.id;
  const builder = tokenMatches(v.token, r.builder_token_hash) || (!!uid && uid === r.builder_id);
  const helper = !!uid && uid === r.helper_id;
  return { r, builder, helper };
}

export async function escalate(id: string, v: Viewer): Promise<ActionResult> {
  const x = await loadRole(id, v);
  if (!x) return fail(404, "Not found");
  if (!x.builder) return fail(403, "Forbidden");
  const [r] = await db()`
    update requests set status = 'waiting', escalated_at = now() where id = ${id} and status = 'ai' returning id`;
  if (!r) return fail(409, "Already escalated");
  await addMessage(id, "system", "Unstuck", "Finding the best-matched helper online…");
  await publish({ id });
  return { ok: true };
}

export async function aiSolved(id: string, v: Viewer): Promise<ActionResult> {
  const x = await loadRole(id, v);
  if (!x) return fail(404, "Not found");
  if (!x.builder) return fail(403, "Forbidden");
  const [ai] = await db()`select body from messages where request_id = ${id} and author = 'ai' order by id desc limit 1`;
  const [r] = await db()`
    update requests set status = 'solved', solved_by = 'ai', solved_at = now(), resolution = ${ai?.body ?? null}
    where id = ${id} and status = 'ai' returning id`;
  if (!r) return fail(409, "Not in AI stage");
  await addMessage(id, "system", "Unstuck", "Solved by AI.");
  await publish({ id });
  return { ok: true };
}

export async function claim(id: string, user: User | null): Promise<ActionResult> {
  if (!user?.helper) return fail(401, "Sign in as a helper to claim requests");
  const [r] = await db()`
    update requests set status = 'live', claimed_at = now(), helper_id = ${user.id}, helper_name = ${user.helper.displayName}
    where id = ${id} and status = 'waiting' and builder_id is distinct from ${user.id}
      and (priority_until is null or priority_until <= now() or ${user.id} = any(priority_helper_ids))
    returning extract(epoch from claimed_at - escalated_at)::int as secs`;
  if (!r) return fail(409, "Someone already claimed this, or it's reserved for a better-matched helper for a few seconds");
  await db()`update helper_profiles set last_claim_at = now() where user_id = ${user.id}`;
  await addMessage(id, "system", "Unstuck", `${user.helper.displayName} joined in ${r.secs}s. You're live.`);
  await publish({ id });
  return { ok: true };
}

export async function postMessage(id: string, v: Viewer, text: string): Promise<ActionResult> {
  const x = await loadRole(id, v);
  if (!x) return fail(404, "Not found");
  if (!x.builder && !x.helper) return fail(403, "Forbidden");
  if (x.r.status !== "live") return fail(409, "Chat is only open while live");
  const role: Author = x.builder ? "builder" : "helper";
  const name = x.builder ? x.r.builder_name : x.r.helper_name;
  await addMessage(id, role, name, redactSecrets(text));
  await publish({ id });
  return { ok: true };
}

export async function solve(
  id: string,
  v: Viewer,
  resolution: string,
  publishConsent: boolean,
  safeProbability: number
): Promise<ActionResult> {
  const x = await loadRole(id, v);
  if (!x) return fail(404, "Not found");
  if (!x.builder) return fail(403, "Only the builder can mark this solved");
  const isPublic = publishConsent && safeProbability >= 0.7;
  const clean = redactSecrets(resolution) || "Solved live with a helper.";
  const sql = db();
  const [r] = await sql`
    update requests set status = 'solved', solved_by = 'helper', solved_at = now(), resolution = ${clean}, is_public = ${isPublic}
    where id = ${id} and status = 'live' returning helper_id`;
  if (!r) return fail(409, "Not live");
  await sql`update helper_profiles set solves = solves + 1 where user_id = ${r.helper_id}`;
  await addMessage(
    id,
    "system",
    "Unstuck",
    isPublic ? "Marked solved. Fix card published." : "Marked solved. The fix card stays private."
  );
  await publish({ id });
  return { ok: true, isPublic };
}

/** AI-solved requests are published only with consent too. */
export async function setPublic(id: string, v: Viewer, isPublic: boolean): Promise<ActionResult> {
  const x = await loadRole(id, v);
  if (!x) return fail(404, "Not found");
  if (!x.builder) return fail(403, "Forbidden");
  await db()`update requests set is_public = ${isPublic} where id = ${id} and status = 'solved'`;
  await publish({ id });
  return { ok: true, isPublic };
}

export async function rate(id: string, v: Viewer, stars: number): Promise<ActionResult> {
  const x = await loadRole(id, v);
  if (!x) return fail(404, "Not found");
  if (!x.builder) return fail(403, "Forbidden");
  const sql = db();
  const [r] = await sql`
    update requests set rating = ${stars}
    where id = ${id} and status = 'solved' and solved_by = 'helper' and rating is null returning helper_id`;
  if (!r) return fail(409, "Already rated, or nothing to rate");
  await sql`update helper_profiles set rating_sum = rating_sum + ${stars}, rating_count = rating_count + 1 where user_id = ${r.helper_id}`;
  await publish({ id });
  return { ok: true };
}
