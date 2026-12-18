// Computes the position of each subfield and each topic from the measured links,
// then writes directions.html (template + data). Usage: node build-directions.mjs
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import assert from 'node:assert';

const s = JSON.parse(readFileSync('squelette.json'));
const SUBFR = JSON.parse(readFileSync('sous-disciplines-fr.json', 'utf8')); // French names of the 250 subfields (editorial translation)
const FR = { 'Agricultural and Biological Sciences': 'Agriculture et biologie', 'Arts and Humanities': 'Arts et humanités', 'Biochemistry, Genetics and Molecular Biology': 'Biochimie et génétique', 'Business, Management and Accounting': 'Gestion et commerce', 'Chemical Engineering': 'Génie chimique', 'Chemistry': 'Chimie', 'Computer Science': 'Informatique', 'Decision Sciences': 'Sciences de la décision', 'Earth and Planetary Sciences': 'Terre et planètes', 'Economics, Econometrics and Finance': 'Économie et finance', 'Energy': 'Énergie', 'Engineering': 'Ingénierie', 'Environmental Science': 'Environnement', 'Immunology and Microbiology': 'Immunologie et microbiologie', 'Materials Science': 'Matériaux', 'Mathematics': 'Mathématiques', 'Medicine': 'Médecine', 'Neuroscience': 'Neurosciences', 'Nursing': 'Soins infirmiers', 'Pharmacology, Toxicology and Pharmaceutics': 'Pharmacologie', 'Physics and Astronomy': 'Physique et astronomie', 'Psychology': 'Psychologie', 'Social Sciences': 'Sciences sociales', 'Veterinary': 'Médecine vétérinaire', 'Dentistry': 'Dentaire', 'Health Professions': 'Professions de santé', 'Physical Sciences': 'Sciences physiques', 'Life Sciences': 'Sciences du vivant', 'Health Sciences': 'Sciences de la santé' };
const fr = n => FR[n] || n;

// Aberrant counts (OpenAlex misclassification errors) are capped at the 99th percentile.
const sorted = s.topics.map(t => t.works).sort((a, b) => a - b), cap = sorted[Math.floor(sorted.length * 0.99)];
// Another editorial choice: "Agricultural and Biological Sciences" groups two worlds, so it is split into two fields (same subfields, same domain).
s.fields['11b'] = { name: 'Agronomy and Food', domain: s.fields['11'].domain }; s.fields['11'].name = 'Ecology and Organismal Biology';
for (const sf of Object.values(s.subfields)) if (sf.field === '11' && ['Agronomy and Crop Science', 'Food Science', 'Forestry', 'Horticulture', 'Soil Science'].includes(sf.name)) sf.field = '11b';
Object.assign(FR, { 'Agronomy and Food': 'Agronomie et alimentation', 'Ecology and Organismal Biology': 'Écologie et biologie des organismes', 'Biochemistry, Genetics and Molecular Biology': 'Biochimie, génétique et biologie moléculaire' });
const dIds = Object.keys(s.domains), fIds = Object.keys(s.fields).sort((a, b) => s.fields[a].domain.localeCompare(s.fields[b].domain)), sIds = Object.keys(s.subfields);
const sIdx = Object.fromEntries(sIds.map((id, i) => [id, i])), fIdx = Object.fromEntries(fIds.map((id, i) => [id, i]));
const sw = sIds.map(() => 0), sn = sIds.map(() => 0);
for (const t of s.topics) { sw[sIdx[t.subfield]] += Math.min(t.works, cap); sn[sIdx[t.subfield]]++; }

// Strength of a link = shared papers, relative to the size of the two subfields.
const pair = new Map();
for (const [a, b, c] of s.subfieldLinks) { const i = sIdx[a], j = sIdx[b]; if (i == null || j == null) continue; const k = i < j ? i + '-' + j : j + '-' + i; pair.set(k, (pair.get(k) || 0) + c); }
const per = sIds.map(() => []);
for (const [k, c] of pair) { const [i, j] = k.split('-').map(Number), w = c / Math.sqrt((sw[i] + 1) * (sw[j] + 1)); per[i].push([j, w]); per[j].push([i, w]); }
const linkSet = new Map();
per.forEach((l, i) => l.sort((a, b) => b[1] - a[1]).slice(0, 6).forEach(([j, w]) => linkSet.set(i < j ? i + '-' + j : j + '-' + i, w)));
const links = [...linkSet].map(([k, w]) => [...k.split('-').map(Number), w]), wmax = Math.max(...links.map(l => l[2]));

let seed = 7; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());

// Placement par forces : les liens rapprochent, tout le monde se repousse un peu.
const pos = sIds.map(id => { const a = fIdx[s.subfields[id].field] / fIds.length * 2 * Math.PI; return [Math.cos(a) + gauss() * .12, Math.sin(a) + gauss() * .12]; });
const IT = 600, COH = Number(process.env.COH ?? 0.08), GRAV = Number(process.env.GRAV ?? 0.012), HOLE = Number(process.env.HOLE ?? 0.5);
for (let it = 0; it < IT; it++) {
  const f = pos.map(() => [0, 0]);
  for (let i = 0; i < pos.length; i++) for (let j = i + 1; j < pos.length; j++) { const dx = pos[i][0] - pos[j][0], dy = pos[i][1] - pos[j][1], d2 = dx * dx + dy * dy + 1e-4, k = 0.0016 / d2; f[i][0] += dx * k; f[i][1] += dy * k; f[j][0] -= dx * k; f[j][1] -= dy * k; }
  for (const [i, j, w] of links) { const dx = pos[j][0] - pos[i][0], dy = pos[j][1] - pos[i][1], k = 0.09 * Math.sqrt(w / wmax); f[i][0] += dx * k; f[i][1] += dy * k; f[j][0] -= dx * k; f[j][1] -= dy * k; }
  // Cohesion: each subfield is also pulled to the centre of its field. This is an editorial choice (the OpenAlex hierarchy), alongside the measured links.
  if (COH > 0) { const cx = fIds.map(() => [0, 0, 0]); pos.forEach((p, i) => { const c = cx[fIdx[s.subfields[sIds[i]].field]]; c[0] += p[0]; c[1] += p[1]; c[2]++; });
    pos.forEach((p, i) => { const c = cx[fIdx[s.subfields[sIds[i]].field]]; f[i][0] += (c[0] / c[2] - p[0]) * COH; f[i][1] += (c[1] / c[2] - p[1]) * COH; }); }
  const lim = 0.06 * (1 - it / IT) + 0.002;
  pos.forEach((p, i) => { f[i][0] -= p[0] * GRAV; f[i][1] -= p[1] * GRAV; const m = Math.hypot(f[i][0], f[i][1]), c = m > lim ? lim / m : 1; p[0] += f[i][0] * c; p[1] += f[i][1] * c; });
}
const rmax = Math.max(...pos.map(p => Math.hypot(p[0], p[1])));
pos.forEach(p => { p[0] /= rmax * 1.08; p[1] /= rmax * 1.08; });
assert(pos.every(p => Number.isFinite(p[0]) && Number.isFinite(p[1])), 'position invalide');

// Projection (a presentation choice, not a measurement): the centre is dilated around the ring's centre so that the void between fields has room to be read.
// The transformation is radial and increasing: order around the centre and neighbourhood are preserved, only distances to the centre change.
{
  const cx = pos.reduce((a, p) => a + p[0], 0) / pos.length, cy = pos.reduce((a, p) => a + p[1], 0) / pos.length;
  const rr = pos.map(p => Math.hypot(p[0] - cx, p[1] - cy)), r0 = Math.min(...rr), r1 = Math.max(...rr);
  pos.forEach((p, i) => { const a = Math.atan2(p[1] - cy, p[0] - cx), r = (HOLE + (rr[i] - r0) / (r1 - r0) * (1 - HOLE)) * 0.926; p[0] = Math.cos(a) * r; p[1] = Math.sin(a) * r; });
}

