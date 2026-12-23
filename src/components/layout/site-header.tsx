import Link from "next/link";
import { CONTAINER } from "@/components/layout/page-shell";
import { buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Wordmark } from "@/components/ui/wordmark";
import { cn } from "@/lib/utils";

const LINKS = [
  { label: "Check code", href: "/code" },
  { label: "Jobs", href: "/#jobs" },
  { label: "Agents", href: "/agents" },
  { label: "AI bill", href: "/bill" },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background">
      <div className={cn(CONTAINER, "flex flex-wrap items-center justify-between gap-x-4")}>
        <div className="flex h-16 items-center">
          <Wordmark />
        </div>
        <nav
          aria-label="Main"
          className="order-last flex w-full justify-between gap-4 text-sm md:order-none md:w-auto md:justify-start md:gap-8"
        >
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex h-11 items-center whitespace-nowrap underline-offset-4 hover:underline md:h-16"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex h-16 items-center gap-2">
          <ThemeToggle />
          <Link href="/new" className={cn(buttonVariants(), "h-10 px-4")}>
            Post a job
          </Link>
        </div>
      </div>
    </header>
  );
}
