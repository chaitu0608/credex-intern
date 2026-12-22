/**
 * Token bills: read a usage export, price it, and work out what can be cut.
 * Pure code that runs in the browser and on the server. No model ever produces
 * a dollar figure here; models only supply the probabilities in `Judgement`.
 */

export type UsageLine = {
  model: string;
  /** Uncached input tokens over the whole period */
  input: number;
  cacheRead: number;
  cacheWrite: number;
  output: number;
  /** Dollars reported by the export, when it has them */
  cost: number | null;
  /** What the customer says this model is used for */
  workload: string;
};

export type Usage = {
  days: number;
  /** Subscription users are not charged per token, so the maths differs */
  billing: "api" | "subscription";
  planCost?: number;
  lines: UsageLine[];
};

type Rates = {
  input: number;
  output: number;
  cacheRead: number;
  cacheWrite: number;
};

export type ModelPrice = Rates & {
  id: string;
  name: string;
  vendor: string;
  family: string;
  released: number;
  about: string;
  batch: Rates | null;
};

export type Judgement = {
  /** Probability that each cheaper model still does this job well, by model id */
  adequate: Record<string, number>;
  /** Probability that results can wait up to 24 hours */
  canWait: number;
  /** Probability that most input repeats from call to call */
  repeats: number;
  source: "jev" | "rules";
};

export type Action = {
  kind: "switch" | "batch" | "cache";
  title: string;
  why: string;
  /** Dollars per month. 0 for caching, where the size depends on the prompts. */
  savings: number;
  probability: number;
  verdict: "do" | "test";
  /** Ready to paste into a coding agent */
  prompt: string;
};

export type LinePlan = {
  model: string;
  name: string;
  priced: boolean;
  monthlyCost: number;
  actions: Action[];
  source: Judgement["source"];
};

export type TokenPlan = {
  lines: LinePlan[];
  monthlyCost: number;
  /** Savings we would act on today */
  confirmed: number;
  /** Savings that need a quality test first */
  toTest: number;
  subscription?: { apiValue: number; planCost: number; savings: number };
};

const DAYS_PER_MONTH = 30.4;
export const MAX_LINES = 12;
export const DO_NOW = 0.85;
const WORTH_TESTING = 0.6;
const MIN_ACTION_USD = 5;

export const usd = (n: number) =>
  `$${n.toLocaleString("en-US", { maximumFractionDigits: n < 10 ? 2 : 0 })}`;

const cents = (n: number) => Math.round(n * 100) / 100;

/* ------------------------------------------------------------------ */
/* Reading exports                                                     */
/* ------------------------------------------------------------------ */

type Row = Record<string, unknown>;

const snake = (key: string) =>
  key
    .replace(/w\/o/gi, "without")
    .replace(/w\//gi, "with")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

const toNumber = (v: unknown) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  const n = Number(String(v ?? "").replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

function parseCsv(text: string): Row[] {
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  const delimiter = text.slice(0, text.indexOf("\n")).includes("\t") ? "\t" : ",";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      rows[rows.length - 1].push(cell);
      cell = "";
    } else if (c === "\n") {
      rows[rows.length - 1].push(cell.replace(/\r$/, ""));
      cell = "";
      rows.push([]);
    } else cell += c;
  }
  rows[rows.length - 1].push(cell);
  const [header, ...body] = rows;
  const keys = header.map(snake);
  return body
    .filter((r) => r.length > 1)
    .map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i]])));
}

/** Collect every object that names a model, carrying dates down from parents. */
function rowsFromJson(node: unknown, dates: Row = {}): Row[] {
  if (Array.isArray(node)) return node.flatMap((n) => rowsFromJson(n, dates));
  if (!node || typeof node !== "object") return [];
  const flat: Row = {};
  const flatten = (o: object, prefix: string) => {
    for (const [k, v] of Object.entries(o)) {
      const key = prefix + snake(k);
      if (v && typeof v === "object" && !Array.isArray(v)) flatten(v, `${key}_`);
      else if (!Array.isArray(v)) flat[key] = v;
    }
  };
  flatten(node, "");
  const own = Object.fromEntries(
    Object.entries(flat).filter(([k]) => isDateKey(k))
  );
  const inherited = { ...dates, ...own };
  if (findModelKey(Object.keys(flat))) return [{ ...inherited, ...flat }];
  return Object.values(node).flatMap((v) => rowsFromJson(v, inherited));
}

