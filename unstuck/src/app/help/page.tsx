"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { StatsBar } from "@/components/stats-bar";
import { StatusPill } from "@/components/status-pill";
import { setStored, timeAgo, useLive, useStored } from "@/components/live";
import type { HelpRequest, Stats } from "@/components/types";

export default function HelperConsole() {
  const storedName = useStored("unstuck:helperName");
  const [draft, setDraft] = useState<string | null>(null);
  const name = draft ?? storedName;
  const [online, setOnline] = useState<string | undefined>();
  const [requests, setRequests] = useState<HelpRequest[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const load = useCallback(async () => {
    const data = await (await fetch("/api/requests", { cache: "no-store" })).json();
    setRequests((prev) => {
      const prevWaiting = new Set(prev.filter((r) => r.status === "waiting").map((r) => r.id));
      const fresh = (data.requests as HelpRequest[]).find((r) => r.status === "waiting" && !prevWaiting.has(r.id));
      if (fresh && prev.length) setFlash(fresh.id);
      return data.requests;
    });
    setStats(data.stats);
  }, []);
  useLive(() => load(), online);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 4000);
    return () => clearTimeout(t);
  }, [flash]);

  function toggle(e: React.FormEvent) {
    e.preventDefault();
    if (online) return setOnline(undefined);
    if (!name.trim()) return;
    setStored("unstuck:helperName", name.trim());
    setOnline(name.trim());
  }

  const waiting = requests.filter((r) => r.status === "waiting");
  const mine = requests.filter((r) => r.helperName === online && r.status === "live");

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Help others, get paid per fix</h1>
        <p className="max-w-xl text-muted">Go online and new requests appear here instantly. First to claim joins the room live. You keep 80% of every $15 fix.</p>
      </section>

      <StatsBar stats={stats} />

      <form onSubmit={toggle} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-panel p-4">
        <input className="field max-w-xs" placeholder="Your helper name" value={name} onChange={(e) => setDraft(e.target.value)} disabled={!!online} aria-label="Helper name" />
        <button className={online ? "btn btn-ghost" : "btn btn-primary"}>{online ? "Go offline" : "Go online"}</button>
        {online && <span className="flex items-center gap-2 text-sm text-accent"><span className="pulse-dot" />You&apos;re online as {online}</span>}
      </form>

      {mine.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Your live rooms</h2>
          {mine.map((r) => (
            <Link key={r.id} href={`/r/${r.id}`} className="block rounded-lg border border-accent/40 p-3 hover:bg-panel">{r.title}</Link>
          ))}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="font-semibold">Queue ({waiting.length})</h2>
        {!online && <p className="text-sm text-muted">Go online to be counted as available.</p>}
        <ul className="space-y-2">
          {waiting.map((r) => (
            <li key={r.id}>
              <Link href={`/r/${r.id}`}
                className={`block rounded-lg border p-3 transition-colors hover:bg-panel ${flash === r.id ? "border-amber-400 bg-amber-400/10" : "border-line"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{r.title}</span>
                  <StatusPill status={r.status} />
                </div>
                <p className="mt-1 text-xs text-muted">{r.tool} · waiting {timeAgo(r.escalatedAt ?? r.createdAt)}</p>
                {r.errorLog && <pre className="mt-2 truncate font-mono text-xs text-red-300">{r.errorLog.split("\n")[0]}</pre>}
              </Link>
            </li>
          ))}
          {waiting.length === 0 && <li className="rounded-lg border border-dashed border-line p-4 text-sm text-muted">Queue is empty. New requests will pop in here live.</li>}
        </ul>
      </section>
    </div>
  );
}
