# Startup research: an AI-spend marketplace in the same space as Credex

*Researched December 17, 2026. Funding and usage figures come mostly from press coverage and company marketing, so check them before you rely on them.*

## TL;DR

- **Don't build another credit-resale site.** At least six already exist. More importantly, AWS and OpenAI terms say promotional credits can't be sold or transferred, and they can be revoked if they are. Credex gets around this by selling "verified account packages", which is a legal and trust risk, not an advantage.
- **Don't build a GPU exchange or a model router.** Both are taken by well-funded companies: SF Compute, Ornn, Liquid Compute and Hydra Host for GPUs, and OpenRouter (valued at about $1.3B, possibly being acquired) for routing.
- **Build the buyer side instead:** a live "deal room" where startups post their audited AI spend and verified sellers compete for it in real time. Sellers include inference providers, GPU clouds, authorized cloud resellers, startup credit programs and engineers who specialize in cutting AI bills. It's legal, it reuses SpendSense almost entirely, and it has the real-time, people-meeting element you asked for.

---

## 1. What the market looks like

### Credex, the reference company
- A two-sided market: companies sell unused AWS, GCP, Azure, OpenAI, Anthropic, Cursor and Lambda credits, and buyers get them at "up to 50% off". Every deal is held in escrow.
- It claims 650 startups, 1,500 sellers and $100M of credits moved, all self-reported. Direct Claude credits were sold out at the time of research.
- Sources: [credex.rocks](https://credex.rocks/), [Credex OpenAI page](https://credex.rocks/buy-openai-credits), [press release (paid placement)](https://www.business-standard.com/content/press-releases-ani/credex-turns-unused-cloud-and-ai-credits-into-working-capital-for-startups-126111700774_1.html), [FMN](https://www.financialmarketsnetwork.com/agp-article/944870240-credex-opens-a-secondary-market-for-unused-cloud-and-ai-credits)

### Credit-resale copies (already crowded)
- [Terse Token Exchange](https://www.terseai.org/marketplace) takes 15%. [AI Token](https://aitoken.trading/) takes 3% plus a 7-day stablecoin escrow. Also [AICreditMart](https://aicreditmart.com/), [WeBuyAPI](https://webuyapi.com/), [DevCredits](https://devcredits.store/) and [tokensto.cash](https://tokensto.cash/alternatives/where-to-sell-ai-credits).

### The legal problem with reselling credits
- **AWS Activate:** credits "cannot be transferred into another AWS account. You may not sell, license, rent, or transfer" them. ([AWS Startups FAQ](https://startups.aws.com/faq))
- **OpenAI:** service credits are non-transferable, and any attempt to "use, sell, or transfer" them can lead to revocation or account termination. ([OpenAI Service Credit Terms](https://openai.com/policies/service-credit-terms/))
- This means every buyer is exposed to losing what they paid for, with no refund. That is a structural weakness for Credex and its copies, and an opening for a model that stays within the rules.

### GPU and compute exchanges (well-funded)
- [SF Compute](https://www.eweek.com/news/sf-compute-ai-funding/) raised $40M for real-time subleasing of compute.
- [Ornn](https://siliconangle.com/2026/06/24/ornn-raises-33m/) raised $33M from a16z crypto to trade compute like a commodity.
- [Hydra Host](https://siliconangle.com/2026/06/15/gpu-infrastructure-management-startup-hydra-host-raises-100m/) raised $100M. [Cast AI](https://siliconangle.com/2026/01/12/cast-ai-raises-funds-pacific-alliance-ventures-1b-valuation-launch-unified-gpu-marketplace/) is valued at $1B. [Runpod](https://thenextweb.com/news/runpod-100m-summit-partners-1bn-valuation) is valued at $1B.
- GPUs are scarce in 2026, which favours sellers. A new exchange needs capital and supply contracts you don't have.

### Model routing
- [OpenRouter](https://techcrunch.com/2026/05/26/openrouter-more-than-doubles-valuation-to-1-3b-in-a-year) raised $113M at $1.3B and reportedly handles 25T tokens a week for about a 5% fee. A Stripe acquisition is reported by [Sacra](https://sacra.com/c/openrouter/) but not confirmed by either company. Don't compete here.

### Software procurement (the closest adjacent model)
- Vertice reportedly bought Vendr in June 2026. Tropic says AI spend grew 82–127% across company sizes in 2026, and that vendors are pushing AI-linked price rises of up to 37% at renewal. ([Tropic](https://www.tropicapp.io/blog/state-of-software-procurement-2026), [TechRadar](https://www.techradar.com/pro/security/ai-is-becoming-the-line-item-openai-and-anthropic-are-big-winners-in-the-doubling-of-ai-spend-as-legacy-saas-face-an-existential-crisis))
- **The gap:** these companies serve mid-market and enterprise buyers of SaaS. Nobody is doing procurement for **startups spending $2k–$50k a month on AI APIs and tools**, which is exactly who SpendSense already attracts.

### Fractional AI experts
- Dover, Paraform, Go Fractional (about $154/hour) and Pangea exist. Nobody runs a live marketplace focused on cutting AI costs. ([Go Fractional](https://www.gofractional.com/hire/ai-engineer), [Paraform](https://www.paraform.com/insights/top-recruiting-platforms-technical-roles-ai-startups))

---

## 2. Options compared

| Idea | Live, people-meeting element | Legal risk | Competition | Capital needed | Verdict |
|---|---|---|---|---|---|
| A. Credit resale (Credex copy) | Low | **High** (breaks vendor terms) | 6+ copies | Low | ❌ |
| B. GPU or compute exchange | Medium | Low | Funded with $15M–$150M | **High** | ❌ |
| C. Model router or gateway | None | Low | OpenRouter dominates | Medium | ❌ |
| **D. AI-spend deal room (reverse auction)** | **High** | Low | **Open** | **Low** | ✅ **Build this** |
| E. Live "AI cost clinic" (paid calls with experts) | High | Low | Fragmented | Low | ✅ As a feature of D |

---

## 3. The recommendation: "Deal Room" (working name)

**One line:** a startup posts its AI spend once, and within 48 hours verified sellers compete live for the business, with lower prices, credits or engineering help, through an auditable process.

### How it works
1. **Post (buyer).** The SpendSense audit becomes the request for quotes: tools, monthly spend, workload type (coding agents, RAG, batch, voice), how much usage is predictable, and the deadline. An invoice upload fills it in automatically with a vision model.
2. **Bid (sellers, live).** Verified sellers see anonymised requests and bid in real time. Every bid has the same structure: price per million tokens or per seat, commitment term, migration effort, and expected savings. Examples of sellers:
   - **Open-model inference hosts:** "Move your classifier traffic to Qwen or Llama on our endpoint for $X per million tokens."
   - **GPU and neocloud providers:** reserved capacity for teams that fine-tune.
   - **Authorized cloud resellers and marketplace partners:** legal discounts through AWS, Azure or GCP partner channels, including private offers.
   - **Startup credit programs:** match the buyer to programs they actually qualify for. Applying to these is legitimate, unlike buying someone else's credits.
   - **AI cost engineers:** "I'll add prompt caching, batching and model routing. You pay 20% of the first six months' savings."
3. **Meet (the live part).**
   - A live bid board updates in real time, showing the best bid, number of bidders and time left.
   - The buyer can open a 15-minute video room with any of the top three bidders directly from the bid, inside the app.
   - A weekly **Live Deal Hour**: a scheduled session where 10–20 requests get bids from sellers in real time, giving the marketplace a sense of urgency and a regular event.
4. **Close.** The buyer accepts a bid, both sides sign the agreement, and the seller is billed the success fee. Later, verify the savings by connecting to the provider's usage API, which also proves your track record.

### Who pays
- **Buyers pay nothing.** Starting demand is the hard side; SpendSense already brings it in.
- **Sellers pay:**
  - $50–$200 per qualified introduction during the beta, which is simple and gets around buyer and seller going direct after meeting.
  - Later, 5–10% of first-year contract value, or 15–20% of verified savings for engineers.
- **Rough maths:** 100 closed deals a month × $15k average annual contract × 7% = about $105k a month. Introduction fees cover the early months.

### Why you, and why now
- AI spend is doubling, and vendors are raising renewal prices. Startups have no procurement team.
- Prices for open-weight inference vary widely between hosts, but buyers don't know how to compare them, so a structured request plus competing bids gives real savings.
- **You already have the buyer funnel and the database.** SpendSense audits are the request for quotes, and Supabase Realtime gives you the live bid board with almost no extra infrastructure.

### Risks and how to handle them
| Risk | Mitigation |
|---|---|
| Not enough good sellers | Sign 10–15 sellers **by hand** before building the seller dashboard. Do the first deals over email. |
| Buyer and seller go direct after meeting | Charge per introduction first, keep contact details hidden until a bid is accepted, then move to success fees |
| Low-quality or scammy sellers | Manual checks, a "Verified" badge, no credit transfers allowed (stated in the seller terms), and reviews after each deal |
| Too few active requests to feel live | Concentrate activity in the weekly Live Deal Hour instead of keeping it open all the time |
| Customers become Credex's | Position it as complementary. Credex (or other resellers) could be a seller if its offering is legal. Since you built SpendSense for them, this could even be pitched to Credex. |

---

## 4. A 3-week plan to ship it (building on the SpendSense codebase)

**Week 0, before writing code (validation)**
- Message 30 sellers: open-model inference hosts, neoclouds, AWS and Azure partners, and freelance AI engineers. **Target: 10 signed up to bid.**
- Get 15 founders with more than $2k a month of AI spend to agree to post a request. **Stop if you can't get 10.**

**Week 1: requests and seller accounts**
- Add a "Get bids on this" button on the SpendSense results page that turns the audit into a request.
- Supabase tables for `rfqs`, `bids`, `suppliers` and `rooms`, with RLS so sellers see only anonymised requests.
- Magic-link login for sellers, a manual approval queue, and a dashboard listing open requests.

**Week 2: the live layer**
- A live bid board using Supabase Realtime (Postgres change feeds and presence for "3 sellers viewing").
- Structured bids with typed fields, and a comparison table for the buyer, with AI that turns each bid into a normalised "effective $/month" figure.
- "Meet now" opens a 15-minute video room with LiveKit or Daily. Emails through Resend, which you already use.

**Week 3: closing the deal and launch**
- Accept a bid, reveal contacts, and charge the seller the introduction fee with Stripe Checkout (Stripe Connect only when you move to success fees).
- Run the first Live Deal Hour, announced with a public page and countdown.
- Track: requests posted, bids per request (target 3 or more), time to first bid (target under 6 hours), accepted bids, and introduction fee revenue.

**Tech stack:** Next.js 16 · Supabase (Postgres, Realtime, Auth) · LiveKit or Daily · Stripe · Resend · AI SDK through AI Gateway for invoice extraction and bid normalisation · Vercel.

---

## 5. What would prove it works (decide after 8 weeks)
- At least 40 requests posted, at least 3 bids per request, at least 25% of requests accepting a bid, and at least 5 sellers paying.
- If sellers won't pay per introduction, the supply side isn't valuable enough. Pivot to E (paid live AI cost clinic) as a standalone product.
