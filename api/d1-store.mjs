// Key-value store on Cloudflare D1 (SQLite), used by worker.js. D1 is strongly consistent (KV is not: two votes
// a few seconds apart could overwrite each other) and its free tier allows 100,000 writes a day (KV: 1,000).
// Table: see schema.sql. `exp` is a Unix time in ms, or NULL for keys that never expire.
export function d1Store(db, now = () => Date.now()) {
  return {
    async get(k) {
      const row = await db.prepare('SELECT v FROM kv WHERE k = ?1 AND (exp IS NULL OR exp > ?2)').bind(k, now()).first();
      return row ? row.v : null;
    },
    async put(k, v, ttl) {
      const t = now();
      await db.prepare('INSERT OR REPLACE INTO kv (k, v, exp) VALUES (?1, ?2, ?3)').bind(k, v, ttl ? t + Math.max(1, ttl) * 1000 : null).run();
      // Drop expired keys (rate-limit counters, cached aggregates) now and then.
      if (Math.random() < 0.01) await db.prepare('DELETE FROM kv WHERE exp IS NOT NULL AND exp <= ?1').bind(t).run();
    }
  };
}
