import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * Builder tokens prove "I created this request". Kept on disk (owner-only)
 * so a request can still be managed after the editor restarts.
 */
const DIR = process.env.UNSTUCK_HOME || join(homedir(), ".unstuck");
const FILE = join(DIR, "tokens.json");

export async function loadTokens(): Promise<Record<string, string>> {
  try {
    return JSON.parse(await readFile(FILE, "utf8"));
  } catch {
    return {};
  }
}

export async function saveToken(id: string, token: string) {
  const all = await loadTokens();
  all[id] = token;
  await mkdir(DIR, { recursive: true, mode: 0o700 });
  await writeFile(FILE, JSON.stringify(all, null, 2), { mode: 0o600 });
}
