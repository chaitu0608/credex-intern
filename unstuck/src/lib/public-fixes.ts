import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "./db";

/** Cached reads for public fix pages (SEO surface). Safe: only published, redacted fields. */
export async function getPublicFix(id: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag(`fix:${id}`);
  const [r] = await db()`
    select id, title, tool, error_log, resolution, triage, solved_by, helper_name, escalated_at, solved_at
    from requests where id = ${id} and status = 'solved' and is_public`;
  if (!r) return null;
  return {
    id: r.id as string,
    title: r.title as string,
    tool: r.tool as string,
    errorLog: r.error_log as string,
    resolution: r.resolution as string,
    category: (r.triage?.category as string) ?? "other",
    solvedBy: r.solved_by as string,
    helperName: (r.helper_name as string) ?? null,
    minutes: r.escalated_at && r.solved_at ? Math.max(1, Math.round((+r.solved_at - +r.escalated_at) / 60000)) : null,
    solvedAt: new Date(r.solved_at).toISOString(),
  };
}

export async function listPublicFixes(limit = 60) {
  "use cache";
  cacheLife("minutes");
  cacheTag("fixes");
  const rows = await db()`
    select id, title, tool, resolution, triage, solved_at from requests
    where status = 'solved' and is_public order by solved_at desc limit ${limit}`;
  return rows.map((r) => ({
    id: r.id as string,
    title: r.title as string,
    tool: r.tool as string,
    resolution: r.resolution as string,
    category: (r.triage?.category as string) ?? "other",
  }));
}
