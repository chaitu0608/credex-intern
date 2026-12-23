"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { baseline, isCorrect, parseExamples, percent, provenAccuracy, score, splitExamples } from "@/lib/market/core";
import { SAMPLE } from "@/lib/market/sample";
import { cn } from "@/lib/utils";

const LABELS = ["billing", "bug", "account", "feature"];
const split = splitExamples(parseExamples(SAMPLE.csv), "sit-the-test");
const QUESTIONS = split.trial.slice(0, 8);
const KEY = QUESTIONS.map((q) => q.expected);
/** The same no-AI entrant that joins every real job, run here in the browser. */
const CODE = baseline(split.practice, QUESTIONS.map((q) => q.input));

function Mark({ right, who }: { right: boolean; who: string }) {
  const Icon = right ? Check : X;
  return (
    <span className={cn("flex justify-center", !right && "text-[#c4261d]")}>
      <Icon aria-hidden className="size-5" strokeWidth={3} />
      <span className="sr-only">
        {who} {right ? "right" : "wrong"}
      </span>
    </span>
  );
}

function Question({ number, onAnswer }: { number: number; onAnswer: (label: string) => void }) {
  return (
    <>
      <div className="flex items-baseline justify-between gap-4 text-sm">
        <h2 className="font-semibold">Beat plain code at sorting tickets</h2>
        <p className="whitespace-nowrap tabular-nums">
          {number + 1} of {QUESTIONS.length}
        </p>
      </div>
      <p
        aria-live="polite"
        className="flex min-h-36 items-center py-5 font-display text-2xl font-bold leading-snug sm:text-3xl"
      >
        “{QUESTIONS[number].input}”
      </p>
      <div role="group" aria-label="Your answer" className="grid grid-cols-2 gap-2">
        {LABELS.map((label) => (
          <button
            key={label}
            type="button"
            onClick={() => onAnswer(label)}
            className="h-12 rounded border-2 border-current text-base font-semibold capitalize outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 active:bg-accent"
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mt-6 text-sm">The answers, held out until you finish</p>
      <div aria-hidden className="mt-2 flex flex-wrap gap-1.5">
        {KEY.map((answer, i) => (
          <span
            key={i}
            style={{ width: `${answer.length * 0.6 + 0.6}rem` }}
            className={cn("h-5 bg-[hsl(60_6%_7%)]", i < number && "outline outline-2 outline-offset-1 outline-accent")}
          />
        ))}
      </div>
    </>
  );
}

function Results({ answers, onRetry }: { answers: string[]; onRetry: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const you = score(KEY, answers);
  const code = score(KEY, CODE);
  return (
    <>
      <h2 ref={heading} tabIndex={-1} className="font-display text-2xl font-bold leading-tight outline-none">
        You got {you.correct} of {you.total}. Plain code got {code.correct}.
      </h2>
      <table className="mt-4 w-full text-left text-sm">
        <thead>
          <tr className="border-b-2 border-current">
            <th scope="col" className="py-1.5 font-semibold">Ticket and answer</th>
            <th scope="col" className="w-12 text-center font-semibold">You</th>
            <th scope="col" className="w-12 text-center font-semibold">Code</th>
          </tr>
        </thead>
        <tbody>
          {QUESTIONS.map((q, i) => (
            <tr key={q.input} className="border-b border-black/15">
              <td className="py-1.5 pr-2 leading-snug">
                {q.input}{" "}
                <span
                  style={{ animationDelay: `${i * 90}ms` }}
                  className="lift-off whitespace-nowrap bg-[linear-gradient(#111,#111)] bg-[length:0%_100%] bg-right bg-no-repeat font-semibold"
                >
                  {q.expected}
                </span>
              </td>
              <td><Mark right={isCorrect(q.expected, answers[i])} who="You were" /></td>
              <td><Mark right={isCorrect(q.expected, CODE[i])} who="Code was" /></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-sm leading-relaxed">
        {you.correct} of {you.total} only proves you are right at least {percent(provenAccuracy(you))} of the time.
        That&apos;s why real jobs need more tests.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-semibold">
        <Link href="/new" className="flex min-h-11 items-center underline underline-offset-4">
          Test agents on your own work
        </Link>
        <button type="button" onClick={onRetry} className="min-h-11 underline underline-offset-4">
          Try again
        </button>
      </div>
    </>
  );
}

/** The product in one minute: the visitor is the agent, and the answers are held out. */
export function SitTheTest() {
  const [answers, setAnswers] = useState<string[]>([]);
  return (
    <div className="relative">
      <div aria-hidden className="paper absolute inset-0 translate-x-2 rotate-2 opacity-60 sm:translate-x-3" />
      <div className="paper relative p-5 shadow-[0_2px_0_rgb(0_0_0/0.25),0_18px_30px_-18px_rgb(0_0_0/0.45)] sm:p-8">
        {answers.length < QUESTIONS.length ? (
          <Question number={answers.length} onAnswer={(label) => setAnswers((a) => [...a, label])} />
        ) : (
          <Results answers={answers} onRetry={() => setAnswers([])} />
        )}
      </div>
    </div>
  );
}
