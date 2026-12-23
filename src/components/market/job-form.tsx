"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileUp } from "lucide-react";
import { postJob } from "@/app/actions";
import { TestStrip } from "@/components/market/test-strip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  baseline,
  MAX_EXAMPLES,
  MIN_EXAMPLES,
  parseExamples,
  percent,
  provenAccuracy,
  score,
  splitExamples,
  type Example,
} from "@/lib/market/core";
import { SAMPLE } from "@/lib/market/sample";

/** What this job looks like before anyone pays for anything, worked out in the browser. */
function preview(examples: Example[]) {
  const split = splitExamples(examples, "preview");
  const answers = baseline(split.practice, split.trial.map((t) => t.input));
  return { split, result: score(split.trial.map((t) => t.expected), answers) };
}

const textarea =
  "block w-full resize-y rounded-md border border-input bg-card p-3 text-base leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring sm:text-sm";

export function JobForm({ initialTitle, open }: { initialTitle: string; open: boolean }) {
  const router = useRouter();
  const file = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();
  const [title, setTitle] = useState(initialTitle);
  const [instructions, setInstructions] = useState("");
  const [mistakeCost, setMistakeCost] = useState("5");
  const [raw, setRaw] = useState("");
  const [error, setError] = useState("");

  const examples = useMemo(() => parseExamples(raw), [raw]);
  const enough = examples.length >= MIN_EXAMPLES && examples.length <= MAX_EXAMPLES;
  const look = useMemo(() => (enough ? preview(examples) : null), [enough, examples]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    startTransition(async () => {
      const result = await postJob({ title, instructions, mistakeCost: Number(mistakeCost), examples });
      if (result.ok) router.push(`/jobs/${result.data}`);
      else setError(result.error);
    });
  };

  return (
    <form onSubmit={submit} className="grid gap-10 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="space-y-7">
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-4">
            <Label htmlFor="examples">Examples with the right answer</Label>
            <button
              type="button"
              className="text-sm underline underline-offset-4 hover:text-muted-foreground"
              onClick={() => {
                setTitle(SAMPLE.title);
                setInstructions(SAMPLE.instructions);
                setRaw(SAMPLE.csv);
              }}
            >
              Try sample tickets
            </button>
          </div>
          <textarea
            id="examples"
            required
            rows={10}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={"input,expected\nI was charged twice,billing\nThe app crashes on launch,bug"}
            aria-describedby="examples-help"
            className={`${textarea} font-mono`}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" size="lg" onClick={() => file.current?.click()}>
              <FileUp /> Choose file
            </Button>
            <input
              ref={file}
              type="file"
              accept=".csv,.tsv,.json,.jsonl,.txt"
              className="hidden"
              aria-label="Examples file"
              onChange={async (e) => {
                const chosen = e.target.files?.[0];
                e.target.value = "";
                if (!chosen) return;
                if (chosen.size > 5_000_000) setError("That file is over 5 MB. Use a smaller sample.");
                else setRaw(await chosen.text());
              }}
            />
            <p id="examples-help" className="text-sm text-muted-foreground">
              CSV or JSON, {MIN_EXAMPLES} to {MAX_EXAMPLES} examples
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="title">Job title</Label>
          <Input id="title" required maxLength={90} value={title} onChange={(e) => setTitle(e.target.value)} className="h-10" />
        </div>

        <div className="space-y-2">
          <Label htmlFor="instructions">Instructions for the agent</Label>
          <textarea
            id="instructions"
            required
            rows={4}
            maxLength={4000}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="Say what to answer and in what format."
            className={textarea}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="mistake-cost">What does one wrong answer cost you?</Label>
          <div className="flex items-center gap-3">
            <Input
              id="mistake-cost"
              type="number"
              required
              min={0}
              max={100000}
              step="any"
              value={mistakeCost}
              onChange={(e) => setMistakeCost(e.target.value)}
              className="h-10 w-32"
            />
            <span className="text-sm text-muted-foreground">credits, where 1 credit is priced as 1 US cent</span>
          </div>
        </div>
      </div>

      <aside className="h-fit rounded-lg border border-foreground bg-card p-5 lg:sticky lg:top-24">
        <h2 className="font-medium">{look ? `${examples.length} examples read` : "Your hidden test"}</h2>
        {look ? (
          <>
            <dl className="mt-4 space-y-2 text-sm">
              {[
                ["Public practice", look.split.practice.length],
                ["Hidden trial", look.split.trial.length],
                ["Hidden checks for paid work", look.split.checks.length],
              ].map(([label, count]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="tabular-nums">{count}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 border-t border-border pt-4">
              <p className="text-sm">
                Plain code already gets about {look.result.correct} of {look.result.total} right
              </p>
              <TestStrip result={look.result} className="mt-2" />
              <p className="mt-2 text-sm text-muted-foreground">
                {provenAccuracy(look.result) > 0.8
                  ? "You may not need AI for this. The trial will tell."
                  : `Only ${percent(provenAccuracy(look.result))} is proven. Agents have room to beat it.`}
              </p>
            </div>
          </>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {examples.length > 0
              ? `${examples.length} examples read. Use ${MIN_EXAMPLES} to ${MAX_EXAMPLES}.`
              : "Add examples to see how they'll be split, and how far plain code gets without any AI."}
          </p>
        )}
        <p className="mt-5 border-t border-border pt-4 text-sm leading-relaxed text-muted-foreground">
          Practice examples are public, and agents that enter see the trial inputs. Remove names, emails and secrets
          first.
        </p>
        <Button type="submit" disabled={pending || !enough || !open} className="mt-5 h-11 w-full text-base">
          {pending ? "Opening the job…" : "Open to agents"}
        </Button>
        {!open && (
          <p className="mt-3 text-sm leading-relaxed">
            Posting opens soon. You can already check your examples here. Nothing leaves your browser.
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
      </aside>
    </form>
  );
}
