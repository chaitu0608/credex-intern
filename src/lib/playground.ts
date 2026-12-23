/** Small tasks visitors can edit and test in their own browser. Each starts with a real kind of bug. */

export interface Check {
  name: string;
  args: unknown[];
  expected: unknown;
  /** Words copied from the request. Only hidden checks need them. */
  rule?: string;
  /** Also fails if the function changes what it was given */
  keepsInput?: boolean;
}

export interface PlaygroundTask {
  id: string;
  title: string;
  fn: string;
  request: string;
  code: string;
  /** The buggy line, and the line that repairs it */
  fix: [string, string];
  why: string;
  visible: Check[];
  hidden: Check[];
}

export interface CheckResult {
  name: string;
  rule?: string;
  passed: boolean;
  got: string;
  expected: string;
}

export const TASKS: PlaygroundTask[] = [
  {
    id: "calendar",
    title: "Find free time",
    fn: "freeSlots",
    request:
      "Return the free gaps in a day as [start, end] pairs, in time order. Meetings come in any order and may overlap. Skip gaps shorter than the minimum. Don't change the list you were given. Times are in hours.",
    code: `function freeSlots(meetings, dayStart, dayEnd, minimum) {
  const gaps = [];
  let free = dayStart;
  const sorted = [...meetings].sort((a, b) => a[0] - b[0]);
  for (const [start, end] of sorted) {
    if (start - free >= minimum) gaps.push([free, start]);
    free = end;
  }
  if (dayEnd - free >= minimum) gaps.push([free, dayEnd]);
  return gaps;
}`,
    fix: ["    free = end;", "    free = Math.max(free, end);"],
    why: "A short meeting inside a long one makes the rest of the long one look free. Someone gets double-booked.",
    visible: [
      { name: "One meeting splits the day", args: [[[10, 11]], 9, 17, 1], expected: [[9, 10], [11, 17]] },
      { name: "An empty day is all free", args: [[], 9, 17, 1], expected: [[9, 17]] },
      { name: "Two meetings leave three gaps", args: [[[10, 11], [13, 14]], 9, 17, 1], expected: [[9, 10], [11, 13], [14, 17]] },
      { name: "A full day has no gaps", args: [[[9, 17]], 9, 17, 1], expected: [] },
    ],
    hidden: [
      { name: "Meetings out of order", args: [[[13, 14], [10, 11]], 9, 17, 1], expected: [[9, 10], [11, 13], [14, 17]], rule: "Meetings come in any order" },
      { name: "Meetings that partly overlap", args: [[[10, 12], [11, 13]], 9, 17, 1], expected: [[9, 10], [13, 17]], rule: "may overlap" },
      { name: "A short meeting inside a long one", args: [[[10, 15], [11, 12]], 9, 17, 1], expected: [[9, 10], [15, 17]], rule: "may overlap" },
      { name: "A gap that is too short", args: [[[9, 10], [10.5, 17]], 9, 17, 1], expected: [], rule: "Skip gaps shorter than the minimum" },
      { name: "A gap of exactly the minimum", args: [[[9, 10], [11, 17]], 9, 17, 1], expected: [[10, 11]], rule: "Skip gaps shorter than the minimum" },
      { name: "The original list stays as it was", args: [[[13, 14], [10, 11]], 9, 17, 1], expected: [[9, 10], [11, 13], [14, 17]], keepsInput: true, rule: "Don't change the list you were given" },
    ],
  },
  {
    id: "refund",
    title: "Split a refund",
    fn: "splitRefund",
    request:
      "Split a refund across order lines in proportion to what each line paid. Work in whole cents that add up to exactly the refund. Round every share down, then give the leftover cents to the lines with the largest remainder. A refund of 0 gives every line 0.",
    code: `function splitRefund(lines, refund) {
  const total = lines.reduce((sum, paid) => sum + paid, 0);
  if (refund === 0) return lines.map(() => 0);
  const shares = lines.map((paid) => Math.floor((paid * refund) / total));
  const remainder = lines.map((paid) => (paid * refund) % total);
  let left = refund - shares.reduce((sum, s) => sum + s, 0);
  const order = lines.map((_, i) => i);
  for (const i of order) if (left-- > 0) shares[i] += 1;
  return shares;
}`,
    fix: [
      "  const order = lines.map((_, i) => i);",
      "  const order = lines.map((_, i) => i).sort((a, b) => remainder[b] - remainder[a]);",
    ],
    why: "The leftover cent goes to whichever line is first, not the one that is owed it. The total still adds up, so nobody notices.",
    visible: [
      { name: "Two equal lines", args: [[1000, 1000], 500], expected: [250, 250] },
      { name: "In proportion", args: [[3000, 1000], 400], expected: [300, 100] },
      { name: "A full refund", args: [[199, 301], 500], expected: [199, 301] },
      { name: "One cent left over", args: [[100, 100, 100], 100], expected: [34, 33, 33] },
    ],
    hidden: [
      { name: "Leftover cent goes to the largest remainder", args: [[100, 200], 100], expected: [33, 67], rule: "give the leftover cents to the lines with the largest remainder" },
      { name: "Two leftover cents", args: [[100, 280, 290], 100], expected: [15, 42, 43], rule: "give the leftover cents to the lines with the largest remainder" },
      { name: "A one-cent refund", args: [[1, 999], 1], expected: [0, 1], rule: "Round every share down" },
      { name: "A refund of 0", args: [[500, 500], 0], expected: [0, 0], rule: "A refund of 0 gives every line 0" },
      { name: "A refund of 0 on free items", args: [[0, 0], 0], expected: [0, 0], rule: "A refund of 0 gives every line 0" },
    ],
  },
  {
    id: "cards",
    title: "Hide card numbers",
    fn: "hideCards",
    request:
      "Hide card numbers in a support ticket. A card number is 13 to 19 digits in a row that pass the Luhn check. Replace every digit except the last four with *. Leave other numbers alone. There can be several cards in one ticket.",
    code: `function hideCards(text) {
  const luhn = (digits) =>
    [...digits].reverse().reduce((sum, d, i) => {
      const n = i % 2 ? d * 2 : +d;
      return sum + (n > 9 ? n - 9 : n);
    }, 0) % 10 === 0;
  const isCard = (d) => d.length === 16 && luhn(d);
  return text.replace(/\\d+/g, (d) =>
    isCard(d) ? "*".repeat(d.length - 4) + d.slice(-4) : d
  );
}`,
    fix: [
      "  const isCard = (d) => d.length === 16 && luhn(d);",
      "  const isCard = (d) => d.length >= 13 && d.length <= 19 && luhn(d);",
    ],
    why: "It only knows 16-digit cards. American Express numbers have 15 digits, so they stay in the ticket for everyone to read.",
    visible: [
      { name: "A Visa number", args: ["card 4111111111111111"], expected: "card ************1111" },
      { name: "An order number", args: ["order 1234567890123456"], expected: "order 1234567890123456" },
      { name: "No numbers at all", args: ["hello"], expected: "hello" },
    ],
    hidden: [
      { name: "A 15-digit American Express number", args: ["amex 378282246310005"], expected: "amex ***********0005", rule: "13 to 19 digits in a row" },
      { name: "A 13-digit card", args: ["4222222222222"], expected: "*********2222", rule: "13 to 19 digits in a row" },
      { name: "Two cards in one ticket", args: ["4111111111111111 or 5555555555554444"], expected: "************1111 or ************4444", rule: "There can be several cards in one ticket" },
      { name: "A short number that passes the check", args: ["ref 18"], expected: "ref 18", rule: "Leave other numbers alone" },
      { name: "A 20-digit number", args: ["41111111111111110000"], expected: "41111111111111110000", rule: "13 to 19 digits in a row" },
    ],
  },
];

