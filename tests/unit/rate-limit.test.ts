import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("checkRateLimit (P3 fail-closed)", () => {
  const env = { ...process.env };

  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.CI;
    delete process.env.E2E_SKIP_RATE_LIMIT;
  });

  afterEach(() => {
    process.env = { ...env };
    vi.unstubAllEnvs();
  });

  it("allows requests in dev when admin client is missing", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("VERCEL_ENV", "development");
    const { checkRateLimit } = await import("@/lib/supabase");
    expect(await checkRateLimit("1.2.3.4")).toBe(true);
  });

  it("blocks requests in production when admin client is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    const { checkRateLimit } = await import("@/lib/supabase");
    expect(await checkRateLimit("1.2.3.4")).toBe(false);
  });

  it("allows requests when E2E_SKIP_RATE_LIMIT is set", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("E2E_SKIP_RATE_LIMIT", "1");
    const { checkRateLimit } = await import("@/lib/supabase");
    expect(await checkRateLimit("1.2.3.4")).toBe(true);
  });
});

type Row = { ip: string; count: number; window_start: string };

/** In-memory rate_limits table. Every call yields first, so requests interleave. */
function fakeSupabase(rows: Map<string, Row>) {
  const from = () => {
    const filters: [keyof Row, unknown][] = [];
    let patch: Partial<Row> | null = null;
    const matches = () =>
      Array.from(rows.values()).filter((r) =>
        filters.every(([k, v]) => r[k] === v)
      );
    const query = {
      select: () => query,
      eq: (k: keyof Row, v: unknown) => {
        filters.push([k, v]);
        return query;
      },
      update: (p: Partial<Row>) => {
        patch = p;
        return query;
      },
      insert: async (row: Row) => {
        await Promise.resolve();
        if (rows.has(row.ip)) {
          return { error: { code: "23505", message: "duplicate key" } };
        }
        rows.set(row.ip, { ...row });
        return { error: null };
      },
      maybeSingle: async () => {
        await Promise.resolve();
        const [row] = matches();
        return { data: row ? { ...row } : null, error: null };
      },
      then: (resolve: (v: unknown) => void) =>
        Promise.resolve().then(() => {
          const hit = matches();
          hit.forEach((r) => Object.assign(r, patch));
          resolve({ data: hit.map((r) => ({ ip: r.ip })), error: null });
        }),
    };
    return query;
  };
  return { from };
}

describe("checkRateLimit under parallel requests", () => {
  const IP = "1.2.3.4";
  const HOUR = 60 * 60 * 1000;
  let rows: Map<string, Row>;

  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("CI", "");
    vi.stubEnv("E2E_SKIP_RATE_LIMIT", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
    rows = new Map();
    vi.doMock("@supabase/supabase-js", () => ({
      createClient: () => fakeSupabase(rows),
    }));
  });

  afterEach(() => {
    vi.doUnmock("@supabase/supabase-js");
    vi.unstubAllEnvs();
  });

  async function burst(n: number) {
    const { checkRateLimit } = await import("@/lib/supabase");
    const results = await Promise.all(
      Array.from({ length: n }, () => checkRateLimit(IP))
    );
    return results.filter(Boolean).length;
  }

  it("allows exactly 10 of 30 parallel requests from a new IP", async () => {
    expect(await burst(30)).toBe(10);
    expect(rows.get(IP)?.count).toBe(10);
  });

  it("allows only the remaining slot when the count is 9", async () => {
    rows.set(IP, { ip: IP, count: 9, window_start: new Date().toISOString() });
    expect(await burst(20)).toBe(1);
  });

  it("allows exactly 10 when a burst lands on an expired window", async () => {
    const old = new Date(Date.now() - 2 * HOUR).toISOString();
    rows.set(IP, { ip: IP, count: 10, window_start: old });
    expect(await burst(30)).toBe(10);
  });
});
