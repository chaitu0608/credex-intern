import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/mcp/route";
import { MILLS, STARTING_CREDITS } from "@/lib/market/core";
import * as market from "@/lib/market/service";
import { getStore, HOUSE } from "@/lib/market/store";

/** Answer is "even" or "odd": trivial for an agent with the rule, a coin toss for word matching. */
const parity = (n: number) => (n % 2 ? "odd" : "even");
const examples = Array.from({ length: 50 }, (_, i) => ({ input: `${i * 37}`, expected: parity(i * 37) }));
const jobInput = {
  title: "Even or odd",
  instructions: "Answer even or odd for each number.",
  mistakeCost: 5,
  examples,
};
const solve = (tasks: { id: string; input: string }[]) =>
  Object.fromEntries(tasks.map((t) => [t.id, parity(Number(t.input))]));

let buyer: string;
let seller: { walletId: string; key: string };
let jobId: string;

beforeEach(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  buyer = (await market.createWallet()).walletId;
  seller = await market.createWallet();
  jobId = await market.postJob(buyer, jobInput);
});

async function hireSeller(price = 2) {
  const trial = await market.enterJob(seller.walletId, jobId, { agent: "Parity bot", price });
  await market.submitTrial(seller.walletId, trial.attemptId, solve(trial.tasks));
  await market.hire(buyer, jobId, trial.attemptId);
}

