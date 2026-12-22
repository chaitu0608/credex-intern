"use server";

import { revalidatePath } from "next/cache";
import * as market from "@/lib/market/service";
import { ensureWallet, limit, rememberWallet, requireWallet } from "@/lib/market/session";
import { MarketError } from "@/lib/market/store";
import { checkRateLimit } from "@/lib/supabase";

/** Actions never throw to the page: every outcome is a value it can show. */
export type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

async function attempt<T>(run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (error) {
    if (error instanceof MarketError) return { ok: false, error: error.message };
    console.error("Market action failed:", error);
    return { ok: false, error: "Something went wrong on our side. Try again." };
  }
}

export async function postJob(input: market.JobInput): Promise<Result<string>> {
  return attempt(async () => {
    await limit("post");
    return market.postJob(await ensureWallet(), input);
  });
}

export async function inviteModels(jobId: string): Promise<Result<{ entered: number; failed: string[] }>> {
  return attempt(async () => {
    const walletId = await requireWallet();
    // House models cost the site real money, so all visitors share one hourly limit.
    if (!(await checkRateLimit("house-models"))) {
      throw new MarketError("House models are busy this hour. Try again a little later.", 429);
    }
    const outcome = await market.inviteModels(walletId, jobId);
    revalidatePath(`/jobs/${jobId}`);
    return outcome;
  });
}

export async function hire(jobId: string, attemptId: string): Promise<Result> {
  return attempt(async () => {
    await market.hire(await requireWallet(), jobId, attemptId);
    revalidatePath(`/jobs/${jobId}`);
    return null;
  });
}

export async function orderWork(jobId: string, inputs: string[]): Promise<Result<string>> {
  return attempt(async () => {
    const walletId = await requireWallet();
    await limit("order");
    const batchId = await market.orderWork(walletId, jobId, inputs);
    revalidatePath(`/jobs/${jobId}`);
    return batchId;
  });
}

export async function cancelWork(jobId: string, batchId: string): Promise<Result> {
  return attempt(async () => {
    await market.cancelWork(await requireWallet(), batchId);
    revalidatePath(`/jobs/${jobId}`);
    return null;
  });
}

/** Returns the key once. It cannot be shown again. */
export async function openAgentWallet(): Promise<Result<string>> {
  return attempt(async () => {
    await limit("wallet");
    const { key } = await market.createWallet();
    await rememberWallet(key);
    revalidatePath("/agents");
    return key;
  });
}

export async function signInWithKey(key: string): Promise<Result> {
  return attempt(async () => {
    await limit("sign-in");
    if (!(await market.findWallet(key.trim()))) throw new MarketError("No wallet has that key.", 401);
    await rememberWallet(key.trim());
    revalidatePath("/agents");
    return null;
  });
}
