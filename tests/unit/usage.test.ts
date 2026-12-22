import { describe, expect, it } from "vitest";
import {
  cheaperModels,
  findModel,
  judgeByRules,
  parseUsage,
  planUsage,
  toCatalog,
  type Judgement,
  type Usage,
  type UsageLine,
} from "@/lib/usage";

const model = (id: string, input: number, output: number, released: number, batch = false) => {
  const pricing = (k: number) => ({
    input: String((input * k) / 1e6),
    output: String((output * k) / 1e6),
    input_cache_read: String((input * k * 0.1) / 1e6),
  });
  const base = { id, name: id.split("/")[1], type: "language", released, pricing: pricing(1) };
  return batch ? [base, { ...base, id: `${id}-batch`, pricing: pricing(0.5) }] : [base];
};
const catalog = toCatalog([
  ...model("anthropic/claude-opus-4.8", 5, 25, 1_780_000_000, true),
  ...model("anthropic/claude-opus-5.6", 4, 20, 1_797_000_000, true),
  ...model("anthropic/claude-sonnet-4.6", 3, 15, 1_771_000_000),
  ...model("anthropic/claude-sonnet-5.6", 2, 10, 1_797_000_000),
  ...model("anthropic/claude-haiku-5.5", 0.1, 0.5, 1_791_000_000, true),
  ...model("openai/gpt-6.2-sol", 2, 10, 1_794_000_000),
]);

const line = (over: Partial<UsageLine> = {}): UsageLine => ({
  model: "claude-opus-4-8", input: 100e6, cacheRead: 0, cacheWrite: 0, output: 10e6,
  cost: null, workload: "Tag tickets", ...over,
});
const usage = (over: Partial<Usage> = {}): Usage => ({
  days: 30.4, billing: "api", lines: [line()], ...over,
});
const sure = (p: number, canWait = 0, repeats = 0): Judgement => ({
  adequate: Object.fromEntries(catalog.map((m) => [m.id, p])), canWait, repeats, source: "jev",
});

describe("parseUsage", () => {
  it("reads ccusage JSON without counting the totals twice", () => {
    const parsed = parseUsage(JSON.stringify({
      daily: [
        { period: "2026-12-01", inputTokens: 999, totalCost: 9, modelBreakdowns: [
          { modelName: "claude-opus-5-6", inputTokens: 10, outputTokens: 20, cacheCreationTokens: 30, cacheCreation1hTokens: 30, cacheReadTokens: 40, cost: 1.5 },
        ] },
        { period: "2026-12-10", modelBreakdowns: [
          { modelName: "claude-opus-5-6", inputTokens: 1, outputTokens: 2, cacheCreationTokens: 3, cacheReadTokens: 4, cost: 0.5 },
        ] },
      ],
      totals: { inputTokens: 11 },
    }));
    expect(parsed?.lines).toEqual([
      { model: "claude-opus-5-6", input: 11, output: 22, cacheWrite: 33, cacheRead: 44, cost: 2, workload: "" },
    ]);
    expect(parsed?.days).toBeGreaterThanOrEqual(9);
    expect(parsed?.days).toBeLessThanOrEqual(10);
  });

  it("reads the Anthropic usage report", () => {
    const parsed = parseUsage(JSON.stringify({ data: [{
      starting_at: "2026-11-01T00:00:00Z", ending_at: "2026-12-01T00:00:00Z",
      results: [{ model: "claude-sonnet-5-6", uncached_input_tokens: 100, cache_read_input_tokens: 50,
        cache_creation: { ephemeral_1h_input_tokens: 5, ephemeral_5m_input_tokens: 7 }, output_tokens: 9 }],
    }] }));
    expect(parsed?.lines[0]).toMatchObject({ input: 100, cacheRead: 50, cacheWrite: 12, output: 9 });
  });

  it("takes OpenAI cached tokens out of the input total", () => {
    const parsed = parseUsage("start_time,model,num_model_requests,input_tokens,output_tokens,input_cached_tokens\n1764547200,gpt-5.5,3,1000,50,400");
    expect(parsed?.lines[0]).toMatchObject({ input: 600, cacheRead: 400, output: 50 });
  });

  it("reads quoted CSV with cache columns named in words", () => {
    const parsed = parseUsage('Date,Model,Input (w/ Cache Write),Input (w/o Cache Write),Cache Read,Output Tokens,Total Tokens,Cost\r\n"Dec 1, 2026",claude-4.6-sonnet,"1,000",200,300,40,1540,$0.12\r\n"Dec 2, 2026",claude-4.6-sonnet,0,100,0,10,110,Included\r\n');
    expect(parsed?.lines[0]).toMatchObject({ cacheWrite: 1000, input: 300, cacheRead: 300, output: 50, cost: null });
  });

  it("returns null for an invoice or broken JSON", () => {
    expect(parseUsage("Cursor Business, 8 seats, $320\nTotal, 8, $320")).toBeNull();
    expect(parseUsage("{nope")).toBeNull();
  });
});

