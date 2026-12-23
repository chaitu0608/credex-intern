import { describe, expect, it } from "vitest";
import { RUN_CHECKS, TASKS, type Check, type RunOutcome } from "@/lib/playground";

const run = new Function(`return ${RUN_CHECKS}`)() as (code: string, fn: string, checks: Check[]) => RunOutcome;
const failures = (code: string, fn: string, checks: Check[]) => {
  const outcome = run(code, fn, checks);
  if ("error" in outcome) throw new Error(outcome.error);
  return outcome.results.filter((r) => !r.passed).map((r) => r.name);
};

describe.each(TASKS)("playground: $title", (task) => {
  it("looks fine to the visible tests, but not to the hidden ones", () => {
    expect(failures(task.code, task.fn, task.visible)).toEqual([]);
    expect(failures(task.code, task.fn, task.hidden).length).toBeGreaterThan(0);
  });

  it("passes everything once fixed", () => {
    const [bug, repair] = task.fix;
    expect(task.code.split(bug)).toHaveLength(2);
    expect(failures(task.code.replace(bug, repair), task.fn, [...task.visible, ...task.hidden])).toEqual([]);
  });

  it("only checks what the request says", () => {
    for (const check of task.hidden) expect(task.request).toContain(check.rule);
  });
});

it("reports broken code instead of throwing", () => {
  expect(run("function (", "x", [])).toHaveProperty("error");
});
