/**
 * PreToolUse hook. Keeps the two sides apart:
 *   - the tester can only touch its own run folder, so it never sees the new code
 *   - everyone else is kept out of the hidden tests until they are released
 */
import { readFileSync } from "node:fs";
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path";
import { isInside, realPath, runsRoot } from "./paths.mjs";

const TESTER = "heldout:tester";
const HELD_OUT = "These tests are held out. Fix the code from the report. The user can release them with the keep command.";

export function decide({ agent_type, tool_name, tool_input = {}, cwd = process.cwd() }) {
  const root = runsRoot();
  if (tool_name === "Bash") {
    // Stops an honest agent from peeking. A determined one could still build the path another way.
    return String(tool_input.command ?? "").includes(basename(root)) ? ["deny", HELD_OUT] : null;
  }
  const target = realPath(resolve(cwd, tool_input.file_path ?? tool_input.path ?? "."));
  const inside = isInside(root, target) && target !== root;
  const [, area] = inside ? relative(root, target).split(sep) : [];
  const writes = tool_name === "Write" || tool_name === "Edit";

  if (agent_type === TESTER) {
    const pattern = tool_name === "Glob" ? (tool_input.pattern ?? "") : "";
    if (!inside || isAbsolute(pattern) || pattern.split(/[\\/]/).includes("..")) {
      return ["deny", "You only work inside your run folder. Pass its full path. The new code is hidden from you on purpose."];
    }
    if (writes && area !== "tests" && area !== "plan.json") {
      return ["deny", "Write test files under tests/ and the plan to plan.json. Everything else is read-only."];
    }
    return ["allow", "Inside the Heldout run folder"];
  }

  // A search from a folder above would also reach the tests
  const reaches = inside ? area === undefined || area === "tests" || area === "plan.json" : false;
  if (reaches || (tool_name === "Grep" && isInside(target, root))) {
    return ["deny", HELD_OUT];
  }
  return null;
}

if (process.argv[1] && realPath(process.argv[1]) === realPath(join(import.meta.dirname, "guard.mjs"))) {
  const decision = decide(JSON.parse(readFileSync(0, "utf8")));
  if (decision) {
    const [permissionDecision, permissionDecisionReason] = decision;
    console.log(
      JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision, permissionDecisionReason } })
    );
  }
}
