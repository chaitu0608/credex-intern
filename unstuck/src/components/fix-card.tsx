import Link from "next/link";
import { TriageBadges } from "./triage-badges";
import type { HelpRequest } from "./types";

export function FixCard({ r }: { r: HelpRequest }) {
  const mins = r.solvedAt && r.escalatedAt ? Math.max(1, Math.round((r.solvedAt - r.escalatedAt) / 60000)) : null;
  return (
    <Link href={`/fixes/${r.id}`} className="block space-y-2 rounded-lg border border-line p-4 hover:bg-panel">
      <p className="text-xs text-muted">
        {r.tool} · solved by {r.solvedBy === "ai" ? "AI" : r.helperName}
        {mins ? ` in ${mins} min` : ""}
      </p>
      <p className="text-sm font-medium">{r.title}</p>
      <TriageBadges t={r.triage} compact />
      <p className="line-clamp-2 text-xs text-muted">{r.resolution}</p>
    </Link>
  );
}
