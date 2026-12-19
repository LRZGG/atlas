import { T, pi, rng, grain, tex, tr, clamp } from './common.js'
import { rooms, forRoom } from './catalog.js'

export const storey = 4.5,
  highest = 4
// Keep the stair pitch and fixtures at human scale by varying the number of bays.
export const plans = [
  [32, 12, 24],
  [40, 19.7, 32],
  [50, 26, 40],
  [62, 34, 48],
  [76, 44, 64],
].map(([diameter, disc, bays]) => {
  const outer = diameter / 2,
    inner = outer - 5.45,
    center = inner - 1.93
  const half = bays / 2,
    offset = Math.max(2, Math.round(bays / 16))
  const ladders = Array.from({ length: highest }, (_, i) =>
    i % 2 ? [bays - offset, half - offset] : [offset, half + offset],
  )
  const radius = disc / 2,
    railRadius = radius + 0.29
  return {
    diameter,
    disc,
    bays,
    inner,
    outer,
    center,
    ladders,
    step: (2 * pi) / bays,
    radius,
    railRadius,
    gate: Math.asin(1.495 / railRadius),
    entry: inner - 1.13,
    span: (8.65 * radius) / 9.85,
  }
})
export const defaultPlan = plans[1]
export function onGlass(x, z, level, plan) {
  return level === 0 && x * x + z * z <= plan.radius * plan.radius
}
// The deck fascia and brass trim project 0.23 m beyond the inner edge.
export const ladderTop = 0.48,
  ladderFoot = 1.38
export const ladderDepth = (y) => ladderFoot + ((ladderTop - ladderFoot) * y) / storey
const roman = ['I', 'II', 'III', 'IV', 'V']
const flight = 4

// Pick the continuous surface underfoot. The same footprint hosts a flight
// on every level, so a jump must never select the flight above the walker.
export function galleryHeight(x, z, previous, plan) {
  const { inner, outer, center, ladders, step } = plan
  const r = Math.hypot(x, z),
    dx = Math.abs(Math.abs(x) - center)
  if (r > outer - 0.94) return null
  const level = clamp(Math.round(previous / storey), 0, highest)
  if (Math.abs(z) < flight && dx < 1.38) {
    if (dx > 1.1) return null
    const t = (flight - z) / (2 * flight)
    const floor = Math.round(previous / storey - t)
    if (floor < 0 || floor >= highest) return null
    const next = (floor + t) * storey
    return Math.abs(next - previous) < 0.36 ? next : null
  }
  if (Math.abs(level * storey - previous) > 0.36) return null
  if (!level || r >= inner + 0.14) return level * storey
  for (const j of ladders[level] || []) {
    const a = j * step
    if (
      Math.abs(x * Math.cos(a) - z * Math.sin(a)) < 1.08 &&
      -x * Math.sin(a) - z * Math.cos(a) > inner - 2.1
    )
      return level * storey
  }
  if (
    Math.abs(z) >= flight &&
    Math.abs(z) < 6.13 &&
    Math.abs(x) > center - 1.09 &&
    Math.abs(x) < inner + 0.65
  )
    return level * storey
  return null
}