describe("prices", () => {
  it("matches the names vendors and editors use", () => {
    for (const name of ["claude-opus-4-8", "claude-opus-4-8-20260520", "claude-4.8-opus-thinking", "us.anthropic.claude-opus-4-8", "anthropic/claude-opus-4.8"]) {
      expect(findModel(catalog, name)?.id, name).toBe("anthropic/claude-opus-4.8");
    }
    expect(findModel(catalog, "claude-opus-4-9")).toBeUndefined();
  });

  it("only offers newer or cheaper models from the same vendor", () => {
    expect(cheaperModels(line(), catalog).map((m) => m.name)).toEqual([
      "claude-haiku-5.5", "claude-sonnet-5.6", "claude-opus-5.6",
    ]);
  });
});

describe("planUsage", () => {
  it("works out a switch plus batch exactly", () => {
    // Opus 4.8: $500 in + $250 out. Haiku 5.5: $10 + $5. Batch halves that.
    const plan = planUsage(usage(), catalog, [sure(0.95, 0.95)]);
    expect(plan.monthlyCost).toBe(750);
    expect(plan.lines[0].actions.map((a) => a.savings)).toEqual([735, 7.5]);
    expect(plan.confirmed).toBe(742.5);
  });

  it("never counts caching, and never saves more than the bill", () => {
    for (const cost of [null, 0, 3, 100, 750, 5000]) {
      for (const p of [0, 0.5, 0.7, 1]) {
        const plan = planUsage(usage({ lines: [line({ cost })] }), catalog, [sure(p, p, p)]);
        expect(plan.confirmed + plan.toTest).toBeLessThanOrEqual(plan.monthlyCost + 0.01);
        expect(plan.lines[0].actions.find((a) => a.kind === "cache")?.savings ?? 0).toBe(0);
      }
    }
  });

  it("scales to a month from the days covered", () => {
    expect(planUsage(usage({ days: 7.6 }), catalog, [sure(0)]).monthlyCost).toBe(3000);
  });

  it("suggests the newer model in the same tier even with no description", () => {
    const l = line({ workload: "" });
    const plan = planUsage(usage({ lines: [l] }), catalog, [judgeByRules(l, cheaperModels(l, catalog))]);
    expect(plan.lines[0].actions[0]).toMatchObject({ title: expect.stringContaining("claude-opus-5.6"), verdict: "do", savings: 150 });
  });

  it("makes no claim about a model it cannot price", () => {
    const plan = planUsage(usage({ lines: [line({ model: "mystery-1", cost: 90 })] }), catalog, [sure(1, 1, 1)]);
    expect(plan.lines[0]).toMatchObject({ priced: false, monthlyCost: 90, actions: [] });
  });

  it("compares a flat plan with the same usage at API prices", () => {
    const flat = (planCost: number) =>
      planUsage(usage({ billing: "subscription", planCost }), catalog, [sure(1, 1, 1)]);
    expect(flat(100).subscription).toEqual({ apiValue: 750, planCost: 100, savings: 0 });
    expect(flat(1000).subscription?.savings).toBe(250);
    expect(flat(100).lines[0].actions).toEqual([]);
  });
});
