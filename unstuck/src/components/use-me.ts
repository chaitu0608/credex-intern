"use client";
import { useCallback, useEffect, useState } from "react";
import type { Me } from "./types";

/** Current signed-in user (null when signed out, undefined while loading). */
export function useMe() {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const refresh = useCallback(async () => {
    const r = await fetch("/api/me", { cache: "no-store" });
    setMe((await r.json()).user);
  }, []);
  useEffect(() => {
    let alive = true;
    fetch("/api/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => alive && setMe(d.user));
    return () => {
      alive = false;
    };
  }, []);
  return { me, refresh };
}