// Layout check: among the 5 subfields closest to a subfield, what share is in the same domain / the same field?
{
  const dom = sIds.map(id => s.fields[s.subfields[id].field].domain), fld = sIds.map(id => s.subfields[id].field);
  let pd = 0, pf = 0; const bad = [];
  pos.forEach((p, i) => { const nn = pos.map((o, j) => [Math.hypot(o[0] - p[0], o[1] - p[1]), j]).filter(e => e[1] !== i).sort((a, b) => a[0] - b[0]).slice(0, 5).map(e => e[1]);
    const a = nn.filter(j => dom[j] === dom[i]).length / 5; pd += a; pf += nn.filter(j => fld[j] === fld[i]).length / 5; bad.push([a, s.subfields[sIds[i]].name, s.domains[dom[i]]]); });
  console.log(`pureté : ${Math.round(pd / pos.length * 100)} % de voisines du même domaine, ${Math.round(pf / pos.length * 100)} % de la même discipline`);
  if (process.argv.includes('--diag')) bad.sort((a, b) => a[0] - b[0]).slice(0, 14).forEach(b => console.log(`  ${Math.round(b[0] * 100)} %  ${b[1]} (${b[2]})`));
}

const r3 = v => Math.round(v * 1000) / 1000;
const T = [];
for (const t of s.topics) { const i = sIdx[t.subfield], r = 0.011 * Math.sqrt(sn[i]); T.push(r3(pos[i][0] + gauss() * r), r3(pos[i][1] + gauss() * r), t.works, i, t.name); }
assert.equal(T.length, s.topics.length * 5);

// Placement of topics from their measured links (liens-sujets.json, produced by fetch-liens-sujets.mjs):
// each topic is pulled toward those it shares the most papers with, and held by a weak tether to its subfield, which keeps the overall structure.
// Without this file, topics stay randomly scattered around their subfield (position not measured).
const LIENS_F = process.env.LIENS || 'liens-sujets.json';
if (existsSync(LIENS_F)) {
  const liens = JSON.parse(readFileSync(LIENS_F, 'utf8')).liens, n = s.topics.length, idx = new Map(s.topics.map((t, i) => [+t.id.replace('T', ''), i]));
  const X = new Float64Array(n), Y = new Float64Array(n), AX = new Float64Array(n), AY = new Float64Array(n);
  s.topics.forEach((t, i) => { X[i] = T[i * 5]; Y[i] = T[i * 5 + 1]; AX[i] = pos[sIdx[t.subfield]][0]; AY[i] = pos[sIdx[t.subfield]][1]; });
  const tops = k => (liens[k] || []).filter(([j]) => idx.has(j));
  // Edges: the 8 topics most linked to each topic, weighted by their share of its links (robust to aberrant counts), then symmetrised.
  const E = new Map(); let nm = 0;
  for (const k in liens) { const i = idx.get(+k); if (i == null) continue; const top = tops(k).slice(0, 8), tot = top.reduce((a, l) => a + l[1], 0); if (!tot) continue; nm++;
    for (const [j, c] of top) { const a = idx.get(j), key = i < a ? i * n + a : a * n + i; E.set(key, (E.get(key) || 0) + c / tot); } }
  const edges = [...E].map(([k, w]) => [Math.floor(k / n), k % n, w]);
  const d5 = () => { let a = 0, m = 0; for (const k in liens) { const i = idx.get(+k); if (i == null) continue; for (const [j] of tops(k).slice(0, 5)) { const b = idx.get(j); a += Math.hypot(X[i] - X[b], Y[i] - Y[b]); m++; } } return m ? a / m : 0; };
  // Fair control: links of rank 9 to 13 are not used for placement. If they also get closer, the positions reflect a real structure.
  const dh = () => { let a = 0, m = 0; for (const k in liens) { const i = idx.get(+k); if (i == null) continue; for (const [j] of tops(k).slice(8, 13)) { const b = idx.get(j); a += Math.hypot(X[i] - X[b], Y[i] - Y[b]); m++; } } return m ? a / m : 0; };
  const avantH = dh();
  let alea = 0; for (let k = 0; k < 20000; k++) { const a = Math.floor(rnd() * n), b = Math.floor(rnd() * n); alea += Math.hypot(X[a] - X[b], Y[a] - Y[b]); } alea /= 20000;
  const avant = d5();
  const KA = Number(process.env.KA ?? 0.12), KANC = Number(process.env.KANC ?? 0.4), R0 = Number(process.env.R0 ?? 0.012), KR = 0.4, IT2 = 250, fx = new Float64Array(n), fy = new Float64Array(n);
  for (let it = 0; it < IT2; it++) {
    fx.fill(0); fy.fill(0);
    for (const [a, b, w] of edges) { const dx = X[b] - X[a], dy = Y[b] - Y[a]; fx[a] += KA * w * dx; fy[a] += KA * w * dy; fx[b] -= KA * w * dx; fy[b] -= KA * w * dy; }
    for (let i = 0; i < n; i++) { fx[i] += KANC * (AX[i] - X[i]); fy[i] += KANC * (AY[i] - Y[i]); }
    const grid = new Map(); for (let i = 0; i < n; i++) { const c = Math.floor(X[i] / R0) * 100003 + Math.floor(Y[i] / R0); (grid.get(c) || grid.set(c, []).get(c)).push(i); }
    for (let i = 0; i < n; i++) { const cx = Math.floor(X[i] / R0), cy = Math.floor(Y[i] / R0);
      for (let gx = -1; gx <= 1; gx++) for (let gy = -1; gy <= 1; gy++) for (const j of grid.get((cx + gx) * 100003 + cy + gy) || []) { if (j <= i) continue; let dx = X[i] - X[j], dy = Y[i] - Y[j], d = Math.hypot(dx, dy); if (d >= R0) continue; if (d < 1e-9) { dx = rnd() - 0.5; dy = rnd() - 0.5; d = Math.hypot(dx, dy); } const p = KR * (R0 - d) / d; fx[i] += dx * p; fy[i] += dy * p; fx[j] -= dx * p; fy[j] -= dy * p; } }
    const lim = 0.01 * (1 - it / IT2) + 0.0005;
    for (let i = 0; i < n; i++) { const m = Math.hypot(fx[i], fy[i]), c = m > lim ? lim / m : 1; X[i] += fx[i] * c; Y[i] += fy[i] * c; }
  }
  for (let i = 0; i < n; i++) { T[i * 5] = r3(X[i]); T[i * 5 + 1] = r3(Y[i]); }
  console.log(`sujets placés d'après leurs liens : ${nm} sujets mesurés sur ${n} ; distance moyenne aux 5 sujets les plus liés : ${avant.toFixed(3)} avant, ${d5().toFixed(3)} après (deux sujets au hasard : ${alea.toFixed(3)})\n  contrôle sur les liens de rang 9 à 13, non utilisés pour le placement : ${avantH.toFixed(3)} avant, ${dh().toFixed(3)} après`);
}

// Research density, computed as on the map (same kernel, same threshold), to know where the known stops.
const G = 300, EXT = 1.1, LMAXB = Math.log10(cap), nrmB = w => Math.max(0, Math.min(1, (Math.log10(Math.max(w, 1)) - 2) / (LMAXB - 2)));
// Relief settings, shared with the map: kernel width (map units), compression exponent, first visible level.
const RL = { sig: Number(process.env.SIG ?? 0.035), gam: Number(process.env.GAM ?? 0.42), b0: Number(process.env.B0 ?? 2) };
const SC = RL.sig * G / (2 * EXT), RR = Math.ceil(2.9 * SC);
const dg = new Float32Array(G * G);
for (let i = 0; i < T.length; i += 5) { const v = nrmB(T[i + 2]), wt = 0.05 + v * v, cx = G / 2 + T[i] * G / 2 / EXT, cy = G / 2 + T[i + 1] * G / 2 / EXT;
  for (let dy = -RR; dy <= RR; dy++) for (let dx = -RR; dx <= RR; dx++) { const gx = Math.round(cx) + dx, gy = Math.round(cy) + dy; if (gx < 0 || gy < 0 || gx >= G || gy >= G) continue; const ex = gx - cx, ey = gy - cy; dg[gy * G + gx] += wt * Math.exp(-(ex * ex + ey * ey) / (2 * SC * SC)); } }