// A small atlas of embossed leather rows with ambient shadow baked into each
// recess keeps distant stacks cheap. Cases, cornices and uprights are solid.
function bindings(seed) {
  const rand = rng(seed)
  return tex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#0c080a'
    g.fillRect(0, 0, w, h)
    const tones = [
      '#60312a',
      '#394548',
      '#7d5032',
      '#67321b',
      '#44301e',
      '#423e32',
      '#2c3948',
      '#72372a',
      '#7f603f',
    ]
    for (let j = 0; j < 8; j++) {
      const y = 128 * (j + 1) - 3
      let x = 0,
        tone,
        height,
        band
      while (x < 1024) {
        if (!tone || rand() < 0.52) {
          tone = tones[Math.floor(rand() * tones.length)]
          height = 85 + rand() * 39
          band = rand() * 25
        }
        const a = 18 + rand() * 19,
          b = height + rand() * 3
        g.fillStyle = tone
        g.fillRect(x, y - b, a - 1, b)
        g.fillStyle = '#d5a25a88'
        for (let k of [6, 10, 54 + band, 59 + band, b - 8]) g.fillRect(x + 1, y - k, a - 3, 1.8)
        g.fillStyle = '#17090863'
        g.fillRect(x + 2, y - 54 - band, a - 5, 20)
        g.fillStyle = '#ebbc797c'
        for (let r = 0; r < 3; r++)
          g.fillRect(x + 4, y - 49 - band + r * 4, (a - 8) * (0.65 + 0.35 * rand()), 1.5)
        g.beginPath()
        g.arc(x + a * 0.5, y - 23, 3.8, 0, 2 * pi)
        g.fill()
        const shine = g.createLinearGradient(x, 0, x + a, 0)
        for (const [u, c] of [
          [0, '#000b'],
          [0.16, '#0001'],
          [0.31, '#ffb35a38'],
          [0.7, '#21070212'],
          [1, '#000c'],
        ])
          shine.addColorStop(u, c)
        g.fillStyle = shine
        g.fillRect(x, y - b, a, b)
        x += a
      }
      const shadow = g.createLinearGradient(0, y - 125, 0, y)
      shadow.addColorStop(0, '#07040be8')
      shadow.addColorStop(0.38, '#0e061013')
      shadow.addColorStop(0.95, '#14080108')
      shadow.addColorStop(1, '#080404bd')
      g.fillStyle = shadow
      g.fillRect(0, y - 125, 1024, 125)
    }
    grain(g, w, h, 14)
  })
}

