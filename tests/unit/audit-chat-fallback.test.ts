import { describe, expect, it } from "vitest";
import { answerFromAudit } from "@/lib/audit-chat-fallback";
import { runAudit } from "@/lib/auditEngine";
import { getSampleStack } from "@/lib/sample-stacks";
import type { AuditResult } from "@/types";

function auditFor(id: string): AuditResult {
  const input = getSampleStack(id)!.input;
  return {
    ...runAudit(input),
    input,
    id: "test",
    aiSummary: "",
    summarySource: "template",
    createdAt: new Date().toISOString(),
  };
}

describe("audit-chat-fallback", () => {
  it("names the biggest saving for 'what first'", () => {
    const audit = auditFor("overspending");
    const top = [...audit.recommendations].sort((a, b) => b.savings - a.savings)[0];
    expect(answerFromAudit(audit, "What should I do first?")).toContain(top.toolName);
  });

  it("explains Credex with a credits range when eligible", () => {
    expect(answerFromAudit(auditFor("overspending"), "Why is Credex mentioned?")).toMatch(/discounted AI credits/);
  });

  it("does not invent savings for a lean stack", () => {
    expect(answerFromAudit(auditFor("lean"), "Is my stack already optimal?")).toMatch(/^Yes/);
  });
});
