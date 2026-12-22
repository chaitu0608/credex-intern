"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import SpendForm from "@/components/spend-form/spend-form";
import { useHydrated } from "@/lib/use-hydrated";
import { isHoneypotResponseId } from "@/lib/validation";
import type { AuditInput } from "@/types";

export function BillAudit() {
  const router = useRouter();
  const hydrated = useHydrated();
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
    <section
      id="audit-form"
      aria-label="Your AI bill"
      className="mt-10 rounded-lg border border-border bg-card p-4 sm:p-6"
    >
      {hydrated ? <SpendForm onSubmit={handleSubmit} isLoading={isLoading} /> : <div className="h-96" />}
    </section>
  );
}