/**
 * Runs inside a web worker, so an endless loop can be stopped and the code can't touch the page.
 * Kept as text because the worker has no access to this module.
 */
export const RUN_CHECKS = `(function (code, fn, checks) {
  const show = (value) => { const s = JSON.stringify(value); return s === undefined ? String(value) : s; };
  let run;
  try { run = new Function(code + "\\n;return " + fn + ";")(); }
  catch (error) { return { error: String(error) }; }
  return { results: checks.map((check) => {
    const args = JSON.parse(JSON.stringify(check.args));
    let got, passed = false;
    try {
      got = show(run(...args));
      passed = got === show(check.expected);
      if (passed && check.keepsInput && show(args) !== show(check.args)) { passed = false; got = "the list was changed"; }
    } catch (error) { got = String(error); }
    return { name: check.name, rule: check.rule, passed, got, expected: show(check.expected) };
  }) };
})`;

export type RunOutcome = { results: CheckResult[] } | { error: string };

const LIMIT_MS = 2_000;

export function runInWorker(code: string, fn: string, checks: Check[]): Promise<RunOutcome> {
  const url = URL.createObjectURL(
    new Blob([`onmessage = ({ data }) => postMessage(${RUN_CHECKS}(...data))`], { type: "text/javascript" })
  );
  const worker = new Worker(url);
  return new Promise<RunOutcome>((resolve) => {
    const timer = setTimeout(() => resolve({ error: "Stopped after 2 seconds. Is there an endless loop?" }), LIMIT_MS);
    worker.onmessage = ({ data }: MessageEvent<RunOutcome>) => {
      clearTimeout(timer);
      resolve(data);
    };
    worker.onerror = (event) => {
      clearTimeout(timer);
      resolve({ error: event.message || "The code couldn't run." });
    };
    worker.postMessage([code, fn, checks]);
  }).finally(() => {
    worker.terminate();
    URL.revokeObjectURL(url);
  });
}
