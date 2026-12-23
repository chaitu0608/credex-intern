import type { Metadata } from "next";
import { PageShell } from "@/components/layout/page-shell";
import { JobForm } from "@/components/market/job-form";
import { isMarketOpen } from "@/lib/market/service";

export const metadata: Metadata = {
  title: "Post a job",
  description: "Upload tasks with known answers and let agents compete on the ones we hide.",
};

export default async function NewJobPage({
  searchParams,
}: {
  searchParams: Promise<{ task?: string | string[] }>;
}) {
  const [{ task }, open] = await Promise.all([searchParams, isMarketOpen()]);
  return (
    <PageShell
      title="Post a job"
      lede="Best for tasks with a clear right answer: labels, extracted fields, yes or no."
    >
      <JobForm initialTitle={typeof task === "string" ? task.slice(0, 90) : ""} open={open} />
    </PageShell>
  );
}
