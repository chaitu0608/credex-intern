import type { TokenPlan, Usage } from "@/lib/usage";

/** Supported AI tool identifiers */
export type AITool =
  | "cursor"
  | "github-copilot"
  | "claude"
  | "chatgpt"
  | "anthropic-api"
  | "openai-api"
  | "gemini"
  | "windsurf";

/** Primary team use case for audit recommendations */
export type UseCase = "coding" | "writing" | "data" | "research" | "mixed";

/** One tool row from the spend form */
export interface ToolEntry {
  tool: AITool;
  plan: string;
  /** What the user is currently paying per month */
  monthlySpend: number;
  seats: number;
}

/** Full audit form submission */
export interface AuditInput {
  tools: ToolEntry[];
  teamSize: number;
  useCase: UseCase;
  /** Token bill, when the customer brought a usage export */
  usage?: Usage;
  /** What we found in it. Set by the server, never accepted from the client. */
  tokenPlan?: TokenPlan;
  /** Honeypot — should always be empty */
  website?: string;
}

export type RecommendationType =
  | "downgrade"
  | "switch-tool"
  | "right-sized"
  | "optimize-seats"
  | "review-usage";

/** Per-tool audit recommendation */
export interface ToolRecommendation {
  tool: AITool;
  toolName: string;
  currentPlan: string;
  currentSpend: number;
  recommendedAction: string;
  recommendationType: RecommendationType;
  savings: number;
  annualSavings: number;
  reason: string;
  alternativeTool?: string;
}

/** How the personalized summary paragraph was produced */
export type SummarySource = "ai" | "template";

/** Complete audit result stored and displayed */
export interface AuditResult {
  id: string;
  input: AuditInput;
  recommendations: ToolRecommendation[];
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  aiSummary: string;
  /** Language model vs deterministic template */
  summarySource: SummarySource;
  createdAt: string;
  /** true when totalMonthlySavings > 500 */
  isHighSavings: boolean;
}

/** Lead capture after audit */
export interface LeadCapture {
  email: string;
  companyName?: string;
  role?: string;
  teamSize?: number;
  auditId: string;
  /** Honeypot — should always be empty */
  phone?: string;
}

/** Pricing plan metadata */
export interface PricingPlan {
  price: number | null;
  name: string;
  pricePerSeat: boolean;
  minSeats?: number;
}
