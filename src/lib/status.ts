import "server-only";
import { unstable_cache } from "next/cache";
import { probeModels } from "@/lib/agent";

/**
 * Which models really answer right now. Checked at most every ten minutes, so
 * features switch themselves on once a card or key starts working.
 */
export const modelStatus = unstable_cache(probeModels, ["model-status"], { revalidate: 600 });

export async function assistantReady(): Promise<boolean> {
  const { gateway, openai } = await modelStatus();
  return gateway === "ok" || openai === "ok";
}
