#!/usr/bin/env node
/**
 * heldout start [--base <ref>] [--questions]   request on stdin; prints the run folder
 * heldout run <id> [--cmd "<command>"]         runs the hidden tests on a copy of the current code
 * heldout keep <id>                            copies the tests into the project
 */
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { isInside, runsRoot } from "./paths.mjs";

const INTERFACE_MARK = "--- interface ---";
const TIMEOUT_MS = 5 * 60_000;
const KEEP_RUNS_MS = 7 * 24 * 60 * 60_000;

class Problem extends Error {}

const git = (args, options = {}) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 256e6, stdio: ["ignore", "pipe", "pipe"], ...options }).trim();
const tryGit = (args, options) => {
  try {
    return git(args, options);
  } catch {
    return "";
  }
};
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const listFiles = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile())
        .map((e) => relative(dir, join(e.parentPath, e.name)))
    : [];

/* -------------------------------- Start -------------------------------- */

/** The commit the work started from. */
export function findBase(repo) {
  const at = { cwd: repo };
  const head = git(["rev-parse", "HEAD"], at);
  const remote = tryGit(["symbolic-ref", "--short", "refs/remotes/origin/HEAD"], at);
  for (const branch of [remote, "origin/main", "origin/master", "main", "master"]) {
    const base = branch && tryGit(["merge-base", "HEAD", branch], at);
    if (base && base !== head) return base;
  }
  if (git(["status", "--porcelain"], at)) return head;
  const parent = tryGit(["rev-parse", "HEAD~1"], at);
  if (!parent) throw new Problem("There is nothing to compare. Pass --base <commit> for the state before the work.");
  return parent;
}

/** Which test tool a folder uses, looking upwards from it. */
export function detectRunner(root, from = root) {
  for (let dir = from; isInside(root, dir); dir = dirname(dir)) {
    if (existsSync(join(dir, "package.json"))) {
      const { dependencies, devDependencies, scripts } = readJson(join(dir, "package.json"));
      const names = { ...dependencies, ...devDependencies };
      if ("vitest" in names) return { name: "vitest", dir };
      if ("jest" in names || /\bjest\b/.test(scripts?.test ?? "")) return { name: "jest", dir };
      return { name: "node:test", dir };
    }
    if (["pyproject.toml", "setup.py", "setup.cfg", "requirements.txt", "pytest.ini"].some((f) => existsSync(join(dir, f)))) {
      return { name: hasPytest(root) ? "pytest" : "unittest", dir };
    }
    if (dir === dirname(dir)) break;
  }
  const files = listFiles(root);
  if (files.some((f) => f.endsWith(".py"))) return { name: hasPytest(root) ? "pytest" : "unittest", dir: root };
  if (files.some((f) => /\.[cm]?[jt]s$/.test(f))) return { name: "node:test", dir: root };
  return { name: "unknown", dir: root };
}

const python = (root) =>
  [join(root, ".venv/bin/python"), join(root, "venv/bin/python")].find((p) => existsSync(p)) ?? "python3";
const hasPytest = (root) => spawnSync(python(root), ["-c", "import pytest"]).status === 0;

