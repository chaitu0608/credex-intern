import { describe, expect, it } from "vitest";
import {
  baseline,
  checkCount,
  isCorrect,
  parseExamples,
  provenAccuracy,
  score,
  settle,
  splitExamples,
  trueCost,
} from "@/lib/market/core";

const examples = Array.from({ length: 40 }, (_, i) => ({ input: `q${i}`, expected: `a${i}` }));

describe("splitExamples", () => {
  it("uses every example exactly once and is repeatable", () => {
    const split = splitExamples(examples, "job-1");
    expect([split.practice.length, split.trial.length, split.checks.length]).toEqual([12, 20, 8]);
    const all = [...split.practice, ...split.trial, ...split.checks].map((e) => e.input);
    expect(new Set(all).size).toBe(40);
    expect(splitExamples(examples, "job-1")).toEqual(split);
    expect(splitExamples(examples, "job-2")).not.toEqual(split);
  });
});

describe("isCorrect", () => {
  it("forgives case, spacing and number formatting only", () => {
    expect(isCorrect("Billing", "  billing ")).toBe(true);
    expect(isCorrect("10", "10.0")).toBe(true);
    expect(isCorrect("0", "")).toBe(false);
    expect(isCorrect("billing", "billing issue")).toBe(false);
    expect(isCorrect("billing", undefined)).toBe(false);
  });

  it("needs every expected field in a JSON answer", () => {
    const expected = '{"total": 12.5, "currency": "USD"}';
    expect(isCorrect(expected, '{"currency":"usd","total":"12.50","note":"x"}')).toBe(true);
    expect(isCorrect(expected, '{"total": 12.5}')).toBe(false);
    expect(isCorrect(expected, "12.5 USD")).toBe(false);
  });
});

describe("provenAccuracy", () => {
  it("does not trust a perfect score on few tests", () => {
    expect(provenAccuracy({ correct: 12, total: 12 })).toBeCloseTo(0.816, 2);
    expect(provenAccuracy({ correct: 200, total: 200 })).toBeGreaterThan(0.98);
  });

  it("stays between zero and the observed rate", () => {
    for (let correct = 0; correct <= 30; correct++) {
      const proven = provenAccuracy({ correct, total: 30 });
      expect(proven).toBeGreaterThanOrEqual(0);
      expect(proven).toBeLessThanOrEqual(correct / 30 + 1e-9);
    }
    expect(provenAccuracy({ correct: 0, total: 0 })).toBe(0);
  });
});

describe("trueCost", () => {
  it("prefers the dearer agent once mistakes are expensive", () => {
    const cheap = { price: 10, result: { correct: 80, total: 100 } };
    const good = { price: 100, result: { correct: 98, total: 100 } };
    const cost = (a: typeof cheap, mistake: number) => trueCost(a.price, a.result, mistake);
    expect(cost(cheap, 100)).toBeLessThan(cost(good, 100));
    expect(cost(cheap, 5_000)).toBeGreaterThan(cost(good, 5_000));
  });
});

describe("settle", () => {
  it("pays in full, less the fee, for perfect work", () => {
    expect(settle(1_000, { correct: 5, total: 5 }, { correct: 50, total: 50 })).toEqual({
      payout: 900, fee: 100, refund: 0,
    });
  });

  it("refunds everything when no check passes or nothing arrives", () => {
    expect(settle(999, { correct: 0, total: 5 }, { correct: 50, total: 50 }).refund).toBe(999);
    expect(settle(999, { correct: 0, total: 0 }, { correct: 0, total: 0 }).refund).toBe(999);
  });

  it("never creates or loses a mill", () => {
    for (const held of [1, 7, 333, 99_999]) {
      for (let c = 0; c <= 7; c++) {
        for (let d = 0; d <= 9; d++) {
          const s = settle(held, { correct: c, total: 7 }, { correct: d, total: 9 });
          expect(s.payout + s.fee + s.refund).toBe(held);
          expect(Math.min(s.payout, s.fee, s.refund)).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it("checks at least 5 tasks, or 10% of a big batch", () => {
    expect(checkCount(10, 50)).toBe(5);
    expect(checkCount(200, 50)).toBe(20);
    expect(checkCount(200, 8)).toBe(8);
  });
});

describe("parseExamples", () => {
  it("reads CSV with quotes, line breaks and named columns in any order", () => {
    expect(parseExamples('id,label,text\n1,billing,"Charged, twice\nthis ""month"""\n2,bug,Crash')).toEqual([
      { input: 'Charged, twice\nthis "month"', expected: "billing" },
      { input: "Crash", expected: "bug" },
    ]);
  });

  it("reads two plain columns, JSON and JSON Lines", () => {
    const want = [{ input: "a", expected: "x" }, { input: "b", expected: '{"n":1}' }];
    expect(parseExamples("a\tx\nb\t{\"n\":1}")).toEqual(want);
    expect(parseExamples('[{"input":"a","expected":"x"},{"input":"b","expected":{"n":1}}]')).toEqual(want);
    expect(parseExamples('{"input":"a","label":"x"}\n{"input":"b","label":{"n":1}}')).toEqual(want);
  });

  it("drops blanks and repeated inputs, which would leak answers", () => {
    expect(parseExamples("a,x\na,y\n,z\nb,")).toEqual([{ input: "a", expected: "x" }]);
  });
});

describe("baseline", () => {
  it("beats chance on easy text using only practice examples", () => {
    const practice = [
      { input: "I was charged twice, refund my card", expected: "billing" },
      { input: "invoice shows the wrong charge", expected: "billing" },
      { input: "the app crashes when I open it", expected: "bug" },
      { input: "crash on startup after the update", expected: "bug" },
    ];
    const answers = baseline(practice, ["refund the charge on my invoice", "it crashes after update"]);
    expect(score(["billing", "bug"], answers)).toEqual({ correct: 2, total: 2 });
  });

  it("still answers when nothing matches", () => {
    expect(baseline([{ input: "a", expected: "x" }], ["zzz"])).toEqual(["x"]);
  });
});
