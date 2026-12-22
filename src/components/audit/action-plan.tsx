"use client";

import Link from "next/link";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usd } from "@/lib/usage";
import { cn } from "@/lib/utils";

export type PlanItem = {
  id: string;
  where: string;
  title: string;
  why: string;
  savings: number;
  verdict: "do" | "test";
  /** How sure, and who says so. Absent for plain price arithmetic. */
  confidence?: string;
  prompt?: string;
  /** Where to let agents prove the change on real examples */
  trialHref?: string;
};

function CopyPrompt({ prompt }: { prompt: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <details className="mt-3 text-sm">
      <summary className="w-fit cursor-pointer text-muted-foreground hover:text-foreground">
        Prompt for your coding agent
      </summary>
      <div className="mt-2 rounded-md border border-border bg-muted/40 p-3">
        <p className="leading-relaxed text-muted-foreground">{prompt}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={async () => {
            await navigator.clipboard.writeText(prompt);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied" : "Copy prompt"}
        </Button>
      </div>
    </details>
  );
}

const GROUPS = [
  { verdict: "do", title: "Do now", note: "Low risk. Counted in your savings." },
  { verdict: "test", title: "Check first", note: "Likely, but prove it on your own work. Not counted until you tick it." },
] as const;

export function ActionPlan({ items, spend }: { items: PlanItem[]; spend: number }) {
  const [picked, setPicked] = useState(
    () => new Set(items.filter((i) => i.verdict === "do").map((i) => i.id))
  );
  const saved = items.filter((i) => picked.has(i.id)).reduce((s, i) => s + i.savings, 0);

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <section aria-labelledby="plan-heading">
      <div className="sticky top-14 z-10 -mx-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-border bg-background/95 px-4 py-3 backdrop-blur sm:top-[4.5rem]">
        <h2 id="plan-heading" className="font-display text-xl font-bold tracking-tight">
          Your plan
        </h2>
        <p className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
          With what you ticked: <span className="font-semibold text-foreground">{usd(spend)}</span> to{" "}
          <span className="font-semibold text-savings">{usd(Math.max(0, spend - saved))}</span> a month
        </p>
      </div>

      {GROUPS.map((group) => {
        const list = items
          .filter((i) => i.verdict === group.verdict)
          .sort((a, b) => b.savings - a.savings);
        if (!list.length) return null;
        return (
          <div key={group.verdict} className="mt-8">
            <h3 className="font-semibold">{group.title}</h3>
            <p className="text-sm text-muted-foreground">{group.note}</p>
            <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-card">
              {list.map((item) => (
                <li key={item.id} className="flex gap-3 p-4 sm:gap-4 sm:p-5">
                  <input
                    type="checkbox"
                    id={item.id}
                    checked={picked.has(item.id)}
                    onChange={() => toggle(item.id)}
                    className="mt-1 h-4 w-4 shrink-0 accent-foreground"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <label htmlFor={item.id} className="cursor-pointer font-medium">
                        {item.title}
                      </label>
                      <span
                        className={cn(
                          "text-sm font-semibold tabular-nums",
                          item.savings > 0 ? "text-savings" : "text-muted-foreground"
                        )}
                      >
                        {item.savings > 0 ? `${usd(item.savings)}/mo` : "Varies"}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {item.where}
                      {item.confidence && ` · ${item.confidence}`}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed">{item.why}</p>
                    {item.trialHref && (
                      <Link href={item.trialHref} className="mt-3 inline-block text-sm font-medium underline underline-offset-4">
                        Test it: let agents compete for this job
                      </Link>
                    )}
                    {item.prompt && <CopyPrompt prompt={item.prompt} />}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
