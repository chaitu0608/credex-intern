export type Status = "ai" | "waiting" | "live" | "solved";
export type Message = { id: string; from: "builder" | "helper" | "ai" | "system"; name: string; text: string; at: number };
export type HelpRequest = {
  id: string; title: string; tool: string; details: string; errorLog: string; builderName: string;
  status: Status; createdAt: number; escalatedAt?: number; claimedAt?: number; solvedAt?: number;
  solvedBy?: "ai" | "helper"; helperName?: string; resolution?: string; example?: boolean;
  messages: Message[]; messageCount?: number;
};
export type Stats = { helpersOnline: number; waiting: number; live: number; solvedToday: number; medianClaimSeconds: number | null };
