"use client";

import { useState } from "react";
import { Check, Lock, Play, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { runInWorker, TASKS, type CheckResult, type RunOutcome } from "@/lib/playground";
import { cn } from "@/lib/utils";

const passed = (results: CheckResult[]) => results.filter((r) => r.passed).length;

function Results({ title, outcome }: { title: string; outcome: RunOutcome }) {
  if ("error" in outcome) {
    return (
      <div>
        <h4 className="text-sm font-semibold">{title}</h4>
        <p className="mt-2 text-sm text-destructive [overflow-wrap:anywhere]">{outcome.error}</p>
      </div>
    );
  }
  const { results } = outcome;
  const clean = passed(results) === results.length;
  return (
    <div>
      <h4 className="flex items-center gap-2 text-sm font-semibold">
        <span aria-hidden className={cn("size-2 rounded-full", clean ? "bg-accent" : "bg-destructive")} />
        {title}: {passed(results)} of {results.length} passed
      </h4>
      <ul className="mt-2 divide-y divide-border rounded-md border border-border bg-background">
        {results.map((r) => (
          <li key={r.name} className="flex gap-2.5 px-3 py-2 text-sm">
            {r.passed ? (
              <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-savings" />
            ) : (
              <X aria-hidden className="mt-0.5 size-4 shrink-0 text-destructive" />
            )}
            <span className="min-w-0">
              <span className="sr-only">{r.passed ? "Passed: " : "Failed: "}</span>
              {r.name}
              {!r.passed && (
                <span className="mt-1 block space-y-0.5 text-xs text-muted-foreground [overflow-wrap:anywhere]">
                  {r.rule && <span className="block">Your request says: “{r.rule}”</span>}
                  <span className="block font-mono">expected {r.expected}</span>
                  <span className="block font-mono">got {r.got}</span>
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Real tests on real code, run in the visitor's browser. */
export function Playground() {
  const [task, setTask] = useState(TASKS[0]);
  const [code, setCode] = useState(task.code);
  const [visible, setVisible] = useState<RunOutcome | null>(null);
  const [hidden, setHidden] = useState<RunOutcome | null>(null);
  const [running, setRunning] = useState(false);

  const change = (next: string) => {
    setCode(next);
    setVisible(null);
    setHidden(null);
  };

  const run = async (source: string, withHidden: boolean) => {
    setRunning(true);
    const [seen, unseen] = await Promise.all([
      runInWorker(source, task.fn, task.visible),
      withHidden ? runInWorker(source, task.fn, task.hidden) : null,
    ]);
    setVisible(seen);
    setHidden(unseen);
    setRunning(false);
  };

  const [bug, repair] = task.fix;
  const caught = hidden && "results" in hidden && passed(hidden.results) < hidden.results.length;
  const clean = hidden && "results" in hidden && !caught;

  return (
    <div>
      <div role="group" aria-label="Pick a task" className="flex flex-wrap gap-2">
        {TASKS.map((t) => (
          <Button
            key={t.id}
            variant={t === task ? "default" : "outline"}
            aria-pressed={t === task}
            disabled={running}
            className="h-10 rounded-md px-4"
            onClick={() => {
              setTask(t);
              change(t.code);
            }}
          >
            {t.title}
          </Button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          <div>
            <h3 className="text-sm font-semibold">What you asked for</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{task.request}</p>
          </div>
          <div>
            <label htmlFor="playground-code" className="text-sm font-semibold">
              What the agent wrote <span className="font-normal text-muted-foreground">(you can edit it)</span>
            </label>
            <textarea
              id="playground-code"
              value={code}
              onChange={(e) => change(e.target.value)}
              disabled={running}
              rows={task.code.split("\n").length + 1}
              wrap="off"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              className="mt-2 block w-full resize-y overflow-x-auto rounded-md border border-input bg-background p-4 font-mono text-[13px] leading-6 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        <div aria-live="polite" className="min-w-0 space-y-5">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={running} onClick={() => run(code, false)} className="h-10 rounded-md px-4">
              <Play /> Run visible tests
            </Button>
            <Button disabled={running} onClick={() => run(code, true)} className="h-10 rounded-md px-4">
              <Lock /> Run hidden tests
            </Button>
          </div>
          {!visible && (
            <p className="text-sm leading-relaxed text-muted-foreground">
              Start with the visible tests, the ones the agent could see. Then run the hidden ones.
            </p>
          )}
          {visible && <Results title="Visible tests" outcome={visible} />}
          {hidden && <Results title="Hidden tests" outcome={hidden} />}
          {caught && code.includes(bug) && (
            <div className="rounded-md border border-border bg-background p-4 text-sm">
              <p className="leading-relaxed">{task.why}</p>
              <Button
                variant="outline"
                className="mt-3 h-10 rounded-md px-4"
                onClick={() => {
                  const fixed = code.replace(bug, () => repair);
                  setCode(fixed);
                  void run(fixed, true);
                }}
              >
                Fix the line and run again
              </Button>
            </div>
          )}
          {clean && <p className="text-sm font-medium">Now the code does what the request says.</p>}
        </div>
      </div>
    </div>
  );
}
