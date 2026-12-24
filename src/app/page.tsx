import Link from "next/link";
import { Check, EyeOff, FileText, MessageCircleQuestion, Quote } from "lucide-react";
import { Playground } from "@/components/code/playground";
import { PageShell } from "@/components/layout/page-shell";
import { buttonVariants } from "@/components/ui/button";
import { CopyBlock } from "@/components/ui/copy-block";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

const INSTALL = `/plugin marketplace add ${SITE.repo.replace("https://github.com/", "")}`;

const FACTS = ["Free", "Open source", "No account", "No API key", "Runs on your Claude plan", "Your code isn't sent to us"];

const STEPS = [
  ["01", "Your agent finishes", "It says the work is done and its own tests pass."],
  ["02", "You type /heldout:check", "A second agent writes tests from your request alone."],
  ["03", "You see what's wrong", "Each failure points to the words in your request."],
] as const;

const PARTS = [
  { icon: FileText, title: "It reads your request", body: "Plus your project as it was before the work started." },
  { icon: EyeOff, title: "It never sees the new code", body: "So it can't repeat the coding agent's mistake." },
  { icon: Quote, title: "Every test quotes you", body: "A test that doesn't match your words isn't counted." },
  { icon: MessageCircleQuestion, title: "It asks what you left out", body: "You get the questions your request never answered." },
];

const PROBLEMS = [
  ["The author marks their own exam", "The agent that writes the code usually writes the tests too. If it misread you, both are wrong in the same way."],
  ["Green doesn't mean right", "In one study, a compiler built by AI agents passed 97.8% of the tests they could see, and 83.3% of the ones they couldn't."],
  ["You find out later", "The gaps are in the odd cases: overlaps, ties, leftovers. They show up when a real person hits them."],
] as const;

const TRIAL = [
  ["19 of 20", "planted bugs caught. All 20 had passed the visible tests."],
  ["0", "false alarms in 134 hidden tests."],
  ["0", "bugs in 20 solutions by two AI models. Short, clear tasks don't need this. Try it on longer or vaguer ones."],
] as const;

const FAQ = [
  ["Do I need to know testing?", "No. You type one command. The report says in plain words what goes wrong and which line of your request it breaks. Your agent can then fix it."],
  ["What does it cost?", "Nothing from us. It uses your own Claude plan. In our trial, writing the hidden tests took about as many tokens as writing the code."],
  ["Where does my code go?", "It stays inside your Claude Code, as it does today. Nothing is sent to Heldout."],
  ["Which projects does it work with?", "Git projects tested with vitest, jest, pytest, unittest or Node's own test runner. You need Claude Code and Node 20.12 or newer."],
  ["Is it different from asking Claude to write tests?", "Yes. An agent that has seen the code tends to test what the code does. This one only knows what you asked for."],
  ["Can the coding agent cheat?", "The usual ways to open the hidden tests are blocked, but it isn't a sandbox. An agent set on cheating could get round it. The tests run on your machine, like any test an agent writes."],
  ["Does the playground use AI?", "No. Its hidden tests are written in advance, so you can see the idea at work. The plugin writes new ones for your own request."],
] as const;

const H2 = "font-display text-2xl font-bold tracking-tight sm:text-4xl";
const CARD = "rounded-lg border border-border bg-card";

