// Runs the D1 store against a local SQLite database (Node 22+, node:sqlite) with the same schema as production.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { d1Store } from './d1-store.mjs';
const sql = new DatabaseSync(':memory:'); sql.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'));
// Minimal stand-in for the D1 binding: prepare().bind().first()/run().
const db = { prepare: q => ({ bind: (...a) => ({ first: async () => sql.prepare(q.replace(/\?\d/g, '?')).get(...a) ?? null, run: async () => sql.prepare(q.replace(/\?\d/g, '?')).run(...a) }) }) };
let T = 1e12; const s = d1Store(db, () => T);
assert.equal(await s.get('a'), null);
await s.put('a', '1'); assert.equal(await s.get('a'), '1');
await s.put('a', '2'); assert.equal(await s.get('a'), '2', 'replace');
await s.put('r', '5', 60); assert.equal(await s.get('r'), '5'); T += 61000; assert.equal(await s.get('r'), null, 'expired');
assert.equal(await s.get('a'), '2', 'no ttl never expires');
console.log('d1 store tests passed');
