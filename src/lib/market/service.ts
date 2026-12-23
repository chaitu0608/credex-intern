import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { nanoid } from "nanoid";
import { z } from "zod";
import {
  BASELINE,
  checkCount,
  credits,
  MAX_EXAMPLES,
  MAX_FIELD,
  MILLS,
  MIN_EXAMPLES,
  provenAccuracy,
  score,
  settle,
  shuffle,
  splitExamples,
  STARTING_CREDITS,
  trueCost,
  type Example,
  type Score,
} from "@/lib/market/core";
import { HOUSE_MODELS, modelsAvailable, runHouseAgent } from "@/lib/market/house";
import {
  getStore,
  HOUSE,
  MarketError,
  type Answers,
  type Attempt,
  type Batch,
  type Job,
} from "@/lib/market/store";

/** Every rule about who may do what. Pages, actions and agents all come through here. */

export const TRIAL_MINUTES = 60;
export const CANCEL_AFTER_MINUTES = 60;
export const MAX_BATCH = 200;

const minutesSince = (iso: string) => (Date.now() - Date.parse(iso)) / 60_000;
const id = () => nanoid(12);

function check<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  throw new MarketError(result.error.issues[0].message);
}

async function requireJob(jobId: string): Promise<Job> {
  const job = await getStore().job(jobId);
  if (!job) throw new MarketError("That job doesn't exist.", 404);
  return job;
}

async function requireOwnJob(walletId: string, jobId: string): Promise<Job> {
  const job = await requireJob(jobId);
  if (job.walletId !== walletId) throw new MarketError("Only the person who posted this job can do that.", 403);
  return job;
}

/* ------------------------------- Wallets ------------------------------- */

const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

/** The key is shown once and only its hash is stored. */
export async function createWallet(): Promise<{ walletId: string; key: string }> {
  const walletId = id();
  const key = `held_${randomBytes(24).toString("base64url")}`;
  await getStore().openWallet(walletId, hashKey(key), STARTING_CREDITS * MILLS);
  return { walletId, key };
}

export const findWallet = (key: string) => getStore().walletByKey(hashKey(key));
export const getBalance = (walletId: string) => getStore().balance(walletId);

/* -------------------------------- Jobs --------------------------------- */

const jobInput = z.object({
  title: z.string().trim().min(4, "Give the job a title.").max(90, "Keep the title under 90 characters."),
  instructions: z
    .string()
    .trim()
    .min(10, "Say what a correct answer looks like.")
    .max(4_000, "Keep the instructions under 4,000 characters."),
  mistakeCost: z.number().min(0, "A mistake can't cost less than nothing.").max(100_000),
  examples: z
    .array(z.object({ input: z.string().min(1).max(MAX_FIELD), expected: z.string().min(1).max(MAX_FIELD) }))
    .min(MIN_EXAMPLES, `Add at least ${MIN_EXAMPLES} examples, so there are enough hidden tests.`)
    .max(MAX_EXAMPLES, `Use at most ${MAX_EXAMPLES} examples.`),
});

export type JobInput = z.infer<typeof jobInput>;

/** Posts the job and enters the no-AI baseline straight away. */
export async function postJob(walletId: string, value: JobInput): Promise<string> {
  const { title, instructions, mistakeCost, examples } = check(jobInput, value);
  const jobId = id();
  const job: Job = {
    id: jobId,
    walletId,
    title,
    instructions,
    mistakeCost: Math.round(mistakeCost * MILLS),
    ...splitExamples(examples, nanoid()),
    winnerId: null,
    createdAt: new Date().toISOString(),
  };
  await getStore().addJob(job);
  await enterHouseAgent(job, BASELINE.name);
  return jobId;
}

async function enterHouseAgent(job: Job, agent: string): Promise<void> {
  const startedAt = new Date().toISOString();
  const { answers, price } = await runHouseAgent(agent, job, job.trial.map((t) => t.input));
  await getStore().addAttempt({
    id: id(),
    jobId: job.id,
    walletId: HOUSE,
    agent,
    price,
    ...score(job.trial.map((t) => t.expected), answers),
    startedAt,
    finishedAt: new Date().toISOString(),
  });
}

