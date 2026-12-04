# SpendSense — 10-minute demo script

**One line:** a free audit of a startup's AI-tool spend that finds waste with a deterministic rules engine, then hands high-value leads to Credex for discounted AI credits.

## Résumé claim → where to show it

| Claim | Show this | Time |
|---|---|---|
| B2B SaaS, deployed | Landing page, "Powered by Credex", footer link to credex.rocks | 0:30 |
| Deterministic pricing + rules engine | Click **Try a sample → Overspending startup**, run audit. Point at "Rule-based audit · list prices verified" line. Open `src/lib/auditEngine.ts` (seat fit → same-vendor downgrade → cross-tool → API/credits) | 2:00 |
| AI-generated summaries | Summary paragraph on results. Badge shows **AI** or **template** — OpenAI with a deterministic fallback (`src/lib/ai-summary.ts`) | 0:45 |
| Shareable audit reports | Share section: public `/audit/<id>` link, no email/company data, custom OG image per audit | 0:45 |
| PDF export | **Download PDF** button (jsPDF, client-side). New: **CSV** + **Copy summary** | 0:45 |
| Contextual AI chat | Chat bubble → "What should I do first?" Answers only from this audit's data. Works with OpenAI; without a key, a rules-based answerer still replies from the audit numbers | 1:00 |
| Credex business model | **Credex credits card**: Today → after fixes → with credits (illustrative 10–15% band). Over $500/mo savings → consultation CTA. Lead capture → Credex follow-up. UTM-tagged links | 1:30 |
| 90+ tests | `npm test` → **100 unit + integration passing**, plus **5 Playwright e2e** (user journey, OG tags, mobile, 2× axe accessibility) = **105** | 1:00 |
| Honesty | **Already lean** sample → $0, "we won't manufacture savings" | 0:30 |
| Ops | `GET /api/health` shows which integrations are live and which fallback is active | 0:30 |

## Three sample stacks (one click each, on the form)

| Sample | Result | Shows |
|---|---|---|
| Overspending startup | ~$770/mo saved, **Credex eligible** | Full Credex funnel |
| Growing coding team | ~$152/mo saved | Cross-tool (Copilot → Windsurf) rule |
| Already lean | $0 | Honest path, no upsell |

## Architecture (30 seconds)

Next.js 14 App Router · TypeScript · Supabase (audits, leads, rate limits with RLS) · OpenAI (summary + chat, optional) · Resend (optional email) · Vercel.

`POST /api/audit` → rate limit → validate + honeypot → `runAudit()` (pure function) → AI summary or template → save → `/audit/<id>` (cached 1h, audits immutable).

Every external dependency has a fallback: memory store without Supabase, template summary + rules chat without OpenAI.

## Credex economics (if asked)

See `ECONOMICS.md`: ~$3.30 expected value per audit, ~$7.30 per captured email; organic channels have ~$0 CAC.

## What's new on this branch

- One-click sample stacks on the form
- Credex credits estimator card on every report
- CSV export + copy summary
- Rules-based chat fallback (chat never shows "unavailable")
- `/api/health` integration status
- Dev fix: shared in-memory audit store so reports load without Supabase
- 14 new unit tests
