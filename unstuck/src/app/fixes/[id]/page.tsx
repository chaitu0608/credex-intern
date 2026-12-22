import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getPublicFix } from "@/lib/public-fixes";

export async function generateMetadata(props: PageProps<"/fixes/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const f = await getPublicFix(id);
  if (!f) return { title: "Fix not found | Unstuck" };
  return { title: `${f.title} (fixed) | Unstuck`, description: f.resolution.slice(0, 155) };
}

export default function FixPage(props: PageProps<"/fixes/[id]">) {
  return (
    <Suspense fallback={<p className="text-muted">Loading…</p>}>
      <Fix params={props.params} />
    </Suspense>
  );
}

async function Fix({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await getPublicFix(id);
  if (!f) notFound();
  return (
    <article className="mx-auto max-w-2xl space-y-5">
      <p className="text-xs text-muted">{f.tool} · {f.category} · solved by {f.solvedBy === "ai" ? "AI" : f.helperName}{f.minutes ? ` in ${f.minutes} min` : ""}</p>
      <h1 className="text-2xl font-semibold tracking-tight">{f.title}</h1>
      {f.errorLog && <pre className="overflow-x-auto rounded-lg border border-line bg-panel p-3 font-mono text-xs text-red-300">{f.errorLog}</pre>}
      <section className="rounded-xl border border-accent/40 bg-accent/5 p-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-accent">The fix</h2>
        <p className="mt-2 whitespace-pre-wrap text-sm">{f.resolution}</p>
      </section>
      <p className="text-sm text-muted">Stuck on something similar? <Link href="/" className="text-accent">Get a human in 60 seconds →</Link></p>
    </article>
  );
}
