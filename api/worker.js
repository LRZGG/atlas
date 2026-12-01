// Cloudflare Worker entry. Configuration in api/wrangler.toml; deployed by .github/workflows/api.yml.
// Bindings: D1 database "DB" (table in schema.sql) and secret "FC_SECRET".
// Variables: SITE (e.g. https://unknownpedia.org), used for CORS and to read /forecasts.json (claims, closing dates, outcomes).
// Served on a first-party subdomain (api.unknownpedia.org) so visitors never contact a third-party origin.
import { createApi } from './handler.mjs';
import { d1Store } from './d1-store.mjs';
let cache = { t: 0, v: {} };
export default {
  async fetch(req, env) {
    const claims = async () => { if (Date.now() - cache.t > 10 * 60 * 1000) { try { cache = { t: Date.now(), v: await (await fetch(env.SITE + '/forecasts.json')).json() }; } catch (e) { /* keep the previous copy */ } } return cache.v; };
    return createApi({ store: d1Store(env.DB), secret: env.FC_SECRET, claims, allowOrigin: env.SITE })(req);
  }
};
