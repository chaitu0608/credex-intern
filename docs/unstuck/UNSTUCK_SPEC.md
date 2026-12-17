# Unstuck: live help for AI builders

*Working name; check the trademark before launch. Spec written December 17, 2026.*

## The problem
Millions of people now build software with Claude Code, Cursor, Lovable, Bolt, Replit and agents, and many of them aren't professional engineers. They get stuck several times a day on things like an agent stuck in a loop, a broken deploy, Supabase permission rules, auth, environment variables or a build error. Today they paste the error into another AI, search Discord, or give up.

## What already exists (and the gap)
| Player | Model | Weakness |
|---|---|---|
| [Codementor](https://www.codementor.io/howitworks/mentorship) | 1:1 mentors, $15–$30 per 15 min | Generic, slow to match, nothing aimed at AI builders |
| [VibePup](https://www.getvibepup.com/) | Button inside Lovable leading to a developer screen-share, "under 100 seconds", $50 | Works with one tool only, flat price, nothing learned from past sessions |
| humansfix.ai, VibeCodeFixers | Job board for vibe-code fixes | Takes hours or days, not live |
| Rescue agencies ([list](https://devoxsoftware.com/blog/top-vibe-coding-rescue-companies-in-2026/)) | $2.5k–$100k rebuilds | Far too heavy for "I'm stuck right now" |

**The gap:** nobody combines **an AI attempt first**, **a human live within a minute**, **context captured from inside the builder's own tool**, and **a public library of past fixes that teaches the AI**.

## How it works (the core loop)
1. **"I'm stuck."** The builder posts what they're trying to do, which tool they use, and the error or logs. Later this happens from inside their tool: an MCP server or CLI (`npx unstuck`) packages the error, the files involved and the recent agent transcript automatically.
2. **AI attempt (about 10 seconds).** A model, given the context and similar past fixes, suggests a fix. If it works, the builder clicks "Fixed it" and the help is free.
3. **Live helper (under 60 seconds).** If not, the request appears on a **live queue** that every online helper sees. The first helper to claim it opens a real-time room with chat now and screen-share later.
4. **Solved, then a public fix card.** The builder confirms it's solved, pays, and rates the helper. With consent, the fix becomes a public, searchable "fix card", which helps search traffic and helps the AI fix the next person faster.

## Why people would use it daily (the real-time element)
- A live map of helpers online, average time to claim, and requests solved today, all visible on the home page.
- Helpers earn per solve, have a reputation level, and appear on a **weekly leaderboard**. Strong builders also become helpers, which makes it a community as well as a service.
- Every request involves real people live within a minute.

## Pricing
- AI attempt: free, with a daily limit.
- Live help: a fixed **$15 per solve under 15 minutes**, or $1 a minute beyond that. Undercuts VibePup's $50 for small problems.
- Helpers keep 80%. The platform keeps 20%.
- Later: a $29/month team plan with unlimited AI attempts and 3 live solves.

## What to measure
- Time to first claim (target under 60 seconds at peak)
- Share of requests solved by AI alone (target 40% or more)
- Share solved live (target 85% or more)
- How often builders come back each week, and how many helpers are online at peak

## MVP (this build)
- [x] Post a request (title, tool, what was tried, error or logs)
- [x] AI attempt (AI SDK through AI Gateway when a key is set, otherwise a helpful stub)
- [x] Live queue: helpers see new requests appear instantly
- [x] Claim, then a real-time room with chat between builder and helper
- [x] Mark solved, which creates a public fix card. A live counter of helpers online and solves today.
- [x] MCP server and Claude Code plugin (`unstuck/plugin`): ask, get a human, check, reply and mark solved from inside the editor, with secrets removed on the user's machine
- [ ] Payments (Stripe Connect), video and screen-share (LiveKit or Daily), sign-in

**Real-time setup for the MVP:** an in-memory store plus Server-Sent Events, so it runs locally with no accounts. For production, replace `src/lib/store.ts` with Supabase (Postgres plus Realtime); the interface is built to make that swap straightforward.

## How to get the first users (first 30 days)
1. Recruit 20 helpers from your own network, Discord servers about Cursor, Claude Code and Lovable, and freelancers already doing vibe-code rescue.
2. Hold "office hours" twice a day so people are guaranteed to be online, which keeps the 60-second promise.
3. Post anonymised fix cards publicly, for example "Supabase RLS blocks insert in Lovable app: fixed in 4 min".
4. Ship the MCP server so "get a human" is one command away inside Claude Code and Cursor.
