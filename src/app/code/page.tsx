import type { Metadata } from "next";
import { MergeOrNot } from "@/components/code/merge-or-not";
import { CONTAINER, PageShell } from "@/components/layout/page-shell";
import { CopyBlock } from "@/components/ui/copy-block";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Check AI-written code",
  description: "A Claude Code plugin that checks finished work with tests the coding agent never saw.",
};

const STEPS = [
  ["Your request goes to a second agent", "It gets your words and the project as it was before. It never sees the new code, so it can't copy the same mistake."],
  ["It writes tests, each tied to your words", "Every test has to quote the line of your request it checks. A script throws out any test that doesn't."],
  ["You see what breaks", "Each failure shows the line of your request, what the code did instead, and what your request never said."],
] as const;

const TRIAL = [
  ["19 of 20", "planted bugs caught. All 20 had passed the ordinary tests."],
  ["0", "false alarms in 134 hidden tests."],
  ["0", "bugs in 20 solutions by two AI models. Short, clear tasks don't need this. Longer or vaguer ones are where to try it."],
] as const;

const H2 = "font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl";

export default function CodePage() {
  return (
    <PageShell bare>
      <section className="overflow-x-clip bg-accent text-accent-foreground">
        <div className={cn(CONTAINER, "grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-2 lg:gap-16")}>
          <div>
            <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.02] tracking-tight sm:text-6xl">
              Your agent passed its own tests. Try some it hasn&apos;t seen.
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed">
              Heldout for Claude Code has a second agent write tests from your request alone, then shows you which parts
              of the request the code gets wrong.
            </p>
            <a
              href="#install"
              className="band-ink mt-8 inline-flex h-12 items-center rounded px-6 text-base font-medium hover:opacity-85"
            >
              Install it free
            </a>
          </div>
          <MergeOrNot />
        </div>
      </section>

      <section className={cn(CONTAINER, "py-16 sm:py-24")}>
        <h2 className={cn(H2, "max-w-2xl")}>The tester never sees the code. The coder never sees the tests.</h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-3">
          {STEPS.map(([title, body]) => (
            <li key={title} className="border-t-2 border-foreground pt-4">
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="band-ink">
        <div className={cn(CONTAINER, "py-16 sm:py-24")}>
          <h2 className={H2}>What our first trial showed</h2>
          <dl className="mt-10 grid gap-10 md:grid-cols-3">
            {TRIAL.map(([number, text]) => (
              <div key={text} className="flex flex-col-reverse justify-end gap-2">
                <dt className="max-w-xs leading-relaxed text-white/80">{text}</dt>
                <dd className="font-display text-5xl font-extrabold text-accent">{number}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 max-w-2xl leading-relaxed text-white/80">
            It was small: ten Python tasks, with tasks and bugs we wrote ourselves. Expect lower numbers on real
            projects.
          </p>
        </div>
      </section>

      <section id="install" className="scroll-mt-28">
        <div className={cn(CONTAINER, "grid gap-12 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20")}>
          <div className="min-w-0 space-y-6">
            <h2 className={H2}>Install it in Claude Code</h2>
            <CopyBlock label="1. Add Heldout" text={`/plugin marketplace add ${SITE.repo.replace("https://github.com/", "")}`} />
            <CopyBlock label="2. Install the plugin" text="/plugin install heldout@heldout" />
            <CopyBlock label="3. After your agent finishes a task" text="/heldout:check" />
            <CopyBlock label="Or, before it starts" text="/heldout:ask add refunds to the checkout" />
          </div>
          <dl className="space-y-6 lg:pt-16">
            {[
              ["What it costs", "Nothing from us. It uses your own Claude plan. In our trial, writing the tests took about as many tokens as writing the code."],
              ["Where your code goes", "Nowhere new. It runs inside your Claude Code and sends nothing to Heldout."],
              ["What it works with", "Git projects tested with vitest, jest, pytest, unittest or Node's own test runner. You need Node 20.12 or newer."],
              ["What it can't promise", "It blocks the usual ways to peek at the tests, but it isn't a sandbox. Tests run on your machine, like any test an agent writes."],
            ].map(([title, body]) => (
              <div key={title} className="border-t border-foreground pt-3">
                <dt className="font-semibold">{title}</dt>
                <dd className="mt-1 leading-relaxed text-muted-foreground">{body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </PageShell>
  );
}
