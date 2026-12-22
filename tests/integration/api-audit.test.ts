import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/audit/route";

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost/api/audit", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "127.0.0.1" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/audit (INT-001)", () => {
  it("creates an audit and returns a public share id", async () => {
    const res = await POST(
      makeRequest({
        tools: [
          { tool: "cursor", plan: "business", monthlySpend: 40, seats: 1 },
        ],
        teamSize: 1,
        useCase: "coding",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.id).toBeTruthy();
    expect(typeof json.totalMonthlySavings).toBe("number");
    expect(typeof json.isHighSavings).toBe("boolean");
  });

  it("returns 400 on invalid input", async () => {
    const res = await POST(
      makeRequest({ tools: [], teamSize: 0, useCase: "bogus" })
    );
    expect(res.status).toBe(400);
  });

  it("audits a usage export with no subscriptions, ignoring a forged plan", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json({
        data: [
          { id: "anthropic/claude-opus-4.8", name: "Claude Opus 4.8", type: "language", released: 1_780_000_000, pricing: { input: "0.000005", output: "0.000025" } },
          { id: "anthropic/claude-opus-5.6", name: "Claude Opus 5.6", type: "language", released: 1_797_000_000, pricing: { input: "0.000004", output: "0.00002" } },
        ],
      })
    );
    const res = await POST(
      makeRequest({
        tools: [],
        teamSize: 1,
        useCase: "coding",
        tokenPlan: { confirmed: 1e6 },
        usage: {
          days: 30.4,
          billing: "api",
          lines: [{ model: "claude-opus-4-8", input: 100e6, cacheRead: 0, cacheWrite: 0, output: 10e6, cost: null, workload: "" }],
        },
      })
    );
    vi.unstubAllGlobals();
    expect(res.status).toBe(200);
    expect((await res.json()).totalMonthlySavings).toBe(150);
  });

  it("returns 400 for bad usage numbers", async () => {
    const res = await POST(
      makeRequest({
        tools: [], teamSize: 1, useCase: "coding",
        usage: { days: 30, billing: "api", lines: [{ model: "x", input: -1, cacheRead: 0, cacheWrite: 0, output: 0, cost: null, workload: "" }] },
      })
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 for unknown tool", async () => {
    const res = await POST(
      makeRequest({
        tools: [{ tool: "fake-tool", plan: "pro", monthlySpend: 20, seats: 1 }],
        teamSize: 1,
        useCase: "coding",
      })
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/unknown tool/i);
  });

  it("returns 400 for invalid plan", async () => {
    const res = await POST(
      makeRequest({
        tools: [{ tool: "claude", plan: "hobby", monthlySpend: 20, seats: 1 }],
        teamSize: 1,
        useCase: "writing",
      })
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toMatch(/invalid plan/i);
  });

  it("persists audit input without website honeypot field", async () => {
    const res = await POST(
      makeRequest({
        website: "",
        tools: [
          { tool: "cursor", plan: "pro", monthlySpend: 20, seats: 1 },
        ],
        teamSize: 2,
        useCase: "writing",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    const { getAudit } = await import("@/lib/supabase");
    const audit = await getAudit(json.id as string);
    expect(audit?.input).toBeDefined();
    expect(audit!.input).not.toHaveProperty("website");
  });

  it("INT-003 returns fake id when honeypot is filled (no DB write)", async () => {
    const res = await POST(
      makeRequest({
        website: "bot@evil.com",
        tools: [
          { tool: "cursor", plan: "pro", monthlySpend: 20, seats: 1 },
        ],
        teamSize: 1,
        useCase: "coding",
      })
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.id.startsWith("fake-")).toBe(true);
  });
});
