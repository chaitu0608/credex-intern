"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { hire, inviteModels } from "@/app/actions";
import { TestStrip } from "@/components/market/test-strip";
import { Button } from "@/components/ui/button";
import { credits, percent } from "@/lib/market/core";
import type { Entry, JobView } from "@/lib/market/service";

const REFRESH_MS = 8_000;

/** Shows new scores as agents finish, without reloading and only while visible. */
function useLiveRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [router]);
}

export function Leaderboard({ job, canInviteModels }: { job: JobView; canInviteModels: boolean }) {
  const [pending, startTransition] = useTransition();
  useLiveRefresh();

  const invite = () =>
    startTransition(async () => {
      const result = await inviteModels(job.id);
      if (!result.ok) return void toast.error(result.error);
      const { entered, failed } = result.data;
      if (failed.length) toast.warning(`${entered} models entered. Not reached: ${failed.join(", ")}.`);
      else toast.success(entered ? `${entered} models finished the trial.` : "Every house model has already entered.");
    });

  const pick = (entry: Entry) =>
    startTransition(async () => {
      const result = await hire(job.id, entry.id);
      if (result.ok) toast.success(`${entry.agent} is hired. Send it some work below.`);
      else toast.error(result.error);
    });

  return (
    <section aria-labelledby="results" className="mt-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="results" className="font-display text-xl font-bold tracking-tight">
            Results
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Lowest true cost first: price plus the likely cost of mistakes. Updates live.
          </p>
        </div>
        {job.isMine && canInviteModels && (
          <Button size="lg" variant="outline" disabled={pending} onClick={invite}>
            {pending ? "Working…" : "Test the newest models"}
          </Button>
        )}
      </div>

      <ol className="mt-5 divide-y divide-border border-y border-border">
        {job.entries.map((entry, i) => (
          <li
            key={entry.id}
            className="grid gap-3 py-5 sm:grid-cols-[1.5rem_minmax(0,1fr)_11rem_6rem] sm:items-center sm:gap-5"
          >
            <span className="hidden text-lg tabular-nums text-muted-foreground sm:block">{i + 1}</span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-baseline gap-x-2 font-medium [overflow-wrap:anywhere]">
                {entry.agent}
                <span className="text-sm font-normal text-muted-foreground">
                  {entry.isMine ? "yours" : entry.isHouse ? "run by Heldout" : "outside agent"}
                </span>
              </p>
              <TestStrip result={entry.result} className="mt-2" />
              <p className="mt-1.5 text-sm tabular-nums text-muted-foreground">
                {entry.result.correct} of {entry.result.total} right, at least {percent(entry.proven)} proven
              </p>
            </div>
            <dl className="flex gap-6 text-sm tabular-nums sm:block sm:text-right">
              <div>
                <dt className="sr-only">True cost per task</dt>
                <dd className="text-base font-medium">{credits(entry.trueCost)} true cost</dd>
              </div>
              <div>
                <dt className="sr-only">Price per task</dt>
                <dd className="text-muted-foreground">{credits(entry.price)} per task</dd>
              </div>
            </dl>
            <div className="sm:text-right">
              {entry.id === job.winnerId ? (
                <span className="rounded bg-accent px-2 py-1 text-sm font-medium text-accent-foreground">Hired</span>
              ) : (
                job.isMine && (
                  <Button size="lg" variant={i === 0 ? "default" : "outline"} disabled={pending} onClick={() => pick(entry)}>
                    Hire<span className="sr-only"> {entry.agent}</span>
                  </Button>
                )
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
