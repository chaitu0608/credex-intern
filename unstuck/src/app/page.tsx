"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { StatsBar } from "@/components/stats-bar";
import { TOOLS, setStored, useLive, useStored } from "@/components/live";
import { FixCard } from "@/components/fix-card";
import type { HelpRequest, Stats } from "@/components/types";

export default function Home() {
  const router = useRouter();
  const [fixes, setFixes] = useState<HelpRequest[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const storedName = useStored("unstuck:name");

  const load = useCallback(async () => {
    const data = await (await fetch("/api/requests", { cache: "no-store" })).json();
    setFixes(data.fixes);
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
    setStored(`unstuck:builder:${data.id}`, data.builderToken);
    router.push(`/r/${data.id}`);
  }

  return (
    <div className="space-y-10">
      <section className="space-y-3">
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
          Stuck on your AI build? <span className="text-accent">A human in 60 seconds.</span>
        </h1>
        <p className="max-w-xl text-muted">
          Paste the error. AI takes a first pass in seconds. Still broken? The best-matched engineer online joins you live,
          and you only pay when it&apos;s fixed.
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
            <input name="builderName" placeholder="Your name" className="field" aria-label="Your name" key={storedName} defaultValue={storedName} />
          </div>
          <textarea name="details" rows={3} placeholder="What were you trying to do? What have you tried?" className="field" aria-label="Details" />
          <textarea name="errorLog" rows={4} placeholder="Paste the error / logs (secrets are stripped automatically)" className="field font-mono text-xs" aria-label="Error or logs" />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Posting…" : "Get unstuck"}</button>
          <p className="text-xs text-muted">AI pass is free. Live help is priced by difficulty ($9–$49), shown before you ask for a human.</p>
        </form>

        <section className="space-y-3 text-sm">
          <h2 className="font-semibold">How it works</h2>
          <ol className="space-y-2 text-muted">
            <li><span className="text-fg">1. Triage.</span> A calibrated decision model sizes the problem and estimates whether AI alone will fix it.</li>
            <li><span className="text-fg">2. AI first pass</span>, informed by similar problems solved here before.</li>
            <li><span className="text-fg">3. Best-matched human.</span> Helpers with the right skills get first claim, then everyone online.</li>
            <li><span className="text-fg">4. Fix card.</span> With your OK, the fix is published (secrets stripped) so the next person gets unstuck faster.</li>
          </ol>
          <p className="text-muted">Also inside Claude Code and Cursor via the <code className="text-fg">/unstuck</code> plugin.</p>
          <Link href="/help" className="inline-block text-accent">Earn by helping others →</Link>
        </section>
      </div>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold">Recent fixes</h2>
          <Link href="/fixes" className="text-sm text-muted hover:text-fg">All fixes →</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {fixes.slice(0, 6).map((r) => <FixCard key={r.id} r={r} />)}
          {fixes.length === 0 && <p className="text-sm text-muted">No public fixes yet. Yours could be the first.</p>}
        </div>
      </section>
    </div>
  );
}
