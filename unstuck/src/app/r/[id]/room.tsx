"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { StatusPill } from "@/components/status-pill";
import { setStored, useLive, useStored } from "@/components/live";
import type { HelpRequest, Message } from "@/components/types";

type Role = "builder" | "helper" | "viewer";

export function Room({ id }: { id: string }) {
  const [r, setR] = useState<HelpRequest | null>(null);
  const [notFound, setNotFound] = useState(false);
  const builderToken = useStored(`unstuck:builder:${id}`);
  const helperToken = useStored(`unstuck:helper:${id}`);
  const helperName = useStored("unstuck:helperName");
  const role: Role = builderToken ? "builder" : helperToken ? "helper" : "viewer";
  const token = builderToken || helperToken;
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const [solving, setSolving] = useState(false);
  const [resolution, setResolution] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/requests/${id}`, { cache: "no-store" });
    if (res.status === 404) return setNotFound(true);
    setR((await res.json()).request);
  }, [id]);
  useLive((changed) => { if (!changed || changed === id) load(); });
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [r?.messages.length]);

  async function act(body: Record<string, string>) {
    setErr("");
    const res = await fetch(`/api/requests/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, ...body }),
    });
    const data = await res.json();
    if (!res.ok) { setErr(data.error ?? "Failed"); return null; }
    return data;
  }

  async function claim() {
    if (!helperName.trim()) { setErr("Set your helper name on the Help others page first."); return; }
    const data = await act({ type: "claim", helperName });
    if (data?.helperToken) {
      setStored(`unstuck:helper:${id}`, data.helperToken);
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const t = text; setText("");
    const ok = await act({ type: "message", role, text: t });
    if (!ok) setText(t);
  }

  async function solve(e: React.FormEvent) {
    e.preventDefault();
    if (await act({ type: "solve", resolution })) setSolving(false);
  }

  if (notFound) return <p className="text-muted">This request doesn&apos;t exist (the MVP keeps data in memory, so it resets on restart). <Link className="text-accent" href="/">Post a new one →</Link></p>;
  if (!r) return <p className="text-muted">Loading…</p>;

  const aiThinking = r.status === "ai" && !r.messages.some((m) => m.from === "ai");
  const canChat = (role === "builder" && r.status === "live") || (role === "helper" && r.status === "live");

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <section className="flex min-h-[70vh] flex-col rounded-xl border border-line bg-panel">
        <header className="space-y-1 border-b border-line p-4">
          <div className="flex items-center gap-2"><StatusPill status={r.status} /><span className="text-xs text-muted">{r.tool}</span></div>
          <h1 className="text-lg font-semibold">{r.title}</h1>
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
          {r.status === "waiting" && <p className="text-sm text-amber-300">Waiting for a helper to join. Hang tight, you&apos;ll see them appear here.</p>}
          <div ref={endRef} />
        </div>

        <footer className="space-y-2 border-t border-line p-4">
          {err && <p className="text-sm text-red-400">{err}</p>}
          {role === "builder" && r.status === "ai" && !aiThinking && (
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary" onClick={() => act({ type: "escalate" })}>Still broken: get a human</button>
              <button className="btn btn-ghost" onClick={() => act({ type: "ai-solved" })}>That fixed it</button>
            </div>
          )}
          {role !== "builder" && r.status === "waiting" && (
            <button className="btn btn-primary" onClick={claim}>Claim and join live</button>
          )}
          {canChat && (
            <form onSubmit={send} className="flex gap-2">
              <input className="field" value={text} onChange={(e) => setText(e.target.value)} placeholder="Message…" aria-label="Message" autoFocus />
              <button className="btn btn-primary">Send</button>
            </form>
          )}
          {role === "builder" && r.status === "live" && !solving && (
            <button className="btn btn-ghost text-sm" onClick={() => setSolving(true)}>Mark solved</button>
          )}
          {role === "builder" && r.status === "live" && solving && (
            <form onSubmit={solve} className="space-y-2 rounded-lg border border-accent/40 p-3">
              <label className="block text-sm" htmlFor="resolution">What was the fix? This becomes the public fix card.</label>
              <textarea id="resolution" className="field" rows={2} value={resolution} onChange={(e) => setResolution(e.target.value)} />
              <div className="flex gap-2">
                <button className="btn btn-primary">Publish fix and close</button>
                <button type="button" className="btn btn-ghost" onClick={() => setSolving(false)}>Cancel</button>
              </div>
            </form>
          )}
          {r.status === "solved" && <p className="text-sm text-muted">Solved. This room is now a public fix card.</p>}
        </footer>
      </section>

      <aside className="space-y-4 text-sm">
        {r.status === "solved" && r.resolution && (
          <div className="rounded-xl border border-accent/40 bg-accent/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">The fix</p>
            <p className="mt-2 whitespace-pre-wrap">{r.resolution}</p>
            <p className="mt-2 text-xs text-muted">Solved by {r.solvedBy === "ai" ? "AI" : r.helperName}</p>
          </div>
        )}
        <div className="rounded-xl border border-line p-4 space-y-1 text-muted">
          <p>You are: <span className="text-fg">{role}</span></p>
          {r.helperName && <p>Helper: <span className="text-fg">{r.helperName}</span></p>}
          <p className="pt-2 text-xs">Video and screen-share are coming next. For now, share a Meet or Zoom link in chat.</p>
        </div>
      </aside>
    </div>
  );
}

function Bubble({ m }: { m: Message }) {
  if (m.from === "system") return <p className="text-center text-xs text-muted">{m.text}</p>;
  const styles = {
    ai: "border-sky-500/30 bg-sky-500/5",
    builder: "border-line bg-bg",
    helper: "border-accent/30 bg-accent/5",
  }[m.from];
  return (
    <div className={`rounded-lg border p-3 text-sm ${styles}`}>
      <p className="text-xs text-muted">{m.name}</p>
      <p className="mt-1 whitespace-pre-wrap">{m.text}</p>
    </div>
  );
}
