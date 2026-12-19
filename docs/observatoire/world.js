import { view } from './display.js'
import { createWell, mapAngle } from './relief.js'
import { galleries, galleryHeight, ladderDepth, defaultPlan, onGlass, storey, highest } from './galleries.js'
import { engraving } from './regions.js'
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
// Reuse the same canvas textures across floors and size changes.
const textures = new Map()
function texture(key, create) {
  if (!textures.has(key)) textures.set(key, create())
  return textures.get(key)
}
function volume(p, x, y, z, b, scale = 1, show = false) {
  const m = mat(
    0xffffff,
    texture('cover:' + b.id + ':' + show, () => coverTexture(b, show ? 520 : 280)),
  )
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
function floorTexture() {
  return tex(1536, 1536, (g, w, h) => {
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
  })
}
let well,
  crank,
  grip,
  handle,
  yearTimer,
  crankDrag,
  sight = -1
function yearView(tick = false) {
  if (!well || !D.Y) return
  const y = Number($('year').value)
  $('yearlabel').textContent =
    tr('Publications · ', 'Publications · ') + (y === 2026 ? tr('Cumul', 'All') : y)
  $('year').setAttribute('aria-valuetext', $('yearlabel').textContent)
  well.setYear(y)
  handle.rotation.z = -(y - 1990) * detent
  if (tick) sound('ratchet')
  wake()
}
let plan = defaultPlan
export const hallPlan = () => (well ? plan : null)
export function changeHall(next) {
  if (!well || motion?.ladder || handOff || crankDrag) return false
  if (plan === next) return true
  const previous = plan
  const { x, z } = cam.position
  const dist = Math.hypot(x, z)
  // Keep visitors on the same side of the glass boundary, even at the rim.
  const onStairs = Math.abs(Math.abs(x) - plan.center) < 1.17 && Math.abs(z) < 6.13
  const offset =
    dist <= previous.radius
      ? (dist * next.radius) / previous.radius
      : dist < previous.inner
        ? next.radius +
          ((dist - previous.radius) * (next.inner - next.radius)) / (previous.inner - previous.radius)
        : dist + next.inner - previous.inner
  const factor = offset / (dist || 1)
  const px = onStairs ? x + Math.sign(x) * (next.center - previous.center) : x * factor
  const pz = onStairs ? z : z * factor
  const heading = yaw,
    tilt = pitch,
    floor = ground,
    torchLevel = torch.intensity
  plan = next
  build(0, null, true)
  ground = floor
  cam.position.y = eye + floor
  if (allowed(px, pz)) {
    cam.position.x = px
    cam.position.z = pz
  } else {
    // Posts and landings can change bay when the circumference changes.
    const safe = plan.inner + 1.5
    const a = Math.atan2(x, z)
    cam.position.set(Math.sin(a) * safe, eye + ground, Math.cos(a) * safe)
  }
  yaw = heading
  pitch = tilt
  torch.intensity = torchLevel
  $('torch').classList.toggle('active', !!torchLevel)
  wake()
  return true
}
function hub(resizing) {
  const { radius, railRadius, gate } = plan
  well = createWell(sc, plan, resizing)
  for (const [r, h] of [
    [radius, 0.02],
    [railRadius, 0.029],
  ]) {
    mesh(sc, new T.TorusGeometry(r, h, 6, 192), metal, 0, 0, 0).rotation.x = pi / 2
  }
  for (let i = 0; i < 4; i++) {
    const p = group(sc, 0, 0, 0, (i * pi) / 2)
    for (const [y, width] of [
      [0.14, 0.018],
      [0.62, 0.016],
      [0.68, 0.041],
    ]) {
      const arc = new T.TorusGeometry(railRadius, width, 8, 40, pi / 2 - 2 * gate)
      arc.rotateZ(gate)
      mesh(p, arc, y > 0.65 ? woodMat : metal, 0, y, 0).rotation.x = pi / 2
    }
    for (let j = 0; j <= 18; j++) {
      const post = group(p, 0, 0, 0, gate + (j * (pi / 2 - 2 * gate)) / 18)
      const end = j === 0 || j === 18
      C(post, oldgold, 0, 0.34, railRadius, end ? 0.047 : 0.018, 0.68)
      for (const y of [0.12, 0.59, 0.65]) C(post, metal, 0, y, railRadius, 0.046, 0.048)
      if (end) E(post, metal, 0, 0.724, railRadius, 0.075, 0.082, 0.075)
    }
  }
  const sign = group(sc, 0, 0, 0, -Math.asin(2.17 / railRadius))
  const plate = mesh(
    sign,
    new T.PlaneGeometry(1.31, 0.242),
    mat(
      0xffffff,
      tex(1536, 284, (g, w, h) => {
        g.fillStyle = '#372215'
        g.fillRect(0, 0, w, h)
        g.fillStyle = g.strokeStyle = '#ffdf98'
        g.lineWidth = 5
        g.strokeRect(7, 7, w - 14, h - 14)
        g.textAlign = 'center'
        g.font = '85px Fell'
        const [first, second] = engraving.split(', ')
        g.fillText(first + ',', w / 2, 115, w - 72)
        g.fillText(second, w / 2, 218, w - 72)
      }),
      false,
    ),
    0,
    0.81,
    railRadius + 0.065,
  )
  plate.rotation.x = -0.46
  plate.rotation.y = 0.14
  const mount = group(sc, 1.86, 1.01, Math.sqrt(railRadius ** 2 - 1.86 ** 2), -0.41)
  C(mount, oldgold, 0, -0.5, 0, 0.068, 1)
  mount.rotation.x = -0.24
  mount.scale.setScalar(1.22)
  crank = mesh(mount, new T.CylinderGeometry(0.24, 0.24, 0.085, 48), metal, 0, 0, 0)
  crank.rotation.x = pi / 2
  target(
    crank,
    'crank',
    0,
    tr(
      'Vise la poignée et suis son cercle · P pour défiler',
      'Aim at the grip and trace its circle · P to play',
    ),
    0,
    false,
  )
  mesh(
    mount,
    new T.CircleGeometry(0.214, 64),
    mat(
      0xffffff,
      tex(512, 512, (g) => {
        g.translate(256, 256)
        g.fillStyle = '#12202d'
        g.fillRect(-256, -256, 512, 512)
        g.fillStyle = '#ffd98b'
        g.strokeStyle = '#c39858'
        for (const radius of [160, 169, 250]) {
          g.beginPath()
          g.arc(0, 0, radius, 0, pi * 2)
          g.lineWidth = radius === 160 ? 2 : 6
          g.stroke()
        }
        for (let i = 0; i < 36; i++) {
          g.rotate(pi / 18)
          g.fillRect(-3, -241, 6, i % 3 ? 22 : 47)
        }
        g.textAlign = 'center'
        g.font = '54px Fell'
        g.fillText('1990', 0, -93)
        g.fillText('2025', 0, 135)
      }),
      false,
    ),
    0,
    0,
    0.046,
  )
  handle = group(mount, 0, 0, 0.06)
  const brass = mat(0xe4b163)
  brass.emissive.set(0x4a2d0b)
  brass.metalness = 0.16
  brass.roughness = 0.28
  mesh(mount, new T.TorusGeometry(0.221, 0.01, 8, 64), brass, 0, 0, 0.045)
  grip = mesh(handle, new T.SphereGeometry(0.044, 16, 12), woodMat, 0.193, 0, 0.11)
  grip.scale.z = 1.52
  mesh(handle, new T.SphereGeometry(0.024, 12, 8), brass, 0, 0, 0.032)
  const arm = mesh(handle, box, brass, 0.093, 0, 0)
  arm.scale.set(0.24, 0.039, 0.037)
  arm.userData.action = grip.userData.action = crank.userData.action
  targets.push(arm, grip)
  for (const x of [0, 0.193]) {
    const bolt = mesh(
      handle,
      new T.CylinderGeometry(0.039, 0.039, x ? 0.085 : 0.06, 20),
      x ? brass : metal,
      x,
      0,
      x ? 0.042 : 0,
    )
    bolt.rotation.x = pi / 2
    bolt.userData.action = crank.userData.action
    targets.push(bolt)
  }
  yearView()
  $('year').oninput = () => {
    if (yearTimer) $('timeplay').click()
    yearView(true)
  }
  $('timeplay').onclick = () => {
    if (yearTimer) {
      clearInterval(yearTimer)
      yearTimer = null
      $('timeplay').textContent = '▷'
      return
    }
    $('timeplay').textContent = 'Ⅱ'
    const el = $('year')
    if (el.value >= 2025) el.value = 1990
    yearView(true)
    yearTimer = setInterval(() => {
      if (!enabled) return
      if (el.value >= 2025) {
        $('timeplay').click()
        return
      }
      el.stepUp()
      yearView(true)
    }, 510)
  }
}
// Twelve detents per turn. The cumulative view is outside the annual range.
const detent = pi / 6
function manualYear(y) {
  if (yearTimer) $('timeplay').click()
  const slider = $('year')
  if (Number(slider.value) !== y) {
    slider.value = y
    yearView(true)
  }
  $('years').classList.add('visible')
  wake()
}
// Intersect the live sight line with the plane of the wooden grip. One
// detent is a twelfth of a revolution in the mechanism's own coordinates.
const crankRay = new T.Ray(),
  inverseMount = new T.Matrix4()
function crankPoint(x, y) {
  ray.setFromCamera({ x: (x / view.width) * 2 - 1, y: 1 - (y / view.height) * 2 }, cam)
  inverseMount.copy(crank.parent.matrixWorld).invert()
  crankRay.copy(ray.ray).applyMatrix4(inverseMount)
  if (Math.abs(crankRay.direction.z) < 0.001) return
  const t = (0.17 - crankRay.origin.z) / crankRay.direction.z
  if (t > 0) return crankRay.at(t, V())
}
function dragCrank(x, y) {
  const d = crankDrag
  const point = crankPoint(x, y)
  if (!point || Math.abs(Math.hypot(point.x, point.y) - grip.position.x) > 0.113) return
  if (!turnCrank(d, Math.atan2(point.y, point.x))) return
  manualYear(Math.min(2025, Math.round(d.value)))
  handle.rotation.z = -(d.value - 1990) * detent
}
// Unwrap angles incrementally, including across the -pi/pi seam. The first
// clockwise turn from the cumulative setting starts a new timeline at 1990.
export function turnCrank(d, angle) {
  const diff = Math.atan2(Math.sin(d.last - angle), Math.cos(d.last - angle))
  if (Math.abs(diff) > 0.8) return false
  d.last = angle
  d.value += diff / detent
  if (!d.moved && Math.abs(d.value - d.first) < 0.12) return false
  if (!d.moved && d.first === 2026 && d.value > 2026) d.value -= 36
  d.moved = true
  // Backing off the cumulative stop takes a full detent to seat at 2025.
  if (d.value <= 2025) d.annual = true
  const stop = clamp(d.value, 1990, d.first === 2026 && !d.annual ? 2026 : 2025)
  if (d.value !== stop) d.last = -(stop - 1990) * detent
  d.value = stop
  return true
}
function finishCrank() {
  if (!crankDrag) return
  crankDrag = null
  handle.rotation.z = -(Number($('year').value) - 1990) * detent
  wake()
}
export function canApproach() {
  return !!well && ground === 0
}
export function approach(i, arrived) {
  if (!canApproach()) return
  const a = [2.27, -0.38, -2.16, 1.37][i] + mapAngle,
    r = plan.radius - 1.7
  const from = Math.atan2(cam.position.x, cam.position.z)
  const radius = Math.hypot(cam.position.x, cam.position.z)
  // Enter through the nearest gap before following the inner rim.
  const gate = radius >= plan.railRadius ? Math.round(from / (pi / 2)) * (pi / 2) : from
  const turn = Math.atan2(Math.sin(a - gate), Math.cos(a - gate))
  glide(V(Math.sin(a) * r, eye, Math.cos(a) * r), a, -0.44, 1100 + Math.abs(turn) * 280)
  motion.arc = { arrived, from, turn, radius, gate }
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
function build(i, focus, resizing = false) {
  const { radius, outer } = plan
  clearInterval(yearTimer)
  yearTimer = null
  well?.dispose()
  well = crank = grip = handle = crankDrag = null
  jumping = false
  ground = 0
  vertical = 0
  sight = -1
  $('sight').hidden = true
  $('discovery').hidden = true
  $('years').classList.remove('visible')
  document.body.classList.toggle('gallery', i === 0)
  $('year').oninput = null
  $('timeplay').onclick = null
  $('years').hidden = i !== 0 || !D.Y
  $('timeplay').textContent = '▷'
  $('timeplay').title = tr('Lecture / Pause', 'Play / Pause')
  if (sc) {
    dispose(sc, new Set(textures.values()))
    if (!resizing) {
      // A smaller floor plan may no longer reference every cached book.
      for (const map of textures.values()) map.dispose()
      textures.clear()
    }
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
  sc.fog = new T.FogExp2(
    i === 5 ? 0x120c11 : i ? 0x526786 : 0x182439,
    i === 5 ? 0.079 : i ? 0.035 : (0.022 * 20) / outer,
  )
  box = new T.BoxGeometry()
  cyl = new T.CylinderGeometry(1, 1, 1, 48)
  ball = new T.SphereGeometry(1, 14, 10)
  woodMat = mat(i === 5 ? 0x7d777a : i ? 0xa29387 : 0x987963, texture('wood', wood))
  dark = mat(0x1d1816)
  metal = mat(0xb98a53)
  metal.metalness = 0.45
  metal.roughness = 0.34
  oldgold = mat(0x87623c)
  wall = mat(tints[i])
  back = mat(0xffffff)
  paper = mat(0xffffff)
  hotMat = mat(i === 5 ? 0xff6549 : 0xffdf96, null, false)
  sky = night(sc, i ? 20 : outer)
  leather = i ? bindings(i === 5) : null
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
  if (!i) opal.color.setScalar(0.76)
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
    i === 5 ? 0.68 : i === 6 ? 1.12 : i ? 1.36 : 1.04,
  )
  sc.add(ambient)
  let moon = new T.DirectionalLight(i === 1 ? 0xc1ffcf : 0xaccdff, i === 5 ? 0.34 : i ? 1.06 : 1.35)
  moon.position.set(1, 6, -3)
  sc.add(moon)
  const lightRadius = i ? 4.95 : outer * 0.75
  for (let j = 0; j < 4; j++) {
    let ang = ((j + 0.5) * pi) / 2,
      l = new T.PointLight(i === 5 ? 0xff4625 : 0xffbf78, i === 5 ? 6 : i ? 8.5 : 20, i ? 7 : 10, 1.8)
    l.position.set(lightRadius * Math.sin(ang), 2.65, lightRadius * Math.cos(ang))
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
  if (i) floorShadow(0, 0, 4.65, 4.65)
  let floor = mesh(
    sc,
    i ? new T.PlaneGeometry(14, 14) : new T.RingGeometry(radius, outer + 0.25, 192),
    mat(0xffffff, texture('floor', floorTexture)),
    0,
    0,
    0,
  )
  floor.rotation.x = -pi / 2
  if (!i) {
    for (const level of [0, highest]) {
      telescope(group(sc, 0, level * storey, -outer + 1.06))
      solids.push([0, -outer + 1.94, 0.76, level * storey])
    }
    galleries(
      sc,
      {
        texture,
        B,
        C,
        E,
        group,
        mesh,
        mat,
        instance,
        target,
        portal,
        wood: woodMat,
        brass: metal,
        bronze: oldgold,
        dark,
        paper,
        solids,
        halo,
        lantern,
        volume,
        box,
        plane: new T.PlaneGeometry(1, 1),
      },
      plan,
    )
  } else {
    for (let j = 0; j < 12; j++) {
      let ang = (j * 2 * pi) / 12,
        p = group(sc, -6.8 * Math.sin(ang), 0, -6.8 * Math.cos(ang), ang)
      let windowBay = j === 0 && [1, 3].includes(i)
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
      if (j === 6) portal(p, 0)
      else if (windowBay) {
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
      const roof = group(p, 0, 0, 0)
      B(roof, woodMat, 0, 8.2, 3.39, 0.17, 0.21, 7.26, null, 0, -0.331)
      B(roof, metal, 0, 8.082, 3.39, 0.045, 0.06, 7.26, null, 0, -0.331)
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
  if (i === 0) hub(resizing)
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
  if (i)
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
  if (i)
    for (let j of [0, 5, 1, 4, 2, 3]) {
      let p = group(sc, 0, 0, 0, pi / 6 + (j * pi) / 3),
        u = group(p, 0, 0, -5.24)
      let column = [0, 2, 4, 5, 3, 1][j],
        rows = list.length > 62 ? 4 : 2,
        slots = rows * 5
      if (column * slots + 2 >= list.length) continue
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
  cam.position.set(0, eye, i ? (view.width / view.height < 0.95 ? 5.06 : 4.48) : plan.entry)
  yaw = i && view.width / view.height < 0.83 ? 0.475 : 0
  pitch = i ? -0.156 : -0.118
  if (i === 5) torch.intensity = 17
  $('place').textContent = rooms[i]
  $('torch').classList.toggle('active', !!torch.intensity)
  $('room').textContent = i ? tr('↖ La Carte', '↖ The Map') : tr('◇  Toutes les salles', '◇  All rooms')
  $('room').onclick = () => fn(i ? 'room' : 'rooms', 0)
  set('room', i)
  resize()
  wake()
}
const eye = 1.71
let ground = 0,
  jumping = false,
  vertical = 0
function onRail(x, z) {
  const { railRadius, gate } = plan
  return (
    Math.abs(Math.hypot(x, z) - railRadius) < 0.125 &&
    Math.min(Math.abs(x), Math.abs(z)) > railRadius * Math.sin(gate) - 0.11
  )
}
function floorAt(x, z) {
  if (!well) return 0
  if (onRail(x, z) && !motion?.arc) return 0.724
  return ground
}
function jump() {
  if (!enabled || jumping || crankDrag || handOff || motion?.ladder) return
  cancelTravel()
  jumping = true
  vertical = 5.55
  if (!raf) last = performance.now()
  wake()
}
function stand(dt) {
  const p = cam.position
  const y = eye + floorAt(p.x, p.z)
  if (well && !motion && !jumping && p.y - y > 0.38 && !reduce.matches) jumping = true
  if (jumping) {
    p.y += vertical * dt - 7 * dt * dt
    vertical -= 14 * dt
    if (p.y > y || vertical > 0) return
    jumping = false
    vertical = 0
  }
  p.y = y
}
function allowed(x, z) {
  const r = Math.hypot(x, z)
  if (current ? r >= 6.01 || r <= 1.77 : galleryHeight(x, z, ground, plan) === null) return false
  if (well && onRail(x, z) && cam.position.y < eye + 0.72) return false
  return !solids.some(
    ([a, b, r, level]) => (level == null || Math.abs(ground - level) < 1) && Math.hypot(x - a, z - b) < r,
  )
}
function shift(dx, dz) {
  let p = cam.position
  if (allowed(p.x + dx, p.z + dz)) {
    p.x += dx
    p.z += dz
  } else if (allowed(p.x + dx, p.z)) p.x += dx
  else if (allowed(p.x, p.z + dz)) p.z += dz
  if (well) ground = galleryHeight(p.x, p.z, ground, plan) ?? ground
}
// The reader replaces only the selected object. Keep its exact screen-space pose
// so the closed book can travel to the reader and back without changing rooms.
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
  if (k === 'ladder') {
    if (jumping || motion?.ladder) return
    resetInput()
    const { up, a, level } = o.userData.route
    const toLevel = level + (up ? 1 : -1)
    const r = up ? plan.inner + 1.06 : plan.inner - 1.96
    glide(V(-Math.sin(a) * r, toLevel * storey + eye, -Math.cos(a) * r), a, -0.25, 1750)
    motion.ladder = { a, up, toLevel }
    return
  }
  if (k === 'book' && o.userData.volume) {
    handOff = o
    o.visible = false
    render()
  }
  fn(k, v, o)
}
function hit(x, y, touch = false) {
  ray.setFromCamera({ x: (x / view.width) * 2 - 1, y: 1 - (y / view.height) * 2 }, cam)
  let hits = ray.intersectObjects(targets, false)
  const near = hits.find(({ object, distance }) => {
    if (!object.visible) return false
    const route = object.userData.route
    if (route) return Math.abs(ground - route.level * storey) < 0.12 && distance < 5.7
    return !well || (distance < 6.2 && Math.abs(object.getWorldPosition(V()).y - cam.position.y) < 3)
  })
  if (crank && ground === 0) {
    const c = crank.getWorldPosition(V())
    if (ray.ray.distanceSqToPoint(c) < 0.38 ** 2) return crank
  }
  if (near?.object.userData.action[0] === 'crank') return crank
  if (near?.distance < 2.1 || near?.object.userData.route) return near.object
  return well?.pick(ray.ray, x, y, touch) || near?.object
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
function markRegion(id) {
  if (sight === id) return
  sight = id
  fn('sight', id)
}
function render() {
  sky.position.copy(cam.position)
  cam.rotation.set(pitch, yaw, 0, 'YXZ')
  cam.updateMatrixWorld()
  torch.position.copy(cam.position)
  torch.target.position.copy(cam.localToWorld(V(...(torch.aim || [0, 0, -1]))))
  const inside = well && onGlass(cam.position.x, cam.position.z, ground, plan)
  well?.project(cam, view.width, view.height, r.getPixelRatio(), inside)
  if (crankDrag) hover = crank
  else if (enabled && !suspended && (locked() || document.body.classList.contains('mobile')))
    hover = hit(view.width / 2, view.height / 2)
  else hover = null
  // Touch selection is explicit. Never open a preview just because a point
  // happens to sit under the middle of a phone screen.
  if (!locked() && hover?.userData.action[0] === 'record') hover = null
  const action = hover?.userData.action
  if (well) {
    const area = action?.[0] === 'region' ? action[1] : (hover?.region ?? -1)
    markRegion(area)
    const panel = $('discovery')
    if (!panel.hidden && (!inside || (locked() && area !== +panel.dataset.region))) panel.hidden = true
    well.highlight(panel.hidden ? -1 : panel.dataset.region, hover)
  }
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
      reach > (well ? 3.8 : 7) ||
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
  document.body.classList.toggle('aim', !!hover)
  const info =
    hover === crank && crank
      ? $('yearlabel').textContent + (crankDrag || yearTimer ? '' : ' · ' + action[2])
      : action?.[2]
  const preview = $('pinPreview'),
    caption = $('aimLabel')
  const showPreview =
    enabled &&
    !suspended &&
    action &&
    action[0] !== 'region' &&
    (locked() || ['record', 'crank', 'ladder'].includes(action[0]))
  const label = showPreview ? info : ''
  if (caption.textContent !== label) $('exhibitTag').hidden = !showPreview || !hover?.demo
  preview.hidden = false
  if (caption.textContent !== label) caption.textContent = label
  preview.classList.toggle('visible', !!label || sight >= 0)
  let hint = info
    ? '↗  ' + info
    : current === 5
      ? tr('Ouvrir l’enquête', 'Open case')
      : tr('Explorer les rayons', 'Browse the shelves')
  if ($('hint').textContent !== hint) $('hint').textContent = hint
  $('world').style.cursor = 'none'
}
function tick(t) {
  raf = 0
  if (!enabled || !r || suspended) return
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
  let v = (keys.has('shift') || sprint ? 4.7 : 2.45) / Math.max(1, Math.hypot(x, z))
  let response = 1 - Math.exp(-dt * (x || z ? 13 : 28))
  vx = mix(vx, (Math.cos(yaw) * x - Math.sin(yaw) * z) * v, response)
  vz = mix(vz, (-Math.sin(yaw) * x - Math.cos(yaw) * z) * v, response)
  if (Math.hypot(vx, vz) < 0.015) vx = vz = 0
  if (vx || vz) shift(vx * dt, vz * dt)
  if (motion) {
    let u = smooth((t - motion.time) / motion.d)
    cam.position.lerpVectors(motion.from, motion.to, u)
    if (motion.ladder) {
      const { a, up, toLevel } = motion.ladder
      const first = motion.from.clone(),
        last = motion.to.clone()
      const f = clamp((u - 0.2) / 0.58)
      const r = plan.inner - ladderDepth(storey * (up ? f : 1 - f)) - 0.5
      const rung = V(-Math.sin(a) * r, mix(first.y, last.y, f), -Math.cos(a) * r)
      if (u < 0.2) cam.position.lerpVectors(first, rung, smooth(u / 0.2))
      else cam.position.lerpVectors(rung, last, smooth((u - 0.78) / 0.22))
      if (u === 1) ground = toLevel * storey
    }
    if (motion.arc) {
      const { from, turn, radius, gate } = motion.arc
      const outside = radius >= plan.railRadius
      const align = outside && Math.abs(gate - from) > 0.01 ? 0.24 : 0
      const enter = outside ? align + 0.26 : 0
      const a = (align ? mix(from, gate, smooth(u / align)) : gate) + turn * smooth((u - enter) / (1 - enter))
      const r = mix(radius, Math.hypot(motion.to.x, motion.to.z), outside ? smooth((u - align) / 0.26) : u)
      cam.position.x = Math.sin(a) * r
      cam.position.z = Math.cos(a) * r
    }
    if (!motion.manualLook) {
      yaw = mix(motion.a, motion.b, u)
      pitch = mix(motion.c, motion.e, u)
    }
    if (u === 1) {
      const arrived = motion.arc?.arrived
      motion = null
      arrived?.()
    }
  }
  let distance = Math.hypot(cam.position.x - oldX, cam.position.z - oldZ)
  if (!jumping && distance > 0 && distance < 0.42) {
    stride += distance
    if (stride >= 0.83) {
      stride %= 0.83
      sound('step')
    }
  }
  const animated = well?.animate(t)
  if ((well || jumping) && !motion?.ladder) stand(dt)
  render()
  if (x || z || da || motion || vx || vz || animated || jumping) wake()
}
function wake() {
  if (!raf && enabled && !suspended && r) raf = requestAnimationFrame(tick)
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
  let o = hit(x, y, touch)
  if (o) {
    activate(o)
    return
  }
  if (touch) $('world').dispatchEvent(new Event('roomtap'))
  if (well) return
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
  suspended = false,
  retryCapture = false,
  sprint = false,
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
  if (suspended && document.pointerLockElement === null && $('world').requestPointerLock && !request.retry) {
    pending = null
    $('resumeVisit').textContent = tr('Clique à nouveau pour reprendre', 'Click again to resume')
    retryCapture = true
    return
  }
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
  const request = (pending = { legacy: false, retry: retryCapture })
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
function suspend(value) {
  suspended = value
  $('resumeVisit').hidden = !value
  document.body.classList.toggle('suspended', value)
  if (value) {
    resetInput()
    $('resumeVisit').textContent = tr('Cliquer pour reprendre', 'Click to resume')
    $('discovery').hidden = true
    if (yearTimer) $('timeplay').click()
  }
}
function updateCapture() {
  retryCapture = false
  suspend(!locked() && enabled)
  pending = null
  mouseX = relativeAxis()
  mouseY = relativeAxis()
  if (!locked() && !motion?.arc) resetInput()
  torch.aim = null
  hover = null
  document.body.classList.toggle('exploring', locked())
  document.body.classList.toggle('drag-look', freeLook)
  $('ui').inert = suspended || locked() || !$('reader').hidden || !$('map').hidden || !$('atlas').hidden
  wake()
}
function clearStick() {
  stick = null
  walk = [0, 0]
  $('stick').hidden = true
}
function cancelTravel() {
  if (motion?.ladder) {
    cam.position.copy(motion.from)
    cam.position.y = ground + eye
  }
  // A cancelled stairs animation must leave us at eye level.
  if (!well && motion && motion.from.y !== motion.to.y) cam.position.y = motion.to.y
  motion = null
}
function resetInput() {
  finishCrank()
  sprint = false
  $('sprint').setAttribute('aria-pressed', 'false')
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
  if (flag && suspended) {
    suspend(false)
    resumeLook = true
  }
  if (flag && enabled && locked()) resumeLook = true
  if (flag && yearTimer) $('timeplay').click()
  enabled = !flag
  if (flag) release()
  if (enabled) {
    if (handOff) handOff.visible = true
    handOff = hover = null
    if (resumeLook) {
      resumeLook = false
      if (!document.hidden) capture()
      else suspend(true)
    }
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
      if (b && i) {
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
    if (stick || down || crankDrag) resetInput()
    resize()
  })
  $('resumeVisit').onclick = () => capture()
  $('sprint').onclick = () => {
    sprint = !sprint
    $('sprint').setAttribute('aria-pressed', String(sprint))
    $('sprint').blur()
  }
  new MutationObserver(wake).observe($('discovery'), {
    attributes: true,
    attributeFilter: ['hidden', 'data-region'],
  })
  $('jump').onpointerdown = (e) => {
    if (e.pointerType === 'touch') jump()
  }
  $('jump').onclick = (e) => {
    if (e.pointerType !== 'touch') jump()
    $('jump').blur()
  }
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
    if (!locked()) {
      hover = null
      wake()
    }
  }
  document.addEventListener('mouseleave', () => {
    if (!locked()) resetInput()
  })
  addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && (locked() || suspended)) {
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
    if (crankDrag) {
      cam.rotation.set(pitch, yaw, 0, 'YXZ')
      cam.updateMatrixWorld()
      dragCrank(view.width / 2, view.height / 2)
    }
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
    if (!enabled || suspended || handOff || motion?.ladder || e.button !== 0) return
    if (e.pointerType === 'mouse' && !locked()) {
      capture()
      return
    }
    const aimed = !well ? null : locked() ? hit(view.width / 2, view.height / 2) : hit(point.x, point.y)
    if (crankDrag) return
    if (aimed === crank && crank) {
      resetInput()
      if (yearTimer) $('timeplay').click()
      const pos = crankPoint(locked() ? view.width / 2 : point.x, locked() ? view.height / 2 : point.y)
      const reach = e.pointerType === 'touch' ? 0.145 : 0.088
      const angle = handle.rotation.z
      if (
        !pos ||
        Math.hypot(pos.x - grip.position.x * Math.cos(angle), pos.y - grip.position.x * Math.sin(angle)) >
          reach
      ) {
        activate(crank)
        return
      }
      if (document.pointerLockElement !== c) c.setPointerCapture(e.pointerId)
      const first = Number($('year').value)
      crankDrag = { id: e.pointerId, first, value: first, last: Math.atan2(pos.y, pos.x), moved: false }
      $('discovery').hidden = true
      $('years').classList.add('visible')
      wake()
      return
    }
    if (locked() && !freeLook) {
      cancelTravel()
      const target = aimed || hit(view.width / 2, view.height / 2)
      if (target) activate(target)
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
    if (crankDrag?.id === e.pointerId) {
      if (freeLook) {
        yaw -= e.movementX * 0.00225
        pitch = clamp(pitch - e.movementY * 0.00225, -1.34, 1.46)
        cam.rotation.set(pitch, yaw, 0, 'YXZ')
        cam.updateMatrixWorld()
        dragCrank(view.width / 2, view.height / 2)
        wake()
      } else dragCrank(point.x, point.y)
      return
    }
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
    } else return
    wake()
  }
  c.onpointerup = (e) => {
    const point = view.point(e)
    if (crankDrag?.id === e.pointerId) {
      const tapped = !crankDrag.moved
      finishCrank()
      if (tapped) activate(crank)
      return
    }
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
    if (crankDrag?.id === e.pointerId || down?.id === e.pointerId || stick?.id === e.pointerId) resetInput()
  }
  c.onwheel = (e) => {
    if (enabled && !suspended && !handOff && !motion?.ladder && !e.ctrlKey) {
      if (crankDrag) return
      if (crank && hover === crank) {
        e.preventDefault()
        manualYear(clamp(Number($('year').value) - Math.sign(e.deltaY), 1990, 2025))
        return
      }
      cancelTravel()
      let d = clamp(e.deltaY * 0.008, -2.7, 2.7)
      vx = Math.sin(yaw) * d * 4
      vz = Math.cos(yaw) * d * 4
      wake()
    }
  }
  addEventListener('keydown', (e) => {
    if (!enabled || suspended || handOff || motion?.ladder || e.ctrlKey || e.metaKey || e.altKey) return
    let k = e.key.toLowerCase()
    if (e.target.tagName === 'INPUT') {
      if (e.target !== $('year') || !['a', 'q', 's', 'w', 'z', 'd', ' '].includes(k)) return
      e.target.blur()
    }
    if (e.target.matches?.('button') && ['a', 'q', 's', 'w', 'z', 'd'].includes(k)) e.target.blur()
    if (e.code === 'Space' && !e.target.closest?.('button,select,summary,a,textarea')) {
      e.preventDefault()
      if (!e.repeat) jump()
      return
    }
    if (crankDrag) return
    if (crank && hover === crank && locked() && ['arrowleft', 'arrowright'].includes(k)) {
      e.preventDefault()
      manualYear(clamp(Number($('year').value) + (k === 'arrowright' ? 1 : -1), 1990, 2025))
      return
    }
    if (crank && locked() && hover === crank && k === 'p') {
      if (!e.repeat) $('timeplay').click()
      return
    }
    if (k === 'e') {
      if (e.repeat) return
      let o = hit(view.width / 2, view.height / 2)
      if (o) activate(o)
      else fn('catalog', current)
      return
    }
    if (
      !['a', 'q', 's', 'w', 'z', 'd', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)
    )
      return
    if (k === 'shift') {
      keys.add(k)
      return
    }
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
