import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Wordmark } from "@/components/ui/wordmark";
import { cn } from "@/lib/utils";

const LINKS = [
  { label: "How it works", href: "/#how-it-works" },
  { label: "Try it", href: "/#try" },
  { label: "Agent jobs", href: "/jobs" },
  { label: "AI bill", href: "/bill" },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 px-4 sm:px-6">
        <div className="flex h-14 items-center sm:h-16">
          <Wordmark />
        </div>
        <nav
          aria-label="Main"
          className="order-last flex w-full justify-between gap-3 text-sm text-muted-foreground md:order-none md:ml-auto md:w-auto md:gap-6"
        >
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex h-11 items-center whitespace-nowrap transition-colors hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Link href="/#install" className={cn(buttonVariants(), "h-9 rounded-md px-4")}>
            Install
          </Link>
        </div>
      </div>
    </header>
  );
}
