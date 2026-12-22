"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";

/** Subscribe to server change events (also fires once on connect, so it doubles as the initial load). onChange gets the changed request id (or undefined for global changes). */
export function useLive(onChange: (id?: string) => void, presence = false) {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  useEffect(() => {
    const url = presence ? "/api/stream?presence=1" : "/api/stream";
    const es = new EventSource(url);
    es.onmessage = (e) => {
      const data = JSON.parse(e.data) as { id?: string; ping?: number; hello?: boolean };
      if (data.ping) return;
      // "hello" arrives on every (re)connect: refetch everything.
      cb.current(data.hello ? undefined : data.id);
    };
    return () => es.close();
  }, [presence]);
}

export const timeAgo = (t: number) => {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
};

export const TOOLS = ["Claude Code", "Cursor", "Lovable", "Bolt", "Replit", "v0", "Windsurf", "Codex", "Other"];

/** Read a localStorage value without hydration mismatch; setStored() updates all readers. */
const STORAGE_EVENT = "unstuck-storage";
export function setStored(key: string, value: string) {
  localStorage.setItem(key, value);
  window.dispatchEvent(new Event(STORAGE_EVENT));
}
function subscribeStorage(cb: () => void) {
  window.addEventListener(STORAGE_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(STORAGE_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
export function useStored(key: string) {
  return useSyncExternalStore(
    subscribeStorage,
    () => localStorage.getItem(key) ?? "",
    () => ""
  );
}

export const CATEGORY_LABEL: Record<string, string> = {
  auth: "Auth", database: "Database", deploy: "Deploy", build: "Build", agent: "AI agent",
  api: "APIs", frontend: "Frontend", other: "Other",
};
export const SKILL_OPTIONS = [...TOOLS.filter((t) => t !== "Other"), ...Object.keys(CATEGORY_LABEL).filter((c) => c !== "other")];
export const pct = (p: number) => `${Math.round(p * 100)}%`;
