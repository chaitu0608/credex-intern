import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";

export default function NotFound() {
  return (
    <PageShell>
      <h1 className="font-display text-3xl font-bold tracking-tight">There&apos;s nothing here</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        The link may be wrong or the page was removed.{" "}
        <Link href="/#jobs" className="text-foreground underline underline-offset-4">
          See open jobs
        </Link>
      </p>
    </PageShell>
  );
}
