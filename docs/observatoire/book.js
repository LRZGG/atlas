import { view } from './display.js'
import { wrap, engraving, coverTexture } from './bindings.js'
import {
  T,
  $,
  pi,
  clamp,
  smooth,
  mix,
  tex,
  grain,
  ornament,
  rng,
  reduce,
  tr,
  get,
  set,
  esc,
  sound,
  dispose,
} from './common.js'
import { pickup } from './world.js'
const W = 1000,
  H = 1350,
  h = 1.35
function paginate(book) {
  let g = document.createElement('canvas').getContext('2d'),
    pages = [
      { title: book.name, cover: true },
      { title: book.title, first: true },
    ]
  for (let [section, [title, ...pars]] of book.sections.entries()) {
    let p = { title, lines: [], anchors: [] },
      y = 287
    g.font = '42px Georgia'
    for (let [n, para] of pars.entries()) {
      if (!para) continue
      let lines = wrap(g, para, 762),
        first = true
      for (let l of lines) {
        if (y > 1180) {
          pages.push(p)
          p = { title, lines: [], anchors: [], more: true }
          y = 287
        }
        if (first) p.anchors.push(section + '-' + n)
        first = false
        p.lines.push([l, y])
        y += 57
      }
      y += 28
    }
    if (p.lines.length) pages.push(p)
  }
  if (pages.length % 2) pages.push({ end: true, title: tr('Fin du dossier', 'End of file') })
  return pages
}
function printPage(book, p, i) {
  return tex(W, H, (g) => {
    let r = rng(i + 500)
    let shade = g.createRadialGradient(510, 640, 110, 490, 660, 835)
    shade.addColorStop(0, '#fff5dc')
    shade.addColorStop(0.83, '#f2e4c4')
    shade.addColorStop(1, '#c69c65')
    g.fillStyle = shade
    g.fillRect(0, 0, W, H)
    for (let k = 0; k < 2000; k++) {
      g.fillStyle = 'rgba(117,67,13,' + r() * 0.12 + ')'
      g.fillRect(r() * W, r() * H, r() * 3, r() * 3)
    }
    let fold = g.createLinearGradient(0, 0, W, 0)
    let colors = ['#56382185', '#a9753630', '#fffae700', '#fff9de00', '#b0814822']
    if (i % 2 === 0) colors.reverse()
    ;(i % 2 ? [0, 0.036, 0.104, 0.96, 1] : [0, 0.04, 0.896, 0.964, 1]).forEach((a, j) =>
      fold.addColorStop(a, colors[j]),
    )
    g.fillStyle = fold
    g.fillRect(0, 0, W, H)
    g.strokeStyle = '#ac874b'
    g.lineWidth = 2
    g.fillStyle = '#77502b'
    g.textAlign = 'center'
    g.font = '27px Narrow'
    g.fillText('U N K N O W N P E D I A     /     ' + book.room.toUpperCase(), 500, 103, 790)
    g.fillRect(110, 135, 780, 1.8)
    g.font = '30px Fell'
    g.fillText('—   ' + (i + 1) + '   —', 500, 1265)
    if (p.cover || p.first || p.end) {
      g.strokeStyle = '#99542b'
      g.lineWidth = 2.3
      if (p.cover) engraving(g, book)
      else ornament(g, 500, 393, 109, 8)
      g.fillStyle = '#4c2318'
      let sz = p.first ? 65 : 55
      g.font = sz + 'px Fell'
      let ls = wrap(g, p.title, 755)
      while (ls.length > (p.cover ? 4 : 5) && sz > 30) {
        g.font = --sz + 'px Fell'
        ls = wrap(g, p.title, 755)
      }
      ls.forEach((s, j) => g.fillText(s, 500, (p.cover ? 940 : 685) + sz * 1.12 * j, 773))
      g.font = '28px Narrow'
      g.fillText(p.cover ? '◆   ' + book.code + '   ◆' : book.status, 500, 1150, 770)
    } else {
      g.font = '57px Fell'
      g.fillStyle = '#74291c'
      g.fillText(p.title, 500, 214, 800)
      g.font = '42px Georgia'
      g.textAlign = 'left'
      g.fillStyle = '#302018'
      for (let [s, y] of p.lines) g.fillText(s, 118, y, 768)
      let end = p.lines.at(-1)?.[1] || 290
      if (end < 750) {
        g.strokeStyle = '#a07a41'
        ornament(g, 500, (1190 + end) / 2, Math.min(83, (1190 - end) * 0.27), 8)
      }
    }
    grain(g, W, H, 17)
  })
}
let R,
  scene,
  cam,
  book,
  root,
  L,
  Rt,
  front,
  verso,
  lp,
  rp,
  closedFace,
  caseL,
  caseR,
  limbs,
  leaves,
  carrier,
  light,
  folio