function start({ base, questions }) {
  const repo = git(["rev-parse", "--show-toplevel"]);
  const [request, contract = ""] = readFileSync(0, "utf8").split(INTERFACE_MARK).map((s) => s.trim());
  if (!request) throw new Problem("Send the request on stdin.");

  for (const old of readdirSync(runsRoot())) {
    const path = join(runsRoot(), old);
    if (Date.now() - statSync(path).mtimeMs > KEEP_RUNS_MS) rmSync(path, { recursive: true, force: true });
  }

  const commit = git(["rev-parse", "--verify", `${base ?? (questions ? "HEAD" : findBase(repo))}^{commit}`], { cwd: repo });
  const id = randomBytes(5).toString("hex");
  const run = join(runsRoot(), id);
  const before = join(run, "before");
  mkdirSync(join(run, "tests"), { recursive: true });
  mkdirSync(before);
  // A throwaway index writes out the old state without touching the user's checkout
  const env = { ...process.env, GIT_INDEX_FILE: join(run, "index") };
  git(["read-tree", commit], { cwd: repo, env });
  git(["checkout-index", "--all", `--prefix=${before}/`], { cwd: repo, env });
  rmSync(env.GIT_INDEX_FILE, { force: true });

  linkInstalled(repo, before);
  const runner = detectRunner(before).name;
  unlinkInstalled(before);
  writeFileSync(join(run, "request.md"), request + "\n");
  writeFileSync(join(run, "interface.md"), contract + "\n");
  writeFileSync(join(run, "run.json"), JSON.stringify({ repo, commit, runner }));
  console.log(JSON.stringify({ id, folder: run, comparedWith: commit.slice(0, 10), testTool: runner }, null, 1));
}

/* --------------------------------- Run --------------------------------- */

const INSTALLED = ["node_modules", ".venv", "venv"];

/** Points a copy at the packages already installed in the project. */
function linkInstalled(repo, copy) {
  const folders = new Set(["."]);
  for (const file of listFilesShallow(copy)) if (file.endsWith("package.json")) folders.add(dirname(file));
  for (const folder of folders) {
    for (const name of INSTALLED) {
      const source = join(repo, folder, name);
      const link = join(copy, folder, name);
      if (existsSync(source) && !existsSync(link)) symlinkSync(source, link);
    }
  }
}

function unlinkInstalled(copy) {
  for (const file of ["package.json", ...listFilesShallow(copy).filter((f) => f.endsWith("package.json"))]) {
    for (const name of INSTALLED) {
      const link = join(copy, dirname(file), name);
      if (lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink()) rmSync(link);
    }
  }
}

/** Every file, without walking into installed packages. */
function listFilesShallow(root, folder = ".") {
  return readdirSync(join(root, folder), { withFileTypes: true }).flatMap((e) => {
    const path = join(folder, e.name);
    if (e.isDirectory()) return INSTALLED.includes(e.name) ? [] : listFilesShallow(root, path);
    return e.isFile() ? [path] : [];
  });
}

