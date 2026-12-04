import { ArrowUpRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  CREDEX_DISCOUNT_HIGH,
  CREDEX_DISCOUNT_LOW,
  CREDEX_MIN_MONTHLY_SPEND,
  credexQuoteUrl,
  estimateCredexCredits,
} from "@/lib/credex-credits";
import { cn } from "@/lib/utils";

interface CredexCreditsCardProps {
  auditId: string;
  totalMonthlySpend: number;
  totalMonthlySavings: number;
  isHighSavings: boolean;
}

const usd = (n: number) => `$${n.toLocaleString("en-US")}`;

export default function CredexCreditsCard({
  auditId,
  totalMonthlySpend,
  totalMonthlySavings,
  isHighSavings,
}: CredexCreditsCardProps) {
  const est = estimateCredexCredits(totalMonthlySpend, totalMonthlySavings);
  const pctLow = Math.round(CREDEX_DISCOUNT_LOW * 100);
  const pctHigh = Math.round(CREDEX_DISCOUNT_HIGH * 100);

  const steps = [
    { label: "Today", value: usd(est.currentMonthlySpend), note: "reported spend" },
    {
      label: "After SpendSense fixes",
      value: usd(est.optimizedMonthlySpend),
      note: `−${usd(est.currentMonthlySpend - est.optimizedMonthlySpend)}/mo`,
    },
    {
      label: "With Credex credits",
      value: est.eligible
        ? `${usd(est.finalMonthlySpendLow)}–${usd(est.finalMonthlySpendHigh)}`
        : "—",
      note: est.eligible
        ? `−${usd(est.creditsSavingsLow)}–${usd(est.creditsSavingsHigh)}/mo`
        : "not needed yet",
    },
  ];

  return (
    <section
      aria-labelledby="credex-credits-heading"
      data-testid="credex-credits-card"
      className={cn(
        "rounded-lg border p-6 sm:p-8",
        isHighSavings ? "border-accent/30 bg-accent/5" : "border-border bg-card"
      )}
    >
      <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
        Credex credits · step 2
      </p>
      <h2
        id="credex-credits-heading"
        className="font-display mt-2 text-lg font-bold tracking-tight sm:text-xl"
      >
        Fix the plan, then pay less for what you keep
      </h2>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
        SpendSense removes waste. Credex then sources the remaining capacity as
        discounted credits from companies that over-committed.
      </p>

      <ol className="mt-6 grid gap-3 sm:grid-cols-3">
        {steps.map((s, i) => (
          <li
            key={s.label}
            className="rounded-md border border-border bg-background/60 p-4"
          >
            <p className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
              {i + 1}. {s.label}
            </p>
            <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
              {s.value}
              {s.value !== "—" && (
                <span className="text-xs font-normal text-muted-foreground">/mo</span>
              )}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">{s.note}</p>
          </li>
        ))}
      </ol>

      {est.eligible ? (
        <p className="mt-5 text-sm">
          Combined potential:{" "}
          <span className="font-mono font-semibold text-savings">
            {usd(est.totalAnnualSavingsLow)}–{usd(est.totalAnnualSavingsHigh)}/year
          </span>
        </p>
      ) : (
        <p className="mt-5 text-sm text-muted-foreground">
          Under {usd(CREDEX_MIN_MONTHLY_SPEND)}/mo after fixes, a credits quote
          usually isn&apos;t worth your time. We&apos;ll say so honestly.
        </p>
      )}

      <p className="mt-2 text-xs text-muted-foreground">
        Illustrative {pctLow}–{pctHigh}% band on post-fix spend. Credex quotes
        per stack; actual discounts vary by vendor and volume.
      </p>

      {est.eligible && (
        <a
          href={credexQuoteUrl(auditId, isHighSavings ? "high_savings" : "credits_estimate")}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            buttonVariants({ variant: isHighSavings ? "default" : "outline" }),
            "mt-5 inline-flex gap-2"
          )}
        >
          Get a Credex credits quote
          <ArrowUpRight className="h-4 w-4" />
        </a>
      )}
    </section>
  );
}
