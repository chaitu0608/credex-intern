import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { decide } from "../../plugin/scripts/guard.mjs";
import { judge, readJunit, readUnittest } from "../../plugin/scripts/heldout.mjs";
import { runsRoot } from "../../plugin/scripts/paths.mjs";

const CLI = resolve("plugin/scripts/heldout.mjs");
const repo = mkdtempSync(join(tmpdir(), "heldout-repo-"));
const runs: string[] = [];
const git = (...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd: repo, encoding: "utf8" });
const heldout = (args: string[], input = "") =>
  execFileSync(process.execPath, [CLI, ...args], { cwd: repo, input, encoding: "utf8" });
const put = (root: string, file: string, text: string) => {
  mkdirSync(dirname(join(root, file)), { recursive: true });
  writeFileSync(join(root, file), text);
};
const begin = (request: string) => {
  const run = JSON.parse(heldout(["start"], request)) as { id: string; folder: string; testTool: string };
  runs.push(run.folder);
  return run;
};

beforeAll(() => {
  git("init", "-q", "-b", "main");
  put(repo, "package.json", '{"type":"module"}');
  put(repo, "add.js", "export const add = () => 0;\n");
  git("add", ".");
  git("commit", "-qm", "before");
  put(repo, "add.js", "export const add = (a, b) => a - b;\n");
  put(repo, "secret-new-file.js", "export const x = 1;\n");
});
afterAll(() => [repo, ...runs].forEach((path) => rmSync(path, { recursive: true, force: true })));

describe("a run", () => {
  it("shows the tester the old project, then tests the current one", () => {
    const { id, folder, testTool } = begin("add(a, b) returns the sum of both numbers.\n--- interface ---\nadd.js: add(a, b)");
    expect(testTool).toBe("node:test");
    expect(readFileSync(join(folder, "before/add.js"), "utf8")).toContain("() => 0");
    expect(existsSync(join(folder, "before/secret-new-file.js"))).toBe(false);
    expect(readFileSync(join(folder, "request.md"), "utf8")).not.toContain("interface");

    put(
      folder,
      "tests/add.hidden.test.js",
      `import test from "node:test"; import assert from "node:assert"; import { add } from "./add.js";
       test("adds two numbers", () => assert.equal(add(2, 3), 5));
       test("adding zero changes nothing", () => assert.equal(add(2, 0), 2));
       test("made up rule", () => assert.equal(add(1, 1), 99));`
    );
    put(
      folder,
      "plan.json",
      JSON.stringify({
        cases: [
          { test: "adds two numbers", rule: "returns the sum of  both numbers" },
          { test: "adding zero changes nothing", rule: "returns the sum" },
          { test: "made up rule", rule: "returns ninety-nine" },
        ],
        questions: ["What about text input?"],
      })
    );
    const report = heldout(["run", id]);
    expect(report).toContain("1 of 2 passed");
    expect(report).toMatch(/BROKEN\n- adds two numbers\n {2}Request says: "returns the sum of {2}both numbers"/);
    expect(report).toMatch(/SET ASIDE[^\n]*\n- made up rule/);
    expect(report).toContain("What about text input?");
    expect(existsSync(join(repo, "add.hidden.test.js"))).toBe(false);

    put(repo, "add.js", "export const add = (a, b) => a + b;\n");
    expect(heldout(["run", id])).toContain("2 of 2 passed");
    heldout(["keep", id]);
    expect(existsSync(join(repo, "add.hidden.test.js"))).toBe(true);
    expect(git("status", "--porcelain")).not.toContain("before");
  });

  it("refuses ids that aren't run ids", () => {
    expect(() => heldout(["run", "../../etc"])).toThrow(/run id/);
  });
});

describe("the guard", () => {
  const root = runsRoot();
  const run = join(root, "0123456789");
  const as = (agent_type: string | undefined, tool_name: string, tool_input: object) =>
    decide({ agent_type, tool_name, tool_input, cwd: repo })?.[0];
  const tester = "heldout:tester";

  it("keeps the tester away from the new code", () => {
    expect(as(tester, "Read", { file_path: join(repo, "add.js") })).toBe("deny");
    expect(as(tester, "Read", { file_path: `${run}/../../${"x"}` })).toBe("deny");
    expect(as(tester, "Grep", { pattern: "add" })).toBe("deny");
    expect(as(tester, "Glob", { path: run, pattern: "../../**" })).toBe("deny");
    expect(as(tester, "Glob", { path: run, pattern: `${repo}/**` })).toBe("deny");
    expect(as(tester, "Read", { file_path: `${run}/before/add.js` })).toBe("allow");
  });

  it("follows links out of the run folder", () => {
    mkdirSync(join(run, "before"), { recursive: true });
    runs.push(run);
    symlinkSync(repo, join(run, "before/link"));
    expect(as(tester, "Read", { file_path: `${run}/before/link/add.js` })).toBe("deny");
  });

  it("lets the tester write only tests and the plan", () => {
    expect(as(tester, "Write", { file_path: `${run}/tests/a.test.js` })).toBe("allow");
    expect(as(tester, "Write", { file_path: `${run}/plan.json` })).toBe("allow");
    expect(as(tester, "Write", { file_path: `${run}/request.md` })).toBe("deny");
  });

  it("keeps the coder away from the tests, and out of nothing else", () => {
    expect(as(undefined, "Read", { file_path: `${run}/tests/a.test.js` })).toBe("deny");
    expect(as("general-purpose", "Read", { file_path: `${run}/plan.json` })).toBe("deny");
    expect(as(undefined, "Grep", { pattern: "x", path: root })).toBe("deny");
    expect(as(undefined, "Grep", { pattern: "x", path: dirname(root) })).toBe("deny");
    expect(as(undefined, "Bash", { command: `cat ${run}/tests/a.test.js` })).toBe("deny");
    expect(as(undefined, "Bash", { command: "npm test" })).toBeUndefined();
    expect(as(undefined, "Read", { file_path: join(repo, "add.js") })).toBeUndefined();
    expect(as(undefined, "Grep", { pattern: "x" })).toBeUndefined();
  });
});

describe("reading results", () => {
  it("reads JUnit, including escaped text and errors", () => {
    const xml = `<testsuite><testcase name="a &gt; b" classname="c"/><testcase name="x"><failure message="1 &lt; 2">trace</failure></testcase><testcase name="s"><skipped/></testcase></testsuite>`;
    expect(readJunit(xml)).toEqual([
      { name: "a > b", status: "passed", message: undefined },
      { name: "x", status: "failed", message: "1 < 2" },
      { name: "s", status: "skipped", message: undefined },
    ]);
  });

  it("reads unittest output", () => {
    const text = `test_a (m.T.test_a) ... ok\ntest_b (m.T.test_b) ... FAIL\n\n======================================================================\nFAIL: test_b (m.T.test_b)\n----------------------------------------------------------------------\nTraceback (most recent call last):\nAssertionError: 1 != 2\n\n----------------------------------------------------------------------\nRan 2 tests\n`;
    expect(readUnittest(text)).toEqual([
      { name: "test_a", status: "passed", message: undefined },
      { name: "test_b", status: "failed", message: "AssertionError: 1 != 2" },
    ]);
  });

  it("says so when a test never ran", () => {
    const report = judge({ cases: [{ test: "gone", rule: "returns the sum" }] }, [], "It returns the sum.");
    expect(report.didNotRun).toHaveLength(1);
  });
});
