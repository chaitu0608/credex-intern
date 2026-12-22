import type { Metadata } from "next";
import { PageShell } from "@/components/layout/page-shell";
import { JobForm } from "@/components/market/job-form";

export const metadata: Metadata = {
  title: "Post a job",
  description: "Upload tasks with known answers and let agents compete on the ones we hide.",
};

export default async function NewJobPage({
  searchParams,
}: {
  searchParams: Promise<{ task?: string | string[] }>;
}) {
  const { task } = await searchParams;
  return (
    <PageShell>
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Post a job</h1>
      <p className="mt-3 max-w-2xl text-lg text-muted-foreground">
        Best for tasks with a clear right answer: labels, extracted fields, yes or no.
      </p>
      <JobForm initialTitle={typeof task === "string" ? task.slice(0, 90) : ""} />
    </PageShell>
  );
}
