# Audit engine

Two engines, both plain code. No model produces a dollar figure.

## Token bills: `src/lib/usage.ts`

1. `parseUsage` reads ccusage JSON, the Anthropic and OpenAI usage reports, or any CSV with a model column and token columns. It runs in the browser and keeps only totals per model.
2. `toCatalog` turns the live Vercel AI Gateway catalogue into prices, batch prices included.
3. `cheaperModels` lists current, cheaper models from the same vendor. It drops any that are both older and pricier than another option.
4. `planLine` picks the option with the best saving multiplied by its odds, then looks at batch and caching.

Rules worth knowing:

- The starting cost is the lower of the reported bill and list price.
- Odds of 85% or more go under **Do now** and count. 60% to 85% goes under **Check first** and does not count. Below that it is not shown.
- Caching is never counted, because its size depends on the prompts.
- A newer release in the same tier that costs less gets 90% by rule.
- Someone on a flat plan is not charged per token, so they get a plan versus API comparison instead.

### Where Jev fits: `src/lib/agent.ts`

For each model, Jev answers three questions about the customer's one-line description: which is the least capable model that would still do the job, can results wait a day, and does the input repeat. The first is an ordered choice, so the odds that a model is good enough are its own probability plus those of every less capable option.

If Jev is unreachable, `judgeByRules` takes over. It is capped at 75%, so on its own it can never put a model downgrade or a batch move under Do now.

## Subscriptions: `src/lib/auditEngine.ts`

Checks seats, same-vendor downgrades, Cursor and Copilot overlap, and duplicate writing assistants against `src/lib/pricing.ts`.

- `savings = max(0, min(monthlySpend, currentListPrice) - recommendedListPrice)`
- Dropping or switching a tool is listed under Check first and stays out of the headline.
- `HIGH_SAVINGS_THRESHOLD_MONTHLY` ($500) marks an audit as high savings.
