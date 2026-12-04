import { getProjectedMonthlySpend } from "@/lib/audit-metrics";

/**
 * Illustrative Credex credits discount band applied to spend that remains
 * after SpendSense fixes. Credex quotes per stack, so this is a range, not a
 * promise — it matches the conservative assumption in ECONOMICS.md (~12%).
 */
export const CREDEX_DISCOUNT_LOW = 0.1;
export const CREDEX_DISCOUNT_HIGH = 0.15;

/** Below this remaining monthly spend a credits quote is unlikely to be worth it. */
export const CREDEX_MIN_MONTHLY_SPEND = 200;

export type CredexCreditsEstimate = {
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  /** Extra monthly savings from credits, low / high end of the band */
  creditsSavingsLow: number;
  creditsSavingsHigh: number;
  /** Monthly spend after fixes + credits, best / worst case */
  finalMonthlySpendLow: number;
  finalMonthlySpendHigh: number;
  /** Total annual savings (fixes + credits), low / high */
  totalAnnualSavingsLow: number;
  totalAnnualSavingsHigh: number;
  eligible: boolean;
};

const round = (n: number) => Math.round(n);

export function estimateCredexCredits(
  currentMonthlySpend: number,
  auditMonthlySavings: number
): CredexCreditsEstimate {
  const current = Math.max(0, currentMonthlySpend);
  const optimized = getProjectedMonthlySpend(current, auditMonthlySavings);
  const eligible = optimized >= CREDEX_MIN_MONTHLY_SPEND;

  const low = eligible ? optimized * CREDEX_DISCOUNT_LOW : 0;
  const high = eligible ? optimized * CREDEX_DISCOUNT_HIGH : 0;
  const fixes = current - optimized;

  return {
    currentMonthlySpend: round(current),
    optimizedMonthlySpend: round(optimized),
    creditsSavingsLow: round(low),
    creditsSavingsHigh: round(high),
    finalMonthlySpendLow: round(optimized - high),
    finalMonthlySpendHigh: round(optimized - low),
    totalAnnualSavingsLow: round((fixes + low) * 12),
    totalAnnualSavingsHigh: round((fixes + high) * 12),
    eligible,
  };
}

export function credexQuoteUrl(auditId: string, campaign: string): string {
  const params = new URLSearchParams({
    utm_source: "spendsense",
    utm_medium: "audit",
    utm_campaign: campaign,
    audit_id: auditId,
  });
  return `https://credex.rocks?${params.toString()}`;
}
