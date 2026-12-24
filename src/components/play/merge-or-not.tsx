"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { AI_SCORES } from "@/lib/play";
import { ROUNDS, type Round } from "@/lib/rounds";
import { cn } from "@/lib/utils";

const TOTAL = ROUNDS.length;
const isRight = (round: Round, merged: boolean) => round.correct === merged;

function Diff({ round }: { round: Round }) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-background">
      <p className="border-b border-border px-4 py-2 font-mono text-xs text-muted-foreground [overflow-wrap:anywhere]">
        {round.file}
      </p>
      <pre tabIndex={0} aria-label="The patch" className="overflow-x-auto py-2 font-mono text-[13px] leading-6">
        {round.diff.split("\n").map((line, i) => (
          <code
            key={i}
            className={cn(
              "block w-max min-w-full px-4",
              line.startsWith("+") && "bg-accent/15",
              line.startsWith("-") && "bg-destructive/15",
              line.startsWith("@@") && "text-muted-foreground"
            )}
          >
            {line || " "}
          </code>
        ))}
      </pre>
    </div>
  );
}

function Verdict({ round, merged, last, onNext }: { round: Round; merged: boolean; last: boolean; onNext: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const right = isRight(round, merged);
  const Icon = right ? Check : X;
  return (
    <div className="mt-6 rounded-md border border-border bg-background p-5">
      <h2 ref={heading} tabIndex={-1} className="flex items-center gap-2 font-display text-xl font-bold outline-none">
        <Icon aria-hidden className={cn("size-6 shrink-0", right ? "text-savings" : "text-destructive")} strokeWidth={3} />
        {right
          ? round.correct ? "Right, it’s good to merge" : "Good catch, it’s broken"
          : round.correct ? "This one was fine" : "That one would have shipped a bug"}
      </h2>
      <p className="mt-3 leading-relaxed">{round.why}</p>
      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button onClick={onNext} className="h-11 rounded-md px-6">
          {last ? "See my score" : "Next patch"}
        </Button>
        <a
          href={`https://github.com/${round.project}/pull/${round.pr}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm underline underline-offset-4"
        >
          See the project’s own fix
        </a>
      </div>
    </div>
  );
}

function Score({ answers, onRetry }: { answers: boolean[]; onRetry: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => heading.current?.focus(), []);
  const score = ROUNDS.filter((r, i) => isRight(r, answers[i])).length;
  const shipped = ROUNDS.filter((r, i) => !r.correct && answers[i]).length;
  const board = [{ name: "You", score, you: true }, ...AI_SCORES.map((s) => ({ ...s, you: false }))].sort(
    (a, b) => b.score - a.score || Number(b.you) - Number(a.you)
  );
  const url = () => `${window.location.origin}/play/${score}`;
  const text = `I judged ${score} of ${TOTAL} AI-written patches correctly${
    shipped ? ` and shipped ${shipped} bug${shipped === 1 ? "" : "s"}` : " and shipped zero bugs"
  }. One of them passed every test and was still broken.\n\nCan you beat me?`;

  return (
    <div>
      <h2 ref={heading} tabIndex={-1} className="font-display text-4xl font-bold tracking-tight outline-none sm:text-6xl">
        {score} of {TOTAL}
      </h2>
      <p className="mt-3 text-lg text-muted-foreground">
        {shipped === 0 ? "You didn’t ship a single bug." : `You would have shipped ${shipped} bug${shipped === 1 ? "" : "s"}.`}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button
          className="h-11 rounded-md px-6"
          onClick={() =>
            window.open(`https://x.com/intent/post?${new URLSearchParams({ text, url: url() })}`, "_blank", "noopener")
          }
        >
          Post my score on X
        </Button>
        <Button
          variant="outline"
          className="h-11 rounded-md px-6"
          onClick={async () => {
            await navigator.clipboard.writeText(`${text}\n${url()}`);
            setCopied(true);
          }}
        >
          {copied ? "Copied" : "Copy it"}
        </Button>
        <Button variant="ghost" className="h-11 rounded-md px-4" onClick={onRetry}>
          Play again
        </Button>
      </div>

      <div className="mt-10 grid gap-10 md:grid-cols-2">
        <div>
          <h3 className="font-semibold">You against the AI</h3>
          <ol className="mt-4 space-y-3">
            {board.map((row) => (
              <li key={row.name}>
                <div className="flex justify-between text-sm">
                  <span className={cn(row.you && "font-bold")}>{row.name}</span>
                  <span className="tabular-nums">{row.score}</span>
                </div>
                <div aria-hidden className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", row.you ? "bg-accent" : "bg-foreground")}
                    style={{ width: `${(row.score / TOTAL) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-sm text-muted-foreground">Each model read the same ten patches once, without running them.</p>
        </div>
        <div>
          <h3 className="font-semibold">What you decided</h3>
          <ul className="mt-4 space-y-2 text-sm">
            {ROUNDS.map((round, i) => {
              const right = isRight(round, answers[i]);
              const Icon = right ? Check : X;
              return (
                <li key={round.id} className="flex gap-2">
                  <Icon aria-hidden className={cn("mt-0.5 size-4 shrink-0", right ? "text-savings" : "text-destructive")} />
                  <span>
                    <span className="sr-only">{right ? "Right: " : "Wrong: "}</span>
                    {round.title}
                    {!round.correct && round.testsPassed && (
                      <span className="block text-muted-foreground">Passed every test and still broken</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="mt-10 rounded-md border border-border bg-background p-5 sm:p-6">
        <h3 className="font-display text-xl font-bold">Your own agent writes patches like these</h3>
        <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">
          Heldout is a free Claude Code plugin. A second agent, which never sees the code, writes tests from your request
          and shows you what the first one got wrong.
        </p>
        <Link href="/#install" className={cn(buttonVariants(), "mt-4 h-11 rounded-md px-6")}>
          Check my agent’s code
        </Link>
      </div>
    </div>
  );
}

export function MergeOrNot() {
  const [answers, setAnswers] = useState<boolean[]>([]);
  const [index, setIndex] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const round = ROUNDS[index];
  const answered = answers.length > index;

  const next = () => {
    setIndex(index + 1);
    top.current?.scrollIntoView({ block: "start" });
  };

  return (
    <div ref={top} className="scroll-mt-32 rounded-lg border border-border bg-card p-5 sm:p-8 md:scroll-mt-24">
      {!round ? (
        <Score
          answers={answers}
          onRetry={() => {
            setAnswers([]);
            setIndex(0);
          }}
        />
      ) : (
        <>
          <div className="flex items-center gap-4">
            <p className="whitespace-nowrap font-mono text-xs text-muted-foreground">
              Patch {index + 1} of {TOTAL}
            </p>
            <div aria-hidden className="flex flex-1 gap-1">
              {ROUNDS.map((r, i) => (
                <span
                  key={r.id}
                  className={cn(
                    "h-1.5 flex-1 rounded-full",
                    i >= answers.length ? "bg-muted" : isRight(r, answers[i]) ? "bg-accent" : "bg-destructive"
                  )}
                />
              ))}
            </div>
          </div>
          <div className="mt-6">
            <p className="font-mono text-xs text-muted-foreground">{round.project}</p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">{round.title}</h2>
            <p className="mt-3 max-w-3xl leading-relaxed text-muted-foreground">{round.ask}</p>
          </div>
          <div className="mt-5">
            <Diff round={round} />
          </div>
          {answered ? (
            <Verdict key={round.id} round={round} merged={answers[index]} last={index === TOTAL - 1} onNext={next} />
          ) : (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:flex">
              <Button onClick={() => setAnswers([...answers, true])} className="h-12 rounded-md px-8 text-base">
                Merge it
              </Button>
              <Button
                variant="outline"
                onClick={() => setAnswers([...answers, false])}
                className="h-12 rounded-md px-8 text-base"
              >
                Don’t merge
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