export function galleries(scene, kit, plan) {
  const { inner, outer, center, ladders, step, bays } = plan
  const half = bays / 2,
    quarter = bays / 4
  const landings = new Set([quarter - 2, quarter + 2, 3 * quarter - 2, 3 * quarter + 2])
  const layout = (j) => Math.round((j * bays) / 32)
  const front = [0, 1, bays - 1],
    rear = [half - 1, half, half + 1]
  const banners = [[], [], [3, 13, 19, 29].map(layout), [], [5, 11, 21, 27].map(layout)]

  const {
    B,
    C,
    E,
    group,
    mesh,
    mat,
    instance,
    target,
    portal,
    wood,
    brass,
    bronze,
    dark,
    paper,
    halo,
    lantern,
    volume,
    box,
    plane,
    solids,
  } = kit
  const rand = rng(1821),
    hidden = new T.MeshBasicMaterial({ visible: false })
  const stacks = [0, 1, 2].map((n) =>
    mat(
      0xffffff,
      kit.texture('bindings:' + n, () => bindings(n + 354)),
    ),
  )
  const lamp = mat(0xe4b879, null, false)
  const trim = mat(0xb78a56),
    oak = mat(0x513029)
  const lightPatch = new T.MeshBasicMaterial({
    map: tex(128, 128, (g) => {
      const d = g.createRadialGradient(64, 64, 1, 64, 64, 64)
      d.addColorStop(0, '#ffc16858')
      d.addColorStop(0.34, '#f4943920')
      d.addColorStop(1, '#db671000')
      g.fillStyle = d
      g.fillRect(0, 0, 128, 128)
    }),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const contact = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: tex(64, 64, (g) => {
      const shade = g.createRadialGradient(32, 32, 1, 32, 32, 32)
      shade.addColorStop(0, '#0c0300cf')
      shade.addColorStop(1, '#0c030000')
      g.fillStyle = shade
      g.fillRect(0, 0, 64, 64)
    }),
  })
  function shadow(p, x, z, w, d) {
    instance(p, plane, contact, x, 0.004, z, w, d, 1, null, 0, -pi / 2)
  }
  const script = mat(
    0xf4dbac,
    tex(256, 320, (g, w, h) => {
      g.fillStyle = '#eed3ad'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#694831ac'
      for (let j = 0; j < 20; j++)
        for (let x = 23; x < 215; x += 7) g.fillRect(x, 27 + j * 13 + 2 * rand(), rand() * 10, 2)
      grain(g, w, h)
    }),
  )
  const rowWidth = 2 * outer * Math.tan(step / 2),
    edgeWidth = 2 * inner * Math.tan(step / 2)
  const ring = new T.TorusGeometry(1, 0.018, 6, 40)

  const curve = new T.CubicBezierCurve3(
    new T.Vector3(-1.41, 2.38, 0),
    new T.Vector3(-1.41, 3.43, 0),
    new T.Vector3(-0.69, 3.62, 0),
    new T.Vector3(0, 4.14, 0),
  )
  const arch = new T.TubeGeometry(curve, 12, 0.079, 6, false)
  const mirror = new T.TubeGeometry(
    new T.CubicBezierCurve3(
      ...[curve.v0, curve.v1, curve.v2, curve.v3].map((p) => new T.Vector3(-p.x, p.y, 0)),
    ),
    12,
    0.079,
    6,
    false,
  )
  const palette = [0x77251d, 0x243b3a, 0x623720, 0x253550]

  // Silk standards are hung in pairs, clear of the stair landings and ladders.
  function standard(color) {
    const m = mat(
      0xffffff,
      tex(256, 768, (g, w, h) => {
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(w, 0)
        g.lineTo(w, h - 99)
        g.lineTo(w / 2, h)
        g.lineTo(0, h - 99)
        g.closePath()
        g.clip()
        g.fillStyle = color
        g.fillRect(0, 0, w, h)
        g.strokeStyle = '#e4b574'
        for (const d of [9, 20]) {
          g.lineWidth = d === 9 ? 6 : 2
          g.beginPath()
          g.moveTo(d, 0)
          g.lineTo(d, 666 - d)
          g.lineTo(128, 761 - 1.24 * d)
          g.lineTo(256 - d, 666 - d)
          g.lineTo(256 - d, 0)
          g.stroke()
        }
        g.save()
        g.translate(128, 260)
        for (const r of [69, 79, 85]) {
          g.beginPath()
          g.arc(0, 0, r, 0, 2 * pi)
          g.stroke()
        }
        for (let i = 0; i < 16; i++) {
          g.rotate(pi / 8)
          g.fillStyle = i % 2 ? '#b49764' : '#ffd78b'
          g.beginPath()
          g.moveTo(0, i % 4 ? 56 : 101)
          g.lineTo(10, 8)
          g.lineTo(0, 21)
          g.lineTo(-10, 8)
          g.fill()
        }
        for (let y of [0, 143, 194, 225, 370]) {
          g.beginPath()
          g.arc(0, y, y === 0 ? 16 : 6, 0, 2 * pi)
          g.fill()
        }
        g.restore()
        const fold = g.createLinearGradient(0, 0, w, 0)
        for (let i = 0; i <= 12; i++) fold.addColorStop(i / 12, i % 2 ? '#0c030668' : '#ffb99113')
        g.fillStyle = fold
        g.fillRect(0, 0, w, h)
        grain(g, w, h, 7)
      }),
    )
    m.alphaTest = 0.5
    m.side = T.DoubleSide
    return m
  }
  const fabrics = [standard('#812833'), standard('#18345a')]
  function hang(p, n) {
    const height = n === 2 ? 5.45 : 6.62
    B(p, bronze, 0, 0.14, 0.56, 0.11, 0.12, 1.14)
    C(p, brass, 0, 0.14, 1.07, 0.043, 1.95, null, pi / 2)
    for (let x of [-1, 1]) E(p, brass, x, 0.14, 1.07, 0.086, 0.086, 0.086)
    instance(p, plane, fabrics[n === 2 ? 0 : 1], 0, 0.14 - height / 2, 1.07, 1.59, height, 1)
  }

  function pile(p, x, z) {
    let y = 0
    for (let k = 0; k < 1 + rand() * 4; k++) {
      const a = group(p, x + rand() * 0.05, y, z, rand() * 0.65 - 0.32),
        col = palette[Math.floor(rand() * 4)]
      B(a, paper, 0, 0.053, 0, 0.39, 0.066, 0.26, 0xccab78)
      for (const yy of [0.012, 0.096]) B(a, paper, 0, yy, 0, 0.405, 0.019, 0.282, col)
      B(a, paper, 0, 0.053, 0.133, 0.403, 0.075, 0.016, col)
      y += 0.105
    }
  }
  function litter(p) {
    const x = rand() * 1.7 - 0.85,
      z = 1.08 + rand() * 0.55
    shadow(p, x, z, 1.12, 0.73)
    pile(p, x, z)
    for (let k = 0; k < 3; k++) {
      const a = group(p, x + rand() * 1.4 - 0.7, 0.006 + k * 0.003, z + rand() * 0.7, rand() * pi)
      instance(a, plane, script, 0, 0, 0, 0.28, 0.39, 1, null, 0, -pi / 2)
    }
    const roll = group(p, x + 0.49, 0, z - 0.21, rand() * pi)
    shadow(roll, 0, 0, 0.76, 0.35)
    C(roll, paper, 0, 0.055, 0, 0.056, 0.46, 0xefd2a3, pi / 2)
    for (let x of [-0.075, 0.075]) C(roll, paper, x, 0.055, 0, 0.059, 0.022, 0x7d281f, pi / 2)
  }
  function rail(p, w) {
    for (const [y, h] of [
      [0.16, 0.045],
      [0.69, 0.035],
      [0.87, 0.085],
    ])
      B(p, y === 0.87 ? wood : brass, 0, y, 0, w, h, 0.083)
    for (let j = -5; j <= 5; j++) B(p, bronze, (j * w) / 11, 0.46, 0, 0.026, 0.81, 0.026)
    B(p, trim, 0, 0.906, 0, w, 0.015, 0.076)
  }
  function light(p, depth) {
    instance(p, plane, lightPatch, 0, 0.023, 0.8, 3.8, 3.8, 1, null, 0, -pi / 2)
    instance(p, plane, lightPatch, 0, 2.2, depth - 0.23, 3.55, 4.12, 1)
    lantern(p, 0, 2.28, depth)
  }
  function ladder(a, n) {
    const p = group(scene, -inner * Math.sin(a), n * storey, -inner * Math.cos(a), a)
    if (n) {
      B(p, wood, 0, -0.115, 1.225, 2.39, 0.23, 2.09)
      for (const side of [-1, 1]) rail(group(p, side * 1.155, 0, 1.09, pi / 2), 2.3)
    }
    // Keep both ends of each sloping rail clear of the horizontal boards.
    const bottom = 0.085,
      top = storey - 0.17,
      mid = (bottom + top) / 2
    const angle = Math.atan2(ladderTop - ladderFoot, storey)
    const length = (top - bottom) / Math.cos(angle)
    B(p, wood, 0, storey - 0.066, 0.385, 1.15, 0.132, 0.41)
    B(p, brass, 0, storey - 0.032, 0.6, 1.17, 0.052, 0.02)
    for (const side of [-1, 1]) {
      const x = side * 0.47
      B(p, wood, x, mid, ladderDepth(mid), 0.098, length, 0.115, null, 0, angle)
      B(p, brass, x, mid, ladderDepth(mid) + 0.059, 0.033, length, 0.012, null, 0, angle)
      B(p, bronze, x, 0.06, ladderDepth(0.06), 0.136, 0.12, 0.17)
      B(p, bronze, x, storey - 0.172, ladderDepth(top), 0.136, 0.08, 0.15)
      B(p, wood, x, storey + 0.365, ladderTop, 0.096, 0.73, 0.106)
      for (const h of [0.043, 0.67]) C(p, brass, x, storey + h, ladderTop, 0.079, 0.065)
      E(p, brass, x, storey + 0.765, ladderTop, 0.086, 0.086, 0.086)
    }
    for (let k = 1; k < 15; k++) C(p, bronze, 0, k * 0.3, ladderDepth(k * 0.3), 0.038, 0.9, null, pi / 2)
    function hotspot(up) {
      const level = up ? n : n + 1
      const o = mesh(p, box, hidden, 0, up ? 2.16 : 4.7, up ? ladderDepth(2.16) : ladderTop)
      o.scale.set(1.13, up ? 4.23 : 1.55, 1.12)
      const label = up
        ? tr('Monter à la galerie ', 'Climb to gallery ')
        : tr('Descendre au niveau ', 'Descend to level ')
      target(o, 'ladder', level, label + roman[up ? n + 1 : n], 0, false)
      o.userData.route = { level, a, up }
    }
    hotspot(true)
    hotspot(false)
  }

  const compact = new T.CylinderGeometry(1, 1, 1, 9)
  // Twin continuous staircases. Rail gaps meet a landing on each balcony.
  for (let side of [-1, 1]) {
    const x = side * center
    for (let n = 0; n <= highest; n++) {
      const p = group(scene, x, n * storey, 0)
      for (let z of [-5.13, 5.13]) {
        B(p, wood, side * 0.54, -0.15, z, 3.55, 0.29, 2.3)
        if (n < highest) {
          const pillar = group(p, -side * 1.22, 0, z)
          if (!n) solids.push([x - side * 1.22, z, 0.31])
          instance(pillar, compact, wood, 0, 2.2, 0, 0.19, 4.5, 0.19)
          for (const y of [0.24, 0.43, 3.98, 4.14]) B(pillar, bronze, 0, y, 0, 0.46, 0.088, 0.46)
        }
        const edge = group(p, 0, 0, z + Math.sign(z) * 1.12)
        if (n) rail(edge, 2.58)
        if (n) rail(group(p, -side * 1.21, 0, z, pi / 2), 2.27)
      }
      if (n === highest) continue
      for (let k = 0; k < 26; k++) {
        const y = ((k + 1) * storey) / 26,
          z = flight - ((k + 0.5) * 8) / 26
        B(p, wood, 0, y - 0.103, z, 2.46, 0.206, 0.32)
        B(p, paper, 0, y + 0.004, z, 1.43, 0.012, 0.311, 0x621e20)
        B(p, bronze, 0, y - 0.012, z + 0.15, 2.45, 0.027, 0.02)
        for (let s of [-1, 1]) {
          B(p, trim, s * 0.65, y + 0.013, z, 0.032, 0.009, 0.31)
          if (k % 2 === 0) B(p, bronze, s * 1.17, y + 0.42, z, 0.055, 0.9, 0.055)
        }
      }
      for (let s of [-1, 1]) {
        for (const y of [-0.21, 0.92])
          B(
            p,
            y < 0 ? wood : brass,
            s * 1.17,
            storey / 2 + y,
            0,
            0.117,
            0.13,
            9.21,
            null,
            0,
            Math.atan2(storey, 8),
          )
      }
    }
  }
  const boards = wood.map.clone()
  boards.wrapS = boards.wrapT = T.RepeatWrapping
  boards.repeat.set(10, 10)
  boards.needsUpdate = true
  const floor = mat(0x946d57, boards)
  const deck = new T.RingGeometry(inner, outer + 0.23, 128)
  deck.rotateX(-pi / 2)
  // The brass thread running along the worn runner leads back to the stairs.
  const runner = new T.RingGeometry(inner + 1.36, inner + 2.8, 160)
  runner.rotateX(-pi / 2)
  const rug = mat(0x561721)
  const threads = [1.45, 1.51, 2.65, 2.71].map((r) =>
    new T.RingGeometry(inner + r, inner + r + 0.026, 160).rotateX(-pi / 2),
  )
  const soffit = new T.MeshBasicMaterial({ color: 0x160f0c, side: T.BackSide })
  const portals = Object.fromEntries(
    [4, 8, 11, 16, 21, 24, 28].map((j, i) => [layout(j), [1, 3, 4, 7, 6, 2, 5][i]]),
  )

  const available = Array.from({ length: 8 }, (_, i) => forRoom(i))
  for (let n = 0; n <= highest; n++) {
    const y = n * storey
    if (n) {
      mesh(scene, deck, floor, 0, y, 0)
      mesh(scene, runner, rug, 0, y + 0.004, 0)
      for (const strip of threads) mesh(scene, strip, trim, 0, y + 0.008, 0)
      mesh(scene, deck, soffit, 0, y - 0.29, 0)
    }
    for (const j of ladders[n] || []) ladder(j * step, n)
    for (let j = 0; j < bays; j++) {
      const a = j * step
      const p = group(scene, -outer * Math.sin(a), y, -outer * Math.cos(a), a)
      const q = group(scene, -inner * Math.sin(a), y, -inner * Math.cos(a), a)
      if (banners[n].includes(j)) hang(q, n)
      const windowBay = front.includes(j) || (n > 0 && rear.includes(j) && j !== half)
      const door = !n && portals[j]
      const topic = 1 + ((j + n * 3) % 6)
      if (!windowBay) B(p, dark, 0, 2.26, -0.26, rowWidth + 0.12, 4.52, 0.38)
      if (door) {
        portal(p, door)
        for (let s of [-1, 1])
          B(p, wood, (s * (rowWidth + 2.5)) / 4, 1.81, 0.06, (rowWidth - 2.5) / 2, 3.66, 0.25)
        B(p, wood, 0, 3.65, 0.06, rowWidth, 1.37, 0.3)
      } else if (windowBay) {
        for (let side of [-1, 1]) B(p, bronze, side * 0.94, 2.25, 0, 0.056, 4.5, 0.1)
        B(p, wood, 0, 2.25, 0, 0.075, 4.5, 0.12)
        B(p, wood, 0, 0.47, 0, rowWidth + 0.06, 0.94, 0.33)
        B(p, trim, 0, 0.98, 0, rowWidth + 0.06, 0.055, 0.37)
        for (let shape of [arch, mirror]) instance(p, shape, bronze, 0, 0.01, 0.14, rowWidth / 2.95, 1, 1)
        instance(p, ring, trim, 0, 3.12, 0.18, 0.61, 0.61, 0.63)
      } else {
        const shelf = stacks[(j + n) % 3]
        B(p, shelf, 0, 2.19, 0.175, rowWidth - 0.25, 3.74, 0.34)
        for (let k = 0; k <= 8; k++) B(p, wood, 0, 0.32 + k * 0.467, 0.283, rowWidth - 0.16, 0.054, 0.35)
        B(p, oak, 0, 2.2, 0.37, 0.11, 3.81, 0.27)
        const section = mesh(p, box, hidden, 0, 2, 0.365)
        section.scale.set(rowWidth - 0.32, 3.62, 0.015)
        target(section, 'catalog', topic, tr('Rayon · ', 'Shelf · ') + rooms[topic], 0, false)
        if ((j + 2 * n) % 4 === 2) {
          const list = available[topic]
          const b = list.length && list[(j + n) % list.length]
          if (b) {
            shadow(p, 0, 0.73, 2.38, 1.87)
            B(p, wood, 0, 0.53, 0.73, 1.36, 1.06, 0.68)
            B(p, bronze, 0, 1.08, 0.73, 1.41, 0.039, 0.76)
            const pos = p.localToWorld(new T.Vector3(0, 0, 0.81))
            solids.push([pos.x, pos.z, 0.72, y])
            const v = volume(p, 0, 1.39, 0.81, b, 1.26)
            v.rotation.x = -0.24
          }
        }
        if (rand() < 0.38) litter(p)
      }
      for (let x of [-rowWidth / 2, rowWidth / 2]) {
        B(p, wood, x, 2.25, 0.18, 0.218, 4.5, 0.74)
        B(p, bronze, x, 2.25, 0.563, 0.052, 4.5, 0.062)
      }
      for (let h of [0.14, 4.32]) B(p, wood, 0, h, 0.14, rowWidth + 0.08, 0.28, 0.92)
      if (j % 4 === 2) light(group(p, -rowWidth / 2 + 0.065, 0, 0), 0.96)
      if (n) {
        B(q, wood, 0, -0.165, 0, edgeWidth + 0.05, 0.34, 0.36)
        B(q, brass, 0, -0.064, 0.19, edgeWidth + 0.04, 0.031, 0.042)
        B(q, bronze, 0, -0.31, 0.168, edgeWidth + 0.04, 0.042, 0.083)
        if (!landings.has(j) && !ladders[n - 1].includes(j) && !ladders[n]?.includes(j))
          rail(q, edgeWidth + 0.04)
      }
      // Leave both stairwells open, including the sight line from the entrance.
      if (Math.abs((j % half) - quarter) <= 2) continue
      for (const sign of j % half === quarter + 3 ? [-1, 1] : [-1]) {
        const post = group(q, (sign * edgeWidth) / 2, 0, -0.07)
        if (n === 0) {
          const pos = post.getWorldPosition(new T.Vector3())
          solids.push([pos.x, pos.z, 0.31])
        }
        instance(post, compact, wood, 0, 2.22, 0, 0.144, 4.54, 0.144)
        for (let k of [0.18, 2.3, 2.42, 4.09, 4.28])
          B(post, k === 2.42 ? brass : wood, 0, k, 0, 0.39, 0.118, 0.41)
        if (sign === -1 && (j + n) % 4 === 1) light(post, 0.53)
      }
      if (ladders[n]?.includes(j) || (n === 0 && (front.includes(j) || rear.includes(j)))) continue
      for (let shape of [arch, mirror]) {
        instance(q, shape, wood, 0, 0, 0, edgeWidth / 2.86, 1, 1.65)
        instance(q, shape, trim, 0, 0.013, 0.126, edgeWidth / 2.86, 1, 0.26)
      }
      if (j % 4 === 2) instance(q, ring, brass, 0, 3.88, 0.16, 0.157, 0.157, 0.83)
    }
  }

  // A suspended brass corona beneath the oculus. The lamps share geometry
  // and additive billboards rather than casting a light from each candle.
  const crown = group(scene, 0, 11.65, 0)
  for (const [r, y, t] of [
    [4.28, 0.05, 0.083],
    [4.28, 0.35, 0.048],
    [3.79, 0.16, 0.038],
    [1.24, 2.67, 0.074],
    [1.24, 2.92, 0.048],
  ]) {
    mesh(crown, new T.TorusGeometry(r, t, 6, 96), brass, 0, y, 0).rotation.x = pi / 2
  }
  for (let j = 0; j < 24; j++) {
    const p = group(crown, 0, 0, 0, (j * pi) / 12)
    const z = -4.28
    B(p, bronze, 0, 0.15, z + 0.22, 0.046, 0.069, 0.61)
    C(p, brass, 0, 0.26, z, 0.049, 0.65)
    C(p, brass, 0, 0.56, z, 0.182, 0.056)
    C(p, lamp, 0, 0.81, z, 0.11, 0.48)
    E(p, lamp, 0, 1.11, z, 0.044, 0.091, 0.044)
    halo(p, 0, 1.08, z, 1.29)
    if (j % 3 === 0) {
      B(p, bronze, 0, 1.49, -2.76, 0.045, 0.045, 3.91, null, 0, -Math.atan2(2.44, 3.04))
      B(p, bronze, 0, 10.87, -2.44, 0.05, 16.05, 0.05, null, 0, -0.15)
      C(p, brass, 0, -0.27, z, 0.025, 0.66)
      E(p, brass, 0, -0.62, z, 0.114, 0.202, 0.114)
    }
  }

  // A high ribbed lantern roof with a clear oculus.
  for (let j = 0; j < bays; j++) {
    const p = group(scene, 0, highest * storey + storey, 0, j * step)
    for (let k = 0; k < 6; k++) {
      const a = (k * pi) / 12,
        b = a + pi / 12
      const dz = (outer - 4) * (Math.cos(a) - Math.cos(b)),
        dy = 8 * (Math.sin(b) - Math.sin(a))
      const z = -4 - ((outer - 4) / 2) * (Math.cos(a) + Math.cos(b)),
        y = 4 * (Math.sin(a) + Math.sin(b))
      B(p, wood, 0, y, z, 0.23, 0.27, Math.hypot(dy, dz) + 0.12, null, 0, -Math.atan2(dy, dz))
      B(p, bronze, 0, y - 0.152, z, 0.074, 0.056, Math.hypot(dy, dz) + 0.07, null, 0, -Math.atan2(dy, dz))
    }
  }
  for (const [r, y] of [
    [outer, 22.4],
    [4 + (outer - 4) * Math.SQRT1_2, 28.16],
    [4 + (outer - 4) * Math.cos((5 * pi) / 12), 30.23],
    [4, 30.5],
    [3.58, 30.52],
  ]) {
    mesh(scene, new T.TorusGeometry(r, 0.115, 7, 128), brass, 0, y, 0).rotation.x = pi / 2
  }
}
