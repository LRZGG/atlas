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
  walk = [0, 0],
  hover = null,
  last = 0,
  guide = null,
  handOff = null,
  enabled = true,
  sky
let batches,
  materials,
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
  decor,
  hotMat,
  table,
  ambient,
  clock = 0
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
function textureSky() {
  return tex(1024, 1024, (g, w, h) => {
    let a = g.createLinearGradient(0, 0, 0, h)
    a.addColorStop(0, '#040817')
    a.addColorStop(0.52, current === 1 ? '#406e69' : '#183968')
    a.addColorStop(1, '#6992ad')
    g.fillStyle = a
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = 'rgba(233,246,255,' + rnd() + ')'
      let s = rnd() ** 6 * 3 + 1
      g.fillRect(rnd() * w, rnd() * h, s, s)
    }
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#354b6b', '#223654', '#14233a', '#091323'][i]
      g.beginPath()
      g.moveTo(0, h)
      for (let x = 0; x <= w; x += 4)
        g.lineTo(
          x,
          680 + i * 75 + Math.cos(x * 0.015 + i * 2) * 65 + Math.cos(x * 0.053 + i) * 16 + rnd() * 17,
        )
      g.lineTo(w, h)
      g.fill()
    }
  })
}
function halo(p, x, y, z, size) {
  let s = new T.Sprite(glow)
  s.position.set(x, y, z)
  s.scale.setScalar(size)
  p.add(s)
}
function lantern(p, x, y, z) {
  C(p, metal, x, y - 0.275, z, 0.125, 0.095)
  C(p, metal, x, y + 0.237, z, 0.126, 0.055)
  E(p, hotMat, x, y, z, 0.104, 0.225, 0.104)
  E(p, metal, x, y + 0.32, z, 0.05, 0.083, 0.05)
  halo(p, x, y, z, 1.9)
}
function shelf(p, seed, n = 5) {
  let colors =
    current === 5
      ? [0x825c40, 0x9b7852, 0x572723, 0x574336]
      : [0x283343, 0x5c2c22, 0x37221c, 0x253a35, 0x1e2630, 0x785034, 0x5f2320, 0x322338]
  B(p, dark, 0, n * 0.252 + 0.36, 0, 3.38, n * 0.51 + 0.1, 0.17)
  for (let k = 0; k <= n; k++) {
    let y = 0.33 + 0.51 * k
    B(p, woodMat, 0, y, 0.19, 3.35, 0.082, 0.54)
    B(p, oldgold, 0, y + 0.021, 0.468, 3.34, 0.009, 0.012)
    if (k === n) continue
    let x = -1.52
    while (x < 1.46) {
      let w = 0.077 + rnd() * 0.068,
        h = 0.305 + rnd() * 0.115,
        z = 0.28 + rnd() * 0.037
      if (current === 5) w = 0.17
      let color = colors[Math.floor(rnd() * colors.length)]
      B(p, back, x + w / 2, y + 0.04 + h / 2, z, w - 0.003, h, 0.266, color)
      for (let t of [0.18, 0.8, 0.86])
        B(
          p,
          paper,
          x + w / 2,
          y + 0.04 + h * t,
          z + 0.135,
          w * 0.82,
          t === 0.8 ? 0.017 : 0.006,
          0.005,
          current === 5 ? 0xb9975d : 0xc39c5d,
        )
      if (rnd() > 0.46)
        B(
          p,
          paper,
          x + w / 2,
          y + 0.04 + h * 0.53,
          z + 0.135,
          w * 0.55,
          current === 5 ? 0.18 : 0.053,
          0.005,
          0xb99762,
        )
      x += w + 0.003
    }
  }
  for (let x of [-1.625, 0, 1.625]) {
    B(p, woodMat, x, 0.36 + n * 0.255, 0.31, 0.095, n * 0.51 + 0.13, 0.45)
    B(p, metal, x, 0.36 + n * 0.255, 0.54, 0.016, n * 0.51, 0.014)
  }
}
function volume(p, x, y, z, b, scale = 1, show = false) {
  let m = mat(
    0xffffff,
    tex(384, 540, (g, w, h) => {
      g.fillStyle = b.color
      g.fillRect(0, 0, w, h)
      g.lineWidth = 3
      g.strokeStyle = g.fillStyle = '#efcb83'
      g.strokeRect(16, 16, w - 32, h - 32)
      g.strokeRect(23, 23, w - 46, h - 46)
      ornament(g, w / 2, 179, 93)
      g.font = '37px Fell'
      g.textAlign = 'center'
      g.fillText(b.name, 192, 365, 320)
      g.font = '20px Narrow'
      g.fillText(b.code, 192, 456)
      let old = get('read:' + b.id, null)
      if (old && old.version !== b.version) {
        g.fillStyle = '#bd3324'
        g.fillRect(298, 0, 34, 143)
      }
      grain(g, w, h, 34)
    }),
  )
  // The front and paper edges share one draw call.
  let geo = new T.BoxGeometry(),
    uv = geo.attributes.uv
  let g = m.map.image.getContext('2d')
  for (let n = 0; n < 12; n++) {
    g.fillStyle = n % 2 ? '#f9dfae' : '#c49a67'
    g.fillRect(372 + n, 0, 1, 540)
  }
  for (let j = 0; j < uv.count; j++) {
    if (j >= 16 && j < 20) uv.setX(j, uv.getX(j) * 0.966)
    else if (j < 4 || (j >= 8 && j < 16))
      uv.setXY(j, 0.971 + 0.026 * (j < 4 ? uv.getX(j) : uv.getY(j)), uv.getY(j))
    else uv.setXY(j, 0.008, 0.402)
  }
  let a = mesh(p, geo, m, x, y, z)
  a.scale.set(0.32 * scale, 0.45 * scale, 0.078 * scale)
  a.rotation.x = -0.14
  return target(a, 'book', b.id, b.name, 0.28 * scale, show)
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
function chart() {
  return tex(1280, 1280, (g, w, h) => {
    let a = g.createRadialGradient(640, 640, 45, 640, 640, 635)
    a.addColorStop(0, '#030916')
    a.addColorStop(0.72, '#162331')
    a.addColorStop(1, '#0c1415')
    g.fillStyle = a
    g.fillRect(0, 0, w, h)
    g.translate(640, 640)
    g.strokeStyle = '#d5b178'
    g.lineWidth = 2
    ornament(g, 0, 0, 112, 12)
    for (let j = 0; j < 360; j++) {
      g.rotate(pi / 180)
      g.fillStyle = '#d7aa69'
      g.fillRect(-1, 591, 2, j % 10 ? 12 : 37)
    }
    let A = D.T
    for (let i = 0; i < A.length; i += 5) {
      let x = A[i] * 474,
        y = A[i + 1] * 474
      g.fillStyle = '#f8db96'
      let s = clamp(Math.log(A[i + 2] + 1) * 0.31, 1, 5)
      g.fillRect(x, y, s, s)
    }
    for (let q of D.Q) {
      g.fillStyle = q.adv ? '#99d6d3' : '#ec5540'
      g.beginPath()
      g.arc(q.x * 474, q.y * 474, 6, 0, pi * 2)
      g.fill()
    }
    g.font = '42px Fell'
    g.textAlign = 'center'
    g.fillStyle = '#f6d69d'
    g.fillText('T E R R A    I N C O G N I T A', 0, 181)
  })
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
  for (let i = 0; i < D.T.length; i += 5) {
    let x = D.T[i] * 1.441,
      z = D.T[i + 1] * 1.441
    if (x * x + z * z > 3.1) continue
    let t =
      y === 2026 ? D.T[i + 2] : Math.pow(2, (D.Y.a.charCodeAt((i / 5) * D.Y.n + y - D.Y.y0) - 48) * 0.5) - 1
    let h = t > 0 ? Math.min(0.29, 0.003 + t / (y === 2026 ? 9100000 : 720000)) : 0
    m.compose(v.set(x, 0.979 + h / 2, z), identity, s.set(0.007, h, 0.007))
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
  let a = mesh(
    sc,
    new T.CylinderGeometry(1.945, 1.945, 0.042, 96),
    mat(0xffffff, chart(), false),
    0,
    0.957,
    0,
  )
  target(a, 'map', 0, tr('Atlas de la recherche', 'Research atlas'), 0.04)
  let g = new T.ConeGeometry(1, 1, 6),
    m = mat(0xe0b478, null, false)
  historyBars = new T.InstancedMesh(g, m, D.T.length / 5)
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
  for (let q of D.Q.filter((q) => q.k)) {
    E(sc, decor, q.x * 1.441, 1.064, q.y * 1.441, 0.034, 0.034, 0.034)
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
  guide = null
  solids = []
  rnd = rng(981 + i)
  batches = new Map()
  sc = new T.Scene()
  sc.background = new T.Color(tints[i])
  sc.fog = new T.FogExp2(i === 5 ? 0x120c11 : 0x111623, i === 5 ? 0.079 : 0.035)
  box = new T.BoxGeometry()
  cyl = new T.CylinderGeometry(1, 1, 1, 48)
  ball = new T.SphereGeometry(1, 14, 10)
  woodMat = mat(i === 5 ? 0x7d777a : 0xc9a481, wood())
  dark = mat(0x1d1816)
  metal = mat(0xd0994e)
  metal.metalness = 0.45
  metal.roughness = 0.34
  oldgold = mat(0xa37036)
  wall = mat(tints[i])
  back = mat(0xffffff)
  paper = mat(0xffffff)
  hotMat = mat(i === 5 ? 0xff6549 : 0xffdf96, null, false)
  decor = mat(0xff5634, null, false)
  sky = mat(0xffffff, textureSky(), false)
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
    i === 1 ? 0xe1ffe7 : 0xffe0c1,
    0x806454,
    i === 5 ? 0.68 : i === 6 ? 1.12 : 1.75,
  )
  sc.add(ambient)
  let moon = new T.DirectionalLight(i === 1 ? 0xc1ffcf : 0xaccdff, i === 5 ? 0.34 : 1.06)
  moon.position.set(1, 6, -3)
  sc.add(moon)
  for (let j = 0; j < 4; j++) {
    let ang = ((j + 0.5) * pi) / 2,
      l = new T.PointLight(i === 5 ? 0xff4625 : 0xffad5c, i === 5 ? 7 : 13, 7, 1.8)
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
  let dome = mesh(sc, new T.SphereGeometry(8.35, 48, 20, 0, 2 * pi, 0, pi / 2), sky, 0, 3.8, 0)
  sky.side = T.DoubleSide
  for (let j = 0; j < 12; j++) {
    let ang = (j * 2 * pi) / 12,
      p = group(sc, -6.8 * Math.sin(ang), 0, -6.8 * Math.cos(ang), ang)
    B(p, wall, 0, 2.1, -0.28, 3.77, 4.2, 0.38)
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
    } else if (j === 0 && [0, 1, 3].includes(i)) {
      B(p, sky, 0, 2, 0.009, 3.46, 3.96, 0.14)
      telescope(p)
      tracery(p)
    } else {
      shelf(p, j, 6)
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
      B(p, i === 5 ? dark : sky, k * 1.101, 5.75, -0.1, 1.099, 2.64, 0.12)
      B(p, woodMat, k * 1.1 - 0.55, 5.75, 0.036, 0.088, 2.74, 0.22)
      B(p, oldgold, k * 1.1, 5.75, 0.06, 0.026, 2.74, 0.035)
      B(p, oldgold, k * 1.1, 5.49, 0.06, 1.1, 0.03, 0.044)
    }
    B(p, woodMat, 0, 8.2, 3.39, 0.17, 0.21, 7.26, null, 0, -0.331)
    B(p, metal, 0, 8.082, 3.39, 0.045, 0.06, 7.26, null, 0, -0.331)
    lantern(p, 1.65, 2.21, 0.64)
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
    lantern(a, k * 0.499, 1.57, -0.15)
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
        B(u, back, (k - 7) * 0.14, 1.74, 0, 0.132, 0.408, 0.18, k % 2 ? 0x362925 : 0x171f2d)
        B(u, paper, (k - 7) * 0.14, 1.74, 0.095, 0.093, 0.104, 0.01, 0xdaaa69)
      }
    }
    for (let [k, b] of names.entries())
      volume(u, ((k % 5) - 2) * 0.423, 1.26 + Math.floor(k / 5) * 0.505, 0.155, b, 0.96)
    let tip = plaque(u, 0, rows === 2 ? 2.206 : 3.206, 0, rooms[i])
    target(tip, 'catalog', i, tr('Voir le rayon', 'View shelf'), 0, false)
    solids.push([u.getWorldPosition(V()).x, u.getWorldPosition(V()).z, 1.21])
  }
  flush()
  cam.position.set(0, 1.71, innerWidth / innerHeight < 0.95 ? 5.06 : 4.48)
  yaw = innerWidth / innerHeight < 0.83 ? 0.475 : 0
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
function activate(o) {
  if (handOff || !enabled) return
  let [k, v] = o.userData.action
  if (k === 'book' && !reduce.matches) {
    keys.clear()
    motion = null
    walk = [0, 0]
    let obj = o.clone()
    o.updateWorldMatrix(true, false)
    o.matrixWorld.decompose(obj.position, obj.quaternion, obj.scale)
    o.visible = false
    sc.add(obj)
    let p = obj.position.clone(),
      q = obj.quaternion.clone(),
      goal = cam.localToWorld(V(0, -0.015, -0.85)),
      s = obj.scale.clone()
    handOff = { obj, o, p, q, s, goal, time: performance.now(), id: v }
    wake()
  } else fn(k, v)
}
function hit(x, y) {
  ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, cam)
  let hits = ray.intersectObjects(targets, false)
  return hits.find((h) => h.object.visible)?.object
}
function resize() {
  if (!r || !cam) return
  cam.aspect = innerWidth / innerHeight
  cam.fov = cam.aspect < 1 ? 79 : 62
  cam.updateProjectionMatrix()
  r.setSize(innerWidth, innerHeight, false)
  wake()
}
export function performanceMode() {
  showPerf = !showPerf
  set('perf', showPerf)
  $('place').textContent = rooms[current]
  wake()
}
function render() {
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
    let x = ((v.x + 1) * innerWidth) / 2,
      y = ((1 - v.y) * innerHeight) / 2
    b.hidden =
      v.z > 1 ||
      v.z < 0 ||
      reach > 7 ||
      y < 110 ||
      y > innerHeight - 85 ||
      x < 56 ||
      x > innerWidth - 56 ||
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
  let info = hover?.userData.action?.[2]
  $('hint').textContent = info
    ? '↗  ' + info
    : current === 5
      ? tr('Ouvrir l’enquête', 'Open case')
      : tr('Explorer les rayons', 'Browse the shelves')
  $('world').style.cursor = hover ? 'pointer' : down ? 'grabbing' : 'grab'
}
function tick(t) {
  raf = 0
  if (!enabled || !r) return
  let dt = Math.min(0.05, (t - last) / 1000)
  if (t > last && t - last < 180 && (keys.size || motion || walk[0] || walk[1])) {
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
  if (x || z || da) {
    motion = null
    yaw += da * dt * 1.65
    let speed = (dt * 2.7) / Math.max(1, Math.hypot(x, z))
    shift((Math.cos(yaw) * x - Math.sin(yaw) * z) * speed, (-Math.sin(yaw) * x - Math.cos(yaw) * z) * speed)
    hover = null
  }
  if (motion) {
    let u = smooth((t - motion.time) / motion.d)
    cam.position.lerpVectors(motion.from, motion.to, u)
    yaw = mix(motion.a, motion.b, u)
    pitch = mix(motion.c, motion.e, u)
    if (u === 1) motion = null
  }
  if (handOff) {
    let { obj, p, q, s, goal, time, id, returning } = handOff,
      u = clamp((t - time) / (returning ? 650 : 830))
    if (returning) u = 1 - u
    obj.position.lerpVectors(p, goal, smooth(u))
    obj.position.y += Math.sin(u * pi) * 0.18
    obj.quaternion.slerpQuaternions(q, cam.quaternion, smooth(u))
    obj.scale.lerpVectors(s, V(0.478, 0.665, 0.079), smooth(u))
    if (returning && u <= 0) {
      sc.remove(obj)
      handOff.o.visible = true
      handOff = null
    } else if (!returning && u >= 1) {
      render()
      fn('book', id)
      return
    }
  }
  render()
  if (x || z || da || motion || handOff) wake()
}
function wake() {
  if (!raf && enabled && r) raf = requestAnimationFrame(tick)
}
function glide(to, a, c, d = 750) {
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
function clickRoom(x, y) {
  let o = hit(x, y)
  if (o) {
    activate(o)
    return
  }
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
  fn('catalog', current)
}
export function pause(flag) {
  enabled = !flag
  keys.clear()
  walk = [0, 0]
  down = null
  $('stick').hidden = true
  if (enabled && handOff && !handOff.returning) {
    handOff.returning = true
    handOff.time = performance.now()
  }
  if (enabled) {
    hover = null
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
export function world(callback) {
  fn = callback
  let c = $('world')
  r = new T.WebGLRenderer({ canvas: c, antialias: true, powerPreference: 'high-performance' })
  r.setPixelRatio(Math.min(1.55, devicePixelRatio))
  cam = new T.PerspectiveCamera(62, 1, 0.045, 48)
  build(get('room', 0))
  addEventListener('resize', resize)
  $('torch').onclick = () => {
    torch.intensity = torch.intensity ? 0 : 21
    $('torch').classList.toggle('active', !!torch.intensity)
    wake()
  }
  $('hint').onclick = () => (hover ? activate(hover) : fn(current === 5 ? 'case' : 'catalog', current))
  c.onpointerdown = (e) => {
    if (!enabled || handOff) return
    motion = null
    c.setPointerCapture(e.pointerId)
    down = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      a: yaw,
      b: pitch,
      touch: e.pointerType === 'touch' && e.clientX < innerWidth * 0.37 && e.clientY > innerHeight * 0.49,
    }
  }
  c.onpointermove = (e) => {
    if (!enabled || handOff) return
    if (torch.intensity) {
      let v = V((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.4).unproject(cam)
      torch.aim = cam.worldToLocal(v).toArray()
    }
    if (down && down.id === e.pointerId) {
      let dx = e.clientX - down.x,
        dy = e.clientY - down.y
      down.moved ||= Math.hypot(dx, dy) > 6
      if (down.touch) {
        walk = [clamp(dx / 52, -1, 1), clamp(dy / 52, -1, 1)]
        let s = $('stick')
        s.hidden = false
        s.style.cssText =
          'left:' +
          down.x +
          'px;top:' +
          down.y +
          'px;--x:' +
          (46 + walk[0] * 32) +
          'px;--y:' +
          (46 + walk[1] * 32) +
          'px'
      } else {
        yaw = down.a - dx * 0.005
        pitch = clamp(down.b - dy * 0.004, -1.34, 1.26)
      }
      hover = null
    } else hover = hit(e.clientX, e.clientY)
    wake()
  }
  c.onpointerup = (e) => {
    if (!down || down.id !== e.pointerId) return
    let tap = !down.moved
    down = null
    walk = [0, 0]
    $('stick').hidden = true
    if (tap) clickRoom(e.clientX, e.clientY)
    wake()
  }
  c.onpointercancel = () => {
    down = null
    walk = [0, 0]
    $('stick').hidden = true
  }
  c.onwheel = (e) => {
    if (enabled && !handOff) {
      let d = clamp(e.deltaY * 0.003, -0.44, 0.44)
      shift(Math.sin(yaw) * d, Math.cos(yaw) * d)
      wake()
    }
  }
  addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || !enabled || handOff || e.ctrlKey || e.metaKey || e.altKey) return
    let k = e.key.toLowerCase()
    if (k === 'e') {
      let o = hit(innerWidth / 2, innerHeight / 2)
      if (o) activate(o)
      else fn('catalog', current)
      return
    }
    keys.add(k)
    wake()
  })
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()))
  addEventListener('blur', () => {
    keys.clear()
    walk = [0, 0]
  })
}
export const roomId = () => current
