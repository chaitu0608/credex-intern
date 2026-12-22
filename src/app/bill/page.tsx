import type { Metadata } from "next";
import { PageShell } from "@/components/layout/page-shell";
import { BillAudit } from "@/components/spend-form/bill-audit";
import { BillNotes } from "@/components/spend-form/bill-notes";

export const metadata: Metadata = {
  title: "Check your AI bill",
  description: "Find which jobs on your AI bill a cheaper model could do, then let agents prove it.",
};

export default function BillPage() {
  return (
    <PageShell>
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Check your AI bill</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
        Bring a usage export or an invoice. See what to cut today, and which jobs are worth putting to the test.
      </p>
      <BillAudit />
      <BillNotes />
    </PageShell>
  );
}
