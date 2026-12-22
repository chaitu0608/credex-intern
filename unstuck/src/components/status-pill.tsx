import type { Status } from "./types";

const MAP: Record<Status, { label: string; cls: string }> = {
  ai: { label: "AI looking", cls: "bg-sky-500/15 text-sky-300" },
  waiting: { label: "Waiting for a human", cls: "bg-amber-500/15 text-amber-300" },
  live: { label: "Live", cls: "bg-accent/15 text-accent" },
  solved: { label: "Solved", cls: "bg-white/10 text-muted" },
  hidden: { label: "Hidden", cls: "bg-red-500/15 text-red-300" },
};

export function StatusPill({ status }: { status: Status }) {
  const s = MAP[status];
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.cls}`}>{s.label}</span>;
}
