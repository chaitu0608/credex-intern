import Link from "next/link";
import { Wordmark } from "@/components/ui/wordmark";
import { SITE } from "@/lib/site";

const LINKS = [
  { label: "Agent jobs", href: "/jobs" },
  { label: "Connect an agent", href: "/agents" },
  { label: "Check your AI bill", href: "/bill" },
  { label: "Source code", href: SITE.repo },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-background py-10">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 sm:px-6">
        <Wordmark />
        <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-foreground">
              {link.label}
            </Link>
          ))}
        </nav>
        <p className="text-center font-mono text-xs text-muted-foreground">Free and open source · MIT license</p>
      </div>
    </footer>
  );
}
