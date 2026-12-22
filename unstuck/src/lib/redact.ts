// Same rules as mcp/src/redact.ts (the plugin redacts on the user's machine; this is the server-side safety net).
/**
 * Strip likely secrets before anything leaves the user's machine.
 * Fix cards are public, so this errs on the side of redacting too much.
 */
const PATTERNS: Array<[RegExp, string]> = [
  // Private key blocks
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[REDACTED PRIVATE KEY]"],
  // Well-known token formats
  [/\bsk-(?:ant-|proj-|live_|test_)?[A-Za-z0-9_-]{16,}/g, "[REDACTED KEY]"],
  [/\b(?:ghp|gho|ghu|ghs|ghr|github_pat)_[A-Za-z0-9_]{20,}/g, "[REDACTED GITHUB TOKEN]"],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, "[REDACTED SLACK TOKEN]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED AWS KEY]"],
  [/\b(?:rk|pk|sk)_(?:live|test)_[A-Za-z0-9]{16,}/g, "[REDACTED STRIPE KEY]"],
  [/\bAIza[0-9A-Za-z_-]{30,}/g, "[REDACTED GOOGLE KEY]"],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, "[REDACTED JWT]"],
  // Bearer headers
  [/\b(Bearer)\s+[A-Za-z0-9._~+/=-]{16,}/gi, "$1 [REDACTED]"],
  // Credentials inside connection strings: scheme://user:pass@host
  [/\b([a-z][a-z0-9+.-]*:\/\/[^\s:/@]+):[^\s@/]+@/gi, "$1:[REDACTED]@"],
  // KEY=value / "secret": "value" style assignments
  [
    /\b([A-Z0-9_]*(?:SECRET|TOKEN|PASSWORD|PASSWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY|SERVICE_ROLE)[A-Z0-9_]*)(\s*[=:]\s*)(["']?)(?!\[REDACTED)[^\s"']{6,}\3/gi,
    "$1$2$3[REDACTED]$3",
  ],
];

export function redactSecrets(input: string): string {
  let out = input;
  for (const [re, replacement] of PATTERNS) out = out.replace(re, replacement);
  return out;
}
