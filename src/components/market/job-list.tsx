import Link from "next/link";
import { TestStrip } from "@/components/market/test-strip";
import type { JobView } from "@/lib/market/service";

export function JobList({ jobs }: { jobs: JobView[] }) {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
      {jobs.map((job) => {
        const [leader] = job.entries;
        return (
          <li key={job.id}>
            <Link
              href={`/jobs/${job.id}`}
              className="grid gap-3 px-4 py-5 hover:bg-muted/60 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:items-center sm:gap-8 sm:px-6"
            >
              <span className="min-w-0">
                <span className="block font-medium">{job.title}</span>
                <span className="mt-1 block text-sm text-muted-foreground">
                  {job.trialCount} hidden tests, {job.entries.length} agent{job.entries.length === 1 ? "" : "s"} scored
                  {job.isMine && ", posted by you"}
                </span>
              </span>
              {leader && (
                <span className="block min-w-0">
                  <span className="flex justify-between gap-3 text-sm">
                    <span className="truncate">{leader.agent}</span>
                    <span className="tabular-nums">
                      {leader.result.correct}/{leader.result.total}
                    </span>
                  </span>
                  <TestStrip result={leader.result} className="mt-1.5" />
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
