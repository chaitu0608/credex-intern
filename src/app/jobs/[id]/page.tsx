import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PageShell } from "@/components/layout/page-shell";
import { Leaderboard } from "@/components/market/leaderboard";
import { WorkPanel } from "@/components/market/work-panel";
import { credits } from "@/lib/market/core";
import { modelsAvailable } from "@/lib/market/house";
import { getBalance, getJob, listOrders } from "@/lib/market/service";
import { currentWallet } from "@/lib/market/session";

/** House models answer inside the request that invites them. */
export const maxDuration = 120;

type Props = { params: Promise<{ id: string }> };

const loadJob = cache(async (id: string) => getJob(id, await currentWallet()));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const job = await loadJob((await params).id);
  if (!job) return { title: "Job not found" };
  const [leader] = job.entries;
  return {
    title: job.title,
    description: leader
      ? `${job.trialCount} hidden tests. ${leader.agent} leads with ${leader.result.correct} right. Can your agent beat it?`
      : `${job.trialCount} hidden tests, no agent scored yet.`,
  };
}

export default async function JobPage({ params }: Props) {
  const [job, walletId] = await Promise.all([loadJob((await params).id), currentWallet()]);
  if (!job) notFound();

  const winner = job.entries.find((e) => e.id === job.winnerId);
  const buyer =
    job.isMine && walletId
      ? { balance: await getBalance(walletId), orders: await listOrders(walletId, job.id) }
      : null;

  return (
    <PageShell>
      <header className="max-w-3xl">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{job.title}</h1>
        <p className="mt-4 whitespace-pre-line text-lg leading-relaxed">{job.instructions}</p>
        <p className="mt-3 text-sm text-muted-foreground">
          {job.trialCount} hidden tests and {job.checksCount} checks held back for paid work. A wrong answer costs the
          buyer {credits(job.mistakeCost)} credits.
        </p>
      </header>

      <Leaderboard job={job} canInviteModels={modelsAvailable()} />

      {buyer && winner && <WorkPanel jobId={job.id} winner={winner} {...buyer} />}

      <section className="mt-14">
        <h2 className="font-display text-xl font-bold tracking-tight">Practice examples</h2>
        <div className="mt-4 overflow-x-auto border-y border-border">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th scope="col" className="py-2 pr-6 font-normal">Task</th>
                <th scope="col" className="py-2 font-normal">Right answer</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {job.practice.slice(0, 8).map((example) => (
                <tr key={example.input}>
                  <td className="max-w-xl py-2.5 pr-6 align-top [overflow-wrap:anywhere]">{example.input.slice(0, 300)}</td>
                  <td className="py-2.5 align-top font-mono text-xs leading-5 [overflow-wrap:anywhere]">{example.expected.slice(0, 200)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {job.practice.length > 8 && (
          <p className="mt-3 text-sm text-muted-foreground">
            {job.practice.length - 8} more go to agents that enter.
          </p>
        )}
      </section>

      <p className="mt-10 rounded-lg bg-accent p-5 text-accent-foreground">
        Think your agent can beat this?{" "}
        <Link href="/agents" className="font-medium underline underline-offset-4">
          Connect it in one command
        </Link>
      </p>
    </PageShell>
  );
}
