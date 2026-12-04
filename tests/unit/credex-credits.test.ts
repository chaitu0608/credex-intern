import { describe, expect, it } from "vitest";
import {
  CREDEX_MIN_MONTHLY_SPEND,
  credexQuoteUrl,
  estimateCredexCredits,
} from "@/lib/credex-credits";

describe("credex-credits", () => {
  it("applies the discount band to post-fix spend, not original spend", () => {
    const est = estimateCredexCredits(1000, 400);
    expect(est.optimizedMonthlySpend).toBe(600);
    expect(est.creditsSavingsLow).toBe(60);
    expect(est.creditsSavingsHigh).toBe(90);
    expect(est.finalMonthlySpendLow).toBe(510);
    expect(est.finalMonthlySpendHigh).toBe(540);
    expect(est.eligible).toBe(true);
  });

  it("combines fix savings and credit savings annually", () => {
    const est = estimateCredexCredits(1000, 400);
    expect(est.totalAnnualSavingsLow).toBe((400 + 60) * 12);
    expect(est.totalAnnualSavingsHigh).toBe((400 + 90) * 12);
  });

  it("is not eligible below the minimum post-fix spend", () => {
    const est = estimateCredexCredits(CREDEX_MIN_MONTHLY_SPEND - 1, 0);
    expect(est.eligible).toBe(false);
    expect(est.creditsSavingsHigh).toBe(0);
  });

  it("never goes negative when savings exceed spend", () => {
    const est = estimateCredexCredits(100, 500);
    expect(est.optimizedMonthlySpend).toBe(0);
    expect(est.finalMonthlySpendLow).toBe(0);
  });

  it("builds a tracked quote URL", () => {
    const url = new URL(credexQuoteUrl("abc123", "high_savings"));
    expect(url.hostname).toBe("credex.rocks");
    expect(url.searchParams.get("utm_source")).toBe("spendsense");
    expect(url.searchParams.get("audit_id")).toBe("abc123");
  });
});
