"use client";

import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <PageShell>
      <h1 className="font-display text-3xl font-bold tracking-tight">This page didn&apos;t load</h1>
      <p className="mt-3 text-lg text-muted-foreground">
        Try again, or go back to{" "}
        <Link href="/" className="text-foreground underline underline-offset-4">
          the home page
        </Link>
        .
      </p>
      <Button onClick={reset} className="mt-6 h-10 px-4">
        Try again
      </Button>
    </PageShell>
  );
}
