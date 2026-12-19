import { T, pi, tr, rng, reduce, dispose, clamp } from './common.js'

export const experiments = ['univers', 'conscience']
let renderer
function lights(scene, points, colors, radii, phases, neural) {
  const g = new T.BufferGeometry()
  for (const [name, array, size] of [
    ['position', points, 3],
    ['tint', colors, 3],
    ['radius', radii, 1],
    ['phase', phases, 1],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(array, size))
  const clock = { value: 0 }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { clock, neural: { value: neural ? 1 : 0 } },
    vertexShader: `
 uniform float clock,neural;
 attribute vec3 tint;
 attribute float radius,phase;
 varying vec3 color;
 void main(){
 vec3 p=position;
 float light=1.;
 if(neural>.5){
   float pulse=clock*.53-phase*.73;
   light=.52+5.*exp(-abs(pulse)*25.);
 }else{
   float a=clock*.14+.48*sin(clock*.32)/(.43+length(p));
   p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
   light=.8+.2*cos(clock*2.+phase);
 }
 vec4 mv=modelViewMatrix*vec4(p,1.);
 color=light*tint;
 gl_Position=projectionMatrix*mv;
 gl_PointSize=clamp(radius*5./(-mv.z),1.,104.);
 }`,
    fragmentShader: `
 varying vec3 color;
 void main(){
 float r=length(gl_PointCoord-.5);
 gl_FragColor=vec4(color*exp(-r*r*22.),1.);
 }`,
  })
  scene.add(new T.Points(g, material))
  return clock
}
function model(scene, neural) {
  const points = [],
    colors = [],
    radii = [],
    phases = [],
    rand = rng(8424)
  function dot(p, c, r, s) {
    points.push(p.x, p.y, p.z)
    colors.push(c.r, c.g, c.b)
    radii.push(r)
    phases.push(s)
  }
  const gold = new T.Color(0xffc167),
    ice = new T.Color(0x82cfff),
    blue = new T.Color(0x6295fd)
  const V = (...a) => new T.Vector3(...a)
  const noise = () => rand() + rand() + rand() - 1.5
  if (!neural) {
    // An illustrative spiral disk and central bulge, with differential rotation.
    for (let i = 0; i < 22500; i++) {
      const r = rand() ** 0.76 * 2.15,
        a = r * 3.1 + ((i % 3) * pi * 2) / 3 + noise() * (i % 4 ? 0.43 : 1.9)
      const p = V(Math.cos(a) * r, noise() * (0.047 + 0.24 * Math.exp(-5 * r)), Math.sin(a) * r)
      const c = gold
        .clone()
        .lerp(i % 3 ? blue : ice, clamp(r * 1.03))
        .multiplyScalar(0.13 + 0.64 * rand())
      if (i % 11 === 0) c.set(0xffdba0)
      if (i % 27 === 0) c.set(0xff7595)
      const haze = i % 6 === 0
      dot(p, c.multiplyScalar(haze ? 0.027 : 1), haze ? 21 : 1.4 + rand() ** 6 * 4, rand() * 6)
    }
  } else {
    // Branches inherit a propagation delay. Sparks travel outward in sequence.
    function strand(start, dir, length, width, depth, phase) {
      let p = start.clone()
      const v = dir.clone().normalize(),
        count = Math.ceil(125 * length)
      for (let j = 0; j < count; j++) {
        if (j % 8 === 0) v.add(V(noise(), noise(), noise()).multiplyScalar(0.22)).normalize()
        p.addScaledVector(v, length / count)
        const f = j / count
        dot(p, ice.clone().multiplyScalar(0.36), width * (1 - 0.45 * f), phase + 0.22 * f)
        if (j % 7 === 0) dot(p, blue.clone().multiplyScalar(0.09), width * 4, phase + 0.22 * f)
        if (depth && j === Math.floor(count * 0.56))
          strand(
            p,
            v.clone().add(V(noise(), noise(), noise()).multiplyScalar(1.7)),
            length * 0.66,
            width * 0.83,
            depth - 1,
            phase + 0.12,
          )
      }
      if (depth) strand(p, v, length * 0.84, width * 0.77, depth - 1, phase + 0.22)
    }
    for (let i = 0; i < 6; i++) {
      const p = [
        V(-0.83, 0.07, 0),
        V(0.83, 0.23, 0.09),
        V(0.22, -0.52, -0.72),
        V(-1.76, -0.55, -0.4),
        V(1.8, -0.4, -0.54),
        V(-0.07, 0.71, -0.9),
      ][i]
      const t = i * 0.13
      for (let k = 0; k < 110; k++)
        dot(p.clone().add(V(noise(), noise(), noise()).multiplyScalar(0.086)), gold, 3 + rand() * 5, t)
      dot(p, gold, 61, t)
      for (let j = 0; j < 11; j++) {
        const a = (j * 2 * pi) / 11 + rand() * 0.29
        strand(p, V(Math.cos(a), Math.sin(a), noise()), 0.23 + 0.32 * rand(), 3.4, 2, t)
      }
    }
  }
  return lights(scene, points, colors, radii, phases, neural)
}

