import * as T from '../labo/vendor/three.module.js'
export { T }
export const $ = (s) => document.getElementById(s),
  pi = Math.PI,
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
  mix = (a, b, t) => a + (b - a) * t,
  reduce = matchMedia('(prefers-reduced-motion: reduce)'),
  D = window.library
export function get(k, d) {
  try {
    return JSON.parse(localStorage.getItem('obs:' + k)) ?? d
  } catch {
    return d
  }
}
export function set(k, x) {
  try {
    localStorage.setItem('obs:' + k, JSON.stringify(x))
  } catch {}
}
const locale = new URLSearchParams(location.search).get('lang')
export const lang = ['fr', 'en'].includes(locale) ? locale : get('lang', 'fr'),
  tr = (a, b) => (lang === 'en' ? b : a),
  loc = (o) => o?.[lang] || o?.en || o?.fr || o || ''
export const esc = (x) =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export function rng(seed = 1) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function tex(w, h, draw) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  let g = c.getContext('2d')
  draw(g, w, h)
  let t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
export function grain(g, w, h, v = 13) {
  let a = g.getImageData(0, 0, w, h),
    r = rng(12)
  for (let i = 0; i < a.data.length; i += 4) {
    let n = (r() - 0.5) * v
    for (let j = 0; j < 3; j++) a.data[i + j] += n
  }
  g.putImageData(a, 0, 0)
}
export function wood() {
  return tex(512, 512, (g, w, h) => {
    let r = rng(5)
    g.fillStyle = '#885135'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 1300; i++) {
      let y = r() * h
      g.strokeStyle = r() < 0.5 ? '#260c0470' : '#e795442c'
      g.lineWidth = r() * 1.7
      g.beginPath()
      for (let x = 0; x <= w; x += 8)
        g.lineTo(x, y + 3 * Math.sin(x * 0.019 + y * 0.032) + Math.sin(y * 0.2 + x * 0.05) + r())
      g.stroke()
    }
    grain(g, w, h, 16)
  })
}
export function ornament(g, x, y, r, n = 12) {
  g.save()
  g.translate(x, y)
  for (let i = 0; i < n; i++) {
    g.rotate((pi * 2) / n)
    g.beginPath()
    g.ellipse(0, -r * 0.51, r * 0.18, r * 0.48, 0, 0, 2 * pi)
    g.stroke()
  }
  for (let d of [0.15, 0.79, 1, 1.05]) {
    g.beginPath()
    g.arc(0, 0, r * d, 0, 2 * pi)
    g.stroke()
  }
  g.restore()
}
let ctx,
  master,
  on = get('sound', false)
function audio() {
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.45
    master.connect(ctx.destination)
    let noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
      a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    let b = ctx.createBufferSource(),
      f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 180
    b.buffer = noise
    b.loop = true
    b.connect(f).connect(master)
    b.start()
  }
  if (ctx.state === 'suspended') ctx.resume()
}
export function sound(k = 'page') {
  if (!on || !window.AudioContext) return
  audio()
  let t = ctx.currentTime,
    b = ctx.createBufferSource(),
    d = k === 'page' ? 0.54 : 0.25,
    a = ctx.createBuffer(1, Math.floor(ctx.sampleRate * d), ctx.sampleRate)
  let v = a.getChannelData(0)
  for (let i = 0; i < v.length; i++) {
    let x = i / v.length
    v[i] = (Math.random() * 2 - 1) * Math.pow(Math.sin(pi * x), 2) * (0.15 + 0.1 * Math.sin(x * 20))
  }
  let f = ctx.createBiquadFilter()
  f.type = k === 'page' ? 'bandpass' : 'lowpass'
  f.frequency.value = k === 'page' ? 2600 : 410
  f.frequency.exponentialRampToValueAtTime(k === 'page' ? 650 : 86, t + d)
  b.buffer = a
  b.connect(f).connect(master)
  b.start()
}
export function audioButton() {
  let b = $('sound')
  b.classList.toggle('active', on)
  b.title = tr('Son', 'Sound')
  b.setAttribute('aria-pressed', String(on))
  b.onclick = () => {
    on = !on
    set('sound', on)
    if (on) sound()
    else ctx?.suspend()
    audioButton()
  }
}
export function dispose(root) {
  let items = new Set()
  root.traverse((o) => {
    if (o.isInstancedMesh) items.add(o)
    if (o.geometry) items.add(o.geometry)
    for (let m of [o.material].flat())
      if (m) {
        items.add(m)
        for (let k of Object.values(m)) if (k?.isTexture) items.add(k)
      }
  })
  items.forEach((x) => x.dispose())
}
