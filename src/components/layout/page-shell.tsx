import { AuroraBackground } from "@/components/ui/aurora-background";
import { GridBackground } from "@/components/ui/grid-background";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

interface PageShellProps {
  children: React.ReactNode;
  title?: string;
  lede?: string;
}

export function PageShell({ children, title, lede }: PageShellProps) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <AuroraBackground />
      <GridBackground />
      <SiteHeader />
      <main className="relative mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 pb-20 pt-8 sm:px-6 sm:pt-12">
        {title && (
          <div className="mb-10">
            <h1 className="max-w-3xl font-display text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              {title}
            </h1>
            {lede && <p className="mt-4 max-w-2xl leading-relaxed text-muted-foreground sm:text-lg">{lede}</p>}
          </div>
        )}
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