function WhatIsIt() {
  return (
    <div className={cn(CARD, "overflow-hidden")}>
      <div className="border-b border-border p-6">
        <h2 className="font-display text-2xl font-bold tracking-tight">What is Heldout?</h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          A free plugin for Claude Code. When your AI agent says it&apos;s finished, Heldout has a <em>different</em>{" "}
          agent check the work with tests the first one never saw. Like an exam, the questions stay hidden until the end.
        </p>
      </div>
      <ul className="space-y-2 p-4 sm:p-6">
        {PARTS.map(({ icon: Icon, title, body }) => (
          <li key={title} className="flex gap-3 rounded-md border border-border bg-background/50 px-3 py-3">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded border border-border bg-muted">
              <Icon aria-hidden className="size-3.5" />
            </span>
            <span>
              <span className="block text-sm font-medium">{title}</span>
              <span className="block text-sm text-muted-foreground">{body}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Facts() {
  return (
    <div className="mt-8 overflow-hidden border-y border-border bg-card/40 py-3">
      <div className="flex w-max animate-marquee hover:[animation-play-state:paused] motion-reduce:animate-none">
        {[false, true].map((copy) => (
          <ul key={String(copy)} aria-hidden={copy} className="flex">
            {FACTS.map((fact) => (
              <li key={fact} className="mr-8 flex items-center gap-2 whitespace-nowrap font-mono text-xs text-muted-foreground">
                <span aria-hidden className="flex size-4 items-center justify-center rounded-sm border border-border bg-muted">
                  <Check className="size-2.5" strokeWidth={3} />
                </span>
                {fact}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <PageShell>
      <section className="grid min-w-0 gap-10 pb-14 lg:grid-cols-2 lg:items-start lg:gap-16">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-md border border-border bg-card/50 px-3 py-1.5 font-mono text-xs text-muted-foreground">
            <span aria-hidden className="size-1.5 rounded-full bg-accent" />
            Plugin for Claude Code · Free
          </p>
          <h1 className="mt-6 font-display text-[clamp(2.5rem,11vw,3.5rem)] font-bold leading-[1.02] tracking-tight sm:mt-8 sm:text-7xl">
            Your AI says it&apos;s done. Check.
          </h1>
          <p className="mt-6 max-w-xl leading-relaxed text-muted-foreground sm:text-lg">
            Heldout tests AI-written code with tests the coding agent never saw, then shows you which parts of your
            request it got wrong.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="#install" className={cn(buttonVariants(), "h-11 rounded-md px-7")}>
              Install it free
            </Link>
            <Link href="/play" className={cn(buttonVariants({ variant: "outline" }), "h-11 rounded-md px-7")}>
              Play: spot the broken patch
            </Link>
          </div>
          <Facts />
          <ol id="how-it-works" className="mt-8 grid scroll-mt-32 gap-2 sm:grid-cols-3">
            {STEPS.map(([number, title, body]) => (
              <li key={number} className={cn(CARD, "p-4")}>
                <p className="font-mono text-xs text-muted-foreground">{number}</p>
                <p className="mt-2 text-sm font-semibold">{title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{body}</p>
              </li>
            ))}
          </ol>
        </div>
        <WhatIsIt />
      </section>

      <section id="try" className="scroll-mt-20 border-t border-border pt-12">
        <div className={CARD}>
          <div className="border-b border-border p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold tracking-tight sm:text-2xl">Catch a bug yourself</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              This code passes every test its author could see. The tests really run, here in your browser.
            </p>
          </div>
          <div className="p-5 sm:p-6">
            <Playground />
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <h2 className={cn(H2, "mx-auto max-w-3xl text-center")}>Why passing tests isn&apos;t enough</h2>
        <div className="mt-10 grid gap-4 sm:gap-6 md:grid-cols-3">
          {PROBLEMS.map(([title, body], i) => (
            <div key={title} className={cn(CARD, "p-6")}>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{body}</p>
              {i === 1 && (
                <a
                  href="https://arxiv.org/abs/2605.21384"
                  className="mt-3 inline-block text-sm underline underline-offset-4"
                >
                  Read the study
                </a>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="border-t border-border py-16 sm:py-20">
        <h2 className={cn(H2, "text-center")}>What our first trial showed</h2>
        <dl className="mt-10 grid gap-4 sm:gap-6 md:grid-cols-3">
          {TRIAL.map(([number, text]) => (
            <div key={text} className={cn(CARD, "flex flex-col-reverse justify-end gap-3 p-6")}>
              <dt className="text-sm leading-relaxed text-muted-foreground">{text}</dt>
              <dd className="font-display text-5xl font-bold tracking-tight">{number}</dd>
            </div>
          ))}
        </dl>
        <p className="mx-auto mt-6 max-w-2xl text-center text-sm leading-relaxed text-muted-foreground">
          It was small: ten Python tasks, with tasks and bugs we wrote ourselves. Expect lower numbers on real projects.
        </p>
      </section>

      <section id="install" className="scroll-mt-20 border-t border-border py-16 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className={H2}>Install it in Claude Code</h2>
            <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
              Type these into Claude Code, inside your project. The first two are only needed once.
            </p>
            <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
              Not started yet? <code className="text-foreground">/heldout:ask</code> followed by what you want built
              lists what your request leaves unclear, before any code is written.
            </p>
          </div>
          <div className={cn(CARD, "min-w-0 space-y-6 p-5 sm:p-6")}>
            <CopyBlock label="1. Add Heldout" text={INSTALL} />
            <CopyBlock label="2. Install the plugin" text="/plugin install heldout@heldout" />
            <CopyBlock label="3. When your agent says it's done" text="/heldout:check" />
          </div>
        </div>
      </section>

      <section id="faq" className="border-t border-border pt-16 sm:pt-20">
        <div className="mx-auto max-w-2xl">
          <h2 className={H2}>Common questions</h2>
          <div className="mt-8 space-y-3">
            {FAQ.map(([question, answer]) => (
              <details key={question} className={cn(CARD, "group px-4 py-3")}>
                <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 font-medium [&::-webkit-details-marker]:hidden">
                  {question}
                  <span aria-hidden className="font-mono text-muted-foreground transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="mt-2 pb-2 text-sm leading-relaxed text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
