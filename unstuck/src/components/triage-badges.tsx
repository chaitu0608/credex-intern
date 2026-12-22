import { CATEGORY_LABEL, pct } from "./live";
import type { Triage } from "./types";

export function TriageBadges({ t, compact = false }: { t: Triage | null; compact?: boolean }) {
  if (!t) return <span className="text-xs text-muted">Triaging…</span>;
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-xs">
      <span className="rounded bg-white/5 px-1.5 py-0.5">{CATEGORY_LABEL[t.category] ?? t.category}</span>
      <span className="rounded bg-white/5 px-1.5 py-0.5 capitalize">{t.level}</span>
      <span className="rounded bg-white/5 px-1.5 py-0.5">${t.priceUsd}</span>
      {!compact && (
        <span className="text-muted" title={`Decided by ${t.source === "jev" ? "Jev (calibrated)" : "rules"}`}>
          AI alone likely fixes: {pct(t.aiLikelySolves)}
        </span>
      )}
    </span>
  );
}