// The record remains readable if a second WebGL context cannot be allocated.
export function exhibit(id, container) {
  if (!experiments.includes(id)) return
  const neural = id === 'conscience'
  const figure = document.createElement('figure'),
    caption = document.createElement('figcaption')
  const title = neural ? tr('Réseau de neurones', 'Neural network') : tr('Galaxie spirale', 'Spiral galaxy')
  caption.textContent = title + tr(' · Illustration 3D', ' · 3D illustration')
  const button = document.createElement('button')
  button.textContent = neural
    ? tr('Envoyer une impulsion', 'Send a pulse')
    : tr('Vue de profil', 'Edge-on view')
  try {
    renderer ??= new T.WebGLRenderer({ antialias: true, alpha: false })
  } catch {
    return
  }
  const canvas = renderer.domElement,
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(29, 1, 0.05, 30)
  canvas.tabIndex = 0
  canvas.setAttribute(
    'aria-label',
    title + tr(' · Glisse ou utilise les flèches pour tourner', ' · Drag or use arrows to rotate'),
  )
  caption.append(button)
  figure.append(canvas, caption)
  container.querySelector('h1').after(figure)
  const clock = model(scene, neural)
  let spin = 0,
    pitch = neural ? 0 : 0.53,
    auto = 0,
    side = false,
    raf = 0,
    start = performance.now(),
    drag
  function draw(now) {
    cancelAnimationFrame(raf)
    const t = (now - start) * 0.001
    clock.value = reduce.matches ? auto : t
    scene.rotation.set(
      pitch,
      spin + (neural && !reduce.matches ? 0.12 * Math.sin(t * 0.72) : 0),
      neural ? 0 : 0.14,
      'XYZ',
    )
    renderer.render(scene, camera)
    if (!reduce.matches && !document.hidden) raf = requestAnimationFrame(draw)
  }
  function fit() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.setSize(w, h, false)
    renderer.setClearColor(0x050d20)
    camera.aspect = w / h
    camera.position.z = Math.max(4.8, 9.4 / camera.aspect)
    camera.updateProjectionMatrix()
    draw(performance.now())
  }
  function rotate(x, y) {
    spin += x
    pitch = clamp(pitch + y, -1.55, 1.55)
    draw(performance.now())
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    drag = e
  }
  canvas.onpointermove = (e) => {
    if (drag?.pointerId === e.pointerId) {
      rotate((e.clientX - drag.clientX) * 0.013, (e.clientY - drag.clientY) * 0.012)
      drag = e
    }
  }
  canvas.onlostpointercapture = () => (drag = null)
  canvas.onkeydown = (e) => {
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    rotate(
      e.key === 'ArrowRight' ? 0.2 : e.key === 'ArrowLeft' ? -0.2 : 0,
      e.key === 'ArrowDown' ? 0.15 : e.key === 'ArrowUp' ? -0.15 : 0,
    )
  }
  button.onclick = () => {
    if (neural) {
      start = performance.now()
      auto = (auto + 0.42) % 1.95
    } else {
      side = !side
      pitch = side ? 0.035 : 0.53
      button.textContent = side ? tr('Vue oblique', 'Oblique view') : tr('Vue de profil', 'Edge-on view')
    }
    draw(performance.now())
  }
  const resize = new ResizeObserver(fit)
  resize.observe(canvas)
  document.addEventListener('visibilitychange', fit)
  reduce.addEventListener('change', fit)
  fit()
  return () => {
    cancelAnimationFrame(raf)
    resize.disconnect()
    document.removeEventListener('visibilitychange', fit)
    reduce.removeEventListener('change', fit)
    canvas.onpointerdown = canvas.onpointermove = canvas.onkeydown = canvas.onlostpointercapture = null
    dispose(scene)
    figure.remove()
  }
}