let pages = [],
  idx = 0,
  turn = 0,
  opening = 0,
  reach = 0,
  corner = 0,
  closed = false,
  flat = false,
  drag = null,
  working = false,
  epoch = 0,
  listener,
  aim = 0
const desk = $('desk'),
  plain = $('plain'),
  reader = $('reader')
function obj(parent, x = 0, y = 0, z = 0) {
  let a = new T.Group()
  a.position.set(x, y, z)
  parent.add(a)
  return a
}
function mat(c, rough = 0.8) {
  return new T.MeshStandardMaterial({ color: c, roughness: rough })
}
function mesh(p, geo, m, x = 0, y = 0, z = 0) {
  let a = new T.Mesh(geo, m)
  a.castShadow = a.receiveShadow = true
  p.add(a)
  a.position.set(x, y, z)
  return a
}
function block(p, w, d, t, m, x, y, z) {
  return mesh(p, new T.BoxGeometry(w, d, t), m, x, y, z)
}
function skin(p, w, d, m, x, y, z) {
  return mesh(p, new T.PlaneGeometry(w, d), m, x, y, z)
}
function ell(p, m, x, y, z, sx, sy, sz) {
  let a = mesh(p, new T.SphereGeometry(1, 28, 18), m, x, y, z)
  a.scale.set(sx, sy, sz)
  return a
}
function gloves(side) {
  let hand = obj(root),
    cloth = mat(0x483739, 0.63),
    cuff = mat(0x172437),
    stitch = mat(0xab8252)
  cloth.map = tex(192, 192, (g, w, h) => {
    g.fillStyle = '#ece4db'
    g.fillRect(0, 0, w, h)
    grain(g, w, h, 54)
  })
  // Tapered cross-sections form a continuous wrist and thumb, with fingers
  // curled behind the boards. Mirror the whole grip for the opposite side.
  hand.scale.x = side
  function form(parent, material, profile, depth) {
    let geo = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      28,
    )
    let o = mesh(parent, geo, material)
    o.scale.z = depth
    return o
  }
  let wrist = obj(hand, 0.075, -0.24, -0.077)
  wrist.rotation.z = 0.34
  form(
    wrist,
    cuff,
    [
      [0.203, -1.7],
      [0.18, -0.26],
      [0.169, -0.18],
      [0.176, -0.14],
      [0.156, -0.113],
      [0.164, -0.102],
      [0.162, -0.017],
      [0.148, 0],
      [0, 0],
    ],
    0.91,
  )
  for (let dy of [-0.088, -0.03]) {
    let trim = mesh(wrist, new T.TorusGeometry(0.163, 0.004, 6, 36), stitch, 0, dy)
    trim.rotation.x = pi / 2
    trim.scale.y = 0.91
  }
  let palm = form(
    hand,
    cloth,
    [
      [0, -0.33],
      [0.124, -0.24],
      [0.14, -0.16],
      [0.151, -0.05],
      [0.144, 0.046],
      [0.118, 0.134],
      [0.08, 0.18],
      [0, 0.203],
    ],
    0.78,
  )
  palm.position.set(0.009, -0.01, -0.08)
  palm.rotation.z = 0.18
  for (let k = 0; k < 4; k++) {
    let digit = obj(hand, 0.025, 0.13 - k * 0.083, -0.093)
    digit.rotation.z = 0.066 + k * 0.066
    ell(digit, cloth, -0.135, 0, 0, 0.196 - k * 0.011, 0.048, 0.05)
    ell(digit, cloth, 0.015, 0, 0, 0.057, 0.046, 0.054)
  }
  let thumb = obj(hand, 0.074, -0.107, 0.058)
  thumb.rotation.z = 0.63
  thumb.rotation.x = 0.39
  form(
    thumb,
    cloth,
    [
      [0, -0.114],
      [0.064, -0.077],
      [0.082, -0.019],
      [0.081, 0.052],
      [0.059, 0.12],
      [0.058, 0.151],
      [0.054, 0.166],
      [0.057, 0.177],
      [0.055, 0.217],
      [0.047, 0.251],
      [0.031, 0.27],
      [0.017, 0.276],
      [0, 0.279],
    ],
    0.86,
  )
  let seam = new T.CatmullRomCurve3(
    [
      [0.068, 0, 0.034],
      [0.047, 0.12, 0.028],
      [0.047, 0.19, 0.027],
      [0.038, 0.249, 0.022],
      [0, 0.277, 0],
    ].map((v) => new T.Vector3(...v)),
  )
  mesh(thumb, new T.TubeGeometry(seam, 18, 0.002, 5, false), stitch)
  hand.userData.thumb = thumb
  return hand
}
function leaf(parent, back = false) {
  let g = new T.PlaneGeometry(1, h, 64, 16)
  if (back)
    for (let k = 0; k < g.attributes.uv.count; k++) g.attributes.uv.setX(k, 1 - g.attributes.uv.getX(k))
  let m = mat(0xffffff)
  m.side = back ? T.BackSide : T.FrontSide
  let a = mesh(parent, g, m)
  a.frustumCulled = false
  return a
}
// Integrate a unit tangent along each strip. A delayed corner bends first, then gravity settles the free edge.
function deform(a, f, side, z0, z1, offset = 0) {
  let g = a.geometry,
    pos = g.attributes.position
  let mid = Math.sin(pi * f),
    ang = pi * f
  for (let j = 0; j <= 16; j++) {
    let v = j / 16,
      lag = (v - 0.5) * corner,
      theta = ang + mid * lag * 0.39,
      x = 0,
      z = mix(z0, z1, f) + offset
    for (let i = 0; i <= 64; i++) {
      let u = i / 64,
        arc = theta + mid * (1 - 2 * u) * (0.81 + 0.24 * lag) + 0.32 * Math.exp(-u * 10) * Math.cos(ang)
      if (i) {
        x += Math.cos(arc) / 64
        z += Math.sin(arc) / 64
      }
      let sag = 0.038 * Math.sin(u * pi) * Math.cos(ang) ** 2
      pos.setXYZ(
        65 * j + i,
        side * x,
        h * (0.5 - v) + mid * u * u * (corner * 0.073 + 0.035 * (v - 0.5)),
        z + sag + 0.039 * mid * u * u * lag,
      )
    }
  }
  pos.needsUpdate = true
  g.computeVertexNormals()
}
function setup() {
  scene = new T.Scene()

  cam = new T.PerspectiveCamera(36, 1, 0.05, 30)
  let hemi = new T.HemisphereLight(0xfff6e5, 0xc0cef3, 1.66)
  scene.add(hemi)
  light = new T.DirectionalLight(0xfff0d7, 2.1)
  light.position.set(-2.2, 2.6, 4)
  scene.add(light)
  light.castShadow = true
  Object.assign(light.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2, near: 0.1, far: 12 })
  light.shadow.mapSize.set(1024, 1024)
  light.shadow.normalBias = 0.003
  light.shadow.bias = -0.00015
  light.shadow.radius = 4
  let brass = mat(0xcea360, 0.32)
  brass.metalness = 0.45
  carrier = obj(scene)
  root = obj(carrier)
  folio = obj(root)
  L = obj(folio)
  Rt = obj(folio)
  let binding = mat(book.color, 0.63),
    inside = mat(0x603824)
  let sides = mat(0xffffff)
  sides.map = tex(512, 256, (g, w, h) => {
    let r = rng()
    for (let i = 0; i < h; i++) {
      g.fillStyle = 'hsl(35 43% ' + (48 + r() * 38) + '%)'
      g.fillRect(0, i, w, 1)
    }
    grain(g, w, h, 34)
  })
  let material = [sides, sides, sides, sides, mat(0xeee0bf), inside]
  caseL = block(L, 1.036, 1.417, 0.035, binding, -0.518, 0, 0)
  caseR = block(Rt, 1.036, 1.417, 0.035, binding, 0.518, 0, 0)
  closedFace = skin(L, 1.036, 1.417, mat(0xffffff), -0.518, 0, -0.018)
  closedFace.rotation.y = pi
  closedFace.material.map = coverTexture(book)
  leaves = [
    block(L, 0.988, h - 0.009, 1, material, -0.5, 0, 0.04),
    block(Rt, 0.988, h - 0.009, 1, material, 0.5, 0, 0.04),
  ]
  slip = []
  for (let i = 0; i < 2; i++)
    for (let n = 0; n < 6; n++) {
      let page = block(
        i ? Rt : L,
        1.008 - n * 0.002,
        h + 0.017 - n * 0.0023,
        0.0025,
        mat(n % 2 ? 0xeed6aa : 0xceae7d),
        (i ? 1 : -1) * 0.5,
        0,
        0.033,
      )
      slip.push({ page, n, i })
    }
  spineCover = mesh(folio, new T.CylinderGeometry(0.066, 0.066, 1.41, 32), binding, 0, 0, 0.054)
  let spine = mesh(folio, new T.CylinderGeometry(0.024, 0.024, 1.406, 32), binding, 0, 0, 0.009)
  spine.scale.z = 0.73
  for (let y of [-0.58, -0.54, -0.22, 0.22, 0.54, 0.58])
    mesh(spine, new T.CylinderGeometry(0.025, 0.025, 0.011, 24), brass, 0, y, 0)
  lp = leaf(L, true)
  lp.material.side = T.BackSide
  rp = leaf(Rt)
  front = leaf(folio)
  verso = leaf(folio, true)
  let silk = mat(0x9a201b)
  let ribbon = block(Rt, 0.052, 0.25, 0.006, silk, 0.68, -0.688, 0.024)
  ribbon.rotation.z = -0.072
  limbs = [gloves(-1), gloves(1)]
}
let slip = [],
  spineCover,
  peek = 0,
  peekDest = 0,
  peekFrame = 0
