import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import type { Example, Score, Settlement } from "@/lib/market/core";
import { memoryStore } from "@/lib/market/memory-store";
import { allowsMemoryOnlyPersistence } from "@/lib/runtime";
import { getSupabaseAdmin } from "@/lib/supabase";

export const HOUSE = "house";

export type Job = {
  id: string;
  walletId: string;
  title: string;
  instructions: string;
  /** What one wrong answer costs the buyer, in mills */
  mistakeCost: number;
  practice: Example[];
  trial: Example[];
  checks: Example[];
  winnerId: string | null;
  createdAt: string;
};

export type Attempt = {
  id: string;
  jobId: string;
  walletId: string;
  agent: string;
  /** Mills per task */
  price: number;
  correct: number | null;
  total: number;
  startedAt: string;
  finishedAt: string | null;
};

/** A task with `expected` is a hidden check. Never send that field to an agent. */
export type Task = { id: string; input: string; expected?: string };
export type Answers = Record<string, string>;

export type Batch = {
  id: string;
  jobId: string;
  attemptId: string;
  buyerId: string;
  sellerId: string;
  tasks: Task[];
  answers: Answers | null;
  held: number;
  payout: number | null;
  fee: number | null;
  refund: number | null;
  checksCorrect: number | null;
  checksTotal: number | null;
  createdAt: string;
  settledAt: string | null;
};

export type NewBatch = Pick<
  Batch,
  "id" | "jobId" | "attemptId" | "buyerId" | "sellerId" | "tasks" | "held"
>;

export class MarketError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

export interface MarketStore {
  openWallet(id: string, keyHash: string, grant: number): Promise<void>;
  walletByKey(keyHash: string): Promise<string | null>;
  balance(walletId: string): Promise<number>;
  addJob(job: Job): Promise<void>;
  job(id: string): Promise<Job | null>;
  jobs(limit: number): Promise<Job[]>;
  setWinner(jobId: string, attemptId: string): Promise<void>;
  /** False when this wallet has already entered the job */
  addAttempt(attempt: Attempt): Promise<boolean>;
  attempt(id: string): Promise<Attempt | null>;
  attempts(jobIds: string[]): Promise<Attempt[]>;
  /** False when it was already finished */
  finishAttempt(id: string, correct: number): Promise<boolean>;
  /** Holds the credits and opens the batch together. False when funds are short */
  orderBatch(batch: NewBatch): Promise<boolean>;
  batch(id: string): Promise<Batch | null>;
  batches(filter: { jobId: string } | { openForSeller: string }): Promise<Batch[]>;
  /** False when it was already settled */
  settleBatch(id: string, answers: Answers, checks: Score, money: Settlement): Promise<boolean>;
}

/* ------------------------------ Postgres ------------------------------- */

const UNIQUE_VIOLATION = "23505";
const NOT_INSTALLED = ["PGRST202", "PGRST205", "42P01", "42883"];

function fail(error: PostgrestError): never {
  if (NOT_INSTALLED.includes(error.code)) {
    throw new MarketError("The market isn't switched on for this site yet.", 503);
  }
  throw new Error(`Market storage: ${error.message}`);
}

/** Database rows use snake_case; the rest of the app uses camelCase. */
const camel = <T>(row: object): T =>
  Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k.replace(/_(\w)/g, (_, c: string) => c.toUpperCase()), v])
  ) as T;

const snake = (value: object) =>
  Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), v])
  );

function postgresStore(db: NonNullable<ReturnType<typeof getSupabaseAdmin>>): MarketStore {
  async function one<T>(table: string, column: string, value: string): Promise<T | null> {
    const { data, error } = await db.from(table).select("*").eq(column, value).maybeSingle();
    if (error) fail(error);
    return data ? camel<T>(data) : null;
  }

  async function call<T>(name: string, args: object): Promise<T> {
    const { data, error } = await db.rpc(name, args);
    if (error) fail(error);
    return data as T;
  }

  return {
    openWallet: (id, keyHash, grant) =>
      call("open_wallet", { p_id: id, p_key_hash: keyHash, p_grant: grant }),
    walletByKey: async (keyHash) =>
      (await one<{ id: string }>("wallets", "key_hash", keyHash))?.id ?? null,
    balance: async (walletId) => Number(await call("wallet_balance", { p_wallet: walletId })),

    async addJob(job) {
      const { error } = await db.from("jobs").insert(snake(job));
      if (error) fail(error);
    },
    job: (id) => one<Job>("jobs", "id", id),
    async jobs(limit) {
      const { data, error } = await db
        .from("jobs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) fail(error);
      return data.map((row) => camel<Job>(row));
    },
    async setWinner(jobId, attemptId) {
      const { error } = await db.from("jobs").update({ winner_id: attemptId }).eq("id", jobId);
      if (error) fail(error);
    },

    async addAttempt(attempt) {
      const { error } = await db.from("attempts").insert(snake(attempt));
      if (error?.code === UNIQUE_VIOLATION) return false;
      if (error) fail(error);
      return true;
    },
    attempt: (id) => one<Attempt>("attempts", "id", id),
    async attempts(jobIds) {
      const { data, error } = await db.from("attempts").select("*").in("job_id", jobIds);
      if (error) fail(error);
      return data.map((row) => camel<Attempt>(row));
    },
    async finishAttempt(id, correct) {
      const { data, error } = await db
        .from("attempts")
        .update({ correct, finished_at: new Date().toISOString() })
        .eq("id", id)
        .is("finished_at", null)
        .select("id");
      if (error) fail(error);
      return data.length > 0;
    },

    orderBatch: (b) =>
      call("order_batch", {
        p_id: b.id,
        p_job: b.jobId,
        p_attempt: b.attemptId,
        p_buyer: b.buyerId,
        p_seller: b.sellerId,
        p_tasks: b.tasks,
        p_held: b.held,
      }),
    batch: (id) => one<Batch>("batches", "id", id),
    async batches(filter) {
      const query = db.from("batches").select("*").order("created_at", { ascending: false });
      const { data, error } = await ("jobId" in filter
        ? query.eq("job_id", filter.jobId)
        : query.eq("seller_id", filter.openForSeller).is("settled_at", null));
      if (error) fail(error);
      return data.map((row) => camel<Batch>(row));
    },
    settleBatch: (id, answers, checks, money) =>
      call("settle_batch", {
        p_id: id,
        p_answers: answers,
        p_payout: money.payout,
        p_fee: money.fee,
        p_refund: money.refund,
        p_checks_correct: checks.correct,
        p_checks_total: checks.total,
      }),
  };
}

/** Postgres when configured. Memory only in development and browser tests. */
export function getStore(): MarketStore {
  const db = getSupabaseAdmin();
  if (db) return postgresStore(db);
  if (allowsMemoryOnlyPersistence()) return memoryStore();
  throw new MarketError("The market isn't switched on for this site yet.", 503);
}
