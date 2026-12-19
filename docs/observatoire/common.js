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
// Unlock audio on a user gesture. Samples stay local, including in the portable build.
let ctx,
  master,
  echo,
  nextChord,
  phrase = 0,
  lastStep = -1
let on = get('sound', true),
  music = get('music', true)
const clips = new Map()
const effects = [
  'bookOpen',
  'bookClose',
  'bookFlip1',
  'bookFlip2',
  'bookFlip3',
  'cloth1',
  ...Array.from({ length: 5 }, (_, i) => 'footstep_wood_00' + i),
]
function unlock() {
  if (!on || !window.AudioContext || document.hidden || ctx?.state === 'running') return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.6
    master.connect(ctx.destination)
    echo = ctx.createConvolver()
    let impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.65), ctx.sampleRate)
    for (let ch = 0; ch < 2; ch++) {
      let a = impulse.getChannelData(ch)
      for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length) ** 4
    }
    echo.buffer = impulse
    let wet = ctx.createGain()
    wet.gain.value = 0.24
    echo.connect(wet).connect(master)
    musicBus = ctx.createGain()
    musicBus.connect(master)
    musicBus.connect(echo)
    for (let name of effects) {
      let path = 'audio/' + name + '.mp3'
      clips.set(
        name,
        fetch(window.obsAudio?.[path] || path)
          .then((r) => r.arrayBuffer())
          .then((a) => ctx.decodeAudioData(a))
          .catch(() => null),
      )
    }
    score()
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}
// Original chamber music. Staggered fifths and a sparse upper voice drift over a low pedal.
function score() {
  clearTimeout(nextChord)
  if (!ctx || !on || !music || document.hidden) return
  let harmony = [
    [38, 45, 53, 64],
    [34, 41, 57, 62],
    [36, 43, 52, 60],
    [33, 40, 55, 60],
    [38, 45, 53, 65],
    [41, 48, 57, 64],
    [31, 38, 53, 62],
    [33, 40, 52, 59],
  ][phrase++ % 8]
  for (let i = 0; i < 5; i++) {
    let high = i >= 3,
      n = i === 4 ? harmony[2] + 12 : harmony[i]
    let t = ctx.currentTime + [0, 0.41, 1.3, 2.1, 4.5][i],
      end = t + (high ? 3.8 : 9.5)
    let o = ctx.createOscillator(),
      gain = ctx.createGain()
    o.frequency.value = 440 * 2 ** ((n - 69) / 12)
    o.type = high ? 'sine' : 'triangle'
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(high ? 0.026 : 0.042, t + (high ? 0.075 : 2.3))
    gain.gain.exponentialRampToValueAtTime(0.0001, end)
    o.connect(gain).connect(musicBus)
    o.start(t)
    o.stop(end)
  }
  nextChord = setTimeout(score, 6800)
}
// A pawl striking a tooth, a quieter return stroke and a short brass ring.
let lastClick = -1
function ratchet() {
  const time = ctx.currentTime
  if (time - lastClick < 0.029) return
  lastClick = time
  for (const [delay, hz, level, decay] of [
    [0, 172, 0.32, 0.048],
    [0, 1570, 0.19, 0.021],
    [0.023, 835, 0.13, 0.035],
    [0.004, 2860, 0.06, 0.105],
  ]) {
    const t = time + delay,
      o = ctx.createOscillator(),
      gain = ctx.createGain()
    o.type = hz === 2860 ? 'sine' : 'triangle'
    o.frequency.setValueAtTime(hz * (0.98 + Math.random() * 0.04), t)
    o.frequency.exponentialRampToValueAtTime(hz * 0.79, t + decay)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(level, t + 0.001)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + decay)
    o.connect(gain).connect(master)
    gain.connect(echo)
    o.start(t)
    o.stop(t + decay)
  }
}
export async function sound(k = 'page') {
  if (!on || !ctx || document.hidden) return
  if (k === 'ratchet') return ratchet()
  let step = k === 'step'
  if (step) lastStep = (lastStep + 1 + Math.floor(Math.random() * 4)) % 5
  let name = step
    ? 'footstep_wood_00' + lastStep
    : k === 'page'
      ? 'bookFlip' + (1 + Math.floor(Math.random() * 3))
      : { open: 'bookOpen', close: 'bookClose', cover: 'cloth1' }[k]
  let start = performance.now(),
    pan = step ? (lastFoot *= -1) : 0
  let data = await clips.get(name)
  if (!data || !on || document.hidden || performance.now() - start > 300) return
  let src = ctx.createBufferSource(),
    gain = ctx.createGain(),
    stereo = ctx.createStereoPanner()
  src.buffer = data
  src.playbackRate.value = (step ? 0.81 : 0.88) + Math.random() * 0.13
  gain.gain.value = step ? 0.46 : 0.72
  stereo.pan.value = pan
  src.connect(gain).connect(stereo).connect(master)
  stereo.connect(echo)
  src.start()
}
let lastFoot = 0.19,
  musicBus
export function toggleMusic() {
  music = !music
  set('music', music)
  if (ctx) {
    musicBus.gain.setTargetAtTime(music ? 1 : 0, ctx.currentTime, 0.16)
    score()
  }
}
export function audioButton() {
  let b = $('sound')
  function refresh() {
    b.classList.toggle('active', on)
    b.title = on ? tr('Couper le son', 'Mute') : tr('Activer le son', 'Unmute')
    b.setAttribute('aria-pressed', String(on))
    b.textContent = on ? '♫' : '♪'
  }
  refresh()
  b.onclick = () => {
    on = !on
    set('sound', on)
    if (on) {
      if (ctx) score()
      unlock()
      sound('cover')
    } else {
      clearTimeout(nextChord)
      ctx?.suspend()
    }
    refresh()
  }
  for (let event of ['pointerdown', 'keydown']) addEventListener(event, unlock, true)
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return
    if (document.hidden) {
      clearTimeout(nextChord)
      ctx.suspend()
    } else if (on) {
      unlock()
      score()
    }
  })
}
export function dispose(root, retained) {
  let items = new Set()
  root.traverse((o) => {
    if (o.isInstancedMesh) items.add(o)
    if (o.geometry) items.add(o.geometry)
    for (let m of [o.material].flat())
      if (m) {
        items.add(m)
        for (let k of Object.values(m)) if (k?.isTexture && !retained?.has(k)) items.add(k)
      }
  })
  items.forEach((x) => x.dispose())
}
