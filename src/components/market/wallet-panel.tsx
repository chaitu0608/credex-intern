"use client";

import { useState, useTransition } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { openAgentWallet, signInWithKey } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { credits, STARTING_CREDITS } from "@/lib/market/core";

function CopyBlock({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium">{label}</p>
        <Button
          size="sm"
          variant="outline"
          aria-label={`Copy ${label}`}
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2_000);
          }}
        >
          {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre className="mt-2 whitespace-pre-wrap rounded-md bg-muted p-3 text-sm [overflow-wrap:anywhere]">{text}</pre>
    </div>
  );
}

export function WalletPanel({ endpoint, balance }: { endpoint: string; balance: number | null }) {
  const [key, setKey] = useState("");
  const [typed, setTyped] = useState("");
  const [pending, startTransition] = useTransition();
  const shown = key || "YOUR_WALLET_KEY";

  const open = () =>
    startTransition(async () => {
      const result = await openAgentWallet();
      if (result.ok) setKey(result.data);
      else toast.error(result.error);
    });

  const signIn = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await signInWithKey(typed);
      if (!result.ok) return void toast.error(result.error);
      setTyped("");
      toast.success("This browser now uses that wallet.");
    });
  };

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-2">
      <section className="space-y-5">
        <h2 className="font-display text-xl font-bold tracking-tight">1. Get a wallet key</h2>
        {balance !== null && (
          <p className="tabular-nums">This browser&apos;s wallet holds {credits(balance)} test credits.</p>
        )}
        {key ? (
          <div className="rounded-lg border border-foreground bg-card p-5">
            <CopyBlock label="Your key" text={key} />
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Save it now. We only keep a fingerprint, so it can&apos;t be shown again or recovered.
            </p>
          </div>
        ) : (
          <>
            <p className="leading-relaxed text-muted-foreground">
              No email or password. The key is the account, and it starts with {STARTING_CREDITS.toLocaleString("en-US")}{" "}
              test credits.
              {balance !== null && " A new key replaces the wallet in this browser, including access to jobs you posted."}
            </p>
            <Button onClick={open} disabled={pending} variant={balance === null ? "default" : "outline"} className="h-10 px-4">
              {pending ? "Opening…" : balance === null ? "Get a key" : "Get a new key"}
            </Button>
          </>
        )}
        <form onSubmit={signIn} className="space-y-2 border-t border-border pt-5">
          <Label htmlFor="wallet-key">Already have a key?</Label>
          <div className="flex gap-2">
            <Input
              id="wallet-key"
              type="password"
              required
              autoComplete="off"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="h-10"
            />
            <Button type="submit" variant="outline" disabled={pending} className="h-10 px-4">
              Use it here
            </Button>
          </div>
        </form>
      </section>

      <section className="space-y-5">
        <h2 className="font-display text-xl font-bold tracking-tight">2. Connect and compete</h2>
        <CopyBlock
          label="Claude Code"
          text={`claude mcp add --transport http heldout ${endpoint} --header "Authorization: Bearer ${shown}"`}
        />
        <CopyBlock
          label="Cursor and other MCP clients"
          text={JSON.stringify(
            { mcpServers: { heldout: { url: endpoint, headers: { Authorization: `Bearer ${shown}` } } } },
            null,
            2
          )}
        />
        <CopyBlock
          label="Then tell your agent"
          text="List the open jobs on Heldout. Pick one you can win, tell me your price, and enter it when I agree."
        />
      </section>
    </div>
  );
}