const isDateKey = (k: string) =>
  /^(date|day|period|month|timestamp|(start|end)(ing)?_(time|at|date)|usage_date(_utc)?)/.test(k);

const findModelKey = (keys: string[]) =>
  keys.find((k) => /^model(_name|_version|_id)?$/.test(k)) ??
  keys.find((k) => /_model$/.test(k));

const toDate = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  const d =
    Number.isFinite(n) && n > 1e9 ? new Date(n < 1e12 ? n * 1000 : n) : new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.getTime();
};

/**
 * Reads ccusage JSON, the Anthropic and OpenAI usage reports, and CSV exports
 * with a model column and token columns. Returns null if it is none of those.
 */
export function parseUsage(raw: string): Pick<Usage, "days" | "lines"> | null {
  const text = raw.trim().replace(/^\uFEFF/, "");
  let rows: Row[];
  try {
    rows = /^[[{]/.test(text) ? rowsFromJson(JSON.parse(text)) : parseCsv(text);
  } catch {
    return null;
  }
  if (!rows.length) return null;

  const keys = Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  const modelKey = findModelKey(keys);
  const token = keys.filter(
    (k) =>
      /input|output|cache|cached/.test(k) &&
      !/total|request|percent|audio|image|cost|price|usd|rate|hit/.test(k) &&
      k !== "cache_creation1h_tokens" // ccusage: already inside cache_creation_tokens
  );
  const isWrite = (k: string) =>
    /cache.*(write|creation)/.test(k) && !/without_cache/.test(k);
  const isRead = (k: string) =>
    /cache/.test(k) && !isWrite(k) && !/without_cache|uncached|no_cache|output/.test(k);
  const writeKeys = token.filter(isWrite);
  const readKeys = token.filter(isRead);
  const outputKeys = token.filter((k) => /output/.test(k)).slice(0, 1);
  const inputKeys = token.filter(
    (k) => /input/.test(k) && !isWrite(k) && !isRead(k) && !/output/.test(k)
  ).slice(0, 1);
  if (!modelKey || !inputKeys.length || !outputKeys.length) return null;

  // OpenAI reports cached tokens as a part of input_tokens, not beside it.
  const cachedInsideInput = readKeys.includes("input_cached_tokens");
  const costKey = keys.find((k) => /^(total_)?(cost|amount)(_usd|_value)?$/.test(k));
  const sum = (r: Row, ks: string[]) => ks.reduce((s, k) => s + toNumber(r[k]), 0);

  const byModel = new Map<string, UsageLine>();
  let first = Infinity;
  let last = -Infinity;
  for (const r of rows) {
    for (const k of Object.keys(r).filter(isDateKey)) {
      const t = toDate(r[k]);
      if (t === null) continue;
      first = Math.min(first, t);
      // A bare month ("2026-11") covers all of that month, up to today.
      const wholeMonth = /^\d{4}-\d{2}$/.test(String(r[k]));
      const end = wholeMonth
        ? Math.min(Date.now(), new Date(t).setUTCMonth(new Date(t).getUTCMonth() + 1) - 1)
        : t;
      last = Math.max(last, end);
    }
    const model = String(r[modelKey] ?? "").trim() || "unknown";
    const cacheRead = sum(r, readKeys);
    const add = {
      input: Math.max(0, sum(r, inputKeys) - (cachedInsideInput ? cacheRead : 0)),
      cacheRead,
      cacheWrite: sum(r, writeKeys),
      output: sum(r, outputKeys),
    };
    if (add.input + add.cacheRead + add.cacheWrite + add.output <= 0) continue;
    const rowCost = costKey && /\d/.test(String(r[costKey] ?? "")) ? toNumber(r[costKey]) : null;
    const line = byModel.get(model);
    if (!line) {
      byModel.set(model, { model, ...add, cost: rowCost, workload: "" });
      continue;
    }
    line.input += add.input;
    line.cacheRead += add.cacheRead;
    line.cacheWrite += add.cacheWrite;
    line.output += add.output;
    // One missing cost makes the total wrong, so fall back to list price.
    line.cost = line.cost === null || rowCost === null ? null : line.cost + rowCost;
  }
  if (!byModel.size) return null;

  const day = 86_400_000;
  const days =
    last > first || last === first
      ? Math.max(1, Math.round((last - first) / day + (last === first ? 1 : 0.5)))
      : 30;
  return { days, lines: Array.from(byModel.values()) };
}

/* ------------------------------------------------------------------ */
/* Prices                                                              */
/* ------------------------------------------------------------------ */

type GatewayModel = {
  id: string;
  name?: string;
  description?: string;
  type?: string;
  released?: number;
  pricing?: Record<string, unknown>;
};

/** "claude-sonnet-4-5-20250929", "claude-4.5-sonnet-thinking" → "claude-sonnet-4-5" */
export function normalizeModel(id: string): string {
  return id
    .toLowerCase()
    .replace(/^.*\//, "")
    .replace(/^(us|eu|apac|global)\./, "")
    .replace(/^anthropic\./, "")
    .replace(/[@:].*$/, "")
    .replace(/[-_](latest|thinking|high|low|medium|xhigh|max-mode)\b/g, "")
    .replace(/-(20\d{6}|20\d{2}-\d{2}-\d{2})(-v\d+)?$/, "")
    .replace(/[._]/g, "-")
    .replace(/^claude-(\d+(?:-\d+)?)-(opus|sonnet|haiku)$/, "claude-$2-$1");
}

const familyOf = (id: string) =>
  normalizeModel(id)
    .split("-")
    .filter((part) => !/^\d/.test(part))
    .join("-");

export function toCatalog(models: GatewayModel[]): ModelPrice[] {
  const rates = (p: Record<string, unknown> | undefined): Rates | null => {
    const input = Number(p?.input);
    const output = Number(p?.output);
    if (!(input > 0) || !(output > 0)) return null;
    return {
      input,
      output,
      cacheRead: Number(p?.input_cache_read ?? input),
      cacheWrite: Number(p?.input_cache_write ?? input),
    };
  };
  const byId = new Map(models.map((m) => [m.id, m]));
  return models.flatMap((m) => {
    const r = m.type === "language" ? rates(m.pricing) : null;
    if (!r || /-(batch|fast)$/.test(m.id)) return [];
    return [
      {
        ...r,
        id: m.id,
        name: m.name ?? m.id,
        vendor: m.id.split("/")[0],
        family: familyOf(m.id),
        released: m.released ?? 0,
        about: (m.description ?? "").slice(0, 240),
        batch: rates(byId.get(`${m.id}-batch`)?.pricing),
      },
    ];
  });
}

export function findModel(catalog: ModelPrice[], model: string) {
  const key = normalizeModel(model);
  return catalog.find((m) => normalizeModel(m.id) === key);
}

export const monthlyAt = (l: UsageLine, days: number, r: Rates) =>
  (costAt(l, r) * DAYS_PER_MONTH) / Math.max(1, days);

const costAt = (l: UsageLine, r: Rates) =>
  l.input * r.input +
  l.output * r.output +
  l.cacheRead * r.cacheRead +
  l.cacheWrite * r.cacheWrite;

/** What this line really costs: the reported bill, or list price if lower. */
function billed(l: UsageLine, price: ModelPrice | undefined) {
  const list = price ? costAt(l, price) : null;
  if (list === null) return l.cost ?? 0;
  return l.cost === null ? list : Math.min(l.cost, list);
}

const NOT_A_TARGET = /image|omni|banana|preview|safeguard|oss|codex|-pro\b|gemma/;
const RECENT_SECONDS = 300 * 86_400;

/**
 * Cheaper current models from the same vendor, cheapest first. Anything both
 * older and pricier than another option is dropped, except the newer release of
 * the current model, which is the safest move there is.
 */
export function cheaperModels(line: UsageLine, catalog: ModelPrice[]): ModelPrice[] {
  const current = findModel(catalog, line.model);
  if (!current) return [];
  const now = costAt(line, current);
  const peers = catalog.filter(
    (m) => m.vendor === current.vendor && !NOT_A_TARGET.test(m.id)
  );
  const newest = Math.max(...peers.map((m) => m.released));
  const options = peers.filter(
    (m) =>
      m.id !== current.id &&
      m.released > newest - RECENT_SECONDS &&
      costAt(line, m) < now * 0.95
  );
  const successor = options
    .filter((m) => m.family === current.family && m.released > current.released)
    .sort((a, b) => b.released - a.released)[0];
  return options
    .filter((m) => m === successor || !successor || m.family !== current.family)
    .filter(
      (m) =>
        m === successor ||
        !options.some(
          (o) =>
            o.id !== m.id &&
            o.released >= m.released &&
            costAt(line, o) <= costAt(line, m) &&
            (o.released > m.released || costAt(line, o) < costAt(line, m) || o.id < m.id)
        )
    )
    .sort((a, b) => costAt(line, a) - costAt(line, b))
    .slice(0, 5);
}

/* ------------------------------------------------------------------ */
/* Planning                                                            */
/* ------------------------------------------------------------------ */

const SMALL_JOB = /classif|tag|label|extract|moderat|rout|categor|triage|dedup|translat/i;
const MEDIUM_JOB = /summar|support|chat|faq|draft|writ|email|search|rag/i;
const OFFLINE_JOB = /night|batch|backfill|offline|bulk|weekly|daily|report|scheduled|cron|eval/i;
const REPEATED_INPUT = /agent|coding|code|chat|support|rag|docs|assistant/i;

/** Used when Jev is unavailable. Never confident enough to say "do it now". */
export function judgeByRules(line: UsageLine, options: ModelPrice[]): Judgement {
  const from = SMALL_JOB.test(line.workload)
    ? 0
    : MEDIUM_JOB.test(line.workload)
      ? Math.floor(options.length / 2)
      : options.length;
  return {
    adequate: Object.fromEntries(options.map((m, i) => [m.id, i >= from ? 0.7 : 0.3])),
    canWait: OFFLINE_JOB.test(line.workload) ? 0.75 : 0.1,
    repeats: REPEATED_INPUT.test(line.workload) ? 0.7 : 0.3,
    source: "rules",
  };
}

const verdict = (p: number): Action["verdict"] => (p >= DO_NOW ? "do" : "test");

export function planLine(
  line: UsageLine,
  days: number,
  catalog: ModelPrice[],
  judgement: Judgement
): LinePlan {
  const perMonth = DAYS_PER_MONTH / Math.max(1, days);
  const current = findModel(catalog, line.model);
  const monthlyCost = cents(billed(line, current) * perMonth);
  const base = {
    model: line.model,
    name: current?.name ?? line.model,
    priced: Boolean(current),
    monthlyCost,
    source: judgement.source,
  };
  if (!current) return { ...base, actions: [] };

  const actions: Action[] = [];
  const job = line.workload || "this workload";

  // 1. A cheaper model: weigh each option's saving by how likely it is to hold up.
  const options = cheaperModels(line, catalog)
    .map((m) => {
      const newerSameTier = m.family === current.family && m.released > current.released;
      return {
        m,
        newerSameTier,
        p: Math.max(judgement.adequate[m.id] ?? 0, newerSameTier ? 0.9 : 0),
        savings: monthlyCost - costAt(line, m) * perMonth,
      };
    })
    .filter((o) => o.p >= WORTH_TESTING && o.savings >= MIN_ACTION_USD)
    .sort((a, b) => b.savings * b.p - a.savings * a.p);
  const best = options[0];
  const fallback = options.find((o) => o.newerSameTier && o !== best);

  let running = monthlyCost;
  let price: ModelPrice = current;
  if (best) {
    price = best.m;
    running -= best.savings;
    actions.push({
      kind: "switch",
      title: `Move from ${current.name} to ${best.m.name}`,
      why: best.newerSameTier
        ? `${best.m.name} is the newer release in the same tier, and it costs less on your mix of tokens.`
        : `Same tokens at ${best.m.name} list price come to ${usd(costAt(line, best.m) * perMonth)}/mo.${fallback ? ` If it fails your test, ${fallback.m.name} still saves ${usd(fallback.savings)}/mo.` : ""}`,
      savings: cents(best.savings),
      probability: best.p,
      verdict: verdict(best.p),
      prompt: `Find every call that uses the model "${line.model}" for ${job}. Put the model name behind one config value, then add ${best.m.id.split("/")[1]} as the candidate. Before switching, run both models on at least 30 real inputs from this workload, compare the results side by side, and report where the new model is worse. Also compare token counts, since a new model can count tokens differently. Switch only if quality holds, and keep the old model as a one-line rollback.`,
    });
  }

  // 2. Batch: half price at the big labs when nobody is waiting for the answer.
  if (price.batch && judgement.canWait >= WORTH_TESTING) {
    const savings = running - costAt(line, price.batch) * perMonth;
    if (savings >= MIN_ACTION_USD) {
      actions.push({
        kind: "batch",
        title: "Send it through the batch API",
        why: `Batch pricing for ${price.name} is lower for the same tokens, in exchange for results within 24 hours.`,
        savings: cents(savings),
        probability: judgement.canWait,
        verdict: verdict(judgement.canWait),
        prompt: `Move ${job} from synchronous calls to the provider's batch API. Submit requests as a batch job, store the batch id, poll until it finishes, and write results back by custom id. Handle partial failures by retrying only the failed items. Keep the synchronous path behind a flag for urgent work.`,
      });
    }
  }

  // 3. Caching: real, but its size depends on the prompts, so it stays out of totals.
  const allInput = line.input + line.cacheRead + line.cacheWrite;
  const cachedShare = allInput ? line.cacheRead / allInput : 0;
  const tenPercent = allInput * 0.1 * (price.input - price.cacheRead) * perMonth;
  if (cachedShare < 0.3 && judgement.repeats >= WORTH_TESTING && tenPercent >= MIN_ACTION_USD) {
    actions.push({
      kind: "cache",
      title: "Turn on prompt caching",
      why: `Only ${Math.round(cachedShare * 100)}% of input is read from cache. Each extra 10% saves about ${usd(tenPercent)}/mo. Not counted in the total, because the size depends on your prompts.`,
      savings: 0,
      probability: judgement.repeats,
      verdict: verdict(judgement.repeats),
      prompt: `Add prompt caching to the calls that use "${line.model}" for ${job}. Move everything that stays the same between calls (system prompt, tool definitions, reference documents) to the start of the request, and everything that changes to the end. Remove timestamps and random ids from the stable part. Turn on the provider's caching where it is not automatic. Then log cached and uncached input tokens per call and report the cache hit rate before and after.`,
    });
  }

  return { ...base, actions };
}

export function planUsage(
  usage: Usage,
  catalog: ModelPrice[],
  judgements: Judgement[]
): TokenPlan {
  const plans = usage.lines.map((l, i) => planLine(l, usage.days, catalog, judgements[i]));
  const monthlyCost = cents(plans.reduce((s, p) => s + p.monthlyCost, 0));

  if (usage.billing === "subscription") {
    const planCost = usage.planCost ?? 0;
    return {
      lines: plans.map((p) => ({ ...p, actions: [] })),
      monthlyCost: planCost,
      confirmed: 0,
      toTest: 0,
      subscription: {
        apiValue: monthlyCost,
        planCost,
        savings: cents(Math.max(0, planCost - monthlyCost)),
      },
    };
  }

  const total = (v: Action["verdict"]) =>
    cents(
      plans
        .flatMap((p) => p.actions)
        .filter((a) => a.verdict === v)
        .reduce((s, a) => s + a.savings, 0)
    );
  return {
    lines: plans.sort((a, b) => b.monthlyCost - a.monthlyCost),
    monthlyCost,
    confirmed: total("do"),
    toTest: total("test"),
  };
}
