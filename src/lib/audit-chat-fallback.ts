import { getTotalMonthlySpend } from "@/lib/audit-metrics";
import { estimateCredexCredits } from "@/lib/credex-credits";
import type { AuditResult } from "@/types";

/**
 * Deterministic answers grounded in the audit, used when OpenAI is not
 * configured or fails. Covers the starter prompts and common questions.
 */
export function answerFromAudit(audit: AuditResult, question: string): string {
  const q = question.toLowerCase();
  const spend = getTotalMonthlySpend(audit.input.tools);
  const actionable = audit.recommendations
    .filter((r) => r.savings > 0)
    .sort((a, b) => b.savings - a.savings);
  const top = actionable[0];

  if (/credex|credit|discount/.test(q)) {
    const est = estimateCredexCredits(spend, audit.totalMonthlySavings);
    if (!est.eligible) {
      return `Credex sells discounted AI credits. After the fixes your stack is about $${est.optimizedMonthlySpend}/mo, which is small enough that a credits quote probably isn't worth it yet.`;
    }
    return `Credex sells discounted AI credits sourced from companies that over-committed. After the fixes you'd spend about $${est.optimizedMonthlySpend}/mo; credits could take roughly another $${est.creditsSavingsLow}–$${est.creditsSavingsHigh}/mo off. That's an illustrative range — Credex quotes per stack.`;
  }

  if (/optimal|right.?sized|already|good|fine/.test(q)) {
    if (actionable.length === 0) {
      return `Yes — at ~$${spend}/mo across ${audit.input.tools.length} tool(s), we found no clear savings. We won't invent any.`;
    }
    return `Not quite. ${actionable.length} of ${audit.input.tools.length} tools have a cheaper fit, worth $${audit.totalMonthlySavings}/mo ($${audit.totalAnnualSavings}/yr) in total.`;
  }

  if (/first|start|priority|biggest|most|top/.test(q)) {
    if (!top) {
      return "Nothing urgent — your stack is right-sized. Re-run the audit when your team or tools change.";
    }
    return `Start with ${top.toolName}: ${top.recommendedAction}. That alone saves $${top.savings}/mo. ${top.reason}`;
  }

  const tool = audit.recommendations.find((r) =>
    q.includes(r.toolName.toLowerCase()) || q.includes(r.tool.replace("-", " "))
  );
  if (tool) {
    return tool.savings > 0
      ? `${tool.toolName} (${tool.currentPlan}): ${tool.recommendedAction} — save $${tool.savings}/mo. ${tool.reason}`
      : `${tool.toolName} (${tool.currentPlan}) looks right-sized. ${tool.reason}`;
  }

  return `Your audit: ~$${spend}/mo across ${audit.input.tools.length} tool(s), $${audit.totalMonthlySavings}/mo in savings found.${top ? ` Biggest win: ${top.toolName} — ${top.recommendedAction}.` : ""} Ask about a specific tool, what to do first, or Credex.`;
}
