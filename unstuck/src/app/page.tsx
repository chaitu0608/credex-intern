"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { StatsBar } from "@/components/stats-bar";
import { StatusPill } from "@/components/status-pill";
import { TOOLS, setStored, timeAgo, useLive, useStored } from "@/components/live";
import type { HelpRequest, Stats } from "@/components/types";

export default function Home() {
  const router = useRouter();
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const storedName = useStored("unstuck:name");

  const load = useCallback(async () => {
    const res = await fetch("/api/requests", { cache: "no-store" });
    const data = await res.json();
    setRequests(data.requests);
    setStats(data.stats);
  }, []);
  useLive(() => load());

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setStored("unstuck:name", String(form.builderName || ""));
    const res = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Something went wrong");
      setBusy(false);
      return;
    }
    localStorage.setItem(`unstuck:builder:${data.id}`, data.builderToken);
    router.push(`/r/${data.id}`);
  }

  const fixes = requests.filter((r) => r.status === "solved").slice(0, 6);

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
          Stuck on your AI build? <span className="text-accent">A human in 60 seconds.</span>
        </h1>
        <p className="max-w-xl text-muted">
          Paste the error. AI takes a first pass in seconds. Still broken? A real engineer joins you live and you only
          pay when it&apos;s fixed.
        </p>
      </section>

      <StatsBar stats={stats} />

      <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <form onSubmit={submit} className="space-y-3 rounded-xl border border-line bg-panel p-5">
          <h2 className="font-semibold">What&apos;s broken?</h2>
          <input name="title" required minLength={8} placeholder="e.g. Supabase insert fails with RLS error after signup" className="field" aria-label="Problem summary" />
          <div className="grid grid-cols-2 gap-3">
            <select name="tool" className="field" aria-label="Tool" defaultValue="Claude Code">
              {TOOLS.map((t) => <option key={t}>{t}</option>)}
            </select>
            <input name="builderName" placeholder="Your name" className="field" aria-label="Your name"
              key={storedName} defaultValue={storedName} />
          </div>
          <textarea name="details" rows={3} placeholder="What were you trying to do? What have you tried?" className="field" aria-label="Details" />
          <textarea name="errorLog" rows={4} placeholder="Paste the error / logs" className="field font-mono text-xs" aria-label="Error or logs" />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>
            {busy ? "Posting…" : "Get unstuck"}
          </button>
          <p className="text-xs text-muted">AI pass is free. Live help: $15 per fix under 15 min (payments coming soon).</p>
        </form>

        <section className="space-y-3">
          <h2 className="font-semibold">Live right now</h2>
          <ul className="space-y-2">
            {requests.filter((r) => r.status !== "solved").slice(0, 6).map((r) => (
              <li key={r.id}>
                <Link href={`/r/${r.id}`} className="block rounded-lg border border-line p-3 hover:bg-panel">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm">{r.title}</span>
                    <StatusPill status={r.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted">{r.tool} · {timeAgo(r.createdAt)}</p>
                </Link>
              </li>
            ))}
            {!requests.some((r) => r.status !== "solved") && (
              <li className="rounded-lg border border-dashed border-line p-4 text-sm text-muted">
                Nobody&apos;s stuck right now. <Link href="/help" className="text-accent">Go online as a helper →</Link>
              </li>
            )}
          </ul>
        </section>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold">Recent fixes</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {fixes.map((r) => (
            <Link key={r.id} href={`/r/${r.id}`} className="rounded-lg border border-line p-4 hover:bg-panel">
              <p className="text-xs text-muted">
                {r.tool} · solved by {r.solvedBy === "ai" ? "AI" : r.helperName}
                {r.solvedAt && r.escalatedAt ? ` in ${Math.max(1, Math.round((r.solvedAt - r.escalatedAt) / 60000))} min` : ""}
                {r.example ? " · example" : ""}
              </p>
              <p className="mt-1 text-sm font-medium">{r.title}</p>
              <p className="mt-2 line-clamp-2 text-xs text-muted">{r.resolution}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
