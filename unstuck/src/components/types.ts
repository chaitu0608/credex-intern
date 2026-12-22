export type Status = "ai" | "waiting" | "live" | "solved" | "hidden";
export type Role = "builder" | "helper" | "prospect" | "public";
export type Message = { id: string; from: "builder" | "helper" | "ai" | "system"; name: string; text: string; at: number };
export type Triage = {
  category: string;
  level: "trivial" | "quick" | "medium" | "hard";
  priceUsd: number;
  aiLikelySolves: number;
  sensitive: number;
  abusive: number;
  source: "jev" | "rules";
};
export type HelpRequest = {
  id: string; title: string; tool: string; details: string; errorLog: string; builderName: string;
  status: Status; triage: Triage | null; createdAt: number; escalatedAt?: number; claimedAt?: number; solvedAt?: number;
  solvedBy?: "ai" | "helper"; helperName?: string; resolution?: string; isPublic: boolean; rating?: number;
  priorityUntil?: number; prioritized?: boolean; messages: Message[];
};
export type Stats = { helpersOnline: number; waiting: number; live: number; solvedToday: number; medianClaimSeconds: number | null };
export type Me = {
  id: string; email: string;
  helper: null | { displayName: string; skills: string[]; bio: string; rating: number | null; ratingCount: number; solves: number };
};
