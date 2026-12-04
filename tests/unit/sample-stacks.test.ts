import { describe, expect, it } from "vitest";
import { runAudit } from "@/lib/auditEngine";
import { getSampleStack, SAMPLE_STACKS } from "@/lib/sample-stacks";
import { validateAuditInput } from "@/lib/validation";

describe("sample-stacks", () => {
  it("every sample passes form validation", () => {
    for (const s of SAMPLE_STACKS) {
      expect(validateAuditInput(s.input).ok).toBe(true);
    }
  });

  it("overspending sample crosses the Credex high-savings threshold", () => {
    const result = runAudit(getSampleStack("overspending")!.input);
    expect(result.isHighSavings).toBe(true);
  });

  it("lean sample returns an honest $0", () => {
    const result = runAudit(getSampleStack("lean")!.input);
    expect(result.totalMonthlySavings).toBe(0);
  });
});
