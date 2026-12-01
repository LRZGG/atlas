-- Forecast API storage (Cloudflare D1). Applied by .github/workflows/api.yml before each deploy; safe to re-run.
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL, exp INTEGER);
CREATE INDEX IF NOT EXISTS kv_exp ON kv (exp);
