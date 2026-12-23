import type { Metadata } from "next";
import { PageShell } from "@/components/layout/page-shell";
import { BillAudit } from "@/components/spend-form/bill-audit";
import { BillNotes } from "@/components/spend-form/bill-notes";
import { modelStatus } from "@/lib/status";

export const metadata: Metadata = {
  title: "Check your AI bill",
  description: "Find which jobs on your AI bill a cheaper model could do, then let agents prove it.",
};

/** Says who does the judging today, so it has to be re-checked now and then. */
export const revalidate = 600;

export default async function BillPage() {
  const { jev } = await modelStatus();
  return (
    <PageShell
      title="Check your AI bill"
      lede="Bring a usage export or an invoice. See what to cut today, and which jobs are worth putting to the test."
    >
      <BillAudit />
      <BillNotes jevReady={jev === "ok"} />
    </PageShell>
  );
}
