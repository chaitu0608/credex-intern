import "server-only";
import { generateText } from "ai";
import type { HelpRequest } from "./store";
import { addAIMessage, similarFixes } from "./store";

const MODEL = process.env.AI_MODEL || "anthropic/claude-sonnet-5-5";

/** AI first pass. Uses the AI Gateway when a key is set; otherwise a useful offline fallback. */
export async function runAIAttempt(r: HelpRequest) {
  const related = similarFixes(`${r.title} ${r.details} ${r.errorLog}`);
  const relatedText = related
    .map((f) => `- "${f.title}" → ${f.resolution}`)
    .join("\n");

  if (!process.env.AI_GATEWAY_API_KEY && !process.env.VERCEL_OIDC_TOKEN) {
    addAIMessage(r.id, fallback(r, related.length ? relatedText : ""));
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
    addAIMessage(r.id, text.trim());
  } catch (e) {
    console.error("AI attempt failed", e);
    addAIMessage(r.id, fallback(r, relatedText));
  }
}

function fallback(r: HelpRequest, relatedText: string) {
  const lines = [
    `First pass on "${r.title}":`,
    relatedText
      ? `This looks like problems solved here before:\n${relatedText}`
      : "1. Re-run with the full error visible and check the first line of the stack trace, not the last.\n2. Check env vars and that the dev server was restarted after changing them.\n3. Ask your agent to explain the error before it edits anything.",
    "Not fixed? Hit “Get a human”: a helper joins live.",
  ];
  return lines.join("\n\n");
}
