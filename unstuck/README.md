# Unstuck

**A human in 60 seconds when your AI build breaks.**

Builders using Claude Code, Cursor, Lovable, Bolt and similar tools post what's broken:
1. A decision model sizes the problem and shows the price.
2. AI takes a first pass in seconds.
3. If that doesn't fix it, the best-matched helper online joins a live room.
4. Each solved problem can become a public fix card, with secrets stripped and only with the builder's OK. Those cards make the next AI attempt better.

Docs:
- Product spec: [UNSTUCK_SPEC.md](../docs/unstuck/UNSTUCK_SPEC.md)
- Strategy (demand, economics, go-to-market, metrics): [STRATEGY.md](../docs/unstuck/STRATEGY.md)
- Market research: [STARTUP_RESEARCH.md](../docs/unstuck/STARTUP_RESEARCH.md)

## Set up

You need Node 22+ and Postgres 15+. Locally, Homebrew `postgresql@16` works, and so does any managed Postgres such as Neon or Supabase.

```bash
npm install
cp .env.example .env.local      # then edit; DATABASE_URL is the only required value
createdb unstuck_dev            # local only
npm run db:migrate              # applies db/migrations/*.sql once each
npm run dev -- --port 3457
```

| Variable | Needed for |
|---|---|
| `DATABASE_URL` | Everything. A pooled connection is fine. |
| `DATABASE_DIRECT_URL` | Real-time `LISTEN`, which needs a direct, non-pooled connection. Defaults to `DATABASE_URL`. |
| `APP_URL` | Links in sign-in emails |
| `AI_GATEWAY_API_KEY` | The AI first pass (`AI_MODEL`, default `anthropic/claude-sonnet-5-5`) and Jev decisions (`DECISION_MODEL`, default `typesafe-ai/jev`), both through Vercel AI Gateway. On Vercel, OIDC is used instead. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sign-in emails. Without them, outside production, the sign-in link is logged and returned so you can click it. |
| `DISCORD_WEBHOOK_URL` | Optional. Pings a helper channel when someone asks for a human. |

Without an AI key, everything still works. Triage uses rules, and the AI step returns a fallback built from similar past fixes. The room shows which source was used.

## Try it

Use two browsers, or a normal window and a private one:
- **Builder:** go to `/`, post a problem, read the AI's answer and the triage (category, price, chance the AI fixes it alone), then click "Still broken: get a human".
- **Helper:** go to `/help`, sign in (in dev, follow the link shown), pick your skills, then click "Go online". When a request matches your skills you get first claim for 20 seconds. Claim it and chat. The builder marks it solved, chooses whether to publish it, and rates you.
- **Anyone:** `/fixes` and `/fixes/[id]` show published fixes.

## Plugin: get help from inside Claude Code, Cursor and other editors

`plugin/` is a Claude Code plugin, and `mcp/` is the MCP server inside it. They let an agent:
- post the problem, with secrets removed on the user's machine
- try the AI's fix
- bring in a live human once the user agrees
- pass the helper's messages back and forth, marked as untrusted

See [plugin/README.md](plugin/README.md).

```bash
claude --plugin-dir ./unstuck/plugin        # try it for one session; the app must be running
cd unstuck/mcp && npm test && npm run smoke # unit tests, then end-to-end against the running app
```

## How it works

| Part | File |
|---|---|
| Schema: users, sessions, helper profiles, requests, messages, rate limits | `db/migrations/001_init.sql` |
| Data access and who can see or do what (builder, helper, prospect, public) | `src/lib/store.ts` |
| Decisions with Jev, with rule fallbacks: triage, helper ranking, safe to publish | `src/lib/decide.ts` |
| AI first pass and post-escalation routing (priority window, Discord ping) | `src/lib/ai.ts` |
| Real-time: Postgres `LISTEN/NOTIFY` fanned out over Server-Sent Events; helper presence by heartbeat | `src/lib/realtime.ts`, `src/app/api/stream/route.ts` |
| Magic-link sign-in and sessions | `src/lib/auth.ts`, `src/app/api/auth/*`, `src/app/auth/verify` |
| Secret redaction (also in the plugin) and rate limits | `src/lib/redact.ts`, `src/lib/rate-limit.ts` |
| Pages: home, room, helper console, sign-in, public fixes | `src/app/{page.tsx,r/[id],help,login,fixes}` |

Because state lives in Postgres and events go through `NOTIFY`, any number of server instances can run at once.

## Before charging money
1. **Payments:** Stripe Connect, priced by difficulty ($9–$49), paying helpers 80%, with identity checks for helpers.
2. **Video and screen-share:** LiveKit or Daily.
3. **Trust:** report and block, terms of service, and a privacy policy covering code shared in sessions.
4. **Plugin distribution:** point `UNSTUCK_URL` at the deployed app, publish `unstuck-mcp` to npm, and submit to the Claude Code plugin directory. That needs a license and an icon.