const dmax = Math.max(...dg), EDGE = Math.pow(RL.b0 / 8, 1 / RL.gam); // first visible relief level (weaker islets are not drawn)
// The central void: the largest disc without visible relief, searched around the centre.
const dense = []; for (let gy = 0; gy < G; gy += 2) for (let gx = 0; gx < G; gx += 2) if (dg[gy * G + gx] / dmax >= EDGE) dense.push([(gx - G / 2) * 2 * EXT / G, (gy - G / 2) * 2 * EXT / G]);
let hole = { x: 0, y: 0, r: 0 };
for (let x = -0.5; x <= 0.5; x += 0.025) for (let y = -0.5; y <= 0.5; y += 0.025) { if (x * x + y * y > 0.35 * 0.35) continue; let m = Infinity; for (const p of dense) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < m) m = d; } m = Math.sqrt(m); if (m > hole.r) hole = { x: r3(x), y: r3(y), r: r3(m) }; }
console.log(`vide central : rayon ${hole.r}, centre (${hole.x}, ${hole.y})`);
const dens = (x, y) => { const fx = G / 2 + x * G / 2 / EXT, fy = G / 2 + y * G / 2 / EXT; if (fx < 0 || fy < 0 || fx >= G - 1 || fy >= G - 1) return 0; const x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0; return ((dg[y0 * G + x0] * (1 - tx) + dg[y0 * G + x0 + 1] * tx) * (1 - ty) + (dg[(y0 + 1) * G + x0] * (1 - tx) + dg[(y0 + 1) * G + x0 + 1] * tx) * ty) / dmax; };
// Du point (x,y), distance jusqu'au bord du connu dans la direction a, ou null si le vide n'est pas franc.
function toEdge(x, y, a) { for (let d = 0.004; d < 0.45; d += 0.004) { if (dens(x + Math.cos(a) * d, y + Math.sin(a) * d) >= EDGE) continue; let dark = true; for (let e = 0.006; e <= 0.036; e += 0.006) if (dens(x + Math.cos(a) * (d + e), y + Math.sin(a) * (d + e)) >= EDGE * 1.5) dark = false; if (dark) return d; } return null; }

// Open questions. A question touching a single region sits at the edge of the known, pointing toward the dark.
// A question linking distant regions stays between them, in the central void: it is the one that bridges.
const FI = existsSync('fiches.json') ? JSON.parse(readFileSync('fiches.json', 'utf8')).fiches : {};
const SPREAD_MIN = 0.4; // natural break in the distribution of spreads (0.33 then 0.43)
const qs = JSON.parse(readFileSync('questions.json')), byName = Object.fromEntries(sIds.map((id, i) => [s.subfields[id].name, i]));
assert.equal(Object.keys(byName).length, sIds.length, 'noms de sous-disciplines en double');
// Verification ladder: an entry's rung is "yes" only if at least two independent publishers back it, or one primary source does; otherwise it is shown as "partial" (one source).
const ladderOf = e => (e.ladder || []).map(r => { const pubs = new Set(r.src.map(x => x.pub)), ok = r.src.some(x => x.primary) || pubs.size >= 2; if (r.s === 'yes' && !ok) console.warn(`  ladder: ${e.id}/${r.k} downgraded to partial (one non-primary source)`); return { ...r, s: r.s === 'yes' && !ok ? 'partial' : r.s, n: pubs.size }; });
const IA = (existsSync('ia.json') ? JSON.parse(readFileSync('ia.json', 'utf8')).entries : []).map(e => ({ ...e, lad: ladderOf(e) })); // where AI is used or announced (ia.json): status, sources, optional verification ladder and forecast question
const INBOX = existsSync('claims-inbox.json') ? JSON.parse(readFileSync('claims-inbox.json', 'utf8')) : null; // candidate announcements found automatically, not yet reviewed (fetch-claims.mjs)
// Advances ("!" on the map): major results, prizes and AI-assisted progress, from advances.json. They share the question machinery (position, hover, panel, search).
const ADV = existsSync('advances.json') ? JSON.parse(readFileSync('advances.json', 'utf8')).entries : [];
const Q = [...qs.questions, ...ADV.map(a => ({ ...a, adv: true }))].map(q => {
  const subs = q.subs.map(n => { assert(n in byName, `sous-discipline inconnue : ${n} (${q.id})`); return byName[n]; });
  assert(q.adv || qs.sources[q.src], `source inconnue : ${q.src}`);
  const bx = subs.reduce((a, j) => a + pos[j][0], 0) / subs.length, by = subs.reduce((a, j) => a + pos[j][1], 0) / subs.length;
  const spread = Math.sqrt(subs.reduce((a, j) => a + (pos[j][0] - bx) ** 2 + (pos[j][1] - by) ** 2, 0) / subs.length), nf = new Set(subs.map(j => s.subfields[sIds[j]].field)).size, nd = new Set(subs.map(j => s.fields[s.subfields[sIds[j]].field].domain)).size, t = (nf >= 3 && nd >= 2) || spread > SPREAD_MIN;
  let x = bx, y = by;
  if (!t && dens(bx, by) >= EDGE) { let best = null; for (let k = 0; k < 48; k++) { const a = k / 48 * 2 * Math.PI, d = toEdge(bx, by, a); if (d != null && (!best || d < best.d)) best = { d, a }; } if (best) { x = bx + Math.cos(best.a) * best.d; y = by + Math.sin(best.a) * best.d; } }
  // Le texte « terra incognita » occupe une bande au centre du vide : une question transversale se pose juste au-dessus ou au-dessous, pas dessus.
  if (t) { const a = hole.r * 0.8, b = hole.r * 0.14; if (((x - hole.x) / a) ** 2 + ((y - hole.y) / b) ** 2 < 1) y = hole.y + (y >= hole.y ? 1 : -1) * b * 1.3; }
  if (q.adv) { x = pos[subs[0]][0]; y = pos[subs[0]][1]; } // an advance is a known result: it sits on the known ring, at its first subfield
  if (process.argv.includes('--diag')) console.log(`  ${t ? 'TRANSVERSALE' : 'bord        '} écart ${spread.toFixed(2)}  ${q.id}`);
  // The detailed fiche (if any): text written by hand in questions.json, Wikipedia excerpt and references verified by fetch-fiches.mjs.
  const fi = q.fiche && FI[q.id]; assert(!q.fiche || fi, `fiche not downloaded for ${q.id}: run node fetch-fiches.mjs`);
  // Per language: the fiche text. The Wikipedia excerpt comes from fiches.json (per language too); references are shared by both languages.
  const CK = existsSync('checks/report.json') ? JSON.parse(readFileSync('checks/report.json', 'utf8')).fiches : {};
  const f = q.fiche ? { w: fi.w, r: fi.r, rv: q.fiche.relue || null, ck: (CK[q.id] || []).filter(p => p.status === 'open' && p.type !== 'not-reviewed').length } : null; // relue: { par, date } to fill in when a specialist has reviewed
  if (f) for (const l of ['fr', 'en']) if (q.fiche[l]) f[l] = { s: q.fiche[l].savoir, i: q.fiche[l].ignore, d: q.fiche[l].dur, e: q.fiche[l].enjeu, c: q.fiche[l].commencer };
  const short = s => { const h = (s.split(/[:(]/)[0]).trim(); return h.length > 28 ? h.slice(0, 27).replace(/\s+\S*$/, '') + '…' : h; };
  if (q.adv) return { id: q.id, qq: q.title, nmm: { fr: short(q.title.fr), en: short(q.title.en) }, cc: q.text, no: null, s: null, st: 'adv', k: 0, adv: 1, year: q.year, ast: q.ast, ai: q.ai ? 1 : 0, ar: q.r, ck: q.checked, subs, t: false, x, y, f: null, ia: IA.filter(e => e.q.includes(q.id)) };
  return { id: q.id, qq: q.q, nmm: q.nom, cc: q.ctx, no: q.note || null, s: q.src, st: q.status || 'ouverte', k: q.type === 'enigme' ? 1 : 0, subs, t, x, y, f, ia: IA.filter(e => e.q.includes(q.id)) };
});
assert.equal(new Set(Q.map(q => q.id)).size, Q.length, 'identifiants de questions en double');
// Two overlapping rings would be unreadable: push them apart by the minimum needed.
for (let it = 0; it < 60; it++) for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) {
  let dx = Q[j].x - Q[i].x, dy = Q[j].y - Q[i].y, d = Math.hypot(dx, dy); if (d >= 0.045) continue;
  if (d < 1e-6) { dx = Math.cos(i + j); dy = Math.sin(i + j); d = 1; }
  const p = (0.045 - Math.min(d, 0.045)) / 2 / d; Q[i].x -= dx * p; Q[i].y -= dy * p; Q[j].x += dx * p; Q[j].y += dy * p;
}
Q.forEach(q => { q.x = r3(q.x); q.y = r3(q.y); });

