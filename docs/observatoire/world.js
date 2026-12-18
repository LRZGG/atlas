import { view } from './display.js'
import { dial, publications, tableStars } from './atlas.js'
import { bindings, coverTexture } from './bindings.js'
import { night } from './horizon.js'
import {
  T,
  $,
  tr,
  pi,
  tex,
  rng,
  grain,
  ornament,
  wood,
  dispose,
  clamp,
  smooth,
  mix,
  reduce,
  sound,
  D,
  get,
  set,
} from './common.js'
import { rooms, instruments, forRoom, byId, books, bookColors } from './catalog.js'
let r,
  sc,
  cam,
  torch,
  samples = [],
  showPerf = get('perf', false),
  current = 0,
  fn,
  markers = [],
  targets = [],
  solids = [],
  raf = 0,
  pitch = -0.16,
  yaw = 0,
  motion = null,
  keys = new Set(),
  down = null,
  stick = null,
  walk = [0, 0],
  hover = null,
  last = 0,
  stride = 0.39,
  handOff = null,
  enabled = true,
  sky
let batches,
  leather,
  opal,
  shade,
  box,
  cyl,
  ball,
  rnd,
  woodMat,
  metal,
  glow,
  paper,
  oldgold,
  dark,
  wall,
  back,
  hotMat,
  ambient
const V = (...a) => new T.Vector3(...a),
  ray = new T.Raycaster(),
  tints = [0x243546, 0x36544c, 0x583933, 0x203961, 0x375955, 0x292831, 0x352535, 0x403328]
