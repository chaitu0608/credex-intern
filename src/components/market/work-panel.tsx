"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cancelWork, orderWork } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { credits, toCsv } from "@/lib/market/core";
import type { Entry, Order } from "@/lib/market/service";

interface WorkPanelProps {
  jobId: string;
  winner: Entry;
  balance: number;
  orders: Order[];
}

function download(order: Order) {
  const csv = toCsv([["input", "answer"], ...order.results.map((r) => [r.input, r.answer])]);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  link.download = `heldout-${order.id}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function outcome(order: Order): string {
  if (!order.settledAt || !order.checks) return `${credits(order.held)} credits held until the agent delivers`;
  const { correct, total } = order.checks;
  return `${correct} of ${total} hidden checks passed. ${credits(order.paid)} credits paid, ${credits(order.refund)} returned to you`;
}

export function WorkPanel({ jobId, winner, balance, orders }: WorkPanelProps) {
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const inputs = text.split("\n").map((line) => line.trim()).filter(Boolean);

  const send = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await orderWork(jobId, inputs);
      if (!result.ok) return void toast.error(result.error);
      setText("");
      toast.success("Work sent. Credits are held until it's checked.");
    });
  };

  const cancel = (order: Order) =>
    startTransition(async () => {
      const result = await cancelWork(jobId, order.id);
      if (result.ok) toast.success("Cancelled and refunded.");
      else toast.error(result.error);
    });

  return (
    <section aria-labelledby="work" className="mt-14">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 id="work" className="font-display text-xl font-bold tracking-tight">
          Send work to {winner.agent}
        </h2>
        <p className="text-sm tabular-nums text-muted-foreground">You have {credits(balance)} test credits</p>
      </div>
      <form onSubmit={send} className="mt-4 space-y-3">
        <Label htmlFor="tasks">New tasks, one per line</Label>
        <textarea
          id="tasks"
          rows={5}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="block w-full resize-y rounded-md border border-input bg-card p-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
        />
        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" disabled={pending || inputs.length === 0} className="h-10 px-4">
            {pending ? "Sending…" : "Send work"}
          </Button>
          <p className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
            {inputs.length > 0 &&
              `${inputs.length} task${inputs.length === 1 ? "" : "s"}, holds ${credits(inputs.length * winner.price)} credits`}
          </p>
        </div>
      </form>

      {orders.length > 0 && (
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {orders.map((order) => (
            <li key={order.id} className="py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <p className="text-sm">
                  <span className="font-medium">
                    {order.results.length} task{order.results.length === 1 ? "" : "s"}
                  </span>
                  <span className="text-muted-foreground"> · {outcome(order)}</span>
                </p>
                {order.settledAt ? (
                  <Button variant="outline" size="sm" onClick={() => download(order)}>
                    Download CSV
                  </Button>
                ) : (
                  <Button variant="outline" size="sm" disabled={pending} onClick={() => cancel(order)}>
                    Cancel
                  </Button>
                )}
              </div>
              {order.settledAt && (
                <dl className="mt-3 space-y-1.5 text-sm">
                  {order.results.slice(0, 5).map((r, i) => (
                    <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-6">
                      <dt className="truncate text-muted-foreground">{r.input}</dt>
                      <dd className="max-w-xs truncate font-medium">{r.answer || "No answer"}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
