import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auditUsage, onlyKnownDollars, probeModels, readBill, summarize } from "@/lib/agent";
import { runAudit } from "@/lib/auditEngine";
import type { Usage } from "@/lib/usage";
import type { AuditInput } from "@/types";

const { decide, generateText } = vi.hoisted(() => ({
  decide: vi.fn(),
  generateText: vi.fn(),
}));
vi.mock("ai", async (original) => ({
  ...(await original<typeof import("ai")>()),
  experimental_decide: decide,
  generateText,
}));

const price = (id: string, input: number, output: number, released: number) => ({
  id,
  name: id.split("/")[1],
  type: "language",
  released,
  pricing: { input: String(input / 1e6), output: String(output / 1e6) },
});
const models = [
  price("anthropic/claude-opus-5.6", 4, 20, 1_797_000_000),
  price("anthropic/claude-sonnet-5.6", 2, 10, 1_797_000_000),
  price("anthropic/claude-haiku-5.5", 0.1, 0.5, 1_791_000_000),
];
const usage: Usage = {
  days: 30.4,
  billing: "api",
  lines: [
    { model: "claude-opus-5-6", input: 100e6, cacheRead: 0, cacheWrite: 0, output: 10e6, cost: null, workload: "Tag tickets" },
  ],
};
const input: AuditInput = {
  teamSize: 1,
  useCase: "coding",
  tools: [{ tool: "cursor", plan: "business", monthlySpend: 40, seats: 1 }],
};

beforeEach(() => {
  vi.stubGlobal("fetch", async () => Response.json({ data: models }));
  vi.stubEnv("AI_GATEWAY_API_KEY", "test");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

const jev = (probabilities: Record<string, number>, canWait = 0.02) => ({
  answers: {
    model: { type: "choice", choice: "x", probabilities },
    canWait: { type: "boolean", probability: canWait },
    repeats: { type: "boolean", probability: 0.1 },
  },
});

describe("Jev decisions", () => {
  it("adds up the odds of every less capable option", async () => {
    // Haiku alone is 50%, but Sonnet also works whenever Haiku would: 90%.
    decide.mockResolvedValue(
      jev({ "anthropic/claude-haiku-5.5": 0.5, "anthropic/claude-sonnet-5.6": 0.4, stay: 0.1 })
    );
    const plan = await auditUsage(usage);
    const [action] = plan.lines[0].actions;
    expect(action.title).toContain("claude-sonnet-5.6");
    expect(action.probability).toBeCloseTo(0.9);
    expect(action.verdict).toBe("do");
    expect(plan.lines[0].source).toBe("jev");
    expect(plan.confirmed).toBe(300); // $600 on Opus, $300 on Sonnet
  });

  it("changes nothing when Jev says to stay", async () => {
    decide.mockResolvedValue(
      jev({ "anthropic/claude-haiku-5.5": 0.05, "anthropic/claude-sonnet-5.6": 0.15, stay: 0.8 })
    );
    expect((await auditUsage(usage)).lines[0].actions).toEqual([]);
  });

  it("falls back to rules that never say 'do now' when Jev is down", async () => {
    decide.mockRejectedValue(new Error("no credit"));
    const plan = await auditUsage(usage);
    expect(plan.lines[0].source).toBe("rules");
    expect(plan.confirmed).toBe(0);
    expect(plan.toTest).toBeGreaterThan(0);
  });

  it("does not ask Jev about a workload nobody described", async () => {
    await auditUsage({ ...usage, lines: [{ ...usage.lines[0], workload: "" }] });
    expect(decide).not.toHaveBeenCalled();
  });
});

describe("summary", () => {
  it("rejects a dollar figure that is not in the audit", async () => {
    generateText.mockResolvedValue({ text: "Save $9,999 a month today." });
    const result = await summarize(runAudit(input));
    expect(result.source).toBe("template");
    expect(result.summary).not.toContain("9,999");
  });

  it("keeps AI text whose figures all match", async () => {
    generateText.mockResolvedValue({ text: "Save $20/mo on Cursor." });
    expect((await summarize(runAudit(input))).source).toBe("ai");
  });

  it("uses the template when no model is reachable", async () => {
    generateText.mockRejectedValue(new Error("down"));
    const { summary, source } = await summarize(runAudit(input));
    expect(source).toBe("template");
    expect(summary).toMatch(/\$20/);
  });

  it("compares amounts, not formatting", () => {
    expect(onlyKnownDollars("$1,200 a month", { x: "$1200" })).toBe(true);
    expect(onlyKnownDollars("$1,300 a month", { x: "$1200" })).toBe(false);
  });
});

describe("reading a bill", () => {
  it("reads a plain list without AI", async () => {
    generateText.mockRejectedValue(new Error("down"));
    const { tools, readBy } = await readBill(
      "Cursor Business, 8 seats, $320\nChatGPT Team 5 users $125.00\nGitHub Copilot Enterprise x 3 users $117\nOffice chairs $900"
    );
    expect(readBy).toBe("rules");
    expect(tools).toEqual([
      { tool: "cursor", plan: "business", seats: 8, monthlySpend: 320 },
      { tool: "chatgpt", plan: "team", seats: 5, monthlySpend: 125 },
      { tool: "github-copilot", plan: "enterprise", seats: 3, monthlySpend: 117 },
    ]);
  });

  it("hides emails, keys and card numbers from the model", async () => {
    generateText.mockRejectedValue(new Error("down"));
    await readBill("Cursor $20 for jo@acme.com, card 4242 4242 4242 4242, sk-abcdefghijklmnop");
    const { prompt } = generateText.mock.calls[0][0];
    expect(prompt).not.toMatch(/acme|4242|abcdefgh/);
  });
});

describe("when the gateway refuses", () => {
  const refusal = new Error("To use free AI Gateway credit, add a credit card in the Vercel dashboard");
  const bill = {
    output: { tools: [{ tool: "cursor", plan: "business", seats: 8, monthlySpend: 320 }], teamSize: 8 },
  };

  it("reads the bill through the OpenAI key instead", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test");
    generateText.mockRejectedValueOnce(refusal).mockResolvedValueOnce(bill);
    const result = await readBill("Eight engineers on Cursor business, $320 last month");
    expect(result).toMatchObject({ readBy: "ai", teamSize: 8, tools: [{ seats: 8, monthlySpend: 320 }] });
    expect(generateText).toHaveBeenCalledTimes(2);
  });

  it("names what each service needs", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test");
    decide.mockRejectedValue(refusal);
    generateText.mockImplementation(async ({ model }: { model: unknown }) => {
      throw typeof model === "string" ? refusal : new Error("Incorrect API key provided");
    });
    expect(await probeModels()).toEqual({ jev: "needs a card", gateway: "needs a card", openai: "key rejected" });
  });
});
