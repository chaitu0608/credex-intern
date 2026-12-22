"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { StatusPill } from "@/components/status-pill";
import { TriageBadges } from "@/components/triage-badges";
import { pct, useLive, useStored } from "@/components/live";
import type { HelpRequest, Message, Role } from "@/components/types";

export function Room({ id }: { id: string }) {
  const [r, setR] = useState<HelpRequest | null>(null);
  const [role, setRole] = useState<Role | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [solving, setSolving] = useState(false);
  const [resolution, setResolution] = useState("");
  const [publish, setPublish] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);
  const token = useStored(`unstuck:builder:${id}`);

  const load = useCallback(async () => {
    const res = await fetch(`/api/requests/${id}`, { cache: "no-store", headers: token ? { "x-unstuck-token": token } : {} });
    if (res.status === 404) return setNotFound(true);
    const d = await res.json();
    setNotFound(false);
    setR(d.request);
    setRole(d.role);
  }, [id, token]);
  useLive((changed) => { if (!changed || changed === id) load(); });
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [r?.messages.length]);

  async function act(body: Record<string, unknown>) {
    setErr("");
    const res = await fetch(`/api/requests/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(token ? { "x-unstuck-token": token } : {}) },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) { setErr(data.error ?? "Failed"); return null; }
    await load();
    return data;
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const t = text; setText("");
    if (!(await act({ type: "message", text: t }))) setText(t);
  }

  async function solve(e: React.FormEvent) {
    e.preventDefault();
    if (await act({ type: "solve", resolution, publish })) setSolving(false);
  }

  if (notFound) {
    return (
      <div className="space-y-2 text-muted">
        <p>This request is private, or doesn&apos;t exist.</p>
        <p>Helpers: <Link className="text-accent" href={`/login?next=/r/${id}`}>sign in</Link> to see waiting requests. <Link className="text-accent" href="/">Post your own →</Link></p>
      </div>
    );
  }
  if (!r || !role) return <p className="text-muted">Loading…</p>;

  const isBuilder = role === "builder";
  const aiThinking = r.status === "ai" && !r.messages.some((m) => m.from === "ai");
  const t = r.triage;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <section className="flex min-h-[70vh] flex-col rounded-xl border border-line bg-panel">
        <header className="space-y-2 border-b border-line p-4">
          <div className="flex items-center gap-2"><StatusPill status={r.status} /><span className="text-xs text-muted">{r.tool}</span></div>
          <h1 className="text-lg font-semibold">{r.title}</h1>
          <TriageBadges t={t} />
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
          {(r.details || r.errorLog) && (
            <div className="rounded-lg border border-line p-3 text-sm">
              <p className="text-xs text-muted">{r.builderName} posted</p>
              {r.details && <p className="mt-1 whitespace-pre-wrap">{r.details}</p>}
              {r.errorLog && <pre className="mt-2 overflow-x-auto rounded bg-bg p-2 font-mono text-xs text-red-300">{r.errorLog}</pre>}
            </div>
          )}
          {r.messages.map((m) => <Bubble key={m.id} m={m} />)}
          {aiThinking && <p className="text-sm text-sky-300">AI is reading your error…</p>}
          {r.status === "waiting" && isBuilder && <p className="text-sm text-amber-300">Paging the best-matched helpers online. You&apos;ll see them join here.</p>}
          {role === "public" && r.resolution && (
            <div className="rounded-lg border border-accent/40 bg-accent/5 p-3 text-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-accent">The fix</p>
              <p className="mt-1 whitespace-pre-wrap">{r.resolution}</p>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <footer className="space-y-3 border-t border-line p-4">
          {err && <p className="text-sm text-red-400">{err}</p>}
          {isBuilder && r.status === "ai" && !aiThinking && (
            <div className="space-y-2">
              {t && t.aiLikelySolves < 0.4 && (
                <p className="text-xs text-amber-300">Our model gives the AI answer a {pct(t.aiLikelySolves)} chance of fixing this alone. A human is probably faster.</p>
              )}
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-primary" onClick={() => act({ type: "escalate" })}>
                  Still broken: get a human{t ? ` · $${t.priceUsd}` : ""}
                </button>
                <button className="btn btn-ghost" onClick={() => act({ type: "ai-solved" })}>That fixed it</button>
              </div>
            </div>
          )}
          {role === "prospect" && r.status === "waiting" && (
            <button className="btn btn-primary" onClick={() => act({ type: "claim" })}>Claim and join live</button>
          )}
          {r.status === "live" && (isBuilder || role === "helper") && (
            <form onSubmit={send} className="flex gap-2">
              <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Message… (secrets are stripped)" aria-label="Message" autoFocus />
              <button className="btn btn-primary">Send</button>
            </form>
          )}
          {isBuilder && r.status === "live" && !solving && (
            <button className="btn btn-ghost text-sm" onClick={() => setSolving(true)}>Mark solved</button>
          )}
          {isBuilder && r.status === "live" && solving && (
            <form onSubmit={solve} className="space-y-2 rounded-lg border border-accent/40 p-3">
              <label className="block text-sm" htmlFor="resolution">What was the fix?</label>
              <textarea id="resolution" className="field" rows={2} value={resolution} onChange={(e) => setResolution(e.target.value)} />
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
                Publish as a public fix card (secrets stripped; held back automatically if it looks private)
              </label>
              <div className="flex gap-2">
                <button className="btn btn-primary">Close as solved</button>
                <button type="button" className="btn btn-ghost" onClick={() => setSolving(false)}>Cancel</button>
              </div>
            </form>
          )}
          {isBuilder && r.status === "solved" && <AfterSolve r={r} act={act} />}
          {role === "public" && <p className="text-xs text-muted">Stuck on something similar? <Link className="text-accent" href="/">Get help →</Link></p>}
        </footer>
      </section>

      <aside className="space-y-4 text-sm">
        {r.status === "solved" && r.resolution && role !== "public" && (
          <div className="rounded-xl border border-accent/40 bg-accent/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">The fix</p>
            <p className="mt-2 whitespace-pre-wrap">{r.resolution}</p>
            <p className="mt-2 text-xs text-muted">Solved by {r.solvedBy === "ai" ? "AI" : r.helperName} · {r.isPublic ? "public fix card" : "private"}</p>
          </div>
        )}
        <div className="space-y-1 rounded-xl border border-line p-4 text-muted">
          <p>You are: <span className="text-fg">{role}</span></p>
          {r.helperName && <p>Helper: <span className="text-fg">{r.helperName}</span></p>}
          {t && <p className="text-xs">Triage by {t.source === "jev" ? "Jev (calibrated decision model)" : "rules (no model key set)"}</p>}
          <p className="pt-2 text-xs">Video and screen-share are next. For now, share a Meet or Zoom link in chat.</p>
        </div>
      </aside>
    </div>
  );
}

function AfterSolve({ r, act }: { r: HelpRequest; act: (b: Record<string, unknown>) => Promise<unknown> }) {
  return (
    <div className="space-y-2 text-sm">
      {r.solvedBy === "helper" && !r.rating && (
        <div className="flex items-center gap-2">
          <span className="text-muted">Rate {r.helperName}:</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} className="btn btn-ghost px-2 py-1" aria-label={`${n} stars`} onClick={() => act({ type: "rate", stars: n })}>{"★".repeat(n)}</button>
          ))}
        </div>
      )}
      {r.rating && <p className="text-muted">You rated this {r.rating}/5. Thanks!</p>}
      <label className="flex items-center gap-2 text-muted">
        <input type="checkbox" checked={r.isPublic} onChange={(e) => act({ type: "set-public", isPublic: e.target.checked })} />
        Public fix card
      </label>
    </div>
  );
}

function Bubble({ m }: { m: Message }) {
  if (m.from === "system") return <p className="text-center text-xs text-muted">{m.text}</p>;
  const styles = { ai: "border-sky-500/30 bg-sky-500/5", builder: "border-line bg-bg", helper: "border-accent/30 bg-accent/5" }[m.from];
  return (
    <div className={`rounded-lg border p-3 text-sm ${styles}`}>
      <p className="text-xs text-muted">{m.name}</p>
      <p className="mt-1 whitespace-pre-wrap">{m.text}</p>
    </div>
  );
}
