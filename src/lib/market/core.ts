/**
 * The rules of the market. Pure functions, no storage and no models, so the
 * browser, the server and the tests all agree on every score and every credit.
 *
 * Money is counted in mills: 1,000 mills = 1 credit = the price of 1 US cent.
 */

export type Example = { input: string; expected: string };
export type Split = { practice: Example[]; trial: Example[]; checks: Example[] };
export type Score = { correct: number; total: number };

export const MIN_EXAMPLES = 20;
export const MAX_EXAMPLES = 500;
export const MAX_FIELD = 4_000;
export const MILLS = 1_000;
export const FEE_RATE = 0.1;
/** Everyone starts with these. They are test credits and cannot be cashed out. */
export const STARTING_CREDITS = 1_000;

const PRACTICE_SHARE = 0.3;
const CHECK_SHARE = 0.2;

export const credits = (mills: number) =>
  (mills / MILLS).toLocaleString("en-US", {
    maximumFractionDigits: Math.abs(mills) < 100 * MILLS ? 3 : 0,
  });

export const percent = (share: number) => `${Math.round(share * 100)}%`;

/* ------------------------------ Splitting ------------------------------ */

/** Small seeded generator (mulberry32), so a split can be reproduced. */
function random(seed: string): () => number {
  let state = 0;
  for (const char of seed) state = Math.imul(state ^ char.charCodeAt(0), 0x5bd1e995) + 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function shuffle<T>(items: readonly T[], seed: string): T[] {
  const next = random(seed);
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Practice examples are public. Trial answers stay hidden and decide the
 * ranking. Checks are never shown to anyone until they are mixed into paid work.
 */
export function splitExamples(examples: Example[], seed: string): Split {
  const shuffled = shuffle(examples, seed);
  const practice = Math.round(shuffled.length * PRACTICE_SHARE);
  const checks = Math.round(shuffled.length * CHECK_SHARE);
  return {
    practice: shuffled.slice(0, practice),
    trial: shuffled.slice(practice, shuffled.length - checks),
    checks: shuffled.slice(shuffled.length - checks),
  };
}

/* ------------------------------- Scoring ------------------------------- */

const tidy = (value: unknown) =>
  String(value ?? "").trim().replace(/\s+/g, " ").toLowerCase();

function parseObject(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function sameValue(expected: unknown, actual: unknown): boolean {
  if (expected && typeof expected === "object") {
    return JSON.stringify(expected) === JSON.stringify(actual);
  }
  const [a, b] = [tidy(expected), tidy(actual)];
  return a === b || (a !== "" && b !== "" && Number(a) === Number(b));
}

/**
 * Exact match, forgiving only about case, spacing and number formatting. When
 * the expected answer is a JSON object, every field in it must match.
 */
export function isCorrect(expected: string, actual: string | undefined): boolean {
  if (actual === undefined) return false;
  const fields = parseObject(expected);
  if (!fields) return sameValue(expected, actual);
  const given = parseObject(actual);
  return Boolean(given) && Object.keys(fields).every((k) => sameValue(fields[k], given![k]));
}

export function score(expected: string[], answers: (string | undefined)[]): Score {
  return {
    correct: expected.filter((value, i) => isCorrect(value, answers[i])).length,
    total: expected.length,
  };
}

/**
 * The accuracy we are 95% sure the agent really has (one-sided Wilson bound).
 * 12 out of 12 is not "100%": with so few tests, only about 82% is proven.
 */
export function provenAccuracy({ correct, total }: Score): number {
  if (total === 0) return 0;
  const z = 1.645;
  const rate = correct / total;
  const centre = rate + (z * z) / (2 * total);
  const margin = z * Math.sqrt((rate * (1 - rate)) / total + (z * z) / (4 * total * total));
  return Math.max(0, (centre - margin) / (1 + (z * z) / total));
}

/** Price plus the expected cost of mistakes, both in mills per task. */
export function trueCost(price: number, result: Score, mistakeCost: number): number {
  return price + (1 - provenAccuracy(result)) * mistakeCost;
}

/* ------------------------------ Settlement ----------------------------- */

export type Settlement = { payout: number; fee: number; refund: number };

/** How many hidden checks to mix into a batch: 10% of it, at least 5. */
export const checkCount = (tasks: number, available: number) =>
  Math.min(available, Math.max(5, Math.ceil(tasks * 0.1)));

/**
 * The agent earns the share of the held credits that its hidden checks and its
 * delivered answers support. The rest goes back to the buyer. Nothing is lost
 * to rounding: payout + fee + refund always equals what was held.
 */
export function settle(held: number, checks: Score, delivered: Score): Settlement {
  const quality = checks.total ? checks.correct / checks.total : 0;
  const completeness = delivered.total ? delivered.correct / delivered.total : 0;
  const earned = Math.floor(held * quality * completeness);
  const fee = Math.floor(earned * FEE_RATE);
  return { payout: earned - fee, fee, refund: held - earned };
}

/* ------------------------------- Reading ------------------------------- */

const INPUT_NAMES = ["input", "text", "question", "prompt", "ticket", "message", "body"];
const EXPECTED_NAMES = ["expected", "output", "label", "answer", "category", "result"];

/** Minimal RFC 4180 reader: quotes, escaped quotes and line breaks in cells. */
export function parseTable(text: string): string[][] {
  const delimiter = text.split("\n", 1)[0].includes("\t") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && cell.trim() === "") {
      cell = "";
      quoted = true;
    } else if (char === delimiter) endCell();
    else if (char === "\n") endRow();
    else if (char !== "\r") cell += char;
  }
  endRow();
  return rows;
}

const asText = (value: unknown) =>
  value === undefined || value === null
    ? ""
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value).trim();

