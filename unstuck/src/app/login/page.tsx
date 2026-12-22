"use client";
import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};

export default function Login() {
  const [state, setState] = useState<{ status: "idle" | "sending" | "sent" | "error"; msg?: string; devLink?: string }>({ status: "idle" });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setState({ status: "sending" });
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    const next = new URLSearchParams(location.search).get("next") ?? "/help";
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, next }),
    });
    const d = await res.json();
    if (!res.ok) return setState({ status: "error", msg: d.error });
    setState({ status: "sent", devLink: d.devLink });
  }

  const search = useSyncExternalStore(noop, () => location.search, () => "");
  const expired = search.includes("error=expired");
  return (
    <div className="mx-auto max-w-sm space-y-4 py-10">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <p className="text-sm text-muted">We&apos;ll email you a one-time link. No password.</p>
      {expired && <p className="text-sm text-amber-300">That link expired or was already used. Request a new one.</p>}
      {state.status === "sent" ? (
        <div className="space-y-2 rounded-lg border border-line p-4 text-sm">
          <p>Check your inbox for the sign-in link.</p>
          {state.devLink && (
            <p className="text-xs text-muted">
              Dev mode (no email provider set): <a className="text-accent underline" href={state.devLink}>open sign-in link</a>
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <input name="email" type="email" required placeholder="you@company.com" className="field" aria-label="Email" autoFocus />
          {state.status === "error" && <p className="text-sm text-red-400">{state.msg}</p>}
          <button className="btn btn-primary w-full" disabled={state.status === "sending"}>
            {state.status === "sending" ? "Sending…" : "Email me a link"}
          </button>
        </form>
      )}
    </div>
  );
}
