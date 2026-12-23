"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** From our own trial. The bug is real: it passes every visible test. */
const CODE = `def free_slots(busy, day_start, day_end, minutes):
    out, at = [], day_start
    for s, e in sorted(busy):
        s, e = max(s, day_start), min(e, day_end)
        if e <= s: continue
        if s > at and s - at >= minutes:
            out.append((at, s))
        at = e
    if day_end > at and day_end - at >= minutes:
        out.append((at, day_end))
    return out`.split("\n");
const BUG = CODE.findIndex((line) => line.trim() === "at = e");

const HOURS = [9, 11, 13, 15, 17];
const at = (hour: number) => `${((hour - 9) / 8) * 100}%`;
const ROWS = [
  { label: "Meetings", bars: [[10, 15], [10.5, 11]], tone: "bg-[#12120f]" },
  { label: "Said to be free", bars: [[9, 10], [11, 17]], tone: "bg-[#c8261e]" },
  { label: "Really free", bars: [[9, 10], [15, 17]], tone: "bg-[#ffdf1f]" },
];

export function MergeOrNot() {
  const [merged, setMerged] = useState<boolean | null>(null);
  const done = merged !== null;
  return (
    <div className="paper min-w-0 border-2 border-foreground p-5 sm:p-7">
      <p className="leading-relaxed">
        <strong>The request:</strong> find the free gaps in a day. Meetings come in any order, possibly overlapping.
      </p>
      <pre
        tabIndex={0}
        aria-label="The agent's code"
        className="mt-4 overflow-x-auto bg-[#f4f3ee] py-3 text-[13px] leading-6"
      >
        {CODE.map((line, i) => (
          <code key={i} className={cn("block w-max min-w-full px-4", done && i === BUG && "bg-[#ffdf1f] font-bold")}>
            {line}
          </code>
        ))}
      </pre>
      <p className="mt-4 font-semibold">4 of 4 tests pass. Would you merge it?</p>
      <div className="mt-3 flex gap-3">
        {[true, false].map((choice) => (
          <Button
            key={String(choice)}
            onClick={() => setMerged(choice)}
            disabled={done}
            className={cn("band-ink h-11 px-5 text-base hover:opacity-85", merged === choice ? "disabled:opacity-100" : "disabled:opacity-30")}
          >
            {choice ? "Merge it" : "Not yet"}
          </Button>
        ))}
      </div>
      <div aria-live="polite">
        {done && (
          <div className="mt-6 border-t-2 border-current pt-5">
            <p className="text-lg font-bold">
              {merged ? "You just double-booked someone." : "Good call."} Hidden tests: 11 of 12 passed.
            </p>
            <p className="mt-1 leading-relaxed">
              A short meeting inside a long one makes the rest of the long one look free. The highlighted line forgets
              the later end time.
            </p>
            <div className="mt-5 space-y-2 text-sm">
              {ROWS.map((row) => (
                <div key={row.label} className="grid grid-cols-[7.5rem_1fr] items-center gap-3">
                  <span>{row.label}</span>
                  <span aria-hidden className="relative h-6 bg-[#f4f3ee]">
                    {row.bars.map(([from, to]) => (
                      <span
                        key={from}
                        style={{ left: at(from), width: `${((to - from) / 8) * 100}%` }}
                        className={cn("absolute inset-y-0 border border-white", row.tone)}
                      />
                    ))}
                  </span>
                </div>
              ))}
              <div aria-hidden className="grid grid-cols-[7.5rem_1fr] gap-3">
                <span />
                <span className="flex justify-between tabular-nums">
                  {HOURS.map((hour) => (
                    <span key={hour}>{hour}<span className="max-sm:hidden">:00</span></span>
                  ))}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
