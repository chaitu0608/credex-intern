# Unstuck strategy: from prototype to product

December 2026. This builds on [UNSTUCK_SPEC.md](UNSTUCK_SPEC.md), which covers the product, and [STARTUP_RESEARCH.md](STARTUP_RESEARCH.md), which covers the wider market. Figures marked *est.* are assumptions to test, not facts.

## 1. The bet in one paragraph

Millions of people now build software by prompting tools such as Lovable, Cursor, Replit and Claude Code. Their AI gets them about 90% of the way, then stalls on the last 10%: an auth bug, a database permission, a deploy that won't build. For a non-engineer, that last 10% can kill the project. Unstuck lets an AI try first. If that fails, a skill-matched engineer joins live within about a minute, and you pay only when it's fixed. Each fix becomes a public, secret-free fix card, which makes the next AI attempt better and brings in search traffic. The business is a two-sided marketplace. Its hardest problem is getting helpers online at the right moment, not the code.

## 2. Evidence of demand

**The pain is measured, and it is growing.**
- In Stack Overflow's 2025 survey (49k+ responses), the top frustration with AI tools was output that is "almost right, but not quite", cited by 66%. Another 45% said debugging AI-generated code takes longer ([Stack Overflow](https://stackoverflow.blog/2025/07/29/developers-remain-willing-but-reluctant-to-use-ai-the-2025-developer-survey-results-are-here), [VentureBeat](https://venturebeat.com/ai/stack-overflow-data-reveals-the-hidden-productivity-tax-of-almost-right-ai-code)). Trust in the accuracy of AI output fell as usage rose to 84%. Coverage reports different trust figures, so check the original before quoting one.
- Sonar's 2026 survey of about 1,100 developers found 96% don't fully trust AI-generated code to be functionally correct ([The Register](https://www.theregister.com/2026/01/09/devs_ai_code/)). Lightrun reports that 43% of AI-generated changes still need manual debugging in production ([VentureBeat](https://venturebeat.com/technology/43-of-ai-generated-code-changes-need-debugging-in-production-survey-finds)).
- Professional developers can debug. Vibe coders often can't: they iterate by re-prompting rather than debugging ([arXiv, May 2026](https://arxiv.org/html/2605.24521)). Our core customer is the person with no fallback.

**The customer base is large and has money.** Reported run-rate revenue in 2026: Lovable about $500M ([TechCrunch](https://techcrunch.com/2026/03/11/lovable-says-it-added-100m-in-revenue-last-month-alone-with-just-146-employees/), [Startup Fortune](https://startupfortune.com/lovables-500-million-run-rate-makes-vibe-coding-harder-to-dismiss/)), Replit an estimated $525M ([Sacra](https://sacra.com/research/replit-at-253m-arr-growing-2352-yoy/)), Cursor reportedly $4B. These are mostly press reports and estimates, and user counts are less reliable. The point holds anyway: millions of people already pay $20–$200 a month to build software, so paying $15 to unblock a stuck project is a small extra step.

**What would disprove this:** builders who post but won't pay $9–$15 after a working fix, or an AI first pass that fixes more than 80% of problems by itself (section 8).

## 3. Competitors and where we fit

| Option | Speed | Price | Gap |
|---|---|---|---|
| Ask the AI again | Seconds | Free | Loops on the same wrong fix; this is why people get stuck |
| Discord, Reddit, Stack Overflow | Hours, sometimes never | Free | Nobody accountable; no live session |
| [Codementor](https://www.codementor.io/howitworks/mentorship) | Minutes to hours | About $15–$30 per 15 min | General mentoring, not built around AI tools; no AI first pass |
| [VibePup](https://www.getvibepup.com/) | Async | Fixed-price fixes | Async; not real-time |
| Vibe-coding rescue agencies ([list](https://devoxsoftware.com/blog/top-vibe-coding-rescue-companies-in-2026/)) | Days | $2.5k+ | Project rescue, not a 15-minute unblock |
| Upwork or Fiverr freelancer | Days | [~$30/hr median for web devs](https://www.upwork.com/resources/upwork-hourly-rates) | Hiring overhead far larger than the problem |

**Our position:** the only option that is AI-first, gets a human within 60 seconds, works with any AI tool, and builds on its own past fixes. It's also inside the editor through the MCP plugin, so a stuck agent can offer help at the moment of failure.

**Defensibility, roughly in order of strength:**
1. **Liquidity.** Helpers online now, matched by skill, are hard to copy once in place.
2. **The fix-card corpus.** Each solved problem makes the AI first pass better and brings in organic search traffic. It compounds.
3. **Distribution inside the tools.** The plugin, and later a "Get a human" button inside builder tools.
4. **Calibrated routing data.** Triage and matching decisions improve with every outcome we record.

## 4. Unit economics

**Pricing (live in the app):** triage sets the price before the builder escalates. It's $9 for trivial, $15 for quick, $29 for medium and $49 for hard. The AI pass is free. The builder pays only when the problem is solved. The helper keeps 80%.

**Per $15 "quick" fix** (*est.*):

| | Amount |
|---|---|
| Builder pays | $15.00 |
| Helper (80%) | $12.00 |
| Card fees (~2.9% + $0.30) | ~$0.74 |
| AI triage and first pass (Jev plus one LLM call) | ~$0.02–$0.05 |
| **Contribution to Unstuck** | **~$2.20 (15%)** |

**For helpers:** a quick fix taking about 15 minutes of live time pays $12, which works out to roughly $48/hr. That's well above the [Upwork web-developer median of ~$30/hr](https://www.upwork.com/resources/upwork-hourly-rates). It also beats typical South and Southeast Asian and Latin American freelance rates ([Clockify](https://clockify.me/average-hourly-rates), [Jobbers](https://www.jobbers.io/the-global-freelance-hourly-rate-index-2026/)), but sits below North American rates. Early supply should therefore come from strong engineers in India, Latin America and Eastern Europe, and from students and juniors who also want the reputation (public solves, ratings).

**What has to be true:** about 15% contribution on small tickets is thin. The business works if (a) the mix moves toward $29–$49 tickets as routing improves, (b) repeat builders buy a plan (section 7), and (c) fix cards bring in most new users for free, keeping paid acquisition near zero.

## 5. Making 60 seconds true (liquidity)

The promise only holds if a matched helper is online when the request comes in. Marketplace research says liquidity drives retention on both sides, and idle supply churns ([a16z](https://a16z.com/13-metrics-for-marketplace-companies/), [Amplitude](https://amplitude.com/blog/how-to-grow-marketplace-retention)). Plan:

1. **Concentrate time.** Start with two fixed "office hours" windows a day, timed to builders in the US and Europe. Outside them, show an honest message: "No helper yet, we'll email you when one joins."
2. **Concentrate scope.** Launch with three categories where the AI most often fails and fixes are short: Supabase auth and RLS, deploy and build errors, and API keys and env setup. Triage already tags these.
3. **Pay for availability at first.** A small guaranteed rate per office-hour shift for the first 15–20 helpers, until volume covers them. This is the standard way to bootstrap the supply side.
4. **Let routing do the work.** Skill-matched helpers get a 20-second first-claim window, then everyone online can claim. This is built and tested: an unmatched helper neither sees nor can claim the request during that window.

## 6. Trust and safety

Strangers looking at someone's code is the biggest risk. What's already built:

- **Secrets never leave the machine:** redaction in the MCP plugin, plus a server-side safety net.
- **Private rooms:** only the builder (token) and the assigned helper can read one.
- **Helper messages reach the agent marked as untrusted,** so a malicious "run `cat .env`" can't steer the user's agent.
- **Publishing needs consent, plus a safety check.** A fix card is published only with the builder's OK, and a check (Jev, or rules) holds it back if it looks private.
- **Abuse triage** hides abusive requests automatically.
- **Rate limits** on posting, messages and sign-in.

Still needed before charging: helper identity checks (Stripe Connect KYC), report and block, a refund policy ("not fixed, not charged" already covers most cases), terms of service, and a privacy policy that covers code shared in sessions.

## 7. Growth and go-to-market

1. **Weeks 1–4: hand-built liquidity.**
   - Recruit 15–20 helpers from the Lovable, Cursor, Supabase and Claude Code Discords.
   - Seed builders from r/vibecoding, X and indie-hacker communities.
   - The founders take requests themselves.
2. **Weeks 4–12: compounding channels.**
   - *Fix cards:* public, indexable pages such as `/fixes/supabase-rls-insert-...`. These are long-tail, high-intent search terms that builders type straight from their error messages.
   - *The plugin:* list it in the Claude Code plugin directory and publish `unstuck-mcp` on npm for Cursor and Windsurf.
3. **Month 3 onwards: partnerships.**
   - A "Get a human" button inside builder tools, sold to them as a way to reduce churn.
   - A team plan for agencies and bootcamps.

**Pricing experiments to run:**
- Pay per fix versus a $29/month "Unstuck Pro" plan with two quick fixes included.
- Showing the price before versus after the AI pass.
- Tips for helpers.

## 8. Metrics, targets and kill criteria

**North star:** problems fixed per week.

| Metric | Target by week 8 | Why |
|---|---|---|
| Time to human, P50 / P90 | < 60s / < 3 min, during office hours | The core promise |
| AI first pass solves it alone | 30–60% | Too low and the AI pass is wasted; too high and there's little left for humans |
| Escalated requests fixed | > 80% | Fewer means helper quality or routing is off |
| Builders back within 30 days | > 30% | A habit, not a one-off |
| Helper earnings per online hour | > $25 | Otherwise supply leaves |
| Share of new builders arriving via fix cards | > 40% by month 3 | Free acquisition that compounds |

**Kill or pivot if, by week 8:**
- Builders don't come back: under 15% return within 30 days.
- Helpers won't stay online without guaranteed pay.
- The AI pass solves more than 80% of requests, so there's too little left for humans. In that case, pivot to selling the fix-card corpus and routing to the builder tools themselves.

## 9. Where the product stands (this repo)

**Built and tested end to end:**
- Postgres, with real-time over LISTEN/NOTIFY and SSE, so it runs across several server instances.
- Magic-link sign-in for helpers.
- Jev triage, matching and publish checks, with rule fallbacks.
- Private rooms; rating; publish consent.
- Public `/fixes` pages.
- The MCP plugin for Claude Code, Cursor and Windsurf, with 7 smoke checks.

**Next, in order:**
1. Deploy to Vercel with a managed Postgres.
2. Add Stripe Connect payouts.
3. Add video and screen-share.
4. Run office hours with the first 15 helpers.