// Relief weights: sum of papers published 1990-2025 (annees.json). OpenAlex's topic `works_count` is sometimes wrong (e.g. 41 million for "Magnetic confinement fusion research", of which about 385,000 real works): it is no longer used for the relief or the dots (see OPENALEX-COUNTS.md).
if (existsSync('annees.json')) { const an = JSON.parse(readFileSync('annees.json', 'utf8')), y1 = Math.min(an.y1, 2025), nY = y1 - an.y0 + 1; s.topics.forEach((t, i) => { const r = an.t[t.id]; if (r) { let m = 0; for (let k = 0; k < nY; k++) m += r[k] || 0; T[i * 5 + 2] = m; } }); }
const DATA = {
  fetched: s.fetched, cap: existsSync("annees.json") ? 1e15 : cap, hole, edge: EDGE, rl: RL,
  D: dIds.map(d => ({ fr: fr(s.domains[d]), en: s.domains[d] })),
  F: fIds.map(f => ({ nn: { fr: fr(s.fields[f].name), en: s.fields[f].name }, d: dIds.indexOf(s.fields[f].domain) })),
  S: sIds.map((id, i) => ({ n: s.subfields[id].name, nf: SUBFR[s.subfields[id].name] || s.subfields[id].name, f: fIdx[s.subfields[id].field], x: r3(pos[i][0]), y: r3(pos[i][1]), w: sw[i] })),
  L: links.map(([i, j]) => [i, j]), T, Q, SRC: qs.sources,
  TXT: JSON.parse(readFileSync('textes.json', 'utf8')),
  IA: IA.map(e => ({ id: e.id, q: e.q, st: e.st, date: e.date, title: e.title, fr: e.fr, en: e.en, r: e.r, checked: e.checked, lad: e.lad, fc: e.forecast || null })),
  INBOX: INBOX ? { at: INBOX.at, items: INBOX.items.slice(0, 40) } : null,
  API: process.env.FC_API || null,
  R: (() => { // papers of the last 30 days per topic (recent.json, fetch-recent.mjs)
    if (!existsSync('recent.json')) return null; const r = JSON.parse(readFileSync('recent.json', 'utf8')); return { from: r.from, to: r.to, c: s.topics.map(t => r.t[t.id] ?? -1) };
  })(),
  Y: (() => { // papers per year and per topic (annees.json, fetch-annees.mjs): one character per year, log2-quantised
    if (!existsSync('annees.json')) return null; const an = JSON.parse(readFileSync('annees.json', 'utf8')), y1 = Math.min(an.y1, 2025), n = y1 - an.y0 + 1; let a = '';
    for (const t of s.topics) { const r = an.t[t.id] || []; for (let k = 0; k < n; k++) a += String.fromCharCode(48 + Math.min(63, Math.round(Math.log2(1 + (r[k] || 0)) * 2))); }
    const fy = fIds.map(() => new Array(n).fill(0)); // exact sum per field and per year (charts of the Stats window)
    for (const t of s.topics) { const r = an.t[t.id]; if (!r) continue; const f = fIdx[s.subfields[t.subfield].field]; for (let k = 0; k < n; k++) fy[f][k] += r[k] || 0; }
    return { y0: an.y0, y1, n, a, f: fy };
  })()
};
// The map is output as three pages for GitHub Pages: the root, which detects the browser language (English by default), then /fr/ and /en/ which fix it
// (a shared link keeps its language, and each page declares its language for search engines). The envelope-free fragment serves as a preview.
// The comparison page of the three directions keeps the old data shape (French names).
const BASE = process.env.BASE || 'https://lorenzo1208.github.io/atlas';
const esc = t => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const STYLE = '<style>body{margin:0}img{max-width:100%}[hidden]{display:none!important}</style>';
function head(lang, path, forced) {
  const t = DATA.TXT[lang], url = BASE + path, alt = [['fr', '/fr/'], ['en', '/en/'], ['x-default', '/']].map(([h, p]) => `<link rel="alternate" hreflang="${h}" href="${BASE}${p}">`).join('');
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="description" content="${esc(t.desc)}"><link rel="canonical" href="${url}">${alt}<meta property="og:type" content="website"><meta property="og:title" content="${esc(t.titre)}"><meta property="og:description" content="${esc(t.desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${BASE}/partage/carte.png"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${BASE}/partage/carte.png">${STYLE}${forced ? `<script>window.__LANG="${lang}"</script>` : ''}`;
}
const carte = readFileSync('carte.tpl.html', 'utf8').replace('/*POW*/', () => readFileSync('api/pow.js', 'utf8')).replace('/*DATA*/null', () => JSON.stringify(DATA));
// Claims and forecast questions, read by the forecast API (api/worker.js) to know closing dates and outcomes.
writeFileSync('docs/forecasts.json', JSON.stringify(Object.fromEntries(IA.filter(e => e.forecast).map(e => [e.id, { closes: e.forecast.closes, outcome: e.forecast.outcome ?? null, rung: e.forecast.rung }]))));
const titre = lang => carte.replace(/<title>[^<]*<\/title>/, `<title>${esc(DATA.TXT[lang].titre)}</title>`);
const LEG = { ...DATA, D: DATA.D.map(d => d.fr), F: DATA.F.map(f => ({ n: f.nn.fr, d: f.d })) };
const dirs = readFileSync('directions.tpl.html', 'utf8').replace('/*DATA*/null', () => JSON.stringify(LEG));
for (const d of ['docs', 'docs/fr', 'docs/en']) mkdirSync(d, { recursive: true });
writeFileSync('carte-de-l-inconnu.html', titre('en'));
writeFileSync('directions.html', dirs);
writeFileSync('docs/directions.html', '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' + STYLE + dirs);
writeFileSync('docs/index.html', head('en', '/', false) + titre('en'));
writeFileSync('docs/fr/index.html', head('fr', '/fr/', true) + titre('fr'));
writeFileSync('docs/en/index.html', head('en', '/en/', true) + titre('en'));
// One HTML page per question and per language: readable without JavaScript, with its address, description and provenance. Questions without a fiche get a short page.
const PAGES = [];
const loc2 = (o, lang) => (o && (o[lang] ?? o.fr)) || '', SRC0 = DATA.SRC;
const ISSUE = (q, lang, tpl) => 'https://github.com/Lorenzo1208/atlas/issues/new?template=' + tpl + '.yml&title=' + encodeURIComponent('[' + q.id + '] ') + '&question=' + encodeURIComponent(q.id + ' (' + BASE + '/' + lang + '/q/' + q.id + '/)');
const li = a => a.map(x => '<li>' + esc(x) + '</li>').join('');
// "What the AI did here": dated, sourced entries with an honest status (announced / progress / related). Shown in the fiche and on /ia/.
const RUNGS = ['announced', 'formal', 'experts', 'peer', 'accepted'];
// Same drawings as rungSVG() in carte.tpl.html: text glyphs (◐, ◌) render tiny or misaligned in Archivo Narrow.
const RUNG_SYM = {
  yes: '<svg width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7.5" fill="var(--ink)"/><path d="M5.6 9.3l2.3 2.3 4.6-4.9" fill="none" stroke="var(--paper)" stroke-width="1.75" stroke-linecap="square"/></svg>',
  partial: '<svg width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" fill="var(--paper)" stroke="var(--ink)" stroke-width="1.35"/><path d="M9 2 A7 7 0 0 0 9 16 Z" fill="var(--ink)"/></svg>',
  no: '<svg width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" fill="none" stroke="var(--ink)" stroke-width="1.25" opacity=".72"/></svg>',
  unknown: '<svg width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" fill="none" stroke="var(--dim)" stroke-width="1.15" stroke-dasharray="2.4 2"/><text x="9" y="12.3" text-anchor="middle" font-size="9.5" font-family="sans-serif" font-weight="700" fill="var(--dim)">?</text></svg>'
};
const ladderHTML = (i, lang) => { const T0 = DATA.TXT[lang]; return i.lad.length ? '<p class="attr"><b>' + esc(T0.lad_t) + '</b></p><ul class="lad">' + i.lad.map(r => '<li class="s-' + r.s + '"><span class="sym" aria-hidden="true">' + RUNG_SYM[r.s] + '</span><div><div class="lh"><b>' + esc(T0['rung_' + r.k]) + '</b> <span class="badge">' + esc(T0['lad_' + r.s]) + '</span></div>' + esc(r.note[lang] || r.note.fr) + (r.src.length ? ' <span class="attr">(' + r.src.map(x => '<a href="' + esc(x.u) + '">' + esc(x.pub) + '</a>').join(', ') + ')</span>' : '') + '</div></li>').join('') + '</ul><p class="attr">' + esc(T0.lad_rule) + '</p>' : ''; };
const iaEntry = (i, lang, h) => { const T0 = DATA.TXT[lang]; return '<' + h + '>' + esc(i.title[lang] || i.title.fr) + '</' + h + '><p class="kicker">' + esc(T0['ia_st_' + i.st]) + ' · ' + esc(i.date) + '</p><p>' + esc(i[lang] || i.fr) + '</p><ul class="refs">' + i.r.map(r => '<li><a href="' + esc(r.u) + '">' + esc(r.t) + '</a><br><span class="attr">' + esc([r.a, r.y].filter(Boolean).join(', ')) + '</span></li>').join('') + '</ul>' + ladderHTML(i, lang) + (i.forecast ? '<p class="attr"><b>' + esc(T0.fc_t) + '</b> ' + esc(i.forecast.q[lang] || i.forecast.q.fr) + '</p>' : '') + '<p class="attr">' + esc(T0.ia_checked) + ' ' + esc(i.checked) + '</p>'; };
const iaBlock = (q, lang) => q.ia.length ? '<section class="ia" id="ia"><h2>' + esc(DATA.TXT[lang].ia_h) + '</h2>' + q.ia.map(i => iaEntry(i, lang, 'h3')).join('') + '</section>' : '';
for (const lang of ['fr', 'en']) for (const q of Q) {
  const full = !!(q.f && q.f[lang]), T0 = DATA.TXT[lang], f = q.f || {}, b = f[lang], w = (f.w || {})[lang] || (f.w || {}).fr, p = '/' + lang + '/q/' + q.id + '/', at = T0.wiki_attr.split('{t}');
  const prov = !full ? esc(T0.fiche_prep) : f.rv ? esc(T0.prov_rv.replace('{n}', f.rv.par).replace('{d}', f.rv.date)) + (f.rv.orcid ? ' · <a href="https://orcid.org/' + esc(f.rv.orcid) + '">ORCID ' + esc(f.rv.orcid) + '</a>' : '') : esc(T0.prov) + ' <a href="https://github.com/Lorenzo1208/atlas/blob/main/METHOD.md#who-writes-what">' + esc(T0.prov_lien) + '</a><br><a href="' + ISSUE(q, lang, 'review-a-fiche') + '"><b>' + esc(T0.rev_cta) + '</b></a> — ' + esc(T0.rev_cta_s);
  const desc = esc(q.cc[lang] || q.cc.fr), titre = esc(q.qq[lang] || q.qq.fr) + ' — ' + esc(T0.titre);
  const html = '<!doctype html><html lang="' + lang + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' + titre + '</title><meta name="description" content="' + desc + '"><link rel="canonical" href="' + BASE + p + '"><meta property="og:type" content="article"><meta property="og:title" content="' + esc(q.qq[lang] || q.qq.fr) + '"><meta property="og:description" content="' + desc + '"><meta property="og:url" content="' + BASE + p + '"><meta property="og:image" content="' + BASE + '/partage/' + (q.adv ? 'carte' : q.id) + '.png"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="' + BASE + '/partage/' + (q.adv ? 'carte' : q.id) + '.png">'
    + '<style>@font-face{font-family:"IM Fell DW Pica";font-style:normal;font-display:swap;src:url(/fonts/imfell.woff2) format("woff2")}@font-face{font-family:"IM Fell DW Pica";font-style:italic;font-display:swap;src:url(/fonts/imfell-italic.woff2) format("woff2")}@font-face{font-family:"Archivo Narrow";font-weight:400 700;font-display:swap;src:url(/fonts/archivo-narrow.woff2) format("woff2")}:root{--paper:#ece5d5;--ink:#171e29;--dim:#525965;--acc:#a5242c;--rule:rgba(23,30,41,.24);color-scheme:light}@media(prefers-color-scheme:dark){:root{--paper:#0b111c;--ink:#e5decb;--dim:#8f9bb0;--acc:#e36246;--rule:rgba(229,222,203,.22);color-scheme:dark}}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.5 "Archivo Narrow","Arial Narrow",system-ui,sans-serif;padding:14px}.sheet{border:1.6px solid var(--ink);padding:5px}.sheet>main{border:.6px solid var(--ink);padding:24px max(18px,4vw) 56px}main>*{max-width:660px;margin-left:auto;margin-right:auto}a{color:inherit}a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}h1{font:400 clamp(1.6rem,5vw,2.3rem)/1.2 "IM Fell DW Pica",Georgia,serif;text-wrap:balance;margin:.3em auto}h2{font:400 1.45rem/1.25 "IM Fell DW Pica",Georgia,serif;border-top:.6px solid var(--rule);padding-top:.7em;margin-top:1.6em;margin-bottom:.35em}h3{font-size:1.05rem;line-height:1.35;margin:1.6em auto .2em}.ia{margin-top:2.4em}.ia>h3:first-of-type{margin-top:.8em}.jump{font-size:13px;margin-top:-.4em}.top{font-size:13px;letter-spacing:.1em;text-transform:uppercase}.kicker{color:var(--acc);font-size:12px;letter-spacing:.08em;text-transform:uppercase;margin-bottom:0}.prov{font-size:13px;border:.8px solid var(--ink);padding:8px 10px}.wiki{border-left:1px solid var(--ink);padding-left:14px;font-family:"IM Fell DW Pica",Georgia,serif}.attr{font:13px "Archivo Narrow",sans-serif;color:var(--dim)}li{margin:0 0 .5em}ul.refs,ul.lad{list-style:none;padding:0}ul.lad li{display:grid;grid-template-columns:20px 1fr;gap:8px;padding:7px 0;border-bottom:.6px solid var(--rule);margin:0}ul.lad .sym{display:flex;justify-content:center;padding-top:2px}ul.lad .sym svg{display:block}ul.lad .lh{display:flex;flex-wrap:wrap;gap:6px;align-items:baseline;margin-bottom:2px}ul.lad .badge{font-size:11px;letter-spacing:.08em;text-transform:uppercase;padding:1px 6px;border:1px solid var(--rule);color:var(--dim)}ul.lad .s-yes .badge{background:var(--ink);color:var(--paper);border-color:var(--ink)}ul.lad .s-partial .badge{border-color:var(--ink);color:var(--ink)}ul.lad .s-unknown .badge{border-style:dashed}</style>'
    + '<div class="sheet"><main><p class="top"><a href="' + BASE + '/' + lang + '/#' + q.id + '">← ' + esc(T0.titre) + ' : ' + esc(T0.q_back) + '</a></p><h1>' + esc(q.qq[lang] || q.qq.fr) + '</h1><p class="kicker">' + esc(q.adv ? T0.st_adv + ' · ' + T0['adv_' + q.ast] + ' · ' + q.year + (q.ai ? ' · ' + T0.ai_tag : '') : T0[q.k ? 'st_enigme' : 'st_' + q.st]) + '</p><p>' + esc(q.cc[lang] || q.cc.fr) + '</p><p class="prov">' + (q.adv ? esc(T0.adv_prov) + ' <a href="https://github.com/Lorenzo1208/atlas/blob/main/METHOD.md#who-writes-what">' + esc(T0.prov_lien) + '</a>' : prov) + '</p>' + (full && f.ck != null ? '<p class="attr">' + esc(f.ck ? T0.ck_n.replace('{n}', f.ck) : T0.ck_0) + ' <a href="https://github.com/Lorenzo1208/atlas/blob/main/checks/report.md#' + q.id + '">' + esc(T0.ck_lien) + '</a></p>' : '')
    + (q.adv ? '<h2>' + esc(T0.adv_src) + '</h2><ul class="refs">' + q.ar.map(r => '<li><a href="' + esc(r.u) + '">' + esc(r.t) + '</a><br><span class="attr">' + esc([r.a, r.y].filter(Boolean).join(', ')) + '</span></li>').join('') + '</ul><p class="attr">' + esc(T0.ia_checked) + ' ' + esc(q.ck) + '</p>' : '')
    + (full && q.ia.length ? '<p class="jump"><a href="#ia">' + esc(T0.ia_h) + ' ↓</a></p>' : '')
    + (full ? '' : iaBlock(q, lang))
    + (full ? '<h2>' + esc(T0.f_sait) + '</h2><ul>' + li(b.s) + '</ul><h2>' + esc(T0.f_ignore) + '</h2><ul>' + li(b.i) + '</ul><h2>' + esc(T0.f_dur) + '</h2><ul>' + li(b.d) + '</ul><h2>' + esc(T0.f_compte) + '</h2><p>' + esc(b.e) + '</p><h2>' + esc(T0.f_commencer) + '</h2><ul>' + li(b.c) + '</ul>' + iaBlock(q, lang)
    + '<h2>' + esc(T0.f_loin) + '</h2><div class="wiki"><p>' + esc(w.x) + '</p><p class="attr">' + esc(at[0]) + '<a href="' + esc(w.u) + '">' + esc(w.t) + '</a>' + esc(at[1] || '') + '</p></div>'
    + '<ul class="refs">' + f.r.map(r => '<li><a href="' + esc(r.u) + '">' + esc(r.t) + '</a><br><span class="attr">' + esc([r.a, r.y].filter(Boolean).join(', ')) + '</span></li>').join('') + '</ul>' : '<h2>' + esc(T0.q_concernees) + '</h2><ul>' + q.subs.map(j => '<li>' + esc(loc2(DATA.F[DATA.S[j].f].nn, lang)) + ' · ' + esc(lang === "fr" ? (DATA.S[j].nf || DATA.S[j].n) : DATA.S[j].n) + '</li>').join('') + '</ul>' + (q.adv ? '' : '<h2>' + esc(T0.source.replace(/[:：]\s*$/, '')) + '</h2><p><a href="' + esc(SRC0[q.s].u) + '">' + esc(loc2(SRC0[q.s].n, lang)) + '</a></p>'))
    + '<p class="attr" style="margin-top:2em"><a href="' + ISSUE(q, lang, 'correct-a-fiche') + '">' + esc(T0.signaler) + '</a> · <a href="' + BASE + '/' + lang + '/contribuer/">' + esc(T0.contribuer) + '</a></p></main></div>';
  mkdirSync('docs/' + lang + '/q/' + q.id, { recursive: true }); writeFileSync('docs/' + lang + '/q/' + q.id + '/index.html', html); PAGES.push(p);
}
// Page « Sources et licences » (FR et EN), au style des pages de question.
{
  const css = readFileSync('docs/fr/q/p-np/index.html', 'utf8').match(/<style>[\s\S]*?<\/style>/)[0];
  const rows = {
    fr: [['Données de recherche (sujets, compteurs d’articles, liens entre sujets)', 'OpenAlex', 'CC0', 'https://openalex.org'], ['Extraits des fiches', 'Wikipédia', 'CC BY-SA 4.0 (attribués dans chaque fiche)', 'https://fr.wikipedia.org'], ['Questions et textes des fiches', 'Unknownpedia (brouillons rédigés avec une IA, relus par personne tant que la mention le dit)', 'CC BY-SA 4.0 (à confirmer)', 'https://github.com/Lorenzo1208/atlas/blob/main/LICENSES.md'], ['Code', 'Unknownpedia', 'MIT (à confirmer)', 'https://github.com/Lorenzo1208/atlas/blob/main/LICENSE'], ['Polices IM Fell DW Pica et Archivo Narrow', 'hébergées sur le site', 'SIL OFL 1.1', 'https://github.com/Lorenzo1208/atlas/tree/main/docs/fonts']],
    en: [['Research data (topics, paper counts, links between topics)', 'OpenAlex', 'CC0', 'https://openalex.org'], ['Fiche excerpts', 'Wikipedia', 'CC BY-SA 4.0 (credited in each fiche)', 'https://en.wikipedia.org'], ['Questions and fiche texts', 'Unknownpedia (drafts written with an AI, not reviewed by anyone unless the label says so)', 'CC BY-SA 4.0 (to be confirmed)', 'https://github.com/Lorenzo1208/atlas/blob/main/LICENSES.md'], ['Code', 'Unknownpedia', 'MIT (to be confirmed)', 'https://github.com/Lorenzo1208/atlas/blob/main/LICENSE'], ['Fonts IM Fell DW Pica and Archivo Narrow', 'hosted on the site', 'SIL OFL 1.1', 'https://github.com/Lorenzo1208/atlas/tree/main/docs/fonts']]
  };
  const txt = {
    fr: { t: 'Sources et licences', intro: 'Le relief de la carte mesure l’effort de recherche (nombre d’articles publiés), pas le savoir. Les fiches sont des brouillons rédigés avec une IA ; chaque référence est vérifiée dans OpenAlex, mais aucune fiche n’a encore été relue par un spécialiste nommé.', back: '← Retour à la carte', h: ['Quoi', 'Source', 'Licence'] },
    en: { t: 'Sources and licences', intro: 'The relief of the map measures research effort (number of papers published), not knowledge. The fiches are drafts written with an AI; each reference is checked in OpenAlex, but no fiche has yet been reviewed by a named specialist.', back: '← Back to the map', h: ['What', 'Source', 'Licence'] }
  };
  for (const lang of ['fr', 'en']) {
    const x = txt[lang], p = '/' + lang + '/sources/';
    const html = '<!doctype html><html lang="' + lang + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' + x.t + ' — Unknownpedia</title><link rel="canonical" href="' + BASE + p + '">' + css.replace('</style>', 'table{border-collapse:collapse;width:100%;font-size:15px}td,th{text-align:left;vertical-align:top;border-bottom:.6px solid var(--ink);padding:8px 10px 8px 0}th{font-weight:400;letter-spacing:.1em;text-transform:uppercase;font-size:12px;color:var(--dim)}</style>')
      + '<div class="sheet"><main><p class="top"><a href="' + BASE + '/' + lang + '/">' + esc(x.back) + '</a></p><h1>' + esc(x.t) + '</h1><p>' + esc(x.intro) + '</p><table><thead><tr>' + x.h.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows[lang].map(r => '<tr><td>' + esc(r[0]) + '</td><td><a href="' + esc(r[3]) + '">' + esc(r[1]) + '</a></td><td>' + esc(r[2]) + '</td></tr>').join('') + '</tbody></table></main></div>';
    mkdirSync('docs/' + lang + '/sources', { recursive: true }); writeFileSync('docs/' + lang + '/sources/index.html', html); PAGES.push(p);
  }
}
// "Where AI helped" page (FR and EN): every question with an `ia` entry, newest first.
{
  const css = readFileSync('docs/fr/q/p-np/index.html', 'utf8').match(/<style>[\s\S]*?<\/style>/)[0];
  for (const lang of ['fr', 'en']) {
    const T0 = DATA.TXT[lang], p = '/' + lang + '/ia/', L = [...IA].sort((x, y) => y.date.localeCompare(x.date));
    const body = L.length ? L.map(i => iaEntry(i, lang, 'h2') + (i.q.length ? '<p class="attr">' + i.q.map(id => { const q = Q.find(z => z.id === id); return '<a href="' + BASE + '/' + lang + '/q/' + id + '/">' + esc(q.qq[lang] || q.qq.fr) + '</a>'; }).join(' · ') + '</p>' : '')).join('') : '<p>' + esc(T0.ia_vide) + '</p>';
    const html = '<!doctype html><html lang="' + lang + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' + esc(T0.ia_page_t) + ' — ' + esc(T0.titre) + '</title><meta name="description" content="' + esc(T0.ia_page_intro) + '"><link rel="canonical" href="' + BASE + p + '">' + css
      + '<div class="sheet"><main><p class="top"><a href="' + BASE + '/' + lang + '/">← ' + esc(T0.titre) + '</a></p><h1>' + esc(T0.ia_page_t) + '</h1><p>' + esc(T0.ia_page_intro) + '</p>' + body
      + '<p class="attr" style="margin-top:2em"><a href="https://github.com/Lorenzo1208/atlas/issues/new?template=propose-an-ai-entry.yml">' + esc(T0.ia_prop) + '</a> · <a href="' + BASE + '/' + lang + '/contribuer/">' + esc(T0.contribuer) + '</a></p></main></div>';
    mkdirSync('docs/' + lang + '/ia', { recursive: true }); writeFileSync('docs/' + lang + '/ia/index.html', html); PAGES.push(p);
  }
}
// Dedicated per-claim verdict pages (/fr/c/<id>/, /en/c/<id>/) and self-contained 1200x630 SVG verdict cards (docs/partage/claim-<id>.svg).
{
  const css = readFileSync('docs/fr/q/p-np/index.html', 'utf8').match(/<style>[\s\S]*?<\/style>/)[0];
  mkdirSync('docs/partage', { recursive: true });
  const wrapSvg = (s, max) => { const words = String(s).split(/\s+/), lines = []; let cur = ''; for (const w of words) { const n = cur ? cur + ' ' + w : w; if (cur && n.length > max) { lines.push(cur); cur = w; } else cur = n; } if (cur) lines.push(cur); return lines.slice(0, 3); };
  for (const c of IA.filter(e => e.lad && e.lad.length)) {
    const Tfr = DATA.TXT.fr;
    const ny = c.lad.filter(r => r.s === 'yes').length, np = c.lad.filter(r => r.s === 'partial').length;
    const sum = ny === 0 && np > 0 ? `${np} en partie` : `${ny}/5 établi${ny > 1 ? 's' : ''}${np > 0 ? ` · ${np} en partie` : ''}`;
    const tLines = wrapSvg(c.title.fr, 34);
    const rungSvg = c.lad.map((r, idx) => {
      const cx = 156 + idx * 222, cy = 418;
      const node = r.s === 'yes' ? `<circle cx="${cx}" cy="${cy}" r="22" fill="#171e29"/><path d="M${cx - 8} ${cy + 1}l6 6 12-13" fill="none" stroke="#ece5d5" stroke-width="3.6" stroke-linecap="square"/>`
        : r.s === 'partial' ? `<circle cx="${cx}" cy="${cy}" r="21" fill="#ece5d5" stroke="#171e29" stroke-width="2.8"/><path d="M${cx} ${cy - 21} A21 21 0 0 0 ${cx} ${cy + 21} Z" fill="#171e29"/>`
        : r.s === 'no' ? `<circle cx="${cx}" cy="${cy}" r="21" fill="#ece5d5" stroke="#171e29" stroke-width="2.4" opacity=".72"/>`
        : `<circle cx="${cx}" cy="${cy}" r="21" fill="#ece5d5" stroke="#525965" stroke-width="2.2" stroke-dasharray="5 4"/><text x="${cx}" y="${cy + 7}" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="700" fill="#525965">?</text>`;
      return `${node}<text x="${cx}" y="${cy + 48}" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="700" fill="#171e29">${esc(Tfr['rung_short_' + r.k] || Tfr['rung_' + r.k])}</text><text x="${cx}" y="${cy + 70}" text-anchor="middle" font-family="sans-serif" font-size="13" letter-spacing="1" fill="#525965">${esc(Tfr['lad_' + r.s].toUpperCase())}</text>`;
    }).join('');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#ece5d5"/><rect x="24" y="24" width="1152" height="582" fill="none" stroke="#171e29" stroke-width="2.5"/><rect x="34" y="34" width="1132" height="562" fill="none" stroke="#171e29" stroke-width=".9"/><text x="72" y="90" font-family="sans-serif" font-size="16" font-weight="700" letter-spacing="3" fill="#a5242c">UNKNOWNPEDIA · ${esc(Tfr['ia_st_' + c.st].toUpperCase())} · ${esc(c.date)}</text><line x1="72" y1="108" x2="1128" y2="108" stroke="#171e29" stroke-width="2.5"/><line x1="72" y1="114" x2="1128" y2="114" stroke="#171e29" stroke-width=".9"/>${tLines.map((l, k) => `<text x="72" y="${182 + k * 56}" font-family="Georgia, serif" font-size="46" fill="#171e29">${esc(l)}</text>`).join('')}<text x="72" y="352" font-family="sans-serif" font-size="16" font-weight="700" letter-spacing="2" fill="#525965">ÉCHELLE DE VÉRIFICATION · ${esc(sum.toUpperCase())}</text><line x1="156" y1="418" x2="1044" y2="418" stroke="#171e29" stroke-opacity=".28" stroke-width="2"/>${rungSvg}<line x1="72" y1="532" x2="1128" y2="532" stroke="#171e29" stroke-opacity=".35" stroke-width="1"/><text x="72" y="566" font-family="sans-serif" font-size="16" fill="#525965">Une annonce n'est pas une preuve · Vérifié le ${esc(c.checked)} · unknownpedia.org</text><text x="1128" y="566" text-anchor="end" font-family="Georgia, serif" font-style="italic" font-size="20" fill="#171e29">unknownpedia.org/fr/c/${esc(c.id)}/</text></svg>`;
    writeFileSync('docs/partage/claim-' + c.id + '.svg', svg);
    for (const lang of ['fr', 'en']) {
      const T0 = DATA.TXT[lang], p = '/' + lang + '/c/' + c.id + '/';
      const title = c.title[lang] || c.title.fr, desc = (c[lang] || c.fr).slice(0, 220);
      const qLinks = c.q.length ? '<p class="attr">' + c.q.map(id => { const q = Q.find(z => z.id === id); return q ? '<a href="' + BASE + '/' + lang + '/q/' + id + '/">' + esc(q.qq[lang] || q.qq.fr) + '</a>' : ''; }).filter(Boolean).join(' · ') + '</p>' : '';
      const html = '<!doctype html><html lang="' + lang + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' + esc(title) + ' — ' + esc(T0.titre) + '</title><meta name="description" content="' + esc(desc) + '"><link rel="canonical" href="' + BASE + p + '"><meta property="og:type" content="article"><meta property="og:title" content="' + esc(title) + '"><meta property="og:description" content="' + esc(desc) + '"><meta property="og:url" content="' + BASE + p + '"><meta property="og:image" content="' + BASE + '/partage/claim-' + c.id + '.png"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="' + BASE + '/partage/claim-' + c.id + '.png">' + css
        + '<div class="sheet"><main><p class="top"><a href="' + BASE + '/' + lang + '/#claim=' + c.id + '">← ' + esc(T0.titre) + ' : ' + esc(T0.cl_open_detail) + '</a></p>' + iaEntry(c, lang, 'h1') + qLinks
        + '<p class="attr" style="margin-top:2em"><a href="' + BASE + '/partage/claim-' + c.id + '.svg">' + esc(T0.cl_svg_card) + '</a> · <a href="' + BASE + '/' + lang + '/ia/">' + esc(T0.ia_link) + '</a> · <a href="https://github.com/Lorenzo1208/atlas/issues/new?template=propose-an-ai-entry.yml&title=' + encodeURIComponent('[' + c.id + '] ') + '">' + esc(T0.cl_update) + '</a></p></main></div>';
      mkdirSync('docs/' + lang + '/c/' + c.id, { recursive: true }); writeFileSync('docs/' + lang + '/c/' + c.id + '/index.html', html); PAGES.push(p);
    }
  }
}
// "How to contribute" page (FR and EN): what you can do, how fiches are checked, how to become a named reviewer.
{
  const css = readFileSync('docs/fr/q/p-np/index.html', 'utf8').match(/<style>[\s\S]*?<\/style>/)[0], I = t => 'https://github.com/Lorenzo1208/atlas/issues/new?template=' + t + '.yml';
  const C = {
    fr: { t: 'Comment contribuer', back: '← Retour à la carte', intro: 'Pas de compte sur le site, pas de vote, pas de classement : on contribue par GitHub, et une correction se juge sur ses sources.',
      s: [['Ce que vous pouvez faire', ['<a href="' + I('correct-a-fiche') + '">Corriger une fiche ou contester une affirmation</a> : une référence fausse, un chiffre sans source, une phrase trop forte. Joignez un lien ou un DOI.', '<a href="' + I('propose-a-question') + '">Proposer une question</a> : il faut une source qui la pose comme non résolue.', '<a href="' + I('review-a-fiche') + '">Relire une fiche</a> si vous êtes spécialiste du domaine : votre nom et la date s’affichent sur la fiche relue.']],
        ['Comment les fiches sont contrôlées', ['Chaque fiche est un <b>brouillon rédigé avec une IA</b>. Les références sont vérifiées dans OpenAlex par un programme, et les extraits Wikipédia sont attribués.', 'Un <a href="https://github.com/Lorenzo1208/atlas/blob/main/checks/report.md">contrôle automatique</a> (sans IA) repère ce qu’un humain doit regarder : chiffres absents des sources, affirmations fortes, références peut-être hors sujet, écarts entre français et anglais.', 'Un point repéré n’est pas une erreur : c’est une question posée à un humain. Les décisions (qui a tranché, quand) sont consignées dans <a href="https://github.com/Lorenzo1208/atlas/blob/main/checks/decisions.json">controle/decisions.json</a>.', 'Aucune fiche n’est marquée « relue » sans personne nommée.']],
        ['Règles', ['Une affirmation extraordinaire demande une source solide. Une hypothèse populaire n’est pas une hypothèse crédible.', 'Pas de données personnelles, pas d’accusation, pas de conseil médical.', 'Le relief de la carte mesure l’effort de recherche (articles publiés), pas le savoir.']]] },
    en: { t: 'How to contribute', back: '← Back to the map', intro: 'No accounts on the site, no votes, no rankings: you contribute through GitHub, and a correction is judged on its sources.',
      s: [['What you can do', ['<a href="' + I('correct-a-fiche') + '">Correct a fiche or challenge a claim</a>: a wrong reference, a number without a source, an overstated sentence. Attach a link or a DOI.', '<a href="' + I('propose-a-question') + '">Propose a question</a>: it needs a source stating it is unresolved.', '<a href="' + I('review-a-fiche') + '">Review a fiche</a> if you are a specialist in the field: your name and the date are shown on the reviewed fiche.']],
        ['How fiches are checked', ['Each fiche is a <b>draft written with an AI</b>. References are checked in OpenAlex by a program, and Wikipedia excerpts are credited.', 'An <a href="https://github.com/Lorenzo1208/atlas/blob/main/checks/report.md">automatic check</a> (no AI) flags what a human should look at first: numbers missing from the sources, strong claims, references possibly off-topic, gaps between French and English.', 'A flagged point is not an error: it is a question put to a human. Decisions (who ruled, when) are logged in <a href="https://github.com/Lorenzo1208/atlas/blob/main/checks/decisions.json">controle/decisions.json</a>.', 'No fiche is marked “reviewed” without a named person.']],
        ['Rules', ['An extraordinary claim needs a solid source. A popular hypothesis is not a credible hypothesis.', 'No personal data, no accusations, no medical advice.', 'The relief of the map measures research effort (papers published), not knowledge.']]] }
  };
  for (const lang of ['fr', 'en']) {
    const x = C[lang], p = '/' + lang + '/contribuer/';
    const html = '<!doctype html><html lang="' + lang + '"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>' + x.t + ' — Unknownpedia</title><link rel="canonical" href="' + BASE + p + '">' + css
      + '<div class="sheet"><main><p class="top"><a href="' + BASE + '/' + lang + '/">' + esc(x.back) + '</a></p><h1>' + esc(x.t) + '</h1><p>' + esc(x.intro) + '</p>' + x.s.map(([h, items]) => '<h2>' + esc(h) + '</h2><ul>' + items.map(i => '<li>' + i + '</li>').join('') + '</ul>').join('') + '</main></div>';
    mkdirSync('docs/' + lang + '/contribuer', { recursive: true }); writeFileSync('docs/' + lang + '/contribuer/index.html', html); PAGES.push(p);
  }
}
writeFileSync('docs/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${BASE}/sitemap.xml\n`);
writeFileSync('docs/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', '/fr/', '/en/', ...PAGES].map(p => `  <url><loc>${BASE}${p}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`plafond ${cap} articles, ${links.length} liens gardés, ${T.length / 5} sujets placés, ${Q.filter(q => !q.adv).length} questions, ${Q.filter(q => q.adv).length} advances`);

// Keep the optional 3D edition aligned with the published map.
if (existsSync('docs/observatoire/index.html')) await import('./build-observatory.mjs');