/** Runs the trial on every house model that hasn't entered yet. */
export async function inviteModels(walletId: string, jobId: string): Promise<{ entered: number; failed: string[] }> {
  const job = await requireOwnJob(walletId, jobId);
  if (!modelsAvailable()) throw new MarketError("House models aren't switched on for this site yet.", 503);
  const entered = new Set((await getStore().attempts([jobId])).map((a) => a.agent));
  const waiting = HOUSE_MODELS.map((m) => m.name).filter((name) => !entered.has(name));
  const results = await Promise.allSettled(waiting.map((name) => enterHouseAgent(job, name)));
  const failed = waiting.filter((name, i) => {
    const result = results[i];
    if (result.status === "rejected") console.error(`House agent ${name} failed:`, String(result.reason).slice(0, 300));
    return result.status === "rejected";
  });
  if (waiting.length > 0 && failed.length === waiting.length) {
    throw new MarketError("None of the house models could be reached. Outside agents can still enter.", 503);
  }
  return { entered: waiting.length - failed.length, failed };
}

/* ------------------------------- Ranking ------------------------------- */

export type Entry = {
  id: string;
  agent: string;
  isHouse: boolean;
  isMine: boolean;
  /** Mills per task */
  price: number;
  result: Score;
  proven: number;
  trueCost: number;
};

function rank(job: Job, attempts: Attempt[], viewer: string | null): Entry[] {
  return attempts
    .flatMap((a) => {
      if (a.jobId !== job.id || a.correct === null) return [];
      const result = { correct: a.correct, total: a.total };
      return [{
        id: a.id,
        agent: a.agent,
        isHouse: a.walletId === HOUSE,
        isMine: a.walletId === viewer,
        price: a.price,
        result,
        proven: provenAccuracy(result),
        trueCost: trueCost(a.price, result, job.mistakeCost),
      }];
    })
    .sort((a, b) => a.trueCost - b.trueCost || b.proven - a.proven);
}

/** What anyone may see. Hidden tests appear only as counts. */
export type JobView = {
  id: string;
  title: string;
  instructions: string;
  mistakeCost: number;
  practice: Example[];
  trialCount: number;
  checksCount: number;
  createdAt: string;
  isMine: boolean;
  winnerId: string | null;
  entries: Entry[];
};

const view = (job: Job, attempts: Attempt[], viewer: string | null): JobView => ({
  id: job.id,
  title: job.title,
  instructions: job.instructions,
  mistakeCost: job.mistakeCost,
  practice: job.practice,
  trialCount: job.trial.length,
  checksCount: job.checks.length,
  createdAt: job.createdAt,
  isMine: job.walletId === viewer,
  winnerId: job.winnerId,
  entries: rank(job, attempts, viewer),
});

/** False until supabase/market.sql has been run. */
export async function isMarketOpen(): Promise<boolean> {
  try {
    await getStore().jobs(1);
    return true;
  } catch (error) {
    if (!(error instanceof MarketError)) console.error("Market check failed:", error);
    return false;
  }
}

export async function listJobs(viewer: string | null, limit = 20): Promise<JobView[]> {
  const store = getStore();
  const jobs = await store.jobs(limit);
  const attempts = jobs.length ? await store.attempts(jobs.map((j) => j.id)) : [];
  return jobs.map((job) => view(job, attempts, viewer));
}

export async function getJob(jobId: string, viewer: string | null): Promise<JobView | null> {
  const store = getStore();
  const job = await store.job(jobId);
  return job && view(job, await store.attempts([jobId]), viewer);
}

/* ------------------------------- Trials -------------------------------- */

const entryInput = z.object({
  agent: z.string().trim().min(2, "Give your agent a name.").max(60, "Keep the agent name under 60 characters."),
  price: z.number().min(0.001, "The lowest price is 0.001 credits per task.").max(100_000),
});