function readJson(text: string): Record<string, unknown>[] | null {
  try {
    const value: unknown = text.startsWith("[")
      ? JSON.parse(text)
      : text.split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l) as unknown);
    return Array.isArray(value) ? (value as Record<string, unknown>[]) : null;
  } catch {
    return null;
  }
}

/** Reads CSV, TSV, JSON or JSON Lines with an input and an expected column. */
export function parseExamples(raw: string): Example[] {
  const text = raw.trim();
  const json = /^[[{]/.test(text) ? readJson(text) : null;
  const pairs = json
    ? json.map((item) => {
        const pick = (names: string[]) => asText(item[names.find((n) => n in item) ?? ""]);
        return { input: pick(INPUT_NAMES), expected: pick(EXPECTED_NAMES) };
      })
    : readTablePairs(text);
  const seen = new Set<string>();
  return pairs.filter(({ input, expected }) => {
    if (!input || !expected || seen.has(input)) return false;
    seen.add(input);
    return true;
  });
}

function readTablePairs(text: string): Example[] {
  const rows = parseTable(text);
  const header = (rows[0] ?? []).map((h) => h.toLowerCase());
  const inputAt = header.findIndex((h) => INPUT_NAMES.includes(h));
  const expectedAt = header.findIndex((h) => EXPECTED_NAMES.includes(h));
  const named = inputAt >= 0 && expectedAt >= 0;
  return (named ? rows.slice(1) : rows).map((r) => ({
    input: r[named ? inputAt : 0] ?? "",
    expected: r[named ? expectedAt : 1] ?? "",
  }));
}

/* ------------------------------- Baseline ------------------------------ */

export const BASELINE = { name: "Nearest match (no AI)", price: 1 };

const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/**
 * Copies the answer of the most similar practice examples (TF-IDF cosine). It
 * enters every job, so nobody pays for a model that plain code would beat.
 */
export function baseline(practice: Example[], inputs: string[]): string[] {
  const documents = practice.map((p) => words(p.input));
  const frequency = new Map<string, number>();
  for (const doc of documents) {
    for (const word of Array.from(new Set(doc))) {
      frequency.set(word, (frequency.get(word) ?? 0) + 1);
    }
  }
  const vector = (doc: string[]) => {
    const weights = new Map<string, number>();
    for (const word of doc) {
      const idf = Math.log(1 + practice.length / (frequency.get(word) ?? 0.5));
      weights.set(word, (weights.get(word) ?? 0) + idf);
    }
    const length = Math.hypot(...Array.from(weights.values())) || 1;
    weights.forEach((weight, word) => weights.set(word, weight / length));
    return weights;
  };
  const known = documents.map(vector);
  return inputs.map((input) => {
    const target = vector(words(input));
    const votes = new Map<string, number>();
    practice.forEach(({ expected }, i) => {
      let similarity = 0;
      target.forEach((weight, word) => (similarity += weight * (known[i].get(word) ?? 0)));
      votes.set(expected, (votes.get(expected) ?? 0) + similarity ** 2 + 1e-9);
    });
    return Array.from(votes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  });
}

/* -------------------------------- Export ------------------------------- */

/** Answers come from strangers, so cells that a spreadsheet would run are defused. */
export function toCsv(rows: string[][]): string {
  const cell = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value) && Number.isNaN(Number(value)) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
