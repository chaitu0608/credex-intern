import "server-only";
import { experimental_decide as decide } from "ai";
import { redactSecrets } from "./redact";

/**
 * Decision layer. Every call returns calibrated probabilities from Jev (TypeSafe AI,
 * via Vercel AI Gateway) when a key is configured, otherwise a rule-based fallback.
 * Callers never need to know which one answered; `source` records it for analytics.
 */
const MODEL = process.env.DECISION_MODEL || "typesafe-ai/jev";
const TIMEOUT_MS = 5_000;
const enabled = () => Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN);

export const CATEGORIES = {
  auth: "Sign-in, sessions, OAuth, permissions for users",
  database: "Database queries, schema, migrations, row-level security, ORMs",
  deploy: "Hosting, deploys, environment variables, domains, CI",
  build: "Build, bundler, TypeScript, dependency or install errors",
  agent: "An AI coding agent looping, editing the wrong thing, or misusing tools",
  api: "Third-party APIs, webhooks, payments, LLM API calls",
  frontend: "UI, styling, React state, hydration, browser behaviour",
  other: "Anything else",
} as const;
export type Category = keyof typeof CATEGORIES;

const LEVELS = ["trivial", "quick", "medium", "hard"] as const;
export type Level = (typeof LEVELS)[number];
const LEVEL_CRITERIA = [
  "Trivial: a one-line fix or a single config change",
  "Quick: under 15 minutes for an experienced engineer",
  "Medium: 15 to 45 minutes",
  "Hard: over 45 minutes, or needs deep investigation",
];
export const PRICE_USD: Record<Level, number> = { trivial: 9, quick: 15, medium: 29, hard: 49 };

export type Triage = {
  category: Category;
  level: Level;
  priceUsd: number;
  /** P(an AI answer alone fixes it) */
  aiLikelySolves: number;
  /** P(the post contains secrets, credentials or personal data) */
  sensitive: number;
  /** P(spam, abuse, or not a request for technical help) */
  abusive: number;
  source: "jev" | "rules";
};

type TriageInput = { title: string; tool: string; details: string; errorLog: string };

const stateOf = (r: TriageInput) =>
  `Tool: ${r.tool}\nProblem: ${r.title}\n\nDetails:\n${r.details || "(none)"}\n\nError / logs:\n${r.errorLog || "(none)"}`.slice(0, 24_000);

function prob(a: { type: string; probability?: number } | undefined, fallback: number) {
  return a && a.type === "boolean" && typeof a.probability === "number" ? a.probability : fallback;
}

export async function triage(r: TriageInput): Promise<Triage> {
  const rules = triageRules(r);
  if (!enabled()) return rules;
  try {
    const { answers } = await decide({
      model: MODEL,
      state: stateOf(r),
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      questions: {
        category: { type: "choice", instructions: "Which area is this problem in?", criteria: CATEGORIES },
        difficulty: {
          type: "score",
          instructions: "How long would an experienced engineer need to fix this, pairing live?",
          criteria: LEVEL_CRITERIA,
        },
        aiLikelySolves: {
          type: "boolean",
          instructions:
            "Will a single expert written answer most likely fix this without live back-and-forth? False if it needs access to the user's environment, accounts or more context.",
        },
        sensitive: {
          type: "boolean",
          instructions: "Does the text contain secrets, credentials, private keys, or personal data about real people?",
        },
        abusive: {
          type: "boolean",
          instructions: "Is this spam, abuse, or not a genuine request for technical help?",
        },
      },
    });
    const cat = answers.category.type === "choice" ? answers.category.choice : rules.category;
    const score = answers.difficulty.type === "score" ? answers.difficulty.score : LEVELS.indexOf(rules.level);
    const level = LEVELS[Math.min(3, Math.max(0, Math.round(score)))];
    return {
      category: cat,
      level,
      priceUsd: PRICE_USD[level],
      aiLikelySolves: prob(answers.aiLikelySolves, rules.aiLikelySolves),
      // Never trust the model alone to clear a leak the redactor can see.
      sensitive: Math.max(prob(answers.sensitive, rules.sensitive), rules.sensitive),
      abusive: prob(answers.abusive, rules.abusive),
      source: "jev",
    };
  } catch (e) {
    console.error("[decide] triage fell back to rules:", (e as Error).message);
    return rules;
  }
}

const CATEGORY_RULES: Array<[Category, RegExp]> = [
  ["agent", /\b(agent|claude code|cursor|loop(s|ing)?|keeps (editing|re-?running)|hallucinat)/i],
  ["database", /\b(rls|row-level|postgres|supabase|prisma|drizzle|sql|migration|foreign key|relation .* does not exist)/i],
  ["auth", /\b(auth|login|sign[- ]?in|oauth|session|jwt|clerk|unauthori[sz]ed|401|403)\b/i],
  ["deploy", /\b(deploy|vercel|netlify|domain|dns|env(ironment)? var|production|ci\b|build failed on)/i],
  ["build", /\b(build|compile|typescript|ts\d{4}|module not found|cannot find module|npm err|webpack|turbopack|vite)/i],
  ["api", /\b(api|webhook|stripe|openai|anthropic|fetch failed|cors|429|rate limit)/i],
  ["frontend", /\b(css|tailwind|hydration|react|useeffect|render|layout|component)/i],
];