function group(p, x = 0, y = 0, z = 0, angle = 0) {
  let a = new T.Group()
  p.add(a)
  a.position.set(x, y, z)
  a.rotation.y = angle
  return a
}
function mat(c, map = null, lit = true) {
  let m = lit
    ? new T.MeshStandardMaterial({ color: c, map, roughness: 0.72 })
    : new T.MeshBasicMaterial({ color: c, map })
  return m
}
function mesh(p, g, m, x, y, z) {
  let a = new T.Mesh(g, m)
  p.add(a)
  a.position.set(x, y, z)
  return a
}
function instance(p, g, m, x, y, z, w, h, d, col, rz = 0, rx = 0) {
  let q = new T.Object3D()
  q.position.set(x, y, z)
  q.rotation.set(rx, 0, rz)
  q.scale.set(w, h, d)
  q.updateMatrix()
  p.updateWorldMatrix(true, false)
  let key = m.uuid + g.uuid
  if (!batches.has(key)) batches.set(key, { g, m, list: [] })
  batches.get(key).list.push([q.matrix.clone().premultiply(p.matrixWorld), col])
}
function B(p, m, x, y, z, w, h, d, c, rz, rx) {
  instance(p, box, m, x, y, z, w, h, d, c, rz, rx)
}
function C(p, m, x, y, z, rad, h, c, rz, rx) {
  instance(p, cyl, m, x, y, z, rad, h, rad, c, rz, rx)
}
function E(p, m, x, y, z, w, h, d, c) {
  instance(p, ball, m, x, y, z, w, h, d, c)
}
function flush() {
  for (let { g, m, list } of batches.values()) {
    let a = new T.InstancedMesh(g, m, list.length)
    list.forEach(([mx, c], i) => {
      a.setMatrixAt(i, mx)
      if (c != null) a.setColorAt(i, new T.Color(c))
    })
    sc.add(a)
  }
  batches.clear()
}
function target(o, type, id, name, dy = 0.12, show = true) {
  o.userData.action = [type, id, name]
  targets.push(o)
  if (show) {
    let b = document.createElement('button')
    b.textContent = name
    b.onclick = () => activate(o)
    $('marks').appendChild(b)
    markers.push([o, b, dy])
  }
  return o
}
function plaque(p, x, y, z, label, w = 2, h = 0.29) {
  let m = mat(
    0xffffff,
    tex(768, 128, (g) => {
      g.fillStyle = '#11191d'
      g.fillRect(0, 0, 768, 128)
      g.strokeStyle = g.fillStyle = '#efc986'
      g.lineWidth = 4
      g.strokeRect(6, 6, 756, 116)
      g.lineWidth = 1
      g.strokeRect(15, 15, 738, 98)
      g.textAlign = 'center'
      g.font = '53px Fell'
      g.fillText(label, 384, 83, 690)
      grain(g, 768, 128)
    }),
    false,
  )
  return mesh(p, new T.PlaneGeometry(w, h), m, x, y, z)
}
function halo(p, x, y, z, size) {
  let s = new T.Sprite(glow)
  s.position.set(x, y, z)
  s.scale.setScalar(size)
  p.add(s)
}
function lantern(p, x, y, z) {
  // Wall rose, offset arm, brass gallery and an etched opaline shade.
  if (p !== sc) {
    C(p, metal, x, y - 0.16, z - 0.36, 0.13, 0.072, null, 0, pi / 2)
    C(p, oldgold, x, y - 0.18, z - 0.194, 0.026, 0.38, null, 0, pi / 2)
  }
  for (let [dy, r, h] of [
    [-0.25, 0.052, 0.068],
    [-0.208, 0.082, 0.027],
    [-0.171, 0.106, 0.055],
    [-0.136, 0.125, 0.014],
    [0.172, 0.092, 0.012],
    [0.196, 0.103, 0.013],
  ])
    C(p, metal, x, y + dy, z, r, h)
  E(p, oldgold, x, y - 0.289, z, 0.034, 0.047, 0.034)
  instance(p, shade, opal, x, y, z, 1, 1, 1)
  halo(p, x, y, z, 1.15)
}
function spine(p, x, y, z, w, h, style) {
  instance(p, leather.shapes[style], leather.material, x, y + h / 2, z, w, h, 0.269)
  B(p, paper, x, y + h / 2, z - 0.014, w * 0.85, h - 0.014, 0.24, 0xbe9c70)
}
function shelf(p, n = 5) {
  B(p, dark, 0, n * 0.252 + 0.36, 0, 3.38, n * 0.51 + 0.1, 0.17)
  for (let k = 0; k <= n; k++) {
    let y = 0.33 + 0.51 * k
    B(p, woodMat, 0, y, 0.19, 3.35, 0.082, 0.54)
    B(p, oldgold, 0, y + 0.021, 0.468, 3.34, 0.009, 0.012)
    if (k === n) continue
    for (let start of [-1.565, 0.058]) {
      let x = start,
        style = 0,
        h = 0,
        w = 0,
        left = 0
      while (x < start + 1.43) {
        if (left-- <= 0) {
          left = rnd() < 0.45 ? 1 + Math.floor(rnd() * 4) : 0
          style = Math.floor(rnd() * 16)
          w = current === 5 ? 0.158 : 0.061 + rnd() * 0.078
          h = 0.282 + rnd() * 0.129
        }
        let size = Math.min(w, start + 1.5 - x)
        spine(p, x + size / 2, y + 0.041, 0.282 + rnd() * 0.037, size - 0.003, h + rnd() * 0.009, style)
        x += size + 0.002
      }
    }
  }
  for (let x of [-1.625, 0, 1.625]) {
    B(p, woodMat, x, 0.36 + n * 0.255, 0.31, 0.095, n * 0.51 + 0.13, 0.45)
    B(p, metal, x, 0.36 + n * 0.255, 0.54, 0.016, n * 0.51, 0.014)
  }
}
function volume(p, x, y, z, b, scale = 1, show = false) {
  let m = mat(0xffffff, coverTexture(b, show ? 520 : 280))
  // One mesh per selectable book. Extrude around the rounded binding,
  // recess the page block between the two slightly overhanging boards.
  let edge = [
    [-0.42, 0.5],
    [-0.47, 0.47],
    [-0.5, 0.32],
    [-0.51, 0],
    [-0.5, -0.32],
    [-0.47, -0.47],
    [-0.42, -0.5],
    [0.5, -0.5],
    [0.5, -0.39],
    [0.475, -0.39],
    [0.475, 0.39],
    [0.5, 0.39],
    [0.5, 0.5],
  ]
  let image = m.map.image,
    g = image.getContext('2d')
  g.resetTransform()
  let strip = Math.round(image.width * 0.022)
  for (let n = 0; n < strip; n++) {
    g.fillStyle = n % 2 ? '#f0d7a2' : '#a97b48'
    g.fillRect(image.width - strip + n, 0, 1, image.height)
  }
  let coords = [],
    uv = [],
    idx = []
  for (let j = 0; j < edge.length; j++) {
    let [x, z] = edge[j],
      [x1, z1] = edge[(j + 1) % edge.length]
    let cover = j === edge.length - 1,
      pages = j === 9
    let u0 = cover ? 0.974 : pages ? 0.981 : 0.009
    let u1 = cover ? 0 : pages ? 0.998 : 0.015
    let n = coords.length / 3
    coords.push(x, -0.5, z, x, 0.5, z, x1, 0.5, z1, x1, -0.5, z1)
    uv.push(u0, 0, u0, 1, u1, 1, u1, 0)
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  for (let sign of [-1, 1]) {
    let n = coords.length / 3
    for (let [x, z] of edge) {
      coords.push(x, sign * 0.5, z)
      uv.push(0.989 + z * 0.017, x + 0.5)
    }
    for (let j = 1; j < edge.length - 1; j++) {
      if (sign === 1) idx.push(n, n + j + 1, n + j)
      else idx.push(n, n + j, n + j + 1)
    }
  }
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  let a = mesh(p, geo, m, x, y, z)
  a.scale.set(0.32 * scale, 0.45 * scale, 0.082 * scale)
  a.rotation.x = -0.14
  a.userData.volume = true
  return target(a, 'book', b.id, b.name, 0.252 * scale, show)
}
function portal(p, i) {
  B(p, woodMat, 0, 1.48, 0.06, 2.52, 2.96, 0.21)
  B(p, dark, 0, 1.51, 0.19, 2.17, 2.92, 0.1)
  for (let s of [-1, 1]) {
    B(p, woodMat, s * 0.53, 1.42, 0.24, 1, 2.78, 0.13)
    B(p, metal, s * 1.14, 1.45, 0.31, 0.032, 2.92, 0.1)
    for (let y of [0.65, 2.09]) {
      B(p, oldgold, s * 0.53, y, 0.316, 0.81, 1.13, 0.027)
      B(p, woodMat, s * 0.53, y, 0.339, 0.77, 1.09, 0.024)
    }
    E(p, metal, s * 0.13, 1.29, 0.437, 0.066, 0.066, 0.072)
  }
  let door = mesh(
    p,
    box,
    new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    0,
    1.46,
    0.51,
  )
  door.scale.set(2.16, 2.91, 0.045)
  target(door, 'room', i, rooms[i], 1.28, false)
  plaque(p, 0, 2.65, 0.43, rooms[i], 2, 0.33)
}
function floorMat() {
  return mat(
    0xffffff,
    tex(1536, 1536, (g, w, h) => {
      g.fillStyle = '#281813'
      g.fillRect(0, 0, w, h)
      for (let j = 0; j < 36; j++)
        for (let i = -1; i < 8; i++) {
          let x = i * 219 + (j % 3) * 73,
            y = j * 43
          g.fillStyle = 'hsl(' + (current === 5 ? 205 : 24) + ' 28% ' + (18 + rnd() * 13) + '%)'
          g.fillRect(x + 1, y + 1, 217, 41)
          for (let k = 0; k < 37; k++) {
            g.fillStyle = rnd() > 0.5 ? '#ffcd7a0e' : '#07020419'
            g.fillRect(x + rnd() * 40, y + 1 + rnd() * 40, 135 + rnd() * 40, 1)
          }
        }
      g.translate(w / 2, h / 2)
      g.strokeStyle = '#b48b55'
      g.lineWidth = 3
      for (let r of [302, 309, 509, 515, 673]) {
        g.beginPath()
        g.arc(0, 0, r, 0, 2 * pi)
        g.stroke()
      }
      for (let i = 0; i < 12; i++) {
        g.rotate(pi / 6)
        g.fillStyle = '#591e19'
        g.fillRect(-53, 311, 106, 362)
        g.fillStyle = '#bb9155'
        for (let x of [-48, 48]) g.fillRect(x, 311, 3, 362)
        ornament(g, 0, 411, 34, 8)
      }
      let a = g.createRadialGradient(0, 0, 150, 0, 0, 740)
      a.addColorStop(0, '#0009')
      a.addColorStop(0.35, '#0b000011')
      a.addColorStop(1, '#090101bd')
      g.fillStyle = a
      g.fillRect(-768, -768, w, h)
      grain(g, w, h, 18)
    }),
  )
}
let historyBars, yearTimer
function yearView() {
  if (!historyBars || !D.Y) return
  let y = Number($('year').value)
  $('yearlabel').textContent =
    tr('Publications · ', 'Publications · ') + (y === 2026 ? tr('Cumul', 'All') : y)
  $('year').setAttribute('aria-valuetext', $('yearlabel').textContent)
  let g = historyBars,
    j = 0,
    m = new T.Matrix4(),
    v = V(),
    s = V(),
    identity = new T.Quaternion()
  for (let star of tableStars) {
    let t = publications(star.id, y)
    let h = t ? Math.min(0.175, 0.003 + 0.122 * Math.pow(t / (y === 2026 ? 820000 : 73000), 0.73)) : 0
    m.compose(
      v.set((star.x * 1.945) / 400, 0.979 + h / 2, (star.y * 1.945) / 400),
      identity,
      s.set(0.005, h, 0.005),
    )
    g.setMatrixAt(j++, m)
  }
  g.count = j
  g.instanceMatrix.needsUpdate = true
  wake()
}
function hub() {
  C(sc, woodMat, 0, 0.39, 0, 1.72, 0.78)
  C(sc, metal, 0, 0.1, 0, 1.84, 0.12)
  C(sc, woodMat, 0, 0.85, 0, 2.02, 0.16)
  for (let j = 0; j < 32; j++) {
    let p = group(sc, 0, 0, 0, (j * pi) / 16)
    B(p, oldgold, 0, 0.39, 1.714, 0.03, 0.6, 0.03)
    E(p, metal, 0, 0.85, 2.036, 0.025, 0.025, 0.018)
  }
  for (let y of [0.73, 0.87, 0.934]) C(sc, metal, 0, y, 0, 2.03, 0.026)
  let a = mesh(sc, new T.CylinderGeometry(1.945, 1.945, 0.042, 96), mat(0xffffff, dial(), false), 0, 0.957, 0)
  target(a, 'map', 0, tr('Atlas de la recherche', 'Research atlas'), 0.04)
  let g = new T.CylinderGeometry(0.82, 1, 1, 5, 2),
    m = mat(0xffffff, null, false)
  let colors = []
  for (let n = 0; n < g.attributes.position.count; n++) {
    let v = g.attributes.position.getY(n)
    let l = v > 0 ? 1 : v < 0 ? 0.026 : 0.15
    colors.push(l, l, l)
  }
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  m.vertexColors = true
  historyBars = new T.InstancedMesh(g, m, D.T.length / 5)
  tableStars.forEach(({ domain }, j) =>
    historyBars.setColorAt(j, new T.Color([0x7addbf, 0xffbc75, 0x8bbdff, 0xf19499][domain])),
  )
  historyBars.frustumCulled = false
  sc.add(historyBars)
  yearView()
  $('year').oninput = yearView
  $('timeplay').onclick = () => {
    if (yearTimer) {
      clearInterval(yearTimer)
      yearTimer = null
      $('timeplay').textContent = '▷'
      return
    }
    $('timeplay').textContent = 'Ⅱ'
    let el = $('year')
    if (el.value >= 2025) el.value = 1990
    yearView()
    yearTimer = setInterval(() => {
      if (!enabled) return
      if (el.value >= 2025) {
        $('timeplay').click()
        return
      }
      el.value = Number(el.value) + 1
      yearView()
    }, 510)
  }
}
function orrery() {
  E(sc, hotMat, 0, 1.72, 0, 0.137, 0.137, 0.137)
  halo(sc, 0, 1.72, 0, 1.15)
  C(sc, metal, 0, 1.39, 0, 0.027, 0.61)
  for (let j = 0; j < 5; j++) {
    let radius = 0.28 + 0.144 * j,
      orb = mesh(sc, new T.TorusGeometry(radius, 0.009, 6, 60), oldgold, 0, 1.72, 0)
    orb.rotation.x = 1.48 - j * 0.09
    orb.rotation.y = j * 0.36
    let v = orb.localToWorld(V(Math.cos(j * 2.35) * radius, Math.sin(j * 2.35) * radius, 0))
    E(
      sc,
      back,
      v.x,
      v.y,
      v.z,
      0.047 + j * 0.008,
      0.047 + j * 0.008,
      0.047 + j * 0.008,
      [0x868880, 0x98633a, 0x508592, 0xb64c24, 0xe9a64a][j],
    )
  }
}
function telescope(p, s = 1) {
  let t = group(p, 0, 0, 0.88, 0.61)
  let lens = mesh(t, box, new T.MeshBasicMaterial({ visible: false }), 0, 1.61, 0)
  lens.scale.set(2, 0.37, 0.31)
  lens.rotation.z = 0.55
  target(lens, 'instrument', 3, tr('Observer le ciel', 'Observe the sky'), 0, false)
  for (let j = 0; j < 3; j++) {
    let leg = group(t, 0, 0, 0, (j * pi * 2) / 3)
    C(leg, woodMat, 0.27, 0.68, 0, 0.048, 1.49, null, 0.36)
  }
  E(t, metal, 0, 1.39, 0, 0.16, 0.16, 0.16)
  C(t, metal, 0, 1.61, 0, 0.13, 2.1, null, -1.02)
  for (let k of [-0.9, -0.6, 0.38, 0.8, 0.96])
    C(t, dark, Math.sin(1.02) * k, 1.61 + Math.cos(1.02) * k, 0, k < 0 ? 0.145 : 0.165, 0.07, null, -1.02)
}
let ao
function floorShadow(x, z, w, d) {
  let v = mesh(sc, new T.PlaneGeometry(w, d), ao, x, 0.009, z)
  v.rotation.x = -pi / 2
}
function plaqueCase(p, x, z) {
  let face = tex(512, 896, (g, w, h) => {
    let tones = ['#213450', '#23453d', '#47242a', '#1a263e', '#215151', '#341e19', '#36213b', '#39211d']
    g.fillStyle = tones[current]
    g.fillRect(0, 0, w, h)
    g.lineWidth = 3
    g.strokeStyle = g.fillStyle = '#b69254'
    for (let i of [19, 28, 47]) g.strokeRect(i, i, w - i * 2, h - i * 2)
    ornament(g, 256, 387, 149, 10 + current)
    g.font = '72px Fell'
    g.textAlign = 'center'
    g.fillText('U', 256, 682)
    g.font = '23px Narrow'
    g.fillText('O B S E R V A T O R I U M', 256, 759)
    grain(g, w, h, 34)
  })
  let s = mesh(p, new T.PlaneGeometry(0.61, 1.08), mat(0xffffff, face), x, 0.623, z)
  for (let y of [0.123, 1.122])
    for (let x1 of [-0.259, 0.259]) E(p, metal, x + x1, y, z + 0.016, 0.017, 0.017, 0.012)
}
function specimen() {
  let ink = mat(
    0xffffff,
    tex(512, 768, (g, w, h) => {
      g.fillStyle = '#ccaf74'
      g.fillRect(0, 0, w, h)
      g.lineWidth = 3
      g.strokeStyle = g.fillStyle = '#372624'
      g.strokeRect(26, 26, 460, 716)
      g.save()
      g.translate(256, 351)
      for (let s of [-1, 1]) {
        g.save()
        g.scale(s, 1)
        g.beginPath()
        g.moveTo(0, 0)
        g.bezierCurveTo(22, -97, 143, -138, 202, -163)
        g.bezierCurveTo(168, 22, 93, -10, 71, 18)
        g.bezierCurveTo(185, 84, 86, 142, 107, 208)
        g.bezierCurveTo(19, 122, 17, 68, 0, 0)
        g.fill()
        g.strokeStyle = '#b79053'
        g.lineWidth = 2
        for (let i = 0; i < 18; i++) {
          g.beginPath()
          g.moveTo(0, 0)
          g.lineTo(170 + i * 0.9, -34 - i * 7)
          g.stroke()
        }
        g.fillStyle = '#d5b66e'
        g.beginPath()
        g.arc(77, -52, 19, 0, pi * 2)
        g.fill()
        g.fillStyle = '#471e1c'
        g.beginPath()
        g.arc(77, -52, 12, 0, pi * 2)
        g.fill()
        g.restore()
      }
      g.beginPath()
      g.ellipse(0, 0, 20, 115, 0, 0, pi * 2)
      g.fill()
      g.restore()
      g.font = '44px Fell'
      g.textAlign = 'center'
      g.fillText(tr('Homme-papillon', 'Mothman'), 256, 634)
      g.font = '21px Narrow'
      g.fillText('F O L   /   0 0 1', 256, 689)
      grain(g, w, h, 31)
    }),
  )
  B(sc, metal, 0, 1.98, -0.25, 1.025, 1.512, 0.09)
  let obj = mesh(sc, new T.PlaneGeometry(0.955, 1.44), ink, 0, 1.98, -0.199)
  target(obj, 'book', 'mothman', 'Mothman', 0, false)
  C(sc, oldgold, 0, 1.26, -0.25, 0.04, 0.37)
}
function tracery(p) {
  for (let side of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      let a = (pi * 0.5 * (k + 0.5)) / 8
      B(
        p,
        woodMat,
        side * Math.sin(a) * 1.62,
        2.13 + Math.cos(a) * 1.27,
        0.56,
        0.365,
        0.124,
        0.155,
        null,
        -side * a,
      )
      B(
        p,
        metal,
        side * Math.sin(a) * 1.61,
        2.09 + Math.cos(a) * 1.25,
        0.65,
        0.353,
        0.026,
        0.023,
        null,
        -side * a,
      )
    }
  }
}
function drawers(p) {
  for (let s of [-1, 1])
    for (let j = 0; j < 3; j++) {
      B(p, woodMat, s * 0.54, 0.185 + j * 0.293, 0.26, 1.048, 0.257, 0.03)
      B(p, metal, s * 0.54, 0.185 + j * 0.293, 0.289, 0.218, 0.088, 0.028)
      B(p, paper, s * 0.54, 0.185 + j * 0.293, 0.309, 0.163, 0.047, 0.01, 0xd7b886)
    }
}
function build(i, focus) {
  clearInterval(yearTimer)
  yearTimer = null
  historyBars = null
  $('year').oninput = null
  $('timeplay').onclick = null
  $('years').hidden = i !== 0 || !D.Y
  $('timeplay').textContent = '▷'
  $('timeplay').title = tr('Lecture / Pause', 'Play / Pause')
  if (sc) {
    dispose(sc)
    sc.clear()
  }
  $('marks').replaceChildren()
  markers = []
  targets = []
  hover = null
  motion = null
  handOff = null
  current = i
  samples = []
  resetInput()
  solids = []
  rnd = rng(981 + i)
  batches = new Map()
  sc = new T.Scene()
  sc.background = new T.Color(tints[i])
  sc.fog = new T.FogExp2(i === 5 ? 0x120c11 : 0x111623, i === 5 ? 0.079 : 0.035)
  box = new T.BoxGeometry()
  cyl = new T.CylinderGeometry(1, 1, 1, 48)
  ball = new T.SphereGeometry(1, 14, 10)
  woodMat = mat(i === 5 ? 0x7d777a : 0xa29387, wood())
  dark = mat(0x1d1816)
  metal = mat(0xb98a53)
  metal.metalness = 0.45
  metal.roughness = 0.34
  oldgold = mat(0x87623c)
  wall = mat(tints[i])
  back = mat(0xffffff)
  paper = mat(0xffffff)
  hotMat = mat(i === 5 ? 0xff6549 : 0xffdf96, null, false)
  sky = night(sc)
  leather = bindings(i === 5)
  shade = new T.LatheGeometry(
    [
      [0, -0.14],
      [0.105, -0.14],
      [0.14, -0.115],
      [0.162, -0.062],
      [0.163, 0.012],
      [0.144, 0.064],
      [0.099, 0.112],
      [0.087, 0.163],
      [0.101, 0.19],
      [0, 0.19],
    ].map(([r, h]) => new T.Vector2(r, h)),
    36,
  )
  opal = mat(
    0xffffff,
    tex(256, 256, (g, w, h) => {
      let tint = g.createLinearGradient(0, 0, 0, h)
      let tones =
        i === 5
          ? ['#982922', '#fb512a', '#ffd79a', '#e23722', '#921d12']
          : ['#b26f36', '#ffd99b', '#fff7db', '#ffdd98', '#af6436']
      tones.forEach((v, j) => tint.addColorStop(j / 4, v))
      g.fillStyle = tint
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#8c491515'
      for (let j = 0; j < w; j += 8) g.fillRect(j, 0, 3, h)
      grain(g, w, h, 11)
    }),
    false,
  )
  glow = new T.SpriteMaterial({
    map: tex(128, 128, (g) => {
      let a = g.createRadialGradient(64, 64, 5, 64, 64, 64)
      a.addColorStop(0, '#ffb25bcc')
      a.addColorStop(0.24, '#ff963451')
      a.addColorStop(1, '#ff800000')
      g.fillStyle = a
      g.fillRect(0, 0, 128, 128)
    }),
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    color: i === 5 ? 0xff3725 : 0xffe6c6,
  })
  ambient = new T.HemisphereLight(
    i === 1 ? 0xe1ffe7 : 0xd3ddff,
    0x806454,
    i === 5 ? 0.68 : i === 6 ? 1.12 : 1.36,
  )
  sc.add(ambient)
  let moon = new T.DirectionalLight(i === 1 ? 0xc1ffcf : 0xaccdff, i === 5 ? 0.34 : 1.06)
  moon.position.set(1, 6, -3)
  sc.add(moon)
  for (let j = 0; j < 4; j++) {
    let ang = ((j + 0.5) * pi) / 2,
      l = new T.PointLight(i === 5 ? 0xff4625 : 0xffbf78, i === 5 ? 6 : 8.5, 7, 1.8)
    l.position.set(4.95 * Math.sin(ang), 2.65, 4.95 * Math.cos(ang))
    sc.add(l)
  }
  torch = new T.SpotLight(0xffefcb, 0, 13, 0.44, 0.72, 1.3)
  sc.add(torch, torch.target)
  ao = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    map: tex(256, 256, (g) => {
      let a = g.createRadialGradient(128, 128, 26, 128, 128, 128)
      a.addColorStop(0, '#000000ff')
      a.addColorStop(0.59, '#000000d8')
      a.addColorStop(1, '#00000000')
      g.fillStyle = a
      g.fillRect(0, 0, 256, 256)
    }),
  })
  floorShadow(0, 0, i ? 4.65 : 5.7, i ? 4.65 : 5.7)
  let floor = mesh(sc, new T.PlaneGeometry(14, 14), floorMat(), 0, 0, 0)
  floor.rotation.x = -pi / 2
  for (let j = 0; j < 12; j++) {
    let ang = (j * 2 * pi) / 12,
      p = group(sc, -6.8 * Math.sin(ang), 0, -6.8 * Math.cos(ang), ang)
    let windowBay = j === 0 && [0, 1, 3].includes(i)
    if (!windowBay) B(p, wall, 0, 2.1, -0.28, 3.77, 4.2, 0.38)
    else {
      B(p, woodMat, 0, 0.48, 0, 3.7, 0.96, 0.25)
      B(p, metal, 0, 0.99, 0, 3.7, 0.06, 0.39)
    }
    B(p, woodMat, 0, 0.14, 0.08, 3.72, 0.28, 0.59)
    for (let k of [-1, 1]) {
      B(p, woodMat, 1.77 * k, 3.68, 0.17, 0.14, 7.36, 0.41)
      B(p, metal, 1.77 * k, 2.03, 0.389, 0.036, 3.92, 0.025)
      for (let y of [0.29, 3.25, 3.41, 4.64, 6.93]) B(p, oldgold, k * 1.77, y, 0.2, 0.24, 0.084, 0.51)
    }
    let id =
      j === 3 ? 3 : j === 2 ? 1 : j === 4 ? 4 : j === 6 ? 7 : j === 8 ? 6 : j === 10 ? 5 : j === 9 ? 2 : 0
    if ((i === 0 && id) || (i !== 0 && j === 6)) {
      portal(p, i ? 0 : id)
    } else if (windowBay) {
      telescope(p)
      tracery(p)
    } else {
      shelf(p, 6)
      let section = mesh(p, box, new T.MeshBasicMaterial({ visible: false }), 0, 1.75, 0.477)
      section.scale.set(3.21, 3.2, 0.02)
      target(section, 'catalog', i, tr('Parcourir ce rayon', 'Browse shelf'), 0, false)
    }
    if (i === 5 || i === 6 || i === 2) tracery(p)
    for (let y of [3.51, 3.62, 4.56, 7.06]) B(p, y === 3.62 ? metal : woodMat, 0, y, 0.19, 3.8, 0.112, 0.68)
    B(p, woodMat, 0, 3.5, 0.58, 3.4, 0.15, 1.06)
    B(p, metal, 0, 4.32, 1.01, 3.18, 0.06, 0.065)
    for (let k = -8; k <= 8; k++) B(p, oldgold, k * 0.19, 3.932, 1.01, 0.026, 0.78, 0.024)
    for (let k = -1; k <= 1; k++) {
      if (i === 5) B(p, dark, k * 1.101, 5.75, -0.1, 1.099, 2.64, 0.12)
      B(p, woodMat, k * 1.1 - 0.55, 5.75, 0.036, 0.088, 2.74, 0.22)
      B(p, oldgold, k * 1.1, 5.75, 0.06, 0.026, 2.74, 0.035)
      B(p, oldgold, k * 1.1, 5.49, 0.06, 1.1, 0.03, 0.044)
    }
    B(p, woodMat, 0, 8.2, 3.39, 0.17, 0.21, 7.26, null, 0, -0.331)
    B(p, metal, 0, 8.082, 3.39, 0.045, 0.06, 7.26, null, 0, -0.331)
    if (j % 3 === 1) lantern(p, 1.73, 2.32, 0.76)
    if (i === 1 || i === 6) {
      for (let side of [-1, 1]) {
        C(p, woodMat, side * 1.47, 0.36, 1.08, 0.23, 0.69)
        for (let k = 0; k < 14; k++) {
          let g = group(p, side * 1.47, 0.67, 1.08, rnd() * pi * 2)
          instance(
            g,
            ball,
            back,
            0.18,
            rnd() * 0.56 + 0.15,
            0,
            0.078,
            rnd() * 0.42 + 0.25,
            0.032,
            i === 1 ? 0x467043 : 0x504337,
            -rnd() * 1.35,
          )
        }
      }
    }
  }
  for (let y of [8.44, 8.8]) {
    let ring = mesh(sc, new T.TorusGeometry(y === 8.44 ? 2.54 : 1.54, 0.07, 8, 64), metal, 0, y, 0)
    ring.rotation.x = pi / 2
  }
  let list = forRoom(i)
  if (i === 7) {
    list = books.filter((b) => get('pin:' + b.id, false) || get('read:' + b.id, null))
    if (!list.length) list = forRoom(0)
  }
  if (focus) {
    let b = byId(focus)
    if (b) list = [b, ...list.filter((a) => a !== b)]
  }
  if (i === 0) hub()
  else {
    C(sc, woodMat, 0, 0.52, 0, 1.34, 0.92)
    C(sc, metal, 0, 0.93, 0, 1.48, 0.06)
    C(sc, woodMat, 0, 1, 0, 1.52, 0.1)
    let mat1 = mat(bookColors[i])
    let a = mesh(sc, new T.CylinderGeometry(1.43, 1.43, 0.04, 64), mat1, 0, 1.07, 0)
    target(a, i === 5 ? 'case' : i === 7 ? 'notes' : 'instrument', i, instruments[i], 0.12)
    for (let k = 0; k < 6; k++) {
      let u = group(sc, 0, 1.1, 0, (k * pi) / 3),
        v = list[k] || list[0]
      if (!v) continue
      B(u, paper, 0, 0.016, 0.84, 0.38, 0.032, 0.47, 0xe3cd9f)
      let card = mesh(
        u,
        new T.PlaneGeometry(0.356, 0.448),
        mat(
          0xffffff,
          tex(384, 480, (g) => {
            g.fillStyle = '#ffe9bb'
            g.fillRect(0, 0, 384, 480)
            g.strokeStyle = g.fillStyle = '#722416'
            g.lineWidth = 2
            g.strokeRect(16, 16, 352, 448)
            g.font = '36px Fell'
            g.textAlign = 'center'
            g.fillText(v.name, 192, 109, 324)
            ornament(g, 192, 247, 88, 8 + k)
            g.font = '23px Narrow'
            g.fillText(v.code, 192, 408)
          }),
        ),
        0,
        0.034,
        0.84,
      )
      card.rotation.x = -pi / 2
      target(card, 'detail', v.id, v.name, 0, false)
    }
    if (i === 3) orrery()
    if (i === 4)
      for (let k = -3; k <= 3; k++) {
        let u = group(sc, k * 0.22, 1.15, -0.6)
        C(u, metal, 0, 0.2, 0, 0.017, 0.41)
        E(u, back, 0, 0.43, 0, 0.1, 0.112, 0.1, k % 2 ? 0xa9d2c8 : 0x244755)
      }
    if (i === 2 || i === 7) {
      E(sc, back, 0, 1.64, 0, 0.46, 0.46, 0.46, 0x435655)
      let a = mesh(sc, new T.TorusGeometry(0.5, 0.015, 8, 64), metal, 0, 1.64, 0)
      a.rotation.y = 0.52
    }
    if (i === 6) specimen()
    if (i === 1) {
      C(sc, metal, 0, 1.25, 0, 0.32, 0.28)
      for (let k = 0; k < 38; k++) {
        let p = group(sc, 0, 1.33, 0, rnd() * 6.28)
        instance(p, ball, back, 0.18, rnd() * 0.8, 0, 0.106, 0.47, 0.026, 0x457743, -rnd() * 1.25)
      }
    }
    if (i === 5) {
      for (let y of [2.83, 2.88]) C(sc, metal, 0, y, 0, 0.55, 0.04)
      C(sc, dark, 0, 6, 0, 0.025, 6.12)
      C(sc, hotMat, 0, 2.806, 0, 0.49, 0.038)
      halo(sc, 0, 2.7, 0, 1.9)
    }
    if (i === 7) {
      lantern(sc, -0.78, 1.66, 0)
      C(sc, metal, -0.78, 1.25, 0, 0.024, 0.4)
    }
  }
  // Feature lecterns. Movable volumes are separate from the instanced spines.
  for (let k of [-1, 1]) {
    let a = group(sc, k * 2.35, 0, 1.42, -k * 0.46)
    solids.push([a.position.x, a.position.z, 0.68])
    floorShadow(a.position.x, a.position.z, 2.27, 1.62)
    plaqueCase(a, 0, 0.311)
    for (let x of [-0.51, 0.51]) {
      C(a, woodMat, x, 0.57, 0.265, 0.06, 1.1)
      for (let y of [0.09, 0.19, 1, 1.09]) C(a, metal, x, y, 0.265, 0.069, 0.038)
    }
    B(a, woodMat, 0, 0.59, 0, 0.98, 1.18, 0.58)
    B(a, metal, 0, 1.14, 0, 1.21, 0.04, 0.68)
    B(a, woodMat, 0, 1.21, 0, 1.29, 0.1, 0.8)
    B(a, woodMat, 0, 1.39, -0.21, 1.07, 0.27, 0.14)

    let b = list[k === -1 ? 0 : 1] || list[0]
    if (b) {
      let v = volume(a, -k * 0.09, 1.574, 0.045, b, 1.44, true)
      v.rotation.x = -0.44
    }
  }
  for (let j of [0, 5, 1, 4, 2, 3]) {
    let p = group(sc, 0, 0, 0, pi / 6 + (j * pi) / 3),
      u = group(p, 0, 0, -5.24)
    let column = [0, 2, 4, 5, 3, 1][j],
      rows = list.length > 62 ? 4 : 2,
      slots = rows * 5
    if ((!i && j === 4) || column * slots + 2 >= list.length) continue
    drawers(u)
    B(u, woodMat, 0, 0.48, 0, 2.32, 0.96, 0.49)
    B(u, metal, 0, 0.91, 0.27, 2.32, 0.035, 0.06)
    B(u, woodMat, 0, 1.45, -0.18, 2.26, 1.08, 0.19)
    for (let y of [1, 1.5, 2]) B(u, woodMat, 0, y, 0.03, 2.34, 0.046, 0.53)
    if (rows > 2) {
      B(u, woodMat, 0, 2.52, -0.18, 2.26, 1.08, 0.19)
      for (let y of [2.5, 3]) B(u, woodMat, 0, y, 0.03, 2.34, 0.046, 0.53)
    }
    let names = list.slice(2 + slots * column, 2 + slots * (column + 1))
    if (names.length <= 5) {
      for (let k = 0; k < 15; k++) {
        spine(u, (k - 7) * 0.14, 1.525, 0.074, 0.132, 0.335 + rnd() * 0.082, k)
      }
    }
    for (let [k, b] of names.entries())
      volume(u, ((k % 5) - 2) * 0.423, 1.26 + Math.floor(k / 5) * 0.505, 0.155, b, 0.96)
    let tip = plaque(u, 0, rows === 2 ? 2.206 : 3.206, 0, rooms[i])
    target(tip, 'catalog', i, tr('Voir le rayon', 'View shelf'), 0, false)
    solids.push([u.getWorldPosition(V()).x, u.getWorldPosition(V()).z, 1.21])
  }
  flush()
  cam.position.set(0, 1.71, view.width / view.height < 0.95 ? 5.06 : 4.48)
  yaw = view.width / view.height < 0.83 ? 0.475 : 0
  pitch = -0.156
  if (i === 5) torch.intensity = 17
  $('place').textContent = rooms[i]
  $('torch').classList.toggle('active', !!torch.intensity)
  $('room').textContent = i ? tr('↖ Rotonde', '↖ Rotunda') : tr('◇  Toutes les salles', '◇  All rooms')
  $('room').onclick = () => fn(i ? 'room' : 'rooms', 0)
  set('room', i)
  resize()
  wake()
}
function allowed(x, z) {
  return (
    Math.hypot(x, z) < 6.01 &&
    Math.hypot(x, z) > (current ? 1.77 : 2.27) &&
    !solids.some(([a, b, r]) => Math.hypot(x - a, z - b) < r)
  )
}
function shift(dx, dz) {
  let p = cam.position
  if (allowed(p.x + dx, p.z + dz)) {
    p.x += dx
    p.z += dz
  } else if (allowed(p.x + dx, p.z)) p.x += dx
  else if (allowed(p.x, p.z + dz)) p.z += dz
}
// The reader replaces only the selected object. Keep its exact screen-space pose
// so the closed book can travel to the hands and back without changing rooms.
export function pickup() {
  if (!handOff) return null
  let center = handOff.getWorldPosition(V()).applyMatrix4(cam.matrixWorldInverse)
  let rotation = cam.quaternion.clone().invert().multiply(handOff.getWorldQuaternion(new T.Quaternion()))
  let height = handOff.getWorldScale(V()).y / (-2 * center.z * Math.tan((cam.fov * pi) / 360))
  return { center: center.applyMatrix4(cam.projectionMatrix), height, rotation }
}
function activate(o) {
  if (handOff || !enabled) return
  let [k, v] = o.userData.action
  if (k === 'book' && o.userData.volume) {
    handOff = o
    o.visible = false
    render()
  }
  fn(k, v)
}
function hit(x, y) {
  ray.setFromCamera({ x: (x / view.width) * 2 - 1, y: 1 - (y / view.height) * 2 }, cam)
  let hits = ray.intersectObjects(targets, false)
  return hits.find((h) => h.object.visible)?.object
}
function resize() {
  if (!r || !cam) return
  cam.aspect = view.width / view.height
  cam.fov = cam.aspect < 1 ? 79 : 62
  cam.updateProjectionMatrix()
  r.setSize(view.width, view.height, false)
  if (!enabled) render()
  wake()
}
export function performanceMode() {
  showPerf = !showPerf
  document.body.classList.toggle('metrics', showPerf)
  set('perf', showPerf)
  $('place').textContent = rooms[current]
  wake()
}
function render() {
  sky.position.copy(cam.position)
  cam.rotation.set(pitch, yaw, 0, 'YXZ')
  cam.updateMatrixWorld()
  torch.position.copy(cam.position)
  torch.target.position.copy(cam.localToWorld(V(...(torch.aim || [0, 0, -1]))))
  r.render(sc, cam)
  let used = []
  for (let [o, b, dy] of markers) {
    let v = o.getWorldPosition(V())
    v.y += dy
    let reach = v.distanceTo(cam.position)
    v.project(cam)
    let x = ((v.x + 1) * view.width) / 2,
      y = ((1 - v.y) * view.height) / 2
    b.hidden =
      v.z > 1 ||
      v.z < 0 ||
      reach > 7 ||
      y < 110 ||
      y > view.height - 85 ||
      x < 56 ||
      x > view.width - 56 ||
      used.some(([u, v]) => Math.abs(u - x) < 159 && Math.abs(v - y) < 45) ||
      !!handOff
    if (!b.hidden) {
      used.push([x, y])
      b.style.left = x + 'px'
      b.style.top = y + 'px'
    }
  }
  if (showPerf)
    $('place').textContent =
      rooms[current] +
      ' · ' +
      r.info.render.calls +
      ' draws · ' +
      r.info.render.triangles +
      ' tris · ' +
      (samples.length ? Math.round((1000 * samples.length) / samples.reduce((a, b) => a + b, 0)) : '–') +
      ' fps'
  if (locked() && enabled) hover = hit(view.width / 2, view.height / 2)
  document.body.classList.toggle('aim', !!hover)
  let info = hover?.userData.action?.[2]
  let hint = info
    ? '↗  ' + info
    : current === 5
      ? tr('Ouvrir l’enquête', 'Open case')
      : tr('Explorer les rayons', 'Browse the shelves')
  if ($('hint').textContent !== hint) $('hint').textContent = hint
  $('world').style.cursor = locked() ? 'none' : down ? 'grabbing' : 'crosshair'
}
function tick(t) {
  raf = 0
  if (!enabled || !r) return
  let dt = clamp((t - last) / 1000, 0, 0.05)
  if (t > last && t - last < 180 && (keys.size || motion || walk[0] || walk[1] || locked())) {
    samples.push(t - last)
    if (samples.length > 60) samples.shift()
    if (samples.length === 60 && samples.reduce((a, b) => a + b, 0) > 1250 && r.getPixelRatio() > 0.81) {
      r.setPixelRatio(Math.max(0.8, r.getPixelRatio() * 0.81))
      samples = []
    }
  }
  last = t
  let has = (...k) => +k.some((c) => keys.has(c)),
    x = has('d') - has('a', 'q') + walk[0],
    z = has('w', 'z', 'arrowup') - has('s', 'arrowdown') - walk[1],
    da = has('arrowleft') - has('arrowright')
  let oldX = cam.position.x,
    oldZ = cam.position.z
  if (x || z || da) cancelTravel()
  yaw += da * dt * 1.65
  let v = 2.45 / Math.max(1, Math.hypot(x, z))
  let response = 1 - Math.exp(-dt * (x || z ? 13 : 28))
  vx = mix(vx, (Math.cos(yaw) * x - Math.sin(yaw) * z) * v, response)
  vz = mix(vz, (-Math.sin(yaw) * x - Math.cos(yaw) * z) * v, response)
  if (Math.hypot(vx, vz) < 0.015) vx = vz = 0
  if (vx || vz) shift(vx * dt, vz * dt)
  if (motion) {
    let u = smooth((t - motion.time) / motion.d)
    cam.position.lerpVectors(motion.from, motion.to, u)
    if (!motion.manualLook) {
      yaw = mix(motion.a, motion.b, u)
      pitch = mix(motion.c, motion.e, u)
    }
    if (u === 1) motion = null
  }
  let distance = Math.hypot(cam.position.x - oldX, cam.position.z - oldZ)
  if (distance > 0 && distance < 0.42) {
    stride += distance
    if (stride >= 0.83) {
      stride %= 0.83
      sound('step')
    }
  }
  render()
  if (x || z || da || motion || vx || vz) wake()
}
function wake() {
  if (!raf && enabled && r) raf = requestAnimationFrame(tick)
}
function glide(to, a, c, d = 750) {
  vx = vz = 0
  motion = {
    time: performance.now(),
    from: cam.position.clone(),
    to,
    a: yaw,
    b: yaw + Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)),
    c: pitch,
    e: c,
    d: reduce.matches ? 1 : d,
  }
  hover = null
  wake()
}
function clickRoom(x, y, touch = false) {
  let o = hit(x, y)
  if (o) {
    activate(o)
    return
  }
  if (touch) $('world').dispatchEvent(new Event('roomtap'))
  let p = ray.ray.intersectPlane(new T.Plane(V(0, 1, 0), 0), V())
  if (p) {
    let start = cam.position.clone()
    p.y = start.y
    let goal = start.clone()
    for (let n = 1; n <= 64; n++) {
      let v = start.clone().lerp(p, n / 64)
      if (!allowed(v.x, v.z)) break
      goal.copy(v)
    }
    if (goal.distanceTo(start) > 0.05) {
      glide(goal, yaw, pitch)
      return
    }
  }
}
let vx = 0,
  vz = 0,
  pending = null,
  freeLook = false,
  resumeLook = false,
  guideLook