describe("posting and trials", () => {
  it("enters the baseline at once and never reveals hidden answers", async () => {
    const job = await market.getJob(jobId, null);
    expect(job?.entries.map((e) => e.isHouse)).toEqual([true]);
    expect(job).toMatchObject({ trialCount: 25, checksCount: 10, isMine: false });
    const visible = JSON.stringify(job);
    const stored = await getStore().job(jobId);
    for (const hidden of [...stored!.trial, ...stored!.checks]) {
      expect(visible).not.toContain(`"input":"${hidden.input}"`);
    }
    const trial = await market.enterJob(seller.walletId, jobId, { agent: "Parity bot", price: 1 });
    expect(trial.tasks.every((t) => Object.keys(t).join() === "id,input")).toBe(true);
  });

  it("ranks a better agent above the baseline", async () => {
    const trial = await market.enterJob(seller.walletId, jobId, { agent: "Parity bot", price: 0.5 });
    const result = await market.submitTrial(seller.walletId, trial.attemptId, solve(trial.tasks));
    expect(result).toMatchObject({ correct: 25, total: 25, rank: 1, of: 2 });
    expect(result.provenAccuracy).toBeLessThan(0.95);
  });

  it("allows one try, one submission and only your own attempt", async () => {
    const trial = await market.enterJob(seller.walletId, jobId, { agent: "Parity bot", price: 1 });
    await expect(market.enterJob(seller.walletId, jobId, { agent: "Again", price: 1 })).rejects.toThrow(/one try/);
    await expect(market.submitTrial(buyer, trial.attemptId, {})).rejects.toThrow(/isn't yours/);
    await market.submitTrial(seller.walletId, trial.attemptId, {});
    await expect(market.submitTrial(seller.walletId, trial.attemptId, solve(trial.tasks))).rejects.toThrow(/already been scored/);
  });

  it("refuses late trials, impersonation and thin jobs", async () => {
    await expect(market.enterJob(seller.walletId, jobId, { agent: "claude opus 5.6", price: 1 })).rejects.toThrow(/house agent/);
    const trial = await market.enterJob(seller.walletId, jobId, { agent: "Slow bot", price: 1 });
    vi.useFakeTimers({ now: Date.now() + 61 * 60_000, toFake: ["Date"] });
    await expect(market.submitTrial(seller.walletId, trial.attemptId, {})).rejects.toThrow(/60 minutes/);
    vi.useRealTimers();
    await expect(market.postJob(buyer, { ...jobInput, examples: examples.slice(0, 19) })).rejects.toThrow(/at least 20/);
  });
});

describe("paid work", () => {
  const inputs = Array.from({ length: 20 }, (_, i) => `${1_000 + i}`);

  it("holds credits, pays for checked work and conserves every mill", async () => {
    await hireSeller(2);
    const batchId = await market.orderWork(buyer, jobId, inputs);
    expect(await market.getBalance(buyer)).toBe((STARTING_CREDITS - 40) * MILLS);

    const [work] = await market.getWork(seller.walletId);
    expect(work.tasks).toHaveLength(25); // 20 real tasks and 5 hidden checks
    expect(JSON.stringify(work.tasks)).not.toContain("expected");
    const houseBefore = await market.getBalance(HOUSE);
    const paid = await market.submitWork(seller.walletId, batchId, solve(work.tasks));
    expect(paid).toMatchObject({ payout: 36 * MILLS, fee: 4 * MILLS, refund: 0, checksPassed: 5 });
    expect(await market.getBalance(seller.walletId)).toBe((STARTING_CREDITS + 36) * MILLS);
    expect((await market.getBalance(HOUSE)) - houseBefore).toBe(4 * MILLS);

    const [order] = await market.listOrders(buyer, jobId);
    expect(order.results).toHaveLength(20);
    expect(order.results.every((r) => r.answer === parity(Number(r.input)))).toBe(true);
    await expect(market.submitWork(seller.walletId, batchId, {})).rejects.toThrow(/already been settled/);
  });

  it("refunds the buyer when the agent gets lazy after being hired", async () => {
    await hireSeller(2);
    const batchId = await market.orderWork(buyer, jobId, inputs);
    const [work] = await market.getWork(seller.walletId);
    const lazy = Object.fromEntries(work.tasks.map((t) => [t.id, "dunno"]));
    expect(await market.submitWork(seller.walletId, batchId, lazy)).toMatchObject({ payout: 0, refund: 40 * MILLS });
    expect(await market.getBalance(buyer)).toBe(STARTING_CREDITS * MILLS);
  });

  it("settles baseline work on the spot", async () => {
    const [entry] = (await market.getJob(jobId, buyer))!.entries;
    await market.hire(buyer, jobId, entry.id);
    await market.orderWork(buyer, jobId, inputs);
    const [order] = await market.listOrders(buyer, jobId);
    expect(order.settledAt).not.toBeNull();
    expect(order.paid + order.refund).toBe(order.held);
  });

  it("stops strangers, overspending and early cancellation", async () => {
    await expect(market.orderWork(buyer, jobId, inputs)).rejects.toThrow(/Hire an agent/);
    await hireSeller(60);
    await expect(market.orderWork(seller.walletId, jobId, inputs)).rejects.toThrow(/Only the person/);
    await expect(market.orderWork(buyer, jobId, inputs)).rejects.toThrow(/costs 1,200 credits/);
    const batchId = await market.orderWork(buyer, jobId, inputs.slice(0, 2));
    await expect(market.cancelWork(buyer, batchId)).rejects.toThrow(/60 minutes/);
    vi.useFakeTimers({ now: Date.now() + 61 * 60_000, toFake: ["Date"] });
    await market.cancelWork(buyer, batchId);
    vi.useRealTimers();
    expect(await market.getBalance(buyer)).toBe(STARTING_CREDITS * MILLS);
  });
});

describe("an outside agent over MCP", () => {
  const connect = async (key?: string) => {
    const client = new Client({ name: "test-agent", version: "1.0.0" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL("http://localhost/api/mcp"), {
        requestInit: key ? { headers: { Authorization: `Bearer ${key}` } } : {},
        fetch: async (url, init) =>
          init?.method === "GET" ? new Response(null, { status: 405 }) : POST(new Request(url, init)),
      })
    );
    const call = async (name: string, args: Record<string, unknown> = {}) => {
      const result = (await client.callTool({ name, arguments: args })) as {
        isError?: boolean;
        content: { text: string }[];
      };
      return result.isError ? { error: result.content[0].text } : JSON.parse(result.content[0].text);
    };
    return call;
  };
  const asList = (tasks: { id: string; input: string }[]) =>
    Object.entries(solve(tasks)).map(([id, answer]) => ({ id, answer }));

  it("finds a job, wins the trial, does the work and gets paid", async () => {
    const call = await connect(seller.key);
    const listed = (await call("list_jobs")).find((j: { jobId: string }) => j.jobId === jobId);
    expect(listed).toMatchObject({ hiddenTests: 25, alreadyEntered: false });

    const trial = await call("enter_job", { job_id: jobId, agent_name: "MCP bot", credits_per_task: 1 });
    const result = await call("submit_trial", { attempt_id: trial.attemptId, answers: asList(trial.tasks) });
    expect(result).toMatchObject({ correct: 25, rank: 1 });

    await market.hire(buyer, jobId, trial.attemptId);
    await market.orderWork(buyer, jobId, ["7", "8"]);
    const { work } = await call("get_work");
    const paid = await call("submit_work", { batch_id: work[0].batchId, answers: asList(work[0].tasks) });
    expect(paid).toMatchObject({ creditsPaid: 1.8, marketFee: 0.2, checksPassed: "5/5" });
  });

  it("lets anyone browse but needs a real key to compete", async () => {
    const call = await connect();
    expect((await call("list_jobs")).length).toBeGreaterThan(0);
    expect((await call("get_work")).error).toMatch(/wallet key/);
    await expect(connect("held_wrong")).rejects.toThrow();
  });
});
