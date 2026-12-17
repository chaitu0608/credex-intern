# Unstuck

**A human in 60 seconds when your AI build breaks.** Builders using Claude Code, Cursor, Lovable, Bolt and similar tools post what's broken. AI takes a first pass in seconds. If that doesn't fix it, a live helper claims the request and joins a real-time room. Each solved problem becomes a public fix card, and those cards make the AI's next first pass better.

Product spec: [`../docs/unstuck/UNSTUCK_SPEC.md`](../docs/UNSTUCK_SPEC.md) · Market research: [`../docs/unstuck/STARTUP_RESEARCH.md`](../docs/STARTUP_RESEARCH.md)

## Run

```bash
npm install
npm run dev
```

Open two browsers (or a normal and a private window):
- **Builder:** go to `/`, post a problem, wait for the AI's answer, then click "Still broken: get a human".
- **Helper:** go to `/help`, click "Go online", watch the request appear live, claim it and chat. The builder then marks it solved.

AI: set `AI_GATEWAY_API_KEY` (Vercel AI Gateway) and optionally `AI_MODEL` (default `anthropic/claude-sonnet-5-5`). Without a key, the AI step returns a fallback built from similar past fixes.

## Plugin: get help from inside Claude Code, Cursor and other editors

`plugin/` is a Claude Code plugin, and `mcp/` is the MCP server inside it. They let an agent post the problem (with secrets removed), try the AI's fix, bring in a live human once the user agrees, and pass the helper's chat back and forth. See [`plugin/README.md`](plugin/README.md).

```bash
claude --plugin-dir ./unstuck/plugin        # try it for one session; the app must be running
cd unstuck/mcp && npm run smoke             # end-to-end test against the running app
```

## How it works

| Part | File |
|---|---|
| Data, rules for who can do what, presence, stats, finding similar fixes | `src/lib/store.ts` (in memory for now) |
| AI first pass, using past fixes as context | `src/lib/ai.ts` |
| Real-time updates (Server-Sent Events, plus helper presence while the connection is open) | `src/app/api/stream/route.ts` |
| Request API (create, escalate, claim, message, solve) | `src/app/api/requests/**` |
| Builder home, room and helper console | `src/app/page.tsx`, `src/app/r/[id]`, `src/app/help` |

## Before going to production
1. **Supabase**: replace the in-memory store with Postgres tables and use Supabase Realtime instead of Server-Sent Events. Memory and an in-process event bus don't work across serverless instances.
2. **Sign-in**: right now access depends on a random token saved in the browser. Move to proper accounts for builders and helpers.
3. **Payments**: Stripe Connect, charging $15 per fix and paying helpers 80%.
4. **Video and screen-share**: LiveKit or Daily.
5. **Plugin distribution**: point `UNSTUCK_URL` at the deployed app, publish `unstuck-mcp` to npm, and submit the plugin to the Claude Code plugin directory (needs a license and an icon).
6. **Privacy**: live rooms can currently be opened by anyone who has the link. Make them private, and publish only the fix summary after the builder agrees.
