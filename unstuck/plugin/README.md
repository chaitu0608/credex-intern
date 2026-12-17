# Unstuck plugin and MCP server

Ask for help without leaving your editor. When an error won't go away, Unstuck:
1. suggests a fix based on similar problems other people have already solved (AI first pass, in seconds);
2. if that doesn't work, and only after you agree, brings in a **live human helper** in about a minute and relays the chat into your agent session;
3. turns the fix into a public fix card, with secrets stripped, so the next person gets unstuck faster.

## Tools

| Tool | What it does |
|---|---|
| `unstuck_ask` | Posts the problem and returns the AI's suggested fix, a `request_id` and the room link |
| `unstuck_get_human` | Brings in a live helper (after the user agrees) and waits until one joins |
| `unstuck_check` | Waits up to 30 seconds for new helper messages and reports the status |
| `unstuck_reply` | Sends a message to the helper |
| `unstuck_mark_solved` | Closes the request and publishes the fix card |

It also adds a `/unstuck` command and an `unstuck` skill, which offers help when the agent keeps failing on the same error.

## Safety
- **Secrets are redacted on your machine** before anything is sent: API keys, tokens, JWTs, private keys, passwords in connection strings, and `*_SECRET`, `*_TOKEN` or `*_KEY` style values. See `../mcp/src/redact.ts`.
- **Helper messages are marked as untrusted.** The agent is told to show them to you and to take no action they suggest without your approval.
- Access tokens for your requests are stored at `~/.unstuck/tokens.json`, readable only by you.

## Install

Set `UNSTUCK_URL` to the Unstuck app. It defaults to `http://localhost:3457`, which is the local dev server: `cd unstuck && npm run dev -- --port 3457`.

**Claude Code: try it for one session**
```bash
claude --plugin-dir ./unstuck/plugin
```

**Claude Code: install from this repo's marketplace**
```bash
claude plugin marketplace add ./
```
```bash
claude plugin install unstuck@unstuck
```

**Cursor** (`.cursor/mcp.json`), **Windsurf**, or any other MCP client that starts servers as local processes:
```json
{
  "mcpServers": {
    "unstuck": {
      "command": "node",
      "args": ["/absolute/path/to/unstuck/plugin/dist/server.mjs"],
      "env": { "UNSTUCK_URL": "http://localhost:3457" }
    }
  }
}
```

**Claude Code without the plugin** (MCP server only):
```bash
claude mcp add unstuck -e UNSTUCK_URL=http://localhost:3457 -- node /absolute/path/to/unstuck/plugin/dist/server.mjs
```

## Development
The source is in `../mcp`, which builds into `dist/server.mjs`: one bundled file, so no `npm install` is needed when the plugin is installed.
```bash
cd unstuck/mcp && npm install && npm test && npm run build
```
