import type { Stats } from "./types";

export function StatsBar({ stats }: { stats: Stats | null }) {
  const items = [
    { label: "helpers online", value: stats?.helpersOnline ?? "–", live: true },
    { label: "waiting now", value: stats?.waiting ?? "–" },
    { label: "live rooms", value: stats?.live ?? "–" },
    { label: "solved today", value: stats?.solvedToday ?? "–" },
    {
      label: "median time to a human",
      value: stats?.medianClaimSeconds == null ? "–" : `${stats.medianClaimSeconds}s`,
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-5">
      {items.map((i) => (
        <div key={i.label} className="bg-panel px-4 py-3">
          <dt className="flex items-center gap-1.5 text-xs text-muted">
            {i.live && <span className="pulse-dot" aria-hidden />}
            {i.label}
          </dt>
          <dd className="mt-1 font-mono text-xl tabular-nums">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}
