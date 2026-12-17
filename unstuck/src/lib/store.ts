import "server-only";
import { EventEmitter } from "node:events";
import { randomUUID } from "node:crypto";

/**
 * In-memory store + event bus for the MVP. Runs with zero accounts.
 * Production swap: back these functions with Supabase (Postgres + Realtime);
 * callers only use the exported functions, so the swap stays local to this file.
 */

export type Status = "ai" | "waiting" | "live" | "solved";
export type Author = "builder" | "helper" | "ai" | "system";

export type Message = {
  id: string;
  from: Author;
  name: string;
  text: string;
  at: number;
};

export type HelpRequest = {
  id: string;
  title: string;
  tool: string;
  details: string;
  errorLog: string;
  builderName: string;
  status: Status;
  createdAt: number;
  escalatedAt?: number;
  claimedAt?: number;
  solvedAt?: number;
  solvedBy?: "ai" | "helper";
  helperName?: string;
  resolution?: string;
  example?: boolean;
  messages: Message[];
};

type Secrets = { builderToken: string; helperToken?: string };

type DB = {
  requests: Map<string, HelpRequest>;
  secrets: Map<string, Secrets>;
  helpersOnline: Map<string, { name: string; connections: number }>;
  bus: EventEmitter;
};

const g = globalThis as unknown as { __unstuckDB?: DB };

function db(): DB {
  if (!g.__unstuckDB) {
    const bus = new EventEmitter();
    bus.setMaxListeners(1000);
    g.__unstuckDB = {
      requests: new Map(),
      secrets: new Map(),
      helpersOnline: new Map(),
      bus,
    };
    seedExamples(g.__unstuckDB);
  }
  return g.__unstuckDB;
}

export const bus = () => db().bus;

function emit(id?: string) {
  db().bus.emit("change", { id });
}

const shortId = () => randomUUID().replace(/-/g, "").slice(0, 10);

function msg(from: Author, name: string, text: string): Message {
  return { id: shortId(), from, name, text, at: Date.now() };
}

export function createRequest(input: {
  title: string;
  tool: string;
  details: string;
  errorLog: string;
  builderName: string;
}): { request: HelpRequest; builderToken: string } {
  const id = shortId();
  const request: HelpRequest = {
    id,
    ...input,
    status: "ai",
    createdAt: Date.now(),
    messages: [msg("system", "Unstuck", "Request posted. AI is taking a first pass…")],
  };
  const builderToken = randomUUID();
  db().requests.set(id, request);
  db().secrets.set(id, { builderToken });
  emit(id);
  return { request, builderToken };
}

export function getRequest(id: string) {
  return db().requests.get(id);
}

export function listRequests() {
  return [...db().requests.values()].sort((a, b) => b.createdAt - a.createdAt);
}

export function addMessage(id: string, m: Message) {
  const r = getRequest(id);
  if (!r) return;
  r.messages.push(m);
  emit(id);
}

export function addAIMessage(id: string, text: string) {
  addMessage(id, msg("ai", "Unstuck AI", text));
}

function checkToken(id: string, role: "builder" | "helper", token: string) {
  const s = db().secrets.get(id);
  if (!s) return false;
  return role === "builder" ? s.builderToken === token : s.helperToken === token;
}

export type ActionResult =
  | { ok: true; helperToken?: string }
  | { ok: false; error: string; status: number };

export function act(
  id: string,
  action:
    | { type: "escalate"; token: string }
    | { type: "ai-solved"; token: string }
    | { type: "claim"; helperName: string }
    | { type: "message"; role: "builder" | "helper"; token: string; text: string }
    | { type: "solve"; token: string; resolution: string }
): ActionResult {
  const r = getRequest(id);
  if (!r) return { ok: false, error: "Not found", status: 404 };

  switch (action.type) {
    case "escalate": {
      if (!checkToken(id, "builder", action.token)) return forbidden();
      if (r.status !== "ai") return conflict("Already escalated");
      r.status = "waiting";
      r.escalatedAt = Date.now();
      r.messages.push(msg("system", "Unstuck", "Paging helpers online…"));
      emit(id);
      return { ok: true };
    }
    case "ai-solved": {
      if (!checkToken(id, "builder", action.token)) return forbidden();
      if (r.status !== "ai") return conflict("Not in AI stage");
      r.status = "solved";
      r.solvedBy = "ai";
      r.solvedAt = Date.now();
      r.resolution = r.messages.filter((m) => m.from === "ai").at(-1)?.text;
      r.messages.push(msg("system", "Unstuck", "Solved by AI. Fix card published."));
      emit(id);
      return { ok: true };
    }
    case "claim": {
      if (r.status !== "waiting") return conflict("Someone already claimed this");
      const helperToken = randomUUID();
      db().secrets.get(id)!.helperToken = helperToken;
      r.status = "live";
      r.helperName = action.helperName;
      r.claimedAt = Date.now();
      const secs = Math.round((r.claimedAt - (r.escalatedAt ?? r.createdAt)) / 1000);
      r.messages.push(
        msg("system", "Unstuck", `${action.helperName} joined in ${secs}s. You're live.`)
      );
      emit(id);
      return { ok: true, helperToken };
    }
    case "message": {
      if (!checkToken(id, action.role, action.token)) return forbidden();
      if (r.status === "solved") return conflict("Room is closed");
      const name = action.role === "builder" ? r.builderName : r.helperName ?? "Helper";
      r.messages.push(msg(action.role, name, action.text));
      emit(id);
      return { ok: true };
    }
    case "solve": {
      if (!checkToken(id, "builder", action.token)) return forbidden();
      if (r.status !== "live") return conflict("Not live");
      r.status = "solved";
      r.solvedBy = "helper";
      r.solvedAt = Date.now();
      r.resolution = action.resolution || "Solved live with a helper.";
      r.messages.push(msg("system", "Unstuck", "Marked solved. Fix card published."));
      emit(id);
      return { ok: true };
    }
  }
}

