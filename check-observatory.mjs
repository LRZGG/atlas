import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
if (!process.argv[2]) {
  for (let locale of ['fr', 'en']) {
    const result = spawnSync(process.execPath, [import.meta.filename, locale], { stdio: 'inherit' })
    assert.equal(result.status, 0)
  }
} else {
  const locale = process.argv[2]
  globalThis.window = globalThis
  globalThis.location = { search: '?lang=' + locale }
  globalThis.matchMedia = () => ({ matches: false })
  await import('./docs/observatoire/data.js')
  const { books, byId, rooms, forRoom, index } = await import('./docs/observatoire/catalog.js')
  const { D, lang } = await import('./docs/observatoire/common.js')
  assert.equal(lang, locale)
  assert.equal(rooms.length, 8)
  assert.equal(new Set(books.map((b) => b.id)).size, books.length)
  assert.equal(books.length, D.Q.length + D.extra.length)
  assert.equal(D.T.length % 5, 0)
  // A recenter after 576 mouse counts formerly undid an entire 74° turn.
  const { relativeAxis } = await import('./docs/observatoire/world.js')
  for (const sign of [-1, 1]) {
    const axis = relativeAxis()
    let time = 0,
      distance = 0
    for (let turn = 0; turn < 12; turn++) {
      for (let i = 0; i < 24; i++) distance += axis(sign * 24, (time += 4))
      assert.equal(axis(-sign * 576, (time += 4)), 0)
    }
    assert.equal(distance, sign * 12 * 576)
    assert.equal(axis(-sign * 24, (time += 4)), -sign * 24)
    for (let i = 0; i < 23; i++) axis(-sign * 24, (time += 4))
    assert.equal(axis(sign * 576, time + 500), sign * 576)
  }
  const { tableStars, publications } = await import('./docs/observatoire/atlas.js')
  assert.equal(tableStars.length, D.T.length / 5)
  assert.equal(new Set(tableStars.map((star) => star.id)).size, tableStars.length)
  for (const { id, domain, x, y } of tableStars) {
    assert.equal(domain, D.F[D.S[D.T[id * 5 + 3]].f].d)
    assert.ok(Math.hypot(x, y) >= 107 && Math.hypot(x, y) <= 342)
    assert.equal(publications(id, 2026), D.T[id * 5 + 2])
    for (const year of [1990, 2025]) assert.ok(publications(id, year) >= 0)
  }
  assert.equal(index.filter((b) => b[2] === 'topic').length, D.T.length / 5)
  for (let b of books) {
    assert.ok(b.name && b.title && b.room && b.version, b.id)
    assert.ok(forRoom(b.r).includes(b), b.id)
    assert.ok(
      b.sections.every((s) => s.length > 1 && s.every((t) => typeof t === 'string' && t.trim())),
      b.id,
    )
    assert.ok(b.refs.length && b.refs.every((r) => /^https?:/.test(new URL(r.u).protocol)), b.id)
  }
  for (let id of [
    'wow-e',
    'repliement-proteines',
    'origine-vie',
    'memoire',
    'conscience',
    'longevite',
    'anesthesie',
  ]) {
    let f = D.Q[byId(id).i].f[lang]
    assert.ok(Array.isArray(f.s) && Array.isArray(f.i), id)
  }
  for (let id of [
    'univers',
    'tension-hubble',
    'trous-noirs-info',
    'neutrinos',
    'wow-e',
    'tunguska-e',
    'mothman',
  ])
    assert.ok(byId(id), id)
  const exhibit = D.Q[byId('wow-e').i].f[lang]
  assert.ok(exhibit.s.length >= 3 && exhibit.i[0] && exhibit.d[0] && exhibit.c[1])
  assert.ok(D.extra.every((q) => q[lang]?.x))
  console.log(
    locale,
    books.length,
    'volumes,',
    D.T.length / 5,
    'topics. Shelf counts',
    rooms.map((_, n) => forRoom(n).length),
  )
}
