import { PLAN_OPTIONS, PRICING } from "@/lib/pricing";
import { ALL_TOOLS } from "@/lib/tool-meta";
import { MAX_LINES, type Usage } from "@/lib/usage";
import type { AITool, AuditInput, LeadCapture, UseCase } from "@/types";

export const USE_CASES: UseCase[] = [
  "coding",
  "writing",
  "data",
  "research",
  "mixed",
];

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ValidationResult =
  | { ok: true }
  | { ok: false; error: string };

/** Validates audit input shape. Honeypot check is separate. */
export function validateAuditInput(input: unknown): ValidationResult {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid input" };
  }
  const body = input as Partial<AuditInput>;

  if (!Array.isArray(body.tools) || (body.tools.length === 0 && !body.usage)) {
    return { ok: false, error: "Add a usage export or at least one tool" };
  }

  if (body.usage !== undefined) {
    const error = usageError(body.usage);
    if (error) return { ok: false, error };
  }

  if (typeof body.teamSize !== "number" || body.teamSize < 1) {
    return { ok: false, error: "Team size must be at least 1" };
  }

  if (!body.useCase || !USE_CASES.includes(body.useCase)) {
    return { ok: false, error: "Invalid use case" };
  }

  const seenTools = new Set<string>();

  for (const t of body.tools) {
    if (!t || typeof t !== "object") {
      return { ok: false, error: "Invalid tool entry" };
    }
    if (typeof t.tool !== "string" || typeof t.plan !== "string") {
      return { ok: false, error: "Tool and plan are required" };
    }
    if (t.tool !== t.tool.trim() || t.plan !== t.plan.trim()) {
      return { ok: false, error: "Tool and plan cannot be blank" };
    }
    if (typeof t.monthlySpend !== "number" || t.monthlySpend < 0) {
      return { ok: false, error: "Monthly spend must be >= 0" };
    }
    if (typeof t.seats !== "number" || t.seats < 1) {
      return { ok: false, error: "Seats must be at least 1" };
    }

    if (!ALL_TOOLS.includes(t.tool as AITool)) {
      return { ok: false, error: `Unknown tool: ${t.tool}` };
    }

    if (seenTools.has(t.tool)) {
      return { ok: false, error: `Duplicate tool: ${t.tool}` };
    }
    seenTools.add(t.tool);

    const tool = t.tool as AITool;
    if (!PLAN_OPTIONS[tool]?.includes(t.plan)) {
      return { ok: false, error: `Invalid plan "${t.plan}" for ${tool}` };
    }

    if (!PRICING[tool]?.[t.plan]) {
      return { ok: false, error: `Unknown plan "${t.plan}" for ${tool}` };
    }
  }

  return { ok: true };
}

const isAmount = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;

function usageError(usage: Partial<Usage>): string | null {
  if (!usage || typeof usage !== "object" || !Array.isArray(usage.lines)) {
    return "Invalid usage";
  }
  if (usage.lines.length < 1 || usage.lines.length > MAX_LINES) {
    return `Usage must have 1 to ${MAX_LINES} models`;
  }
  if (!isAmount(usage.days) || usage.days < 1 || usage.days > 731) {
    return "Days covered must be between 1 and 731";
  }
  if (usage.billing !== "api" && usage.billing !== "subscription") {
    return "Invalid billing type";
  }
  if (usage.billing === "subscription" && !isAmount(usage.planCost)) {
    return "Enter what the subscription costs per month";
  }
  const ok = usage.lines.every(
    (l) =>
      l &&
      typeof l.model === "string" &&
      l.model.length > 0 &&
      l.model.length <= 100 &&
      typeof l.workload === "string" &&
      l.workload.length <= 200 &&
      [l.input, l.cacheRead, l.cacheWrite, l.output].every(isAmount) &&
      (l.cost === null || isAmount(l.cost))
  );
  return ok ? null : "Invalid usage line";
}

/** Strip honeypot and other non-persisted fields before engine + DB. */
export function toPersistedAuditInput(input: AuditInput): AuditInput {
  return {
    tools: input.tools,
    teamSize: input.teamSize,
    useCase: input.useCase,
    ...(input.usage && {
      usage: {
        days: input.usage.days,
        billing: input.usage.billing,
        ...(input.usage.billing === "subscription" && { planCost: input.usage.planCost }),
        lines: input.usage.lines.map((l) => ({
          model: l.model,
          input: l.input,
          cacheRead: l.cacheRead,
          cacheWrite: l.cacheWrite,
          output: l.output,
          cost: l.cost,
          workload: l.workload.trim(),
        })),
      },
    }),
  };
}

/** Honeypot — bots fill hidden fields. */
export function isHoneypotTriggered(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

/** Audit API returns fake-* ids for honeypot hits — no persisted audit. */
export function isHoneypotResponseId(id: unknown): boolean {
  return typeof id === "string" && id.startsWith("fake-");
}

export function validateLeadInput(input: unknown): ValidationResult {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Invalid input" };
  }
  const body = input as Partial<LeadCapture>;

  if (!body.email || !EMAIL_RE.test(body.email)) {
    return { ok: false, error: "Invalid email" };
  }

  if (!body.auditId || typeof body.auditId !== "string") {
    return { ok: false, error: "Missing auditId" };
  }

  if (
    body.teamSize !== undefined &&
    (typeof body.teamSize !== "number" || body.teamSize < 1)
  ) {
    return { ok: false, error: "Invalid teamSize" };
  }

  return { ok: true };
}
