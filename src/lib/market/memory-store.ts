import type { Attempt, Batch, Job, MarketStore } from "@/lib/market/store";

type Tables = {
  wallets: Map<string, string>;
  balances: Map<string, number>;
  jobs: Map<string, Job>;
  attempts: Map<string, Attempt>;
  batches: Map<string, Batch>;
};

/** Global, because the dev server bundles each route separately. */
const holder = globalThis as { marketTables?: Tables };

/** Follows the same rules as supabase/market.sql, for development and tests. */
export function memoryStore(): MarketStore {
  const t = (holder.marketTables ??= {
    wallets: new Map(),
    balances: new Map(),
    jobs: new Map(),
    attempts: new Map(),
    batches: new Map(),
  });
  const move = (wallet: string, amount: number) =>
    t.balances.set(wallet, (t.balances.get(wallet) ?? 0) + amount);
  const newest = <T extends { createdAt: string }>(items: Iterable<T>) =>
    Array.from(items).reverse().sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    async openWallet(id, keyHash, grant) {
      t.wallets.set(keyHash, id);
      move(id, grant);
    },
    walletByKey: async (keyHash) => t.wallets.get(keyHash) ?? null,
    balance: async (walletId) => t.balances.get(walletId) ?? 0,

    async addJob(job) {
      t.jobs.set(job.id, job);
    },
    job: async (id) => t.jobs.get(id) ?? null,
    jobs: async (limit) => newest(t.jobs.values()).slice(0, limit),
    async setWinner(jobId, attemptId) {
      const job = t.jobs.get(jobId);
      if (job) t.jobs.set(jobId, { ...job, winnerId: attemptId });
    },

    async addAttempt(attempt) {
      const taken = Array.from(t.attempts.values()).some(
        (a) =>
          a.jobId === attempt.jobId &&
          a.walletId === attempt.walletId &&
          (a.walletId !== "house" || a.agent === attempt.agent)
      );
      if (!taken) t.attempts.set(attempt.id, attempt);
      return !taken;
    },
    attempt: async (id) => t.attempts.get(id) ?? null,
    attempts: async (jobIds) =>
      Array.from(t.attempts.values()).filter((a) => jobIds.includes(a.jobId)),
    async finishAttempt(id, correct) {
      const attempt = t.attempts.get(id);
      if (!attempt || attempt.finishedAt) return false;
      t.attempts.set(id, { ...attempt, correct, finishedAt: new Date().toISOString() });
      return true;
    },

    async orderBatch(batch) {
      if ((t.balances.get(batch.buyerId) ?? 0) < batch.held) return false;
      move(batch.buyerId, -batch.held);
      t.batches.set(batch.id, {
        ...batch,
        answers: null,
        payout: null,
        fee: null,
        refund: null,
        checksCorrect: null,
        checksTotal: null,
        createdAt: new Date().toISOString(),
        settledAt: null,
      });
      return true;
    },
    batch: async (id) => t.batches.get(id) ?? null,
    batches: async (filter) =>
      newest(t.batches.values()).filter((b) =>
        "jobId" in filter
          ? b.jobId === filter.jobId
          : b.sellerId === filter.openForSeller && !b.settledAt
      ),
    async settleBatch(id, answers, checks, money) {
      const batch = t.batches.get(id);
      if (!batch || batch.settledAt) return false;
      t.batches.set(id, {
        ...batch,
        ...money,
        answers,
        checksCorrect: checks.correct,
        checksTotal: checks.total,
        settledAt: new Date().toISOString(),
      });
      move(batch.sellerId, money.payout);
      move("house", money.fee);
      move(batch.buyerId, money.refund);
      return true;
    },
  };
}
