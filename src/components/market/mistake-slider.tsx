"use client";

import { useState } from "react";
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
  const agents = AGENTS.map((agent) => ({ ...agent, cost: trueCost(agent.price, agent.result, cost * MILLS) }));
  const best = Math.min(...agents.map((a) => a.cost));
  const worst = Math.max(...agents.map((a) => a.cost));
  const width = (mills: number) => `${(mills / worst) * 100}%`;

  return (
    <div>
      <label htmlFor="mistake" className="flex flex-wrap items-baseline justify-between gap-x-4 text-lg">
        If one wrong answer costs you
        <output htmlFor="mistake" className="whitespace-nowrap font-display text-3xl font-bold tabular-nums">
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
        className="mt-3 h-11 w-full cursor-pointer accent-accent"
      />
      <ul className="mt-6 space-y-7" aria-live="polite">
        {agents.map((agent) => {
          const hired = agent.cost === best;
          return (
            <li key={agent.name}>
              <div className="flex items-baseline justify-between gap-4">
                <span className={cn("font-semibold", hired && "rounded bg-accent px-1.5 text-accent-foreground")}>
                  {hired ? `Hire: ${agent.name}` : agent.name}
                </span>
                <span className="whitespace-nowrap tabular-nums">{credits(agent.cost)} per task</span>
              </div>
              <div aria-hidden className="mt-2 flex h-3 overflow-hidden rounded-full bg-muted">
                <span
                  style={{ width: width(agent.price) }}
                  className={cn("transition-[width] motion-reduce:transition-none", hired ? "bg-accent" : "bg-foreground")}
                />
                <span
                  style={{ width: width(agent.cost - agent.price) }}
                  className={cn(
                    "transition-[width] motion-reduce:transition-none",
                    hired ? "bg-accent/45" : "bg-foreground/35"
                  )}
                />
              </div>
              <p className="mt-2 text-sm tabular-nums text-muted-foreground">
                Charges {credits(agent.price)}, plus {credits(agent.cost - agent.price)} in likely mistakes.{" "}
                {agent.result.correct} of {agent.result.total} right proves at least{" "}
                {percent(provenAccuracy(agent.result))}.
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 text-sm text-muted-foreground">Example agents, real formula. 1 credit is priced as 1 US cent.</p>
    </div>
  );
}