export function triageRules(r: TriageInput): Triage {
  const text = `${r.title}\n${r.details}\n${r.errorLog}`;
  const category = CATEGORY_RULES.find(([, re]) => re.test(text))?.[0] ?? "other";
  const lines = r.errorLog.split("\n").filter(Boolean).length;
  const hardSignals = /\b(intermittent|sometimes|only in production|race|memory leak|random(ly)?|flaky)\b/i.test(text);
  const level: Level = hardSignals ? "hard" : lines > 40 ? "medium" : category === "agent" ? "medium" : "quick";
  const sensitive = redactSecrets(text) !== text ? 0.95 : 0.05;
  const links = (text.match(/https?:\/\//g) ?? []).length;
  const abusive = /\b(casino|giveaway|backlinks?|seo services|airdrop)\b/i.test(text) || links > 6 ? 0.9 : 0.03;
  return {
    category,
    level,
    priceUsd: PRICE_USD[level],
    aiLikelySolves: hardSignals ? 0.25 : r.errorLog ? 0.55 : 0.35,
    sensitive,
    abusive,
    source: "rules",
  };
}

export type HelperCandidate = {
  id: string;
  displayName: string;
  skills: string[];
  rating: number | null;
  solves: number;
};

/**
 * Order online helpers who match the tool or category by fit. Rules pre-filter to the
 * best 8 matches, then Jev orders them with a calibrated distribution (when enabled).
 * Returns an empty list when nobody matches, so the request opens to everyone at once.
 */
export async function rankHelpers(r: TriageInput & { category: Category }, helpers: HelperCandidate[]) {
  const scored = helpers
    .map((h) => ({ h, s: ruleScore(r, h) }))
    .filter((x) => x.s >= MATCH_THRESHOLD) // only real skill matches earn first claim
    .sort((a, b) => b.s - a.s)
    .slice(0, 8);
  if (!enabled() || scored.length < 2) return { ids: scored.map((x) => x.h.id), source: "rules" as const };
  try {
    const criteria = Object.fromEntries(
      scored.map(({ h }) => [
        h.id,
        `${h.displayName}. Skills: ${h.skills.join(", ") || "general"}. Rating: ${h.rating ?? "new"}. Solves: ${h.solves}.`,
      ])
    );
    const { answers } = await decide({
      model: MODEL,
      state: `${stateOf(r)}\n\nCategory: ${r.category}`,
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      questions: {
        best: { type: "choice", instructions: "Which helper is most likely to fix this quickly?", criteria },
      },
    });
    const a = answers.best;
    if (a.type !== "choice") throw new Error("refused");
    const p = a.probabilities ?? { [a.choice]: 1 };
    const ids = scored.map((x) => x.h.id).sort((x, y) => (p[y] ?? 0) - (p[x] ?? 0));
    return { ids, source: "jev" as const };
  } catch (e) {
    console.error("[decide] rankHelpers fell back to rules:", (e as Error).message);
    return { ids: scored.map((x) => x.h.id), source: "rules" as const };
  }
}

/** A helper must match the tool or the problem area (3 points each) to be prioritized. */
const MATCH_THRESHOLD = 3;

function ruleScore(r: TriageInput & { category: Category }, h: HelperCandidate) {
  const skills = h.skills.map((s) => s.toLowerCase());
  let s = 0;
  if (skills.includes(r.tool.toLowerCase())) s += 3;
  if (skills.includes(r.category)) s += 3;
  s += (h.rating ?? 4) - 3; // ratings below 3 count against
  s += Math.min(h.solves, 50) / 25;
  return s;
}

/** P(the fix summary is safe to show publicly). Redaction hits always block. */
export async function safeToPublish(text: string): Promise<{ probability: number; source: "jev" | "rules" }> {
  if (!text.trim()) return { probability: 0, source: "rules" };
  if (redactSecrets(text) !== text) return { probability: 0, source: "rules" };
  const rules = /@[a-z0-9-]+\.[a-z]{2,}|\b\d{1,3}(\.\d{1,3}){3}\b/i.test(text) ? 0.3 : 0.9;
  if (!enabled()) return { probability: rules, source: "rules" };
  try {
    const { answers } = await decide({
      model: MODEL,
      state: text.slice(0, 8_000),
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      questions: {
        safe: {
          type: "boolean",
          instructions:
            "Is this fix description generic and safe to publish publicly: no credentials, internal hostnames or IPs, customer data, or private company details?",
        },
      },
    });
    return { probability: prob(answers.safe, rules), source: "jev" };
  } catch {
    return { probability: rules, source: "rules" };
  }
}
