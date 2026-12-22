# SpendSense

**Find the waste in your AI bill. Leave with the fixes.**

Live: https://credex-intern.vercel.app

Paste a usage export or an invoice. SpendSense prices every model and seat against today's list prices, ranks what to cut, and gives you a prompt your coding agent can run for each fix.

## Why it exists

AI spend has moved from seats to tokens. In a Gartner survey, 23% of tech leaders spend $200 to $500 per developer a month on coding-agent tokens ([The Register, June 2026](https://theregister.com/ai-and-ml/2026/06/24/ai-coding-agents-could-soon-cost-more-than-the-developers-using-them/5260864)). Checking seats alone misses most of that.

## How it works

```
usage export ─► parsed in the browser ─► totals per model ─┐
invoice text ─► read by a language model or by rules ──────┤
                                                           ▼
             live prices ─► engine ◄─ Jev: is a cheaper model good enough?
             (code)         (code)        can it wait? does input repeat?
                              │
                              ▼
          Do now (85%+) · Check first · Leave alone · what-if agent
```

| Job | Done by |
|---|---|
| Every price and every dollar | Code (`src/lib/usage.ts`, `src/lib/auditEngine.ts`) |
| Judging whether a change will hold up | [Jev](https://vercel.com/ai-gateway), a decision model that returns probabilities |
| Reading invoices, summary, what-if chat | A language model, which calls the engine as a tool |

If a summary contains a dollar figure that isn't in the audit, it is thrown away and a template is used. Every model call has a fallback, so the audit still works with no AI at all.

## Run it

```bash
npm install
cp .env.example .env.local
npm run dev
```

It runs without any keys: audits stay in memory and rules stand in for the models. To save audits, run `supabase/schema.sql` in Supabase and fill in the Supabase keys.

**To turn on Jev and the agent on Vercel:** add a card under AI Gateway in the Vercel dashboard. No key is needed after that. Anywhere else, set `AI_GATEWAY_API_KEY`.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
```

## Good to know

- Reports are public to anyone with the link. They hold totals per model, not prompts or raw logs.
- Seat prices are checked by hand. Dates and sources are in [PRICING_DATA.md](PRICING_DATA.md).
- Email needs `RESEND_API_KEY` and `EMAIL_FROM` (a sender on your verified domain). Without both, the form only collects the address.
- How the maths works: [docs/AUDIT_ENGINE.md](docs/AUDIT_ENGINE.md).
- `ARCHITECTURE.md` and the other files in `docs/` were written for the first, seats-only version (branch `archive/spendsense-main`).
- `unstuck/` is a separate prototype and is not part of this app.
