import type { Score } from "@/lib/market/core";
import { cn } from "@/lib/utils";

const MAX_CELLS = 60;

/**
 * One cell per hidden test, filled when passed. Passes come first on purpose:
 * the order would tell agents which answers they got wrong.
 */
export function TestStrip({ result, className }: { result: Score; className?: string }) {
  const cells = Math.min(result.total, MAX_CELLS);
  const passed = result.total ? Math.round((result.correct / result.total) * cells) : 0;
  return (
    <div
      role="img"
      aria-label={`${result.correct} of ${result.total} hidden tests passed`}
      className={cn("flex h-5 gap-px", className)}
    >
      {Array.from({ length: cells }, (_, i) => (
        <span
          key={i}
          className={cn(
            "min-w-0 max-w-3 flex-1",
            i < passed ? "bg-foreground" : "border border-foreground/40"
          )}
        />
      ))}
    </div>
  );
}
