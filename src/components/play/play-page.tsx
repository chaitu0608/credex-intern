import { PageShell } from "@/components/layout/page-shell";
import { MergeOrNot } from "@/components/play/merge-or-not";

const DATASET = "https://huggingface.co/datasets/nebius/SWE-rebench-openhands-trajectories";

export function PlayPage({ title, lede }: { title: string; lede: string }) {
  return (
    <PageShell title={title} lede={lede}>
      <MergeOrNot />
      <section className="mt-12 max-w-3xl">
        <h2 className="font-display text-xl font-bold tracking-tight">Where these come from</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          All ten patches are real. An AI agent (Qwen3-Coder-480B with OpenHands) wrote them for real requests to
          open-source projects, published by Nebius in a{" "}
          <a href={DATASET} className="text-foreground underline underline-offset-4">
            public dataset
          </a>{" "}
          (CC BY 4.0). We reworded the requests to keep them short and left the code as it was. We picked the ten by hand
          so that five are good and five are broken, so this isn’t a measure of how often AI gets it wrong.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          We judged each one by reading it against the project’s own fix, not by its tests alone. The projects are MIT, BSD
          or Apache licensed, and none of them merged these patches. Think a verdict is wrong?{" "}
          <a
            href="https://github.com/chaitu0608/credex-intern/issues"
            className="text-foreground underline underline-offset-4"
          >
            Tell us
          </a>
          .
        </p>
      </section>
    </PageShell>
  );
}
