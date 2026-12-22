import "server-only";
import { generateText } from "ai";
import { PRICE_USD, rankHelpers, triage, type Category } from "./decide";
import { addAIMessage, onlineHelpers, setPriority, setTriage, similarFixes } from "./store";
import { appUrl } from "./auth";

const MODEL = process.env.AI_MODEL || "anthropic/claude-sonnet-5-5";
const aiEnabled = () => Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);

type Req = { id: string; title: string; tool: string; details: string; errorLog: string };

/** Runs after a request is posted: triage (decision model) and AI first pass in parallel. */
export async function afterCreate(r: Req) {
  await Promise.allSettled([runTriage(r), runAIAttempt(r)]);
}

async function runTriage(r: Req) {
  await setTriage(r.id, await triage(r));
}

export async function runAIAttempt(r: Req) {
  const related = await similarFixes(`${r.title} ${r.details} ${r.errorLog}`).catch(() => []);
  const relatedText = related.map((f) => `- "${f.title}" → ${f.resolution}`).join("\n");

  if (!aiEnabled()) {
    await addAIMessage(r.id, fallback(r, relatedText));
    return;
  }
  try {
    const { text } = await generateText({
      model: MODEL,
      abortSignal: AbortSignal.timeout(20_000),
      system:
        "You are a senior engineer helping someone who builds with AI coding tools and got stuck. Give the most likely cause and a concrete fix in under 150 words: numbered steps, exact commands or code where useful. If you're unsure, say what one piece of information would settle it.",
      prompt: `Tool: ${r.tool}\nGoal/what happened: ${r.title}\n${r.details}\n\nError/logs:\n${r.errorLog || "(none)"}\n\n${
        relatedText ? `Similar problems solved before on Unstuck:\n${relatedText}` : ""
      }`,
    });
    await addAIMessage(r.id, text.trim());
  } catch (e) {
    console.error("AI attempt failed", e);
    await addAIMessage(r.id, fallback(r, relatedText));
  }
}

function fallback(r: Req, relatedText: string) {
  return [
    `First pass on "${r.title}":`,
    relatedText
      ? `This looks like problems solved here before:\n${relatedText}`
      : "1. Re-run with the full error visible and check the first line of the stack trace, not the last.\n2. Check env vars and that the dev server was restarted after changing them.\n3. Ask your agent to explain the error before it edits anything.",
    "Not fixed? Hit “Get a human”: a helper joins live.",
  ].join("\n\n");
}

/** Runs after escalation: route to best-matched online helpers, then alert the community. */
export async function afterEscalate(r: Req & { category?: Category; level?: keyof typeof PRICE_USD }) {
  const helpers = await onlineHelpers();
  const { ids } = await rankHelpers({ ...r, category: r.category ?? "other" }, helpers);
  await setPriority(r.id, ids.slice(0, 3));
  await notifyDiscord(r);
}

async function notifyDiscord(r: Req & { category?: string; level?: string }) {
  const hook = process.env.DISCORD_WEBHOOK_URL;
  if (!hook) return;
  const tags = [r.tool, r.category, r.level].filter(Boolean).join(" · ");
  await fetch(hook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      content: `🆘 **${r.title.slice(0, 120)}**\n${tags}\nClaim it: ${appUrl()}/help`,
      allowed_mentions: { parse: [] },
    }),
    signal: AbortSignal.timeout(5_000),
  }).catch((e) => console.error("Discord alert failed", e));
}
