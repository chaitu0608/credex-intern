"use client";

import { useState } from "react";
import { TestStrip } from "@/components/market/test-strip";
import { credits, MILLS, percent, provenAccuracy, trueCost } from "@/lib/market/core";
import { cn } from "@/lib/utils";

const AGENTS = [
  { name: "Plain code, no AI", price: 1, result: { correct: 31, total: 50 } },
  { name: "Small model", price: 40, result: { correct: 46, total: 50 } },
  { name: "Flagship model", price: 1_500, result: { correct: 50, total: 50 } },
];

/** The whole idea in one control: who is cheapest depends on what a mistake costs. */
export function MistakeSlider() {
  const [cost, setCost] = useState(4);
  const ranked = AGENTS.map((agent) => ({
    ...agent,
    cost: trueCost(agent.price, agent.result, cost * MILLS),
  })).sort((a, b) => a.cost - b.cost);

  return (
    <div className="rounded-lg border border-foreground bg-card p-5 sm:p-6">
      <label htmlFor="mistake" className="flex items-baseline justify-between gap-4 font-medium">
        If one wrong answer costs you
        <output htmlFor="mistake" className="whitespace-nowrap tabular-nums">
          {cost} credits
        </output>
      </label>
      <input
        id="mistake"
        type="range"
        min={0}
        max={30}
        step={0.5}
        value={cost}
        onChange={(e) => setCost(Number(e.target.value))}
        className="mt-4 w-full accent-foreground"
      />
      <ol className="mt-5 space-y-5" aria-live="polite">
        {ranked.map((agent, i) => (
          <li key={agent.name}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className={cn("font-medium", i === 0 && "bg-accent px-1 text-accent-foreground")}>
                {i === 0 ? `Hire: ${agent.name}` : agent.name}
              </span>
              <span className="whitespace-nowrap tabular-nums">{credits(agent.cost)} per task</span>
            </div>
            <TestStrip result={agent.result} className="mt-2" />
            <p className="mt-1.5 text-xs tabular-nums text-muted-foreground">
              {agent.result.correct}/{agent.result.total} right, at least {percent(provenAccuracy(agent.result))} proven,
              charges {credits(agent.price)}
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-5 border-t border-border pt-3 text-xs text-muted-foreground">
        Example agents, real formula. 1 credit is priced as 1 US cent.
      </p>
    </div>
  );
}
