import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { cn } from "@/lib/utils";

export const CONTAINER = "mx-auto w-full max-w-6xl px-4 sm:px-6";

interface PageShellProps {
  children: React.ReactNode;
  /** A yellow band across the top of the page */
  title?: string;
  lede?: string;
  /** For pages that lay out their own full-width bands */
  bare?: boolean;
}

export function PageShell({ children, title, lede, bare }: PageShellProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="min-w-0 flex-1">
        {title && (
          <div className="bg-accent text-accent-foreground">
            <div className={cn(CONTAINER, "py-10 sm:py-14")}>
              <h1 className="max-w-3xl font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                {title}
              </h1>
              {lede && <p className="mt-4 max-w-2xl text-lg leading-relaxed">{lede}</p>}
            </div>
          </div>
        )}
        {bare ? children : <div className={cn(CONTAINER, "pb-20 pt-8 sm:pt-12")}>{children}</div>}
      </main>
      <SiteFooter />
    </div>
  );
}
