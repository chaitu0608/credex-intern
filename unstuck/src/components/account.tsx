"use client";
import Link from "next/link";
import { useMe } from "./use-me";

export function Account() {
  const { me } = useMe();
  if (me === undefined) return <span className="w-16" />;
  if (!me) return <Link href="/login" className="hover:text-fg">Sign in</Link>;
  return (
    <span className="flex items-center gap-3">
      <span className="hidden text-xs sm:inline">{me.helper?.displayName ?? me.email}</span>
      <button
        className="hover:text-fg"
        onClick={async () => {
          await fetch("/api/auth/logout", { method: "POST" });
          window.location.assign(new URL("/", window.location.origin).href);
        }}
      >
        Sign out
      </button>
    </span>
  );
}
