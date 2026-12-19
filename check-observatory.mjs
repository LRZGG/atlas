import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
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
  const { D, lang, T, dispose, reduce } = await import('./docs/observatoire/common.js')
  assert.equal(lang, locale)
  assert.equal(rooms.length, 8)
  assert.equal(new Set(books.map((b) => b.id)).size, books.length)
  assert.equal(books.length, D.Q.length + D.extra.length)
  assert.equal(D.T.length % 5, 0)
  const { regions, questions, domainOf } = await import('./docs/observatoire/regions.js')
  const { scale, extent, reliefData, N } = await import('./docs/observatoire/density.js')
  assert.equal(rooms[0], locale === 'fr' ? 'La Carte' : 'The Map')
  const { galleryHeight, storey, highest, plans, defaultPlan, onGlass, ladderDepth } =
    await import('./docs/observatoire/galleries.js')
  const { experiments } = await import('./docs/observatoire/phenomena.js')
  for (const id of experiments)
    assert.ok(
      D.Q.some((q) => q.id === id && !q.adv),
      id,
    )
  assert.ok(ladderDepth(storey) - 0.06 > 0.23, 'Ladder clears the upper trim')
  assert.ok(ladderDepth(0) + 0.07 < 2.27, 'Feet fit on the lower landing')
  assert.ok(ladderDepth(0) > ladderDepth(storey))
  assert.equal(defaultPlan, plans[1])
  assert.equal(defaultPlan.outer, 20)
  assert.equal(defaultPlan.radius, 9.85)
  assert.equal(plans.length, 5)
  for (const plan of plans) {
    assert.ok(onGlass(0, 0, 0, plan))
    assert.ok(onGlass(plan.radius, 0, 0, plan))
    assert.ok(!onGlass(plan.radius + 0.01, 0, 0, plan))
    assert.ok(!onGlass(plan.radius * 0.8, plan.radius * 0.8, 0, plan))
    assert.ok(!onGlass(0, 0, storey, plan))
    assert.ok(plan.radius < plan.railRadius && plan.railRadius < plan.center - 1.3)
    for (const x of [-plan.center, plan.center]) {
      for (let n = 0; n < highest; n++) {
        let height = n * storey
        for (const sign of [1, -1]) {
          for (let i = 0; i <= 40; i++) {
            height = galleryHeight(x, sign * (4 - i / 5), height, plan)
            assert.notEqual(height, null)
          }
          assert.equal(height, (sign === 1 ? n + 1 : n) * storey)
        }
      }
    }
    assert.equal(galleryHeight(0, 0, 0, plan), 0)
    assert.equal(galleryHeight(0, 0, storey, plan), null)
    assert.equal(galleryHeight(plan.inner + 1, 0, highest * storey, plan), highest * storey)
  }
  assert.equal(regions.length, D.D.length)
  for (const [i, area] of regions.entries()) {
    assert.equal(area.picks.length, 3)
    assert.equal(new Set(area.picks).size, 3)
    for (const id of area.picks) {
      const q = questions[i].find((q) => q.id === id)
      assert.ok(q, id)
      assert.equal(byId(id).title, q.qq[locale])
    }
    assert.deepEqual(
      questions[i],
      D.Q.filter((q) => !q.adv && q.subs.some((s) => domainOf(s) === i)),
    )
  }
  for (const q of D.Q) {
    assert.ok(Math.hypot(q.x, q.y) * scale < extent, q.id)
    if (!q.adv)
      assert.ok(
        questions.some((list) => list.includes(q)),
        q.id,
      )
  }
  if (locale === 'fr') {
    // Run the original atlas kernel independently to detect changes on either side.
    const template = readFileSync(new URL('./carte.tpl.html', import.meta.url), 'utf8')
    const section = (start, end) => {
      const offset = template.indexOf(start),
        limit = template.indexOf(end, offset)
      assert.ok(offset >= 0 && limit > offset, start)
      return template.slice(offset, limit)
    }
    const original = runInNewContext(
      [
        section('let x0 = 9', '\n').trim(),
        section('for (let i = 0; i < N; i++) { x0 =', '\n'),
        section('const GN = 220', 'const CUM = computeV'),
        section('const YR = DATA.Y', 'function setPos('),
        '({year:y=>yearV(y-YR.y0+1),all:computeV(i=>T[i*5+2]).v})',
      ].join('\n'),
      { T: D.T, N: D.T.length / 5, DATA: D },
    )
    const data = reliefData()
    const { createHologram } = await import('./docs/observatoire/holograms.js')
    const scene = new T.Scene()
    const demo = createHologram(scene, defaultPlan.span)
    const { field, grid, lift, rise, flash, blend } = demo.uniforms
    const { x, z, y, w } = grid.value
    const col = 86,
      row = 170
    const sample = () => demo.height(x + col * z, y + row * w)
    assert.equal(scene.children.length, 1)
    assert.ok(scene.children[0].isPoints)
    assert.equal(scene.children[0].material.uniforms.field, field)
    for (const year of [2026, 1990, 2007, 2025]) {
      const reference = year === 2026 ? original.all : original.year(year)
      const grid = data.year(year)
      assert.equal(grid.length, N * N)
      assert.equal(grid.length, reference.length)
      let error = 0
      for (let k = 0; k < grid.length; k++) error = Math.max(error, Math.abs(grid[k] - reference[k]))
      assert.ok(error < 1e-5, year + ' max error ' + error)
      demo.setYear(year)
      demo.tick(performance.now() + 1100)
      assert.ok(Math.abs(sample() - lift.value - reference[row * N + col] * rise.value) < 1e-5)
      console.log(year, 'maximum height error', error)
    }
    demo.setYear(1990)
    demo.tick(performance.now() + 180)
    assert.ok(blend.value > 0 && blend.value < 1)
    const partial = sample()
    demo.setYear(2025)
    assert.ok(Math.abs(sample() - partial) < 1e-5)
    reduce.matches = true
    demo.tick(performance.now())
    assert.equal(blend.value, 1)
    assert.equal(flash.value, 0)
    assert.equal(demo.uniforms.time.value, 0)
    reduce.matches = false
    demo.dispose()
    dispose(scene)
  }
  // A recenter after 576 mouse counts formerly undid an entire 74° turn.
  const { relativeAxis, turnCrank } = await import('./docs/observatoire/world.js')
  // One lap must advance twelve years and reversing must undo it exactly.
  const drag = { first: 2026, value: 2026, last: 0 }
  const angle = (n) => Math.atan2(Math.sin((n * Math.PI) / 12), Math.cos((n * Math.PI) / 12))
  assert.equal(turnCrank(drag, Math.PI), false)
  assert.equal(drag.value, 2026)
  for (let n = 1; n <= 24; n++) assert.ok(turnCrank(drag, angle(-n)))
  assert.equal(Math.round(drag.value), 2002)
  for (let n = 23; n >= -3; n--) turnCrank(drag, angle(-n))
  assert.equal(drag.value, 1990)
  const reverse = { first: 2026, value: 2026, last: 0 }
  for (let n = 1; n <= 4; n++) turnCrank(reverse, angle(n))
  assert.equal(Math.round(reverse.value), 2024)
  for (let n = 3; n >= 0; n--) turnCrank(reverse, angle(n))
  assert.equal(reverse.value, 2025)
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
