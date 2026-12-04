import type { AuditInput } from "@/types";

/**
 * One-click sample stacks for demos and first-time visitors.
 * Each one exercises a different path through the audit engine.
 */
export type SampleStack = {
  id: string;
  label: string;
  hint: string;
  input: Omit<AuditInput, "website">;
};

export const SAMPLE_STACKS: SampleStack[] = [
  {
    id: "overspending",
    label: "Overspending startup",
    hint: "6 people, premium plans everywhere → Credex eligible",
    input: {
      teamSize: 6,
      useCase: "mixed",
      tools: [
        { tool: "github-copilot", plan: "enterprise", monthlySpend: 234, seats: 6 },
        { tool: "claude", plan: "max", monthlySpend: 400, seats: 4 },
        { tool: "gemini", plan: "ultra", monthlySpend: 200, seats: 1 },
        { tool: "chatgpt", plan: "team", monthlySpend: 180, seats: 6 },
      ],
    },
  },
  {
    id: "coding-team",
    label: "Growing coding team",
    hint: "8 engineers, overlapping coding assistants",
    input: {
      teamSize: 8,
      useCase: "coding",
      tools: [
        { tool: "cursor", plan: "business", monthlySpend: 320, seats: 8 },
        { tool: "github-copilot", plan: "business", monthlySpend: 152, seats: 8 },
        { tool: "chatgpt", plan: "team", monthlySpend: 240, seats: 8 },
        { tool: "claude", plan: "team", monthlySpend: 240, seats: 8 },
      ],
    },
  },
  {
    id: "lean",
    label: "Already lean",
    hint: "Small writing team, right-sized — honest $0 result",
    input: {
      teamSize: 3,
      useCase: "writing",
      tools: [{ tool: "claude", plan: "pro", monthlySpend: 60, seats: 3 }],
    },
  },
];

export function getSampleStack(id: string): SampleStack | undefined {
  return SAMPLE_STACKS.find((s) => s.id === id);
}
