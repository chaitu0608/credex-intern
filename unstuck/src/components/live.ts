"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";

/** Subscribe to server change events (also fires once on connect, so it doubles as the initial load). onChange gets the changed request id (or undefined for global changes). */
export function useLive(onChange: (id?: string) => void, helperName?: string) {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  useEffect(() => {
    const url = helperName ? `/api/stream?helper=${encodeURIComponent(helperName)}` : "/api/stream";
    const es = new EventSource(url);
    es.onmessage = (e) => {
      const data = JSON.parse(e.data) as { id?: string; ping?: number; hello?: boolean };
      if (data.ping) return;
      // "hello" arrives on every (re)connect: refetch everything.
      cb.current(data.hello ? undefined : data.id);
    };
    return () => es.close();
  }, [helperName]);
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
