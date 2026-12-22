"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { LandingSections } from "@/components/landing/landing-sections";
import { PageShell } from "@/components/layout/page-shell";
import SpendForm from "@/components/spend-form/spend-form";
import { isHoneypotResponseId } from "@/lib/validation";
import type { AuditInput } from "@/types";

export default function HomePage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (input: AuditInput) => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (res.status === 429) {
        throw new Error("Too many audits from this network. Try again in about an hour.");
      }
      if (!res.ok) throw new Error(data.error ?? "Audit failed");
      if (isHoneypotResponseId(data.id)) return setIsLoading(false);
      router.push(`/audit/${data.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Something went wrong");
      setIsLoading(false);
    }
  };

  return (
    <PageShell>
      <section className="pb-10 pt-8 sm:pt-14">
        <h1 className="font-display max-w-3xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
          Find the waste in your AI bill. Leave with the fixes.
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
          Bring a usage export or an invoice. SpendSense checks every model and seat against
          today&apos;s prices, then gives you a prompt your coding agent can run for each fix.
        </p>
      </section>

      <section
        id="audit-form"
        aria-label="Your AI bill"
        className="scroll-mt-20 rounded-xl border border-border bg-card p-4 sm:p-6"
      >
        <SpendForm onSubmit={handleSubmit} isLoading={isLoading} />
      </section>

      <LandingSections />
    </PageShell>
  );
}
