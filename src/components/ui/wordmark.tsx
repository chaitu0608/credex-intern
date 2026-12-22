import Link from "next/link";
import { SITE } from "@/lib/site";

/** The name plus three tests: two you can see, one held out. */
export function Wordmark() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 transition-opacity hover:opacity-80">
      <span aria-hidden className="flex gap-0.5">
        <span className="h-4 w-1.5 bg-foreground" />
        <span className="h-4 w-1.5 bg-foreground" />
        <span className="h-4 w-1.5 bg-accent ring-1 ring-inset ring-foreground" />
      </span>
      <span className="font-display text-lg font-bold tracking-tight">{SITE.name}</span>
    </Link>
  );
}
