import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ActionPlan, type PlanItem } from "@/components/audit/action-plan";
import AuditChatWidget from "@/components/audit/audit-chat-widget";
import AuditPricingSources from "@/components/audit/audit-pricing-sources";
import LeadCapture from "@/components/audit/lead-capture";
import ShareSection from "@/components/audit/share-section";
import { PageShell } from "@/components/layout/page-shell";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import {
  baseMetadata,
  buildOpenGraph,
  buildTwitterCard,
} from "@/lib/og-metadata";
import { formatPlanLabel } from "@/lib/pricing";
import { getAudit } from "@/lib/supabase";
import { usd } from "@/lib/usage";
import { cn } from "@/lib/utils";
import type { AuditResult } from "@/types";

interface PageProps {
  params: { id: string };
}

/** Audits are immutable after creation — safe to cache at the edge. */
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const audit = await getAudit(params.id);
  if (!audit) {
    return { title: "Audit not found" };
  }

  const title =
    audit.totalMonthlySavings > 0
      ? `${usd(audit.totalMonthlySavings)}/mo AI savings found`
      : "AI bill checked: nothing obvious to cut";

  const description = `A ranked plan to cut an AI bill: ${usd(audit.totalMonthlySavings)}/month (${usd(audit.totalAnnualSavings)}/year) looks safe to save now.`;
  const path = `/audit/${params.id}`;
  const imagePath = `${path}/opengraph-image`;

  return {
    ...baseMetadata(),
    title,
    description,
    openGraph: buildOpenGraph({
      title,
      description,
      path,
      imagePath,
      siteName: "SpendSense",
    }),
    twitter: buildTwitterCard(title, description, imagePath),
  };
}

/** One list, whatever the finding came from. */
function toPlanItems({ input, recommendations }: AuditResult): PlanItem[] {
  const seats = recommendations
    .filter((r) => r.savings > 0)
    .map((r): PlanItem => ({
      id: `seat-${r.tool}`,
      where: `${r.toolName}, ${usd(r.currentSpend)}/mo`,
      title: r.recommendedAction,
      why: r.reason,
      savings: r.savings,
      verdict: r.recommendationType === "switch-tool" ? "test" : "do",
    }));
  const tokens = (input.tokenPlan?.lines ?? []).flatMap((line) =>
    line.actions.map((a): PlanItem => ({
      id: `${line.model}-${a.kind}`,
      where: `${line.name}, ${usd(line.monthlyCost)}/mo`,
      title: a.title,
      why: a.why,
      savings: a.savings,
      verdict: a.verdict,
      confidence:
        line.source === "jev"
          ? `${Math.round(a.probability * 100)}% likely to hold up (Jev)`
          : a.verdict === "do"
            ? "newer model, same tier"
            : "rule of thumb",
      prompt: a.prompt,
    }))
  );
  return [...seats, ...tokens];
}

export default async function AuditPage({ params }: PageProps) {
  const audit = await getAudit(params.id);

  if (!audit) {
    return (
      <PageShell headerBackHref="/" headerBackLabel="← New audit">
        <Card className="rounded-lg border-border bg-card p-12 text-center">
          <CardTitle className="font-display text-xl font-bold">
            Audit not found
          </CardTitle>
          <CardDescription className="mt-2">
            This link may have expired or the audit was not saved.
          </CardDescription>
          <Link
            href="/"
            className={cn(
              buttonVariants(),
              "mt-8 inline-flex rounded-md bg-foreground text-background hover:bg-foreground/90"
            )}
          >
            Run your own audit
          </Link>
        </Card>
      </PageShell>
    );
  }

  const { input } = audit;
  const plan = input.tokenPlan;
  const spend =
    input.tools.reduce((s, t) => s + t.monthlySpend, 0) + (plan?.monthlyCost ?? 0);
  const items = toPlanItems(audit);
  const kept = audit.recommendations.filter((r) => r.savings === 0);
  const quietModels = (plan?.lines ?? []).filter((l) => l.actions.length === 0);
  const found = audit.totalMonthlySavings > 0;

  return (
    <PageShell headerBackHref="/" headerBackLabel="← New audit">
      <article id="audit-report" className="space-y-12 pb-8 pt-4">
        <header>
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            {found ? (
              <>
                <span className="tabular-nums text-savings">
                  {usd(audit.totalMonthlySavings)}
                </span>{" "}
                a month to save now
              </>
            ) : (
              "Nothing obvious to cut today"
            )}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed sm:text-lg">{audit.aiSummary}</p>
          <p className="mt-3 text-sm text-muted-foreground">
            {new Date(audit.createdAt).toLocaleDateString("en-US", { dateStyle: "long" })}
            {audit.summarySource === "ai" && ". Summary written by AI, figures checked by code."}
          </p>
        </header>

        {plan?.subscription && (
          <section className="rounded-lg border border-border bg-card p-5">
            <h2 className="font-semibold">Is your flat plan worth it?</h2>
            <p className="mt-2 text-sm leading-relaxed">
              You pay {usd(plan.subscription.planCost)} a month. The same usage at API prices would
              be {usd(plan.subscription.apiValue)}.{" "}
              {plan.subscription.savings > 0
                ? `Paying per token would save about ${usd(plan.subscription.savings)} a month, if this period was typical.`
                : "Keep the plan."}
            </p>
          </section>
        )}

        {items.length > 0 && <ActionPlan items={items} spend={spend} />}

        {(kept.length > 0 || quietModels.length > 0) && !(plan?.subscription && !kept.length) && (
          <section>
            <h2 className="font-display text-xl font-bold tracking-tight">Leave these alone</h2>
            <ul className="mt-3 divide-y divide-border border-y border-border text-sm">
              {kept.map((r) => (
                <li key={r.tool} className="py-3">
                  <span className="font-medium">
                    {r.toolName} {formatPlanLabel(r.tool, r.currentPlan)}
                  </span>
                  <span className="mt-0.5 block text-muted-foreground">{r.reason}</span>
                </li>
              ))}
              {!plan?.subscription &&
                quietModels.map((l) => (
                  <li key={l.model} className="py-3">
                    <span className="font-medium">
                      {l.name}, {usd(l.monthlyCost)}/mo
                    </span>
                    <span className="mt-0.5 block text-muted-foreground">
                      {l.priced
                        ? "No cheaper option looked good enough for this job."
                        : "We don't have a current list price for this model, so we made no claim."}
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        )}

        {audit.isHighSavings && (
          <section className="flex flex-col gap-4 rounded-lg border border-accent/40 bg-accent/5 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">Buying the rest at list price?</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Credex sells discounted AI credits. At your spend it is worth asking for a quote.
              </p>
            </div>
            <a
              href={`https://credex.rocks?utm_source=spendsense&utm_medium=audit&utm_campaign=high_savings&audit_id=${audit.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants(), "shrink-0 gap-2")}
            >
              Ask Credex <ArrowUpRight className="h-4 w-4" />
            </a>
          </section>
        )}

        <section>
          <h2 className="font-display text-xl font-bold tracking-tight">Share this report</h2>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">
            Anyone with the link can see it. To save a PDF, print this page.
          </p>
          <ShareSection auditId={audit.id} totalMonthlySavings={audit.totalMonthlySavings} />
        </section>

        <LeadCapture auditId={audit.id} canEmail={Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM)} />

        <AuditPricingSources tools={input.tools} />
      </article>

      <AuditChatWidget auditId={audit.id} />
    </PageShell>
  );
}
