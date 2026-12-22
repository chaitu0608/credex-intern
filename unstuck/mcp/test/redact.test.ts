import { test } from "node:test";
import assert from "node:assert/strict";
import { redactSecrets } from "../src/redact.ts";

test("redacts common API keys and tokens", () => {
  const input = [
    "OPENAI_API_KEY=sk-proj-abcdefghijklmnopqrstuvwx",
    "token ghp_abcdefghijklmnopqrstuvwxyz0123",
    "aws AKIAABCDEFGHIJKLMNOP",
    "stripe sk_live_abcdefghijklmnop1234",
    "Authorization: Bearer abc.def.ghijklmnopqrstuvwxyz",
  ].join("\n");
  const out = redactSecrets(input);
  for (const leaked of ["sk-proj-abc", "ghp_abc", "AKIAABCD", "sk_live_abc", "ghijklmnopqrstuvwxyz"]) {
    assert.ok(!out.includes(leaked), `leaked ${leaked} in:\n${out}`);
  }
});

test("redacts env-style secrets and connection-string passwords", () => {
  const out = redactSecrets(
    'SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOiJIUzI1NiJ9.payloadpayload.signaturesig"\npostgres://admin:hunter2pass@db.example.com:5432/app'
  );
  assert.ok(!out.includes("eyJhbGciOiJIUzI1NiJ9"));
  assert.ok(!out.includes("hunter2pass"));
  assert.ok(out.includes("db.example.com"), "keeps the host for debugging");
});

test("leaves ordinary error text alone", () => {
  const msg = 'new row violates row-level security policy for table "projects"\n  at insert (src/db.ts:42:7)';
  assert.equal(redactSecrets(msg), msg);
});

test("a secret hit by two rules is replaced cleanly once", () => {
  const out = redactSecrets("SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiJ9.abcdefghijklmn.opqrstuvwxyz123");
  assert.equal(out, "SUPABASE_SERVICE_ROLE_KEY=[REDACTED JWT]");
});
