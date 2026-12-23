---
name: ask
description: Before coding, find what a request leaves unclear.
argument-hint: "<what you want built>"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/heldout.mjs" *)
---

Find the gaps in this request before any code is written: $ARGUMENTS

If that is empty, use the user's latest request in this conversation, word for word.

1. Start a run:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/heldout.mjs" start --questions <<'HELDOUT_REQUEST'
   <the request>
   HELDOUT_REQUEST
   ```

2. Call the `heldout:tester` agent and wait for it. Its prompt is only: `Run folder: <folder>. Questions only.`

3. Read them with `node "${CLAUDE_PLUGIN_ROOT}/scripts/heldout.mjs" questions <id>`.

4. Show the user the questions that would change the code, most important first, each with the answer you'd pick. Don't start coding until they reply.