const forbidden = (): ActionResult => ({ ok: false, error: "Forbidden", status: 403 });
const conflict = (error: string): ActionResult => ({ ok: false, error, status: 409 });

/** Presence: a helper counts as online while their console stream is open. */
export function helperConnect(name: string) {
  const m = db().helpersOnline;
  const cur = m.get(name) ?? { name, connections: 0 };
  cur.connections++;
  m.set(name, cur);
  emit();
  return () => {
    const c = m.get(name);
    if (!c) return;
    c.connections--;
    if (c.connections <= 0) m.delete(name);
    emit();
  };
}

export function stats() {
  const all = listRequests().filter((r) => !r.example);
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  const claimTimes = all
    .filter((r) => r.claimedAt && r.escalatedAt)
    .map((r) => (r.claimedAt! - r.escalatedAt!) / 1000)
    .sort((a, b) => a - b);
  const median = claimTimes.length ? claimTimes[Math.floor(claimTimes.length / 2)] : null;
  return {
    helpersOnline: db().helpersOnline.size,
    waiting: all.filter((r) => r.status === "waiting").length,
    live: all.filter((r) => r.status === "live").length,
    solvedToday: all.filter((r) => r.status === "solved" && (r.solvedAt ?? 0) > dayAgo).length,
    medianClaimSeconds: median === null ? null : Math.round(median),
  };
}

/** Find past solved fixes with overlapping words: the knowledge flywheel. */
export function similarFixes(text: string, limit = 3) {
  const words = new Set(
    text.toLowerCase().match(/[a-z0-9_.-]{4,}/g)?.filter((w) => !STOP.has(w)) ?? []
  );
  return listRequests()
    .filter((r) => r.status === "solved" && r.resolution)
    .map((r) => {
      const hay = `${r.title} ${r.details} ${r.errorLog}`.toLowerCase();
      let score = 0;
      for (const w of words) if (hay.includes(w)) score++;
      return { r, score };
    })
    .filter((x) => x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.r);
}

const STOP = new Set(["with", "that", "this", "from", "when", "have", "just", "what", "into", "error", "doesn", "keeps", "trying"]);

function seedExamples(d: DB) {
  const now = Date.now();
  const examples: Array<Pick<HelpRequest, "title" | "tool" | "details" | "errorLog" | "resolution">> = [
    {
      title: "Supabase insert fails with RLS error in my Lovable app",
      tool: "Lovable",
      details: "Signup works but creating a project row fails for logged-in users.",
      errorLog: 'new row violates row-level security policy for table "projects"',
      resolution:
        "Add an INSERT policy: create policy \"own rows\" on projects for insert to authenticated with check (auth.uid() = user_id); and make sure the client sends user_id = the signed-in user's id.",
    },
    {
      title: "Claude Code agent keeps re-running the same failing test",
      tool: "Claude Code",
      details: "Agent loops on vitest, edits the test instead of the code.",
      errorLog: "AssertionError: expected 3 to be 4",
      resolution:
        "Tell the agent the test is the spec and must not change (add it to CLAUDE.md), run the single test file with --run, and fix the off-by-one in the reducer it pointed at.",
    },
  ];
  for (const [i, e] of examples.entries()) {
    const id = `example-${i + 1}`;
    d.requests.set(id, {
      id,
      ...e,
      builderName: "Example",
      status: "solved",
      solvedBy: "helper",
      helperName: "Example helper",
      createdAt: now - (i + 1) * 3600_000,
      solvedAt: now - (i + 1) * 3600_000 + 7 * 60_000,
      example: true,
      messages: [],
    });
    d.secrets.set(id, { builderToken: randomUUID() });
  }
}
