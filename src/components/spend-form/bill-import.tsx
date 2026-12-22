"use client";

import { useRef, useState } from "react";
import { FileUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_LINES, parseUsage, type Usage } from "@/lib/usage";
import { cn } from "@/lib/utils";
import type { ToolEntry } from "@/types";

const SAMPLE: Usage = {
  days: 30,
  billing: "api",
  lines: [
    { model: "claude-opus-4-8", input: 210e6, cacheRead: 0, cacheWrite: 0, output: 9e6, cost: null, workload: "Nightly job that tags support tickets by topic" },
    { model: "claude-sonnet-4-6", input: 160e6, cacheRead: 20e6, cacheWrite: 4e6, output: 22e6, cost: null, workload: "Customer support chat on our website" },
    { model: "gpt-5.5", input: 40e6, cacheRead: 90e6, cacheWrite: 0, output: 11e6, cost: null, workload: "Coding agent that opens pull requests" },
  ],
};

const JOBS = [
  "Coding agent",
  "Customer support chat",
  "Classifying or tagging data",
  "Extracting fields from documents",
  "Nightly batch job",
  "Research and analysis",
];

const tokens = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1e3)}K`;

const size = (l: Usage["lines"][number]) =>
  l.cost ?? l.input + l.cacheRead + l.cacheWrite + l.output;

interface BillImportProps {
  usage: Usage | null;
  onUsage: (usage: Usage | null) => void;
  onTools: (tools: ToolEntry[], teamSize: number | null) => void;
}

export function BillImport({ usage, onUsage, onTools }: BillImportProps) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function read(raw: string) {
    if (!raw.trim()) return;
    const parsed = parseUsage(raw);
    if (parsed) {
      const lines = [...parsed.lines].sort((a, b) => size(b) - size(a));
      const fromLocalLogs = raw.includes("modelBreakdowns");
      onUsage({
        days: parsed.days,
        billing: fromLocalLogs ? "subscription" : "api",
        ...(fromLocalLogs && { planCost: 100 }),
        lines: lines.slice(0, MAX_LINES),
      });
      const left = lines.length - MAX_LINES;
      setStatus({
        ok: true,
        message: `Read ${lines.length} model${lines.length === 1 ? "" : "s"}.${left > 0 ? ` Kept the ${MAX_LINES} largest.` : ""}`,
      });
      setText("");
      return;
    }
    setReading(true);
    setStatus(null);
    try {
      const res = await fetch("/api/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: raw.slice(0, 20_000) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (!data.tools.length) {
        setStatus({
          ok: false,
          message: "No AI tools or token counts found in that. Try a usage export, or add tools below.",
        });
        return;
      }
      onTools(data.tools, data.teamSize);
      setText("");
      setStatus({
        ok: true,
        message: `Found ${data.tools.length} subscription${data.tools.length === 1 ? "" : "s"}. Check the plans, seats and prices below.`,
      });
    } catch (e) {
      setStatus({ ok: false, message: e instanceof Error && e.message ? e.message : "Could not read that" });
    } finally {
      setReading(false);
    }
  }

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 20_000_000) {
      setStatus({ ok: false, message: "That file is over 20 MB. Export a shorter date range." });
      return;
    }
    await read(await file.text());
  };

  const patch = (change: Partial<Usage>) => usage && onUsage({ ...usage, ...change });

  return (
    <div className="space-y-5">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void readFile(e.dataTransfer.files[0]);
        }}
        className={cn(
          "rounded-lg border border-input bg-background transition-colors focus-within:border-foreground/40",
          dragging && "border-accent bg-accent/5"
        )}
      >
        <label htmlFor="bill" className="sr-only">
          Usage export, invoice or list of tools
        </label>
        <textarea
          id="bill"
          rows={5}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={"Paste or drop a usage export, an invoice, or just a list:\nCursor Business, 8 seats, $320\nChatGPT Team, 5 seats, $125"}
          className="block w-full resize-y rounded-t-lg bg-transparent p-4 text-sm leading-relaxed outline-none placeholder:text-muted-foreground"
        />
        <div className="flex flex-wrap items-center gap-2 border-t border-border p-3">
          <Button type="button" onClick={() => void read(text)} disabled={!text.trim() || reading}>
            {reading ? "Reading…" : "Read it"}
          </Button>
          <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
            <FileUp className="h-4 w-4" /> Choose file
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.tsv,.json,.txt"
            className="hidden"
            aria-label="Usage file"
            onChange={(e) => {
              void readFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => {
              onUsage(SAMPLE);
              setStatus({ ok: true, message: "Loaded sample numbers, not real data." });
            }}
            className="px-2 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Try sample data
          </button>
        </div>
      </div>

      <p role="status" className={cn("text-sm", status?.ok ? "text-foreground" : "text-destructive", !status && "hidden")}>
        {status?.message}
      </p>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
          Where do I get a usage export?
        </summary>
        <dl className="mt-3 grid gap-3 text-muted-foreground sm:grid-cols-3">
          <div>
            <dt className="font-medium text-foreground">Claude Code or Codex</dt>
            <dd className="mt-1">
              Run <code className="rounded bg-muted px-1 py-0.5 text-xs text-foreground">npx ccusage@latest monthly --json</code> and paste the output.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-foreground">Anthropic or OpenAI API</dt>
            <dd className="mt-1">Open Usage in the console and export the CSV.</dd>
          </div>
          <div>
            <dt className="font-medium text-foreground">Anything else</dt>
            <dd className="mt-1">Any CSV works if it has a model column and input and output token columns.</dd>
          </div>
        </dl>
      </details>

      {usage && (
        <section aria-label="Token usage" className="rounded-lg border border-border">
          <div className="flex items-start justify-between gap-4 border-b border-border p-4">
            <div>
              <h3 className="text-sm font-semibold">What does each model do for you?</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                This decides whether a cheaper model would be good enough. Leave out names and secrets, since reports can be shared.
              </p>
            </div>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Remove token usage" onClick={() => onUsage(null)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <ul className="divide-y divide-border">
            {usage.lines.map((line, i) => (
              <li key={line.model} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:items-center">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{line.model}</p>
                  <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
                    {tokens(line.input + line.cacheRead + line.cacheWrite)} in, {tokens(line.output)} out
                    {line.cost !== null && `, $${Math.round(line.cost).toLocaleString()}`}
                  </p>
                </div>
                <Input
                  aria-label={`What ${line.model} is used for`}
                  list="jobs"
                  maxLength={200}
                  value={line.workload}
                  placeholder="e.g. tags incoming support tickets"
                  onChange={(e) =>
                    patch({
                      lines: usage.lines.map((l, j) => (j === i ? { ...l, workload: e.target.value } : l)),
                    })
                  }
                />
              </li>
            ))}
          </ul>
          <datalist id="jobs">
            {JOBS.map((j) => <option key={j} value={j} />)}
          </datalist>
          <div className="grid gap-4 border-t border-border p-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="usage-days">Days covered</Label>
              <Input
                id="usage-days"
                type="number"
                min={1}
                max={731}
                value={usage.days}
                onChange={(e) => patch({ days: Number(e.target.value) })}
              />
            </div>
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium leading-none">How you pay</legend>
              <div className="flex h-9 items-center gap-4 text-sm">
                {(["api", "subscription"] as const).map((b) => (
                  <label key={b} className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name="billing"
                      className="accent-[hsl(var(--accent))]"
                      checked={usage.billing === b}
                      onChange={() => patch({ billing: b, planCost: b === "subscription" ? usage.planCost ?? 100 : undefined })}
                    />
                    {b === "api" ? "Per token" : "Flat plan"}
                  </label>
                ))}
              </div>
            </fieldset>
            {usage.billing === "subscription" && (
              <div className="space-y-2">
                <Label htmlFor="plan-cost">Plan cost per month ($)</Label>
                <Input
                  id="plan-cost"
                  type="number"
                  min={0}
                  value={usage.planCost ?? 0}
                  onChange={(e) => patch({ planCost: Number(e.target.value) })}
                />
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