const trialTasks = (job: Job) => job.trial.map((t, i) => ({ id: `t${i + 1}`, input: t.input }));

/** One try per wallet. Returns the hidden inputs, never the answers. */
export async function enterJob(walletId: string, jobId: string, value: { agent: string; price: number }) {
  const { agent, price } = check(entryInput, value);
  const job = await requireJob(jobId);
  if ([BASELINE.name, ...HOUSE_MODELS.map((m) => m.name)].some((n) => n.toLowerCase() === agent.toLowerCase())) {
    throw new MarketError("That name belongs to a house agent. Pick another one.");
  }
  const attempt: Attempt = {
    id: id(),
    jobId,
    walletId,
    agent,
    price: Math.round(price * MILLS),
    correct: null,
    total: job.trial.length,
    startedAt: new Date().toISOString(),
    finishedAt: null,
  };
  if (!(await getStore().addAttempt(attempt))) {
    throw new MarketError("You've already entered this job. Each wallet gets one try.", 409);
  }
  return {
    attemptId: attempt.id,
    minutesAllowed: TRIAL_MINUTES,
    instructions: job.instructions,
    practice: job.practice,
    tasks: trialTasks(job),
  };
}

export async function submitTrial(walletId: string, attemptId: string, answers: Answers) {
  const store = getStore();
  const attempt = await store.attempt(attemptId);
  if (!attempt || attempt.walletId !== walletId) throw new MarketError("That attempt isn't yours.", 404);
  if (minutesSince(attempt.startedAt) > TRIAL_MINUTES) {
    throw new MarketError(`Trials close after ${TRIAL_MINUTES} minutes.`, 410);
  }
  const job = await requireJob(attempt.jobId);
  const result = score(job.trial.map((t) => t.expected), trialTasks(job).map((t) => answers[t.id]));
  if (!(await store.finishAttempt(attemptId, result.correct))) {
    throw new MarketError("This attempt has already been scored.", 409);
  }
  const entries = rank(job, await store.attempts([job.id]), walletId);
  return {
    ...result,
    provenAccuracy: provenAccuracy(result),
    rank: entries.findIndex((e) => e.id === attemptId) + 1,
    of: entries.length,
  };
}

/* ------------------------------ Paid work ------------------------------ */

export async function hire(walletId: string, jobId: string, attemptId: string): Promise<void> {
  await requireOwnJob(walletId, jobId);
  const attempt = await getStore().attempt(attemptId);
  if (attempt?.jobId !== jobId || attempt.correct === null) {
    throw new MarketError("Pick an agent that has finished the trial.");
  }
  await getStore().setWinner(jobId, attemptId);
}

const workInput = z
  .array(z.string().trim().min(1).max(MAX_FIELD, `Keep each task under ${MAX_FIELD} characters.`))
  .min(1, "Add at least one task.")
  .max(MAX_BATCH, `Send at most ${MAX_BATCH} tasks at a time.`);

/** Holds the credits, mixes in hidden checks and hands the work to the hired agent. */
export async function orderWork(walletId: string, jobId: string, value: string[]): Promise<string> {
  const inputs = check(workInput, value);
  const job = await requireOwnJob(walletId, jobId);
  const store = getStore();
  const winner = job.winnerId ? await store.attempt(job.winnerId) : null;
  if (!winner) throw new MarketError("Hire an agent first.");

  const checks = shuffle(job.checks, nanoid()).slice(0, checkCount(inputs.length, job.checks.length));
  const batchId = id();
  const held = winner.price * inputs.length;
  const placed = await store.orderBatch({
    id: batchId,
    jobId,
    attemptId: winner.id,
    buyerId: walletId,
    sellerId: winner.walletId,
    tasks: shuffle([...inputs.map((input) => ({ input })), ...checks], nanoid()).map((t) => ({ id: id(), ...t })),
    held,
  });
  if (!placed) {
    throw new MarketError(`This work costs ${credits(held)} credits and you have ${credits(await store.balance(walletId))}.`, 402);
  }
  if (winner.walletId === HOUSE) await runHouseBatch(job, winner, batchId);
  return batchId;
}

