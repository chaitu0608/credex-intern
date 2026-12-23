---
name: check
description: Check finished work with hidden tests that a separate agent writes from the request alone.
argument-hint: "[what was asked, if it isn't in this conversation]"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/heldout.mjs" *)
---

Check the work that was just done with tests nobody here has seen.

User's note: $ARGUMENTS

1. **Collect the request.** Use the user's own words from this conversation, the issue or the note above, word for word, including later corrections. Don't summarise, tidy or add what you decided yourself. If you can't find what was asked, ask the user.

2. **Start.** Below the request, list only what a caller needs: file paths, exported names and signatures. Never describe behaviour, edge cases or choices you made: that would leak the answer.

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/scripts/heldout.mjs" start <<'HELDOUT_REQUEST'
   <the request>
   --- interface ---
   <paths, names, signatures>
   HELDOUT_REQUEST
   ```

   Add `--base <commit>` if the work started somewhere other than the branch point.

3. **Hand over.** Call the `heldout:tester` agent and wait for it. Its prompt is only: `Run folder: <folder>`. Add nothing else.

4. **Run.** `node "${CLAUDE_PLUGIN_ROOT}/scripts/heldout.mjs" run <id>`. If it can't tell how to run tests, add `--cmd "<command>"`.

5. **Judge each BROKEN line** by reading the quoted request and your code:
   - **Bug:** the code doesn't do what the quote says.
   - **Unclear:** the quote can fairly be read both ways. Ask the user which they meant.
   - **Bad test:** the quote doesn't support what was expected. Say why in one line.

   Don't try to open the hidden tests, and don't explain a failure away because you wrote the code.

6. **Report** in this shape, then stop:
   - One line: "Hidden tests: 11 of 13 passed. 2 real bugs."
   - Each bug: what goes wrong, in plain words, with the line of the request it breaks and the code location.
   - Questions the request leaves open, if they matter.
   - Offer to fix the bugs. After a fix, run step 4 again with the same id. Offer to add the tests to the project with `node "${CLAUDE_PLUGIN_ROOT}/scripts/heldout.mjs" keep <id>` once they pass.