/** Tracked and new files as they are right now, committed or not. */
function copyCurrent(repo, copy) {
  const files = git(["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: repo }).split("\0");
  for (const file of new Set(files.filter(Boolean))) {
    const from = join(repo, file);
    if (!statSync(from, { throwIfNoEntry: false })?.isFile()) continue;
    mkdirSync(dirname(join(copy, file)), { recursive: true });
    copyFileSync(from, join(copy, file));
  }
}

const unescape = (s) =>
  s.replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => String.fromCodePoint(parseInt(n, x ? 16 : 10)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Reads the JUnit XML that vitest, pytest and node all write. */
export function readJunit(xml) {
  return Array.from(xml.matchAll(/<testcase\b((?:[^>"]|"[^"]*")*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g), ([, attributes, body = ""]) => {
    const problem = body.match(/<(failure|error)\b((?:[^>"]|"[^"]*")*)>?([\s\S]*?)(?:<\/\1>|$)/);
    const message = problem?.[2].match(/\bmessage="([^"]*)"/)?.[1] || problem?.[3];
    return {
      name: unescape(attributes.match(/(?:^|\s)name="([^"]*)"/)?.[1] ?? ""),
      status: problem ? "failed" : /<skipped\b/.test(body) ? "skipped" : "passed",
      message: message && unescape(message.replace(/<!\[CDATA\[|\]\]>/g, "")),
    };
  });
}

export function readUnittest(text) {
  const messages = new Map(
    Array.from(text.matchAll(/^(?:FAIL|ERROR): (\w+)[^\n]*\n-+\n([\s\S]*?)(?=\n={5,}|\n-{5,}|(?![\s\S]))/gm), ([, name, trace]) => [
      name,
      trace.trim().split("\n").at(-1),
    ])
  );
  return Array.from(text.matchAll(/^(test\w*) \([^)]*\)[\s\S]*?\.\.\. (ok|FAIL|ERROR|skipped)/gm), ([, name, status]) => ({
    name,
    status: status === "ok" ? "passed" : status === "skipped" ? "skipped" : "failed",
    message: messages.get(name),
  }));
}

function runGroup({ name, dir }, files, copy) {
  const out = join(copy, ".heldout-results");
  const relatives = files.map((f) => relative(dir, join(copy, f)));
  const bin = (tool) => {
    for (let d = dir; isInside(copy, d); d = dirname(d)) {
      const path = join(d, "node_modules/.bin", tool);
      if (existsSync(path)) return path;
    }
    throw new Problem(`${tool} isn't installed in this project. Install its packages first.`);
  };
  const go = (command, args) =>
    spawnSync(command, args, { cwd: dir, encoding: "utf8", timeout: TIMEOUT_MS, maxBuffer: 64e6, env: { ...process.env, CI: "1" } });
  let done;
  let results = [];
  if (name === "vitest") {
    done = go(bin("vitest"), ["run", ...relatives, "--reporter=junit", `--outputFile=${out}`]);
  } else if (name === "jest") {
    done = go(bin("jest"), ["--json", `--outputFile=${out}`, "--runTestsByPath", ...relatives]);
  } else if (name === "node:test") {
    done = go(process.execPath, ["--test", "--test-reporter=junit", `--test-reporter-destination=${out}`, ...relatives]);
  } else if (name === "pytest") {
    done = go(python(copy), ["-m", "pytest", "-q", "-p", "no:cacheprovider", `--junitxml=${out}`, ...relatives]);
  } else if (name === "unittest") {
    done = go(python(copy), ["-m", "unittest", "-v", ...relatives]);
    results = readUnittest(done.stderr);
  } else {
    throw new Problem("Could not tell how this project runs tests. Pass --cmd with a command that runs the hidden files.");
  }
  if (existsSync(out)) {
    const raw = readFileSync(out, "utf8");
    results =
      name === "jest"
        ? JSON.parse(raw).testResults.flatMap((f) =>
            f.assertionResults.map((a) => ({
              name: a.title,
              status: a.status === "pending" ? "skipped" : a.status,
              message: a.failureMessages?.[0],
            }))
          )
        : readJunit(raw);
    rmSync(out);
  }
  if (done.error?.code === "ETIMEDOUT") throw new Problem("The hidden tests took over 5 minutes, so they were stopped.");
  return { results, output: `${done.stdout}\n${done.stderr}` };
}

const plain = (s) => s.toLowerCase().replace(/[`*_"'“”‘’]/g, "").replace(/\s+/g, " ").trim();

/** A test only counts if it quotes the words of the request that it checks. */
export function judge(plan, results, request) {
  const words = plain(request);
  const report = { broken: [], passed: [], setAside: [], didNotRun: [] };
  for (const { test, rule = "" } of plan.cases) {
    const matches = results.filter((r) => r.name === test || r.name.endsWith(` > ${test}`) || r.name.endsWith(` ${test}`));
    const failed = matches.find((r) => r.status === "failed");
    const quoted = plain(rule).length >= 8 && words.includes(plain(rule));
    const entry = { test, rule, message: failed?.message };
    if (!quoted) report.setAside.push(entry);
    else if (failed) report.broken.push(entry);
    else if (matches.some((r) => r.status === "passed")) report.passed.push(entry);
    else report.didNotRun.push(entry);
  }
  return report;
}

const short = (text = "") => {
  const line = text.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 3).join(" ");
  return line.length > 260 ? `${line.slice(0, 260)}…` : line;
};

export function format(report, questions, output) {
  const ran = report.broken.length + report.passed.length;
  const lines = [`Hidden tests: ${report.passed.length} of ${ran} passed.`];
  const section = (title, items, render) => items.length && lines.push("", title, ...items.map(render));
  section("BROKEN", report.broken, (c) => `- ${c.test}\n  Request says: "${c.rule}"\n  Got: ${short(c.message) || "failed"}`);
  section("DID NOT RUN", report.didNotRun, (c) => `- ${c.test}`);
  section("SET ASIDE (no matching words in the request, so not counted)", report.setAside, (c) => `- ${c.test}`);
  section("THE REQUEST DOESN'T SAY", questions, (q) => `- ${q}`);
  if (report.didNotRun.length) lines.push("", "Test tool output:", output.trim().slice(-1_500));
  return lines.join("\n");
}

function openRun(id) {
  if (!/^[0-9a-f]{10}$/.test(id ?? "")) throw new Problem("Pass the run id that start printed.");
  const run = join(runsRoot(), id);
  if (!existsSync(run)) throw new Problem("That run is gone. Start a new one.");
  return { run, ...readJson(join(run, "run.json")) };
}

function runTests(id, { cmd }) {
  const { run, repo } = openRun(id);
  if (!existsSync(join(run, "plan.json"))) throw new Problem("The tester hasn't written plan.json yet.");
  const { cases = [], questions = [] } = readJson(join(run, "plan.json"));
  const files = listFiles(join(run, "tests"));
  if (!files.length || !cases.length) throw new Problem("The tester wrote no tests.");

  const copy = mkdtempSync(join(tmpdir(), "heldout-copy-"));
  try {
    copyCurrent(repo, copy);
    linkInstalled(repo, copy);
    for (const file of files) {
      mkdirSync(dirname(join(copy, file)), { recursive: true });
      copyFileSync(join(run, "tests", file), join(copy, file));
    }
    if (cmd) {
      const done = spawnSync(cmd, { cwd: copy, shell: true, encoding: "utf8", timeout: TIMEOUT_MS, maxBuffer: 64e6 });
      console.log(`Hidden tests ${done.status === 0 ? "passed" : "FAILED"}.\n\n${`${done.stdout}\n${done.stderr}`.trim().slice(-4_000)}`);
      return;
    }
    const groups = new Map();
    for (const file of files.filter((f) => /(^|[/\\._-])(test|spec|tests)([/\\._-]|$)/i.test(f))) {
      const runner = detectRunner(copy, dirname(join(copy, file)));
      const key = `${runner.name} ${runner.dir}`;
      groups.set(key, { runner, files: [...(groups.get(key)?.files ?? []), file] });
    }
    const done = Array.from(groups.values(), (g) => runGroup(g.runner, g.files, copy));
    const report = judge({ cases }, done.flatMap((d) => d.results), readFileSync(join(run, "request.md"), "utf8"));
    console.log(format(report, questions, done.map((d) => d.output).join("\n")));
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

function showQuestions(id) {
  const { run } = openRun(id);
  const { questions = [] } = readJson(join(run, "plan.json"));
  console.log(questions.length ? questions.map((q) => `- ${q}`).join("\n") : "Nothing unclear.");
}

function keep(id) {
  const { run, repo } = openRun(id);
  for (const file of listFiles(join(run, "tests"))) {
    const target = resolve(repo, file);
    if (existsSync(target)) {
      console.log(`Skipped ${file}: it already exists`);
      continue;
    }
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(run, "tests", file), target);
    console.log(`Added ${file}`);
  }
}

/* --------------------------------- CLI --------------------------------- */

function main([command, ...rest]) {
  const option = (name) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined);
  if (command === "start") return start({ base: option("--base"), questions: rest.includes("--questions") });
  if (command === "run") return runTests(rest[0], { cmd: option("--cmd") });
  if (command === "questions") return showQuestions(rest[0]);
  if (command === "keep") return keep(rest[0]);
  throw new Problem("Use start, run, questions or keep.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    if (!(error instanceof Problem) && error.stderr === undefined) throw error;
    console.error(`Heldout: ${error.stderr?.toString().trim() || error.message}`);
    process.exitCode = 1;
  }
}
