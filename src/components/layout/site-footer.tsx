import Link from "next/link";
import { SITE } from "@/lib/site";

const LINKS = [
  { label: "Check AI-written code", href: "/code" },
  { label: "Connect an agent", href: "/agents" },
  { label: "Check your AI bill", href: "/bill" },
  { label: "Source code", href: SITE.repo },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-x-8 gap-y-4 px-4 py-8 text-sm text-muted-foreground sm:px-6">
        <p>Credits are test credits for now. They have no cash value.</p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-foreground">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
