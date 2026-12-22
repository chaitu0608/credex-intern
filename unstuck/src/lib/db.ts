import "server-only";
import postgres from "postgres";

/**
 * One pooled client per server instance. `prepare: false` keeps it compatible with
 * transaction-mode poolers (Supabase/Neon pooled URLs).
 */
const g = globalThis as unknown as { __unstuckSql?: postgres.Sql; __unstuckListenSql?: postgres.Sql };

function url(direct = false) {
  const u = (direct && process.env.DATABASE_DIRECT_URL) || process.env.DATABASE_URL;
  if (!u) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
  return u;
}

export function db() {
  g.__unstuckSql ??= postgres(url(), {
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    idle_timeout: 20,
    prepare: false,
    onnotice: () => {},
  });
  return g.__unstuckSql;
}

/** Session-mode connection for LISTEN (poolers in transaction mode can't LISTEN). */
export function listenDb() {
  g.__unstuckListenSql ??= postgres(url(true), { max: 1, onnotice: () => {} });
  return g.__unstuckListenSql;
}