// A browser may report its cursor warp as one large reverse mouse sample.
// Discard that sample only when it undoes a sustained run almost exactly.
export function relativeAxis() {
  let run = 0,
    count = 0,
    previous = 0,
    lastTime = 0
  return (delta, time) => {
    if (!delta) return 0
    if (time - lastTime > 250) run = count = 0
    lastTime = time
    if (delta * run < 0) {
      const warp =
        count >= 3 &&
        Math.abs(delta) > Math.max(140, 3 * Math.abs(previous)) &&
        Math.abs(run + delta) < Math.abs(delta) * 0.18
      run = count = 0
      if (warp) return 0
    }
    run += delta
    count++
    previous = delta
    return delta
  }
}
let mouseX = relativeAxis(),
  mouseY = relativeAxis()
function refused(request) {
  if (pending !== request || !enabled) return
  freeLook = true
  updateCapture()
  guideLook(
    tr(
      'Glisse avec le clic gauche pour tourner. Relâche pour replacer la souris.',
      'Drag with the left button to look around. Release to reposition the mouse.',
    ),
    4400,
  )
}
function capture(raw = true) {
  if (pending || locked() || !enabled) return
  const request = (pending = { legacy: false })
  document.activeElement?.blur()
  function failed(error) {
    if (pending !== request) return
    if (raw && (error?.name === 'NotSupportedError' || error instanceof TypeError)) {
      pending = null
      capture(false)
    } else refused(request)
  }
  try {
    const canvas = $('world')
    const result = raw ? canvas.requestPointerLock({ unadjustedMovement: true }) : canvas.requestPointerLock()
    // Modern browsers send both a rejection and pointerlockerror. Only the
    // rejection belongs unambiguously to this request during a retry.
    if (result) result.catch(failed)
    else request.legacy = true
  } catch (error) {
    failed(error)
  }
}
const locked = () => freeLook || document.pointerLockElement === $('world')
function updateCapture() {
  pending = null
  mouseX = relativeAxis()
  mouseY = relativeAxis()
  if (!locked()) resetInput()
  torch.aim = null
  hover = null
  document.body.classList.toggle('exploring', locked())
  document.body.classList.toggle('drag-look', freeLook)
  $('ui').inert = locked() || !$('reader').hidden || !$('map').hidden || !$('atlas').hidden
  wake()
}
function clearStick() {
  stick = null
  walk = [0, 0]
  $('stick').hidden = true
}
function cancelTravel() {
  // A cancelled stairs animation must leave us at eye level.
  if (motion && motion.from.y !== motion.to.y) cam.position.y = motion.to.y
  motion = null
}
function resetInput() {
  keys.clear()
  down = null
  clearStick()
  cancelTravel()
  vx = vz = 0
  last = performance.now()
}
function release() {
  resetInput()
  pending = null
  if (freeLook) {
    freeLook = false
    guideLook('')
    updateCapture()
  } else if (locked()) document.exitPointerLock()
}
export function pause(flag) {
  if (flag && enabled && locked()) resumeLook = true
  if (flag && yearTimer) $('timeplay').click()
  enabled = !flag
  if (flag) release()
  if (enabled) {
    if (handOff) handOff.visible = true
    handOff = hover = null
    if (resumeLook)
      requestAnimationFrame(() => {
        if (!enabled || !resumeLook || document.hidden) return
        resumeLook = false
        capture()
      })
    wake()
  }
}
export function travel(i, b, guide = false) {
  if (!r) return fn('catalog', i)
  let el = $('veil')
  el.style.opacity = 1
  pause(true)
  setTimeout(
    () => {
      build(i, b)
      pause(false)
      el.style.opacity = 0
      if (i === 5 && !b && !reduce.matches) {
        let goal = cam.position.clone()
        cam.position.y = 3.82
        pitch = -0.48
        glide(goal, yaw, -0.156, 1350)
      }
      if (b) {
        let goal = V(-1.59, 1.63, 2.77)
        if (guide) glide(goal, 0.48, -0.056, 1120)
        else glide(goal, 0.48, -0.056, 1)
      }
    },
    reduce.matches ? 0 : 280,
  )
}
export function world(callback, notify) {
  guideLook = notify
  fn = callback
  let c = $('world')
  r = new T.WebGLRenderer({ canvas: c, antialias: true, powerPreference: 'high-performance' })
  r.setPixelRatio(Math.min(matchMedia('(pointer: coarse)').matches ? 1.25 : 1.55, devicePixelRatio))
  cam = new T.PerspectiveCamera(62, 1, 0.045, 255)
  document.body.classList.toggle('metrics', showPerf)
  build(get('room', 0))
  render()
  addEventListener('resize', () => {
    if (stick || down) resetInput()
    resize()
  })
  $('torch').onclick = () => {
    torch.intensity = torch.intensity ? 0 : 21
    $('torch').classList.toggle('active', !!torch.intensity)
    wake()
  }
  $('hint').onclick = () => (hover ? activate(hover) : fn(current === 5 ? 'case' : 'catalog', current))
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === c && (!enabled || !pending)) return document.exitPointerLock()
    updateCapture()
  })
  // Without pointer lock, only a held drag turns the view. The return
  // trip across a finite window must leave the camera where it was.
  c.onpointerleave = () => {
    if (freeLook) release()
  }
  document.addEventListener('mouseleave', () => {
    if (!locked()) resetInput()
  })
  addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && locked()) {
        e.stopImmediatePropagation()
        release()
      }
    },
    true,
  )
  document.addEventListener('pointerlockerror', () => {
    if (pending?.legacy) refused(pending)
  })
  document.addEventListener('mousemove', (e) => {
    if (!enabled || document.pointerLockElement !== c) return
    const dx = mouseX(e.movementX, e.timeStamp)
    const dy = mouseY(e.movementY, e.timeStamp)
    if (!dx && !dy) return
    if (motion) motion.manualLook = true
    yaw -= dx * 0.00225
    pitch = clamp(pitch - dy * 0.00225, -1.34, 1.46)
    wake()
  })
  c.oncontextmenu = (e) => e.preventDefault()
  c.onmousedown = (e) => {
    if (e.button !== 0) {
      e.preventDefault()
      resetInput()
    }
  }
  c.onpointerdown = (e) => {
    const point = view.point(e)
    if (!enabled || handOff || e.button !== 0) return
    if (locked() && (!freeLook || e.shiftKey)) {
      cancelTravel()
      if (e.shiftKey) clickRoom(view.width / 2, view.height / 2)
      else {
        let o = hit(view.width / 2, view.height / 2)
        if (o) activate(o)
      }
      return
    }
    if (e.pointerType === 'mouse' && !e.shiftKey && !freeLook) {
      capture()
      return
    }
    // One pointer per thumb. Lifting the view finger must not stop walking.
    const move = e.pointerType === 'touch' && point.x < view.width * 0.37 && point.y > view.height * 0.49
    if (move ? stick : down) return
    cancelTravel()
    c.setPointerCapture(e.pointerId)
    let start = { id: e.pointerId, x: point.x, y: point.y, a: yaw, b: pitch }
    if (move) stick = start
    else down = start
    if (stick && down) stick.moved = down.moved = true
  }
  c.onpointermove = (e) => {
    const point = view.point(e)
    if (!enabled || handOff || document.pointerLockElement === c) return
    if (freeLook && !down) return
    let start = stick?.id === e.pointerId ? stick : down?.id === e.pointerId ? down : null
    if (torch.intensity && (!stick || start !== stick)) {
      let v = V((point.x / view.width) * 2 - 1, 1 - (point.y / view.height) * 2, 0.4).unproject(cam)
      torch.aim = cam.worldToLocal(v).toArray()
    }
    if (start) {
      let dx = point.x - start.x,
        dy = point.y - start.y
      start.moved ||= Math.hypot(dx, dy) > 6
      if (!start.moved) return
      if (start === stick) {
        walk = [clamp(dx / 52, -1, 1), clamp(dy / 52, -1, 1)]
        let s = $('stick')
        s.hidden = false
        s.style.left = start.x + 'px'
        s.style.top = start.y + 'px'
        s.style.setProperty('--x', 46 + walk[0] * 32 + 'px')
        s.style.setProperty('--y', 46 + walk[1] * 32 + 'px')
      } else {
        yaw = start.a - dx * 0.005
        pitch = clamp(start.b - dy * 0.004, -1.34, 1.46)
      }
      hover = null
    } else if (e.pointerType === 'mouse') hover = hit(point.x, point.y)
    else return
    wake()
  }
  c.onpointerup = (e) => {
    const point = view.point(e)
    let move = stick?.id === e.pointerId
    let start = move ? stick : down
    if (!start || start.id !== e.pointerId) return
    if (move) clearStick()
    else down = null
    if (!start.moved && e.button === 0 && enabled) {
      if (freeLook) {
        const target = hit(view.width / 2, view.height / 2)
        if (target) activate(target)
      } else if (!locked()) clickRoom(point.x, point.y, e.isTrusted && e.pointerType === 'touch')
    }
    wake()
  }
  c.onpointercancel = c.onlostpointercapture = (e) => {
    if (down?.id === e.pointerId || stick?.id === e.pointerId) resetInput()
  }
  c.onwheel = (e) => {
    if (enabled && !handOff && !e.ctrlKey) {
      cancelTravel()
      let d = clamp(e.deltaY * 0.008, -2.7, 2.7)
      vx = Math.sin(yaw) * d * 4
      vz = Math.cos(yaw) * d * 4
      wake()
    }
  }
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || !enabled || handOff || e.ctrlKey || e.metaKey || e.altKey) return
    let k = e.key.toLowerCase()
    if (k === 'e') {
      if (e.repeat) return
      let o = hit(view.width / 2, view.height / 2)
      if (o) activate(o)
      else fn('catalog', current)
      return
    }
    if (!['a', 'q', 's', 'w', 'z', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) return
    if (e.repeat && !keys.has(k)) return
    e.preventDefault()
    if (!raf) last = performance.now()
    keys.add(k)
    wake()
  })
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
  function unfocus() {
    resumeLook = false
    release()
  }
  addEventListener('blur', unfocus)
  screen.orientation?.addEventListener('change', resetInput)
  addEventListener('pagehide', unfocus)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) unfocus()
  })
}
export const roomId = () => current
