"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { StatsBar } from "@/components/stats-bar";
import { TriageBadges } from "@/components/triage-badges";
import { CATEGORY_LABEL, SKILL_OPTIONS, timeAgo, useLive } from "@/components/live";
import { useMe } from "@/components/use-me";
import type { HelpRequest, Me, Stats } from "@/components/types";

type Queue = { waiting: HelpRequest[]; mine: HelpRequest[] };

export default function HelperConsole() {
  const { me, refresh } = useMe();
  if (me === undefined) return <p className="text-muted">Loading…</p>;
  if (!me) {
    return (
      <div className="space-y-3 py-6">
        <h1 className="text-3xl font-semibold tracking-tight">Help others, get paid per fix</h1>
        <p className="max-w-xl text-muted">Builders get matched to you by skills. Best-matched helpers get first claim. You keep 80% of every fix.</p>
        <Link href="/login?next=/help" className="btn btn-primary inline-block">Sign in to start helping</Link>
      </div>
    );
  }
  if (!me.helper) return <ProfileForm me={me} onSaved={refresh} />;
  return <Console me={me} onEdit={refresh} />;
}

function ProfileForm({ me, onSaved }: { me: Me; onSaved: () => void }) {
  const [skills, setSkills] = useState<string[]>(me.helper?.skills ?? []);
  const [err, setErr] = useState("");
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const res = await fetch("/api/helper/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: f.get("displayName"), bio: f.get("bio"), skills }),
    });
    if (!res.ok) return setErr((await res.json()).error);
    onSaved();
  }
  return (
    <form onSubmit={save} className="max-w-xl space-y-4 py-4">
      <h1 className="text-2xl font-semibold">Set up your helper profile</h1>
      <input name="displayName" required minLength={2} defaultValue={me.helper?.displayName} placeholder="Display name" className="field" aria-label="Display name" />
      <fieldset className="space-y-2">
        <legend className="text-sm text-muted">What can you fix? (used to match you)</legend>
        <div className="flex flex-wrap gap-2">
          {SKILL_OPTIONS.map((s) => {
            const key = s.toLowerCase();
            const on = skills.includes(key);
            return (
              <button type="button" key={s} aria-pressed={on}
                onClick={() => setSkills(on ? skills.filter((x) => x !== key) : [...skills, key])}
                className={`rounded-full border px-3 py-1 text-sm ${on ? "border-accent bg-accent/10 text-accent" : "border-line text-muted"}`}>
                {CATEGORY_LABEL[s] ?? s}
              </button>
            );
          })}
        </div>
      </fieldset>
      <textarea name="bio" rows={2} defaultValue={me.helper?.bio} placeholder="One line about your experience (optional)" className="field" aria-label="Bio" />
      {err && <p className="text-sm text-red-400">{err}</p>}
      <button className="btn btn-primary">Save profile</button>
    </form>
  );
}

function Console({ me, onEdit }: { me: Me; onEdit: () => void }) {
  const [online, setOnline] = useState(false);
  const [queue, setQueue] = useState<Queue>({ waiting: [], mine: [] });
  const [stats, setStats] = useState<Stats | null>(null);
  const [editing, setEditing] = useState(false);
  const known = useRef<Set<string> | null>(null);
  const onlineRef = useRef(online);
  useEffect(() => { onlineRef.current = online; }, [online]);

  const load = useCallback(async () => {
    const d = await (await fetch("/api/requests", { cache: "no-store" })).json();
    setStats(d.stats);
    if (!d.queue) return;
    const q = d.queue as Queue;
    const ids = new Set(q.waiting.map((r) => r.id));
    if (known.current && onlineRef.current) {
      const fresh = q.waiting.filter((r) => !known.current!.has(r.id));
      if (fresh.length) notify(fresh[0]);
    }
    known.current = ids;
    setQueue(q);
  }, []);
  useLive(() => load(), online);

  async function goOnline() {
    if (typeof Notification !== "undefined" && Notification.permission === "default") await Notification.requestPermission();
    setOnline(true);
  }

  if (editing) return <ProfileForm me={me} onSaved={() => { setEditing(false); onEdit(); }} />;
  const h = me.helper!;
  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight">Helper console</h1>
          <p className="text-sm text-muted">
            {h.displayName} · {h.solves} solves · {h.rating ? `${h.rating}★ (${h.ratingCount})` : "no ratings yet"} ·{" "}
            {h.skills.map((s) => CATEGORY_LABEL[s] ?? s).join(", ") || "no skills set"}{" "}
            <button className="text-accent" onClick={() => setEditing(true)}>edit</button>
          </p>
        </div>
        <button className={online ? "btn btn-ghost" : "btn btn-primary"} onClick={() => (online ? setOnline(false) : goOnline())}>
          {online ? "Go offline" : "Go online"}
        </button>
      </section>
      {online && <p className="flex items-center gap-2 text-sm text-accent"><span className="pulse-dot" />You&apos;re online. New requests will notify you.</p>}

      <StatsBar stats={stats} />

      {queue.mine.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">Your live rooms</h2>
          {queue.mine.map((r) => <Link key={r.id} href={`/r/${r.id}`} className="block rounded-lg border border-accent/40 p-3 hover:bg-panel">{r.title}</Link>)}
        </section>
      )}

      <section className="space-y-2">
        <h2 className="font-semibold">Queue ({queue.waiting.length})</h2>
        <ul className="space-y-2">
          {queue.waiting.map((r) => (
            <li key={r.id}>
              <Link href={`/r/${r.id}`} className={`block space-y-1 rounded-lg border p-3 hover:bg-panel ${r.prioritized ? "border-accent/60" : "border-line"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{r.title}</span>
                  {r.prioritized && <span className="rounded bg-accent/15 px-2 py-0.5 text-xs text-accent">Best match: you get first claim</span>}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span>{r.tool}</span><span>· waiting {timeAgo(r.escalatedAt ?? r.createdAt)}</span>
                  <TriageBadges t={r.triage} compact />
                </div>
                {r.errorLog && <pre className="truncate font-mono text-xs text-red-300">{r.errorLog.split("\n")[0]}</pre>}
              </Link>
            </li>
          ))}
          {queue.waiting.length === 0 && <li className="rounded-lg border border-dashed border-line p-4 text-sm text-muted">Queue is empty. New requests appear here live.</li>}
        </ul>
      </section>
    </div>
  );
}

function notify(r: HelpRequest) {
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    const n = new Notification(r.prioritized ? "Best match for you on Unstuck" : "New Unstuck request", { body: r.title, tag: r.id });
    n.onclick = () => { window.focus(); window.location.assign(new URL(`/r/${r.id}`, window.location.origin).href); };
  }
}