let maps = new Map(),
  mode = 0,
  focus = 0,
  pan = 0,
  zoom = false
const single = () => zoom || view.width / view.height < 1.07
function fill(a, n) {
  if (!maps.has(n)) maps.set(n, printPage(book, pages[n], n))
  a.material.map = maps.get(n)
  a.material.needsUpdate = true
}
function progress() {
  let n = idx + (mode < 0 ? -2 : 0)
  fill(lp, n)
  fill(rp, n + (mode ? 3 : 1))
  if (mode) {
    fill(front, n + 1)
    fill(verso, n + 2)
  }
  for (let [key, t] of maps)
    if (Math.abs(key - idx) > 4) {
      t.dispose()
      maps.delete(key)
    }
}
function draw() {
  if (!scene || flat) return
  let port = single()
  let scale = port ? Math.max(1.19 / cam.aspect, 1.94) : Math.max(1.94, 2.55 / cam.aspect)
  if (view.height <= 520 && !port) scale = Math.max(scale, 2.12)
  let axis = port ? ((mode ? 1 - turn : pan) - 0.5) * smooth(opening) : 0
  let angle = 1 - opening,
    u = mode ? turn : 0,
    swing = Math.sin(opening * pi)
  let frame = scale * (1 + 0.16 * swing)
  cam.position.set(axis, 0, frame / (2 * Math.tan(pi / 10)) + 0.12)
  let pose = reach < 1 && pickup(),
    size = pose ? (pose.height * frame) / 1.417 : 0.84
  let from = pose
    ? new T.Vector3((pose.center.x * frame * cam.aspect) / 2, (pose.center.y * frame) / 2, 0.12)
    : new T.Vector3(0, -frame, 0.12)
  carrier.position.copy(from).lerp(new T.Vector3(0, 0, 0.12), reach)
  carrier.scale.setScalar(mix(size, 1, reach))
  carrier.quaternion.copy(pose?.rotation || new T.Quaternion()).slerp(new T.Quaternion(), reach)
  root.position.set(-angle * 0.518, -0.054 * Math.sin(reach * pi), -0.1235)
  root.rotation.set(
    -0.109 * reach + swing * 0.08,
    -0.074 * angle * reach,
    -0.018 * reach - 0.061 * swing,
    'ZYX',
  )
  L.rotation.y = angle * pi
  let spread = (idx + (mode < 0 ? -2 : 0) + 2 * u) / Math.max(2, pages.length - 2)
  let a = 0.033 + 0.09 * spread,
    b = 0.156 - a
  L.position.z = (a + b + 0.091) * angle
  spineCover.scale.x = 0.33 + 0.67 * angle
  spineCover.scale.z = 0.35 + angle * 1.5
  spineCover.position.z = 0.006 + 0.11 * angle
  spineCover.position.x = -0.013 * angle
  for (let { page, n, i } of slip) {
    page.position.z = 0.018 + (i ? b : a) * (0.39 + 0.105 * n)
    page.position.x = (i ? 1 : -1) * (0.5 + 0.003 * Math.sin(n + 1))
  }
  leaves.forEach((v, i) => {
    v.scale.z = i ? b : a
    v.position.z = 0.018 + v.scale.z / 2
  })
  deform(lp, peek < 0 && !mode ? -peek : 0, -1, a + 0.02, a + 0.02)
  deform(rp, peek > 0 && !mode ? peek : 0, 1, b + 0.02, b + 0.02)
  front.visible = verso.visible = !!mode
  if (mode) {
    deform(front, u, 1, b + 0.022, a + 0.022)
    deform(verso, u, 1, b + 0.022, a + 0.022)
  }
  for (let [i, m] of limbs.entries()) {
    let release = mode ? Math.sin(pi * turn) ** 0.6 : Math.abs(peek) * 6
    let grasp = smooth(reach * 2.5),
      side = i ? 1 : -1
    let support = i ? 1 : smooth((opening - 0.31) / 0.69)
    m.position.x = side * (0.052 + 0.989 * support + (1 - grasp) * 0.28 + 0.042 * release)
    m.position.y = -0.54 - (1 - grasp) * 1.32 - (1 - support) * 0.096 - 0.028 * release
    m.position.z = -0.038 - (1 - support) * 0.135
    m.rotation.z = side * (0.16 * release + (1 - support) * 0.36)
    let thumb = m.userData.thumb
    thumb.position.z = (i ? mix(0.24, b, smooth(opening * 4)) : a) + 0.013 + 0.04 * release
    thumb.rotation.z = 0.63 - 0.41 * release - (1 - support) * 0.58
    m.visible = reach > 0
  }
  R.render(scene, cam)
}
function resize() {
  if (!R || reader.hidden || flat) return
  toolbar()
  R.setPixelRatio(Math.min(2, devicePixelRatio))
  R.setSize(view.width, view.height, false)
  cam.aspect = view.width / view.height
  cam.updateProjectionMatrix()
  draw()
}
function animate(ms, cb, done) {
  let id = ++epoch,
    t = performance.now()
  working = true
  function step(now) {
    if (epoch !== id) return
    let x = reduce.matches ? 1 : clamp((now - t) / ms)
    cb(x)
    draw()
    if (x < 1) requestAnimationFrame(step)
    else {
      working = false
      done?.()
    }
  }
  requestAnimationFrame(step)
}
let prepare = 0
function mark() {
  clearTimeout(prepare)
  let queue = [idx + 2, idx + 3, idx - 1, idx - 2]
  function prefetch() {
    if (drag || flat || !scene) return
    if (!working) {
      let n = queue.shift()
      if (pages[n] && !maps.has(n)) maps.set(n, printPage(book, pages[n], n))
    }
    if (queue.length) prepare = setTimeout(prefetch, 100)
  }
  if (!flat) prepare = setTimeout(prefetch, 250)
  set('read:' + book.id, {
    index: idx,
    focus,
    title: pages[idx].title,
    version: book.version,
    time: Date.now(),
  })
  listener?.('mark', book)
}
function toolbar() {
  $('prev').disabled = !idx && (!single() || !focus)
  $('next').disabled = idx + 2 >= pages.length && (!single() || !!focus)
  $('focus').hidden = flat || view.width / view.height < 1.07
  $('focus').textContent = zoom ? tr('Deux pages', 'Spread') : tr('Une page', 'Single page')
  $('count').title = tr('Sommaire', 'Contents')
  $('count').textContent =
    '☰  ' + (single() ? idx + 1 + focus : idx + 1 + ' – ' + (idx + 2)) + ' / ' + pages.length
  $('read').textContent = flat ? tr('Livre 3D', '3D book') : tr('Texte', 'Text')
  $('save').textContent = get('pin:' + book.id, false) ? tr('✓ Suivi', '✓ Saved') : tr('☆ Suivre', '☆ Save')
  $('foot').hidden = flat
  plain.hidden = !flat
  desk.hidden = flat
  $('source').textContent = tr('Sources', 'Sources')
  $('title').textContent = book.name + ' • ' + book.status
}
function start(dir) {
  peekDest = peek = 0
  if (!dir || flat || working || mode || idx + dir * 2 < 0 || idx + dir * 2 >= pages.length) return false
  if (single() && ((dir > 0 && !focus) || (dir < 0 && focus))) return false
  mode = dir
  turn = dir === 1 ? 0 : 1
  corner = 0.84
  progress()
  return true
}
function finish(commit = true, speed = 1) {
  if (!mode) return
  let s = turn,
    t = mode > 0 === commit ? 1 : 0,
    c = corner
  sound()
  animate(
    (310 + Math.abs(t - s) * 540) / speed,
    (x) => {
      turn = mix(s, t, smooth(x))
      corner = c * (1 - 0.3 * x) + Math.sin(pi * x) * 0.3
    },
    () => {
      if (commit) {
        idx += mode * 2
        focus = pan = mode > 0 ? 0 : 1
      }
      mode = turn = 0
      progress()
      draw()
      toolbar()
      mark()
    },
  )
}
function flip(d) {
  if (flat || working || drag || mode) return
  if (single() && ((d === 1 && !focus) || (d === -1 && focus))) {
    let s = focus
    focus = 1 - focus
    animate(
      385,
      (x) => (pan = mix(s, focus, smooth(x))),
      () => {
        toolbar()
        mark()
      },
    )
    return
  }
  if (start(d)) finish()
}
function edgeLift(v) {
  peekDest = v
  if (peekFrame || reduce.matches) return
  function step() {
    peekFrame = 0
    if (reader.hidden || flat || working || drag || mode || !scene) {
      peek = peekDest = 0
      return
    }
    peek = mix(peek, peekDest, 0.27)
    if (Math.abs(peek - peekDest) < 0.0006) peek = peekDest
    draw()
    if (peek !== peekDest) peekFrame = requestAnimationFrame(step)
  }
  if (peek !== v) peekFrame = requestAnimationFrame(step)
}
function cleanup() {
  clearTimeout(prepare)
  peek = peekDest = 0
  cancelAnimationFrame(peekFrame)
  peekFrame = 0
  epoch++
  drag = null
  mode = 0
  working = false
  reader.hidden = true
  closed = true
  document.body.classList.remove('reading')
  if (scene) {
    dispose(scene)
    light.shadow.dispose()
    scene = null
  }
  for (let t of maps.values()) t.dispose()
  maps.clear()
  listener?.('leave', book)
}
function leave() {
  if (closed) return
  if (flat || opening !== 1 || drag || mode || working) {
    cleanup()
    return
  }
  peek = peekDest = 0
  sound('close')
  animate(
    850,
    (t) => {
      opening = 1 - smooth(t / 0.64)
      reach = 1 - smooth((t - 0.62) / 0.38)
    },
    cleanup,
  )
}
function textOnly(sources = false) {
  if (!scene) {
    if (sources) $('citations').scrollIntoView()
    return
  }
  if (drag) return
  if (working) {
    epoch++
    working = false
    opening = 1
    mode = turn = 0
    reach = 1
    progress()
  }
  $('chapters').hidden = true
  flat = sources || !flat
  toolbar()
  if (flat) {
    plain.focus()
    let anchor = pages[idx + focus]?.anchors?.[0] || pages[idx + 1]?.anchors?.[0]
    plain.scrollTop = sources
      ? $('citations').offsetTop
      : anchor
        ? Math.max(0, $('para-' + anchor).offsetTop - 85)
        : 0
  } else resize()
}
export function readBook(data, fn, text = false, anchor = '') {
  listener = fn
  book = data
  closed = false
  reach = 0
  focus = pan = 0
  reader.hidden = false
  idx = 0
  document.body.classList.add('reading')
  turn = mode = 0
  opening = 0
  pages = paginate(book)
  let old = get('read:' + book.id, null)
  if (old && pages[old.index]?.title === old.title) {
    idx = old.index
    focus = pan = old.focus || 0
  }
  const jump = pages.findIndex((p) => p.anchors?.includes(anchor))
  if (jump >= 0) {
    idx = jump - (jump % 2)
    focus = pan = jump % 2
  }
  plain.innerHTML =
    '<p class="sub">' +
    esc(book.room + ' / ' + book.status) +
    '</p><h1>' +
    esc(book.title) +
    '</h1>' +
    book.sections
      .map(
        ([t, ...p], section) =>
          '<h3>' +
          esc(t) +
          '</h3>' +
          p
            .map(
              (s, n) =>
                '<p id="para-' +
                section +
                '-' +
                n +
                '"><button class="bookmark" data-anchor="' +
                section +
                '-' +
                n +
                '"></button>' +
                esc(s) +
                '</p>',
            )
            .join(''),
      )
      .join('') +
    '<h3 id="citations">Sources</h3>' +
    book.refs
      .map((a) => '<p><a target="_blank" rel="noopener" href="' + esc(a.u) + '">' + esc(a.t) + '</a></p>')
      .join('') +
    '<p class="sub">Unknownpedia · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></p>'
  const key = 'passages:' + book.id
  for (let button of plain.querySelectorAll('.bookmark')) {
    let a = button.dataset.anchor
    function update() {
      let saved = !!get(key, {})[a]
      button.textContent = saved ? '★' : '☆'
      button.setAttribute('aria-pressed', String(saved))
      button.title = tr('Marquer le passage', 'Bookmark passage')
      button.setAttribute('aria-label', button.title)
    }
    button.onclick = () => {
      let saved = get(key, {}),
        [section, n] = a.split('-').map(Number)
      if (saved[a]) delete saved[a]
      else saved[a] = { excerpt: book.sections[section][1 + n].slice(0, 125), version: book.version }
      set(key, saved)
      update()
    }
    update()
  }
  $('chapters').hidden = true
  $('count').onclick = () => {
    if (working || drag) return
    let drawer = $('chapters')
    drawer.hidden = !drawer.hidden
    drawer.replaceChildren()
    for (let [i, p] of pages.entries()) {
      let b = document.createElement('button')
      b.textContent = i + 1 + '   ·   ' + p.title
      b.onclick = () => {
        idx = i - (i % 2)
        focus = pan = i % 2
        drawer.hidden = true
        sound()
        progress()
        draw()
        toolbar()
        mark()
      }
      drawer.appendChild(b)
    }
  }
  $('back').textContent = tr('← Ranger', '← Return')
  $('focus').onclick = () => {
    zoom = !zoom
    resize()
  }
  $('back').onclick = leave
  $('prev').onclick = () => flip(-1)
  $('next').onclick = () => flip(1)
  $('save').onclick = () => {
    set('pin:' + book.id, !get('pin:' + book.id, false))
    toolbar()
    mark()
  }
  $('read').onclick = () => textOnly()
  $('source').onclick = () => textOnly(true)

  try {
    if (!R) {
      R = new T.WebGLRenderer({ canvas: desk, antialias: true, alpha: true })
      R.shadowMap.enabled = true
      R.shadowMap.type = T.PCFShadowMap
    }
    setup()
    flat = text
  } catch (e) {
    console.warn(e)
    flat = true
    scene = null
  }
  toolbar()
  $('read').hidden = !scene
  plain.scrollTop = 0
  mark()
  if (flat && jump >= 0) $('para-' + anchor)?.scrollIntoView()
  $('back').focus()
  if (scene) {
    progress()
    resize()
    if (flat) {
      opening = reach = 1
      return
    }
    sound('cover')
    let sounded = false
    animate(1320, (t) => {
      reach = smooth(t / 0.44)
      opening = smooth((t - 0.39) / 0.61)
      if (!sounded && t > 0.4) {
        sounded = true
        sound('open')
      }
    })
  }
}
desk.onpointerdown = (e) => {
  const point = view.point(e)
  if (working || drag || flat || e.button !== 0) return
  desk.setPointerCapture(e.pointerId)
  peekDest = peek = 0
  drag = { x: point.x, y: point.y, id: e.pointerId, time: performance.now() }
}
desk.onpointerleave = () => edgeLift(0)
desk.onpointermove = (e) => {
  const point = view.point(e)
  if (!drag && !working && !flat && e.pointerType === 'mouse' && !single()) {
    let x = (point.x - view.width * 0.5) / view.height,
      y = point.y / view.height
    corner = (y - 0.5) * 2
    let near =
      Math.abs(x) > 0.39 && Math.abs(x) < 0.61 && Math.abs(y - 0.5) > 0.146 && Math.abs(y - 0.5) < 0.4
    desk.style.cursor = near ? 'grab' : 'pointer'
    edgeLift(near && (x > 0 ? idx + 2 < pages.length : idx > 0) ? Math.sign(x) * 0.019 : 0)
  }
  if (!drag || drag.id !== e.pointerId || working) return
  let dx = drag.x - point.x,
    dy = drag.y - point.y
  if (!mode && Math.abs(dx) > 6) start(Math.sign(dx))
  if (mode) {
    turn = clamp((mode < 0 ? 1 : 0) + dx / Math.min(view.width * 0.67, view.height * 0.95))
    corner = clamp((drag.y / view.height - 0.5) * 2.5 + dy / view.height, -1.2, 1.2)
    draw()
  }
}
desk.onpointerup = (e) => {
  const point = view.point(e)
  if (!drag || drag.id !== e.pointerId) return
  let dx = drag.x - point.x,
    dt = performance.now() - drag.time
  drag = null
  if (mode) finish(Math.abs(dx) > view.width * 0.15 || (Math.abs(dx) > 32 && dt < 350))
  else if (Math.abs(dx) > 32 && single()) flip(Math.sign(dx))
  else if (Math.abs(dx) < 9) {
    let u = point.x / view.width
    if (single() || Math.abs(u - 0.5) > 0.045) flip(u < 0.5 ? -1 : 1)
  }
}
desk.oncontextmenu = (e) => e.preventDefault()
desk.onpointercancel = desk.onlostpointercapture = () => {
  if (!drag) return
  drag = null
  if (mode && !working) finish(false)
}
addEventListener('blur', desk.onpointercancel)
desk.onwheel = (e) => {
  if (Math.abs(e.deltaY) > 20) flip(Math.sign(e.deltaY))
}
addEventListener('keydown', (e) => {
  if (reader.hidden) return
  if (e.key === 'Escape') {
    if (!$('chapters').hidden) $('chapters').hidden = true
    else leave()
  }
  if (e.key === 'ArrowRight') flip(1)
  if (e.key === 'ArrowLeft') flip(-1)
})
addEventListener('resize', () => {
  if (drag) desk.onpointercancel()
  resize()
})