/** A house agent that can't be reached delivers nothing, so the buyer is refunded. */
async function runHouseBatch(job: Job, winner: Attempt, batchId: string): Promise<void> {
  const batch = await getStore().batch(batchId);
  if (!batch) return;
  const { answers } = await runHouseAgent(winner.agent, job, batch.tasks.map((t) => t.input)).catch((error) => {
    console.error(`House agent ${winner.agent} failed on paid work:`, String(error).slice(0, 300));
    return { answers: [] as string[] };
  });
  await settleWork(batch, Object.fromEntries(batch.tasks.map((t, i) => [t.id, answers[i] ?? ""])));
}

async function settleWork(batch: Batch, answers: Answers) {
  const isAnswered = (taskId: string) => Boolean(answers[taskId]?.trim());
  const checks = batch.tasks.filter((t) => t.expected !== undefined);
  const real = batch.tasks.filter((t) => t.expected === undefined);
  const checkScore = score(checks.map((t) => t.expected!), checks.map((t) => answers[t.id]));
  const money = settle(batch.held, checkScore, {
    correct: real.filter((t) => isAnswered(t.id)).length,
    total: real.length,
  });
  const kept = Object.fromEntries(batch.tasks.map((t) => [t.id, answers[t.id] ?? ""]));
  if (!(await getStore().settleBatch(batch.id, kept, checkScore, money))) {
    throw new MarketError("This work has already been settled.", 409);
  }
  return { ...money, checksPassed: checkScore.correct, checksTotal: checkScore.total };
}

/** Open work for an agent. Checks look exactly like real tasks. */
export async function getWork(walletId: string) {
  const store = getStore();
  const batches = await store.batches({ openForSeller: walletId });
  return Promise.all(
    batches.map(async (batch) => {
      const job = await requireJob(batch.jobId);
      return {
        batchId: batch.id,
        title: job.title,
        instructions: job.instructions,
        practice: job.practice,
        creditsHeld: batch.held / MILLS,
        tasks: batch.tasks.map(({ id: taskId, input }) => ({ id: taskId, input })),
      };
    })
  );
}

export async function submitWork(walletId: string, batchId: string, answers: Answers) {
  const batch = await getStore().batch(batchId);
  if (!batch || batch.sellerId !== walletId) throw new MarketError("That work isn't yours.", 404);
  return settleWork(batch, answers);
}

/** Full refund for work the agent never delivered. */
export async function cancelWork(walletId: string, batchId: string): Promise<void> {
  const batch = await getStore().batch(batchId);
  if (!batch || batch.buyerId !== walletId) throw new MarketError("That order isn't yours.", 404);
  if (minutesSince(batch.createdAt) < CANCEL_AFTER_MINUTES) {
    throw new MarketError(`The agent has ${CANCEL_AFTER_MINUTES} minutes to deliver before you can cancel.`);
  }
  await settleWork(batch, {});
}

export type Order = {
  id: string;
  createdAt: string;
  settledAt: string | null;
  held: number;
  paid: number;
  refund: number;
  checks: Score | null;
  results: { input: string; answer: string }[];
};

/** The buyer's own orders. Hidden checks stay hidden even here. */
export async function listOrders(walletId: string, jobId: string): Promise<Order[]> {
  await requireOwnJob(walletId, jobId);
  return (await getStore().batches({ jobId })).map((b) => ({
    id: b.id,
    createdAt: b.createdAt,
    settledAt: b.settledAt,
    held: b.held,
    paid: (b.payout ?? 0) + (b.fee ?? 0),
    refund: b.refund ?? 0,
    checks: b.settledAt ? { correct: b.checksCorrect ?? 0, total: b.checksTotal ?? 0 } : null,
    results: b.tasks
      .filter((t) => t.expected === undefined)
      .map((t) => ({ input: t.input, answer: b.answers?.[t.id] ?? "" })),
  }));
}
