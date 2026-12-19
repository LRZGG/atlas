import { T, reduce, smooth, rng, clamp } from './common.js'
import { N, X, Z, reliefData } from './density.js'
import { palette } from './regions.js'

// Position in the data texture is (column, row), not a world-space distance.
const lift = 0.048
const vertexPrelude = `
uniform sampler2D field;
uniform vec4 grid;
uniform float time,blend,flash,rise,lift,resolution,selected,spacing;
uniform vec3 inks[4],focus;
varying vec3 tint;
varying float height,glint;
vec3 sampleField(vec2 p) {
 ivec2 i=ivec2(floor(p));
 vec2 f=fract(p);
 // Match the diagonal shared by the two triangles of each grid cell.
 if(f.x+f.y>1.){
   i+=ivec2(1); f-=1.;
 }
 vec2 a=texelFetch(field,i,0).rg;
 vec2 b=texelFetch(field,i+ivec2(int(sign(f.x)),0),0).rg;
 vec2 c=texelFetch(field,i+ivec2(0,int(sign(f.y))),0).rg;
 vec2 h=a+abs(f.x)*(b-a)+abs(f.y)*(c-a);
 height=mix(h.x,h.y,blend);
 vec2 xz=grid.xy+p*grid.zw;
 int area=int(texelFetch(field,ivec2(p+.5),0).b);
 float selectedWeight=selected<0.?1.:(abs(float(area)-selected)<.5?1.18:.32);
 float attention=1.-smoothstep(.0,1.96,distance(xz,focus.xz));
 glint=flash*smoothstep(.002,.13,h.y-h.x);
 tint=inks[area]*selectedWeight*(1.+attention*.43)+glint*.34;
 return vec3(xz.x,lift+height*rise,xz.y);
}`
function emissive(uniforms, vertexShader, fragmentShader) {
  const m = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertexPrelude + vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
  m.forceSinglePass = true
  return m
}
function place(group, mesh, name, order) {
  mesh.name = name
  mesh.frustumCulled = false
  mesh.renderOrder = order
  group.add(mesh)
  return mesh
}

// Stable jittered samples. Each threshold is uniform on [0,8], so the
// expected number of lit particles in a patch is proportional to its height.
function cloud(group, u) {
  const random = rng(616),
    samples = new Float32Array((N - 1) ** 2 * 4 * 3)
  let i = 0
  for (let y = 0; y < N - 1; y++)
    for (let x = 0; x < N - 1; x++) {
      for (let j = 0; j < 4; j++) {
        samples[i++] = x + random()
        samples[i++] = y + random()
        samples[i++] = random() * 8
      }
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.BufferAttribute(samples, 3))
  const m = emissive(
    u,
    `
 varying float strength,farView,falloff;
 void main(){
   vec3 p=sampleField(position.xy);
   float weight=smoothstep(-.07,.07,height-position.z);
   if(weight<=0.||height<.055){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
   vec4 v=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*v;
   float scatter=fract(position.z*17.53);
   float twinkle=.84+.16*sin(time*1.5+position.x*11.+position.y);
   // Grazing views pack many samples into one pixel.
   float incidence=abs(cameraPosition.y-p.y)/length(v.xyz);
   float exposure=mix(.37,1.,smoothstep(.0,.68,incidence));
   strength=weight*twinkle*exposure*(.23+height*.043+pow(scatter,9.)*.68+glint*.44);
   farView=smoothstep(4.,15.,-v.z/spacing);
   float size=9.8*resolution*spacing*(.82+scatter*.65)*12./max(-v.z,1.);
   gl_PointSize=clamp(size*(1.-.12*farView),4.3,20.);
   // Keep the bright core at least 0.75 pixels wide at half maximum.
   // Preserve its integrated brightness when it reaches the sampling limit.
   falloff=min(mix(190.,316.,farView),4.93*gl_PointSize*gl_PointSize);
 }`,
    `
 varying vec3 tint;
 varying float strength,farView,falloff;
 void main(){
   vec2 q=gl_PointCoord-.5;
   float d=dot(q,q);
   // Analytic bloom: convolve each luminous core with wide Gaussian lobes
   // before additive accumulation. Room lights never enter the glow pass.
   float bloom=smoothstep(.12,.75,strength)*(.13*exp(-d*39.)+.04*exp(-d*13.));
   float core=exp(-d*falloff)*falloff/190.;
   gl_FragColor=vec4(tint*(core*strength+bloom*(.89-.70*farView)),1.);
 }`,
  )
  return place(group, new T.Points(geometry, m), 'Hologram / cloud', 4)
}

export function createHologram(scene, span, resizing = false) {
  const spacing = span / 8.65
  const rise = 0.263 * Math.pow(spacing, 0.42)
  const map = reliefData(),
    pixels = new Float32Array(N * N * 4)
  const field = new T.DataTexture(pixels, N, N, T.RGBAFormat, T.FloatType)
  const grid = new T.Vector4(X.origin, Z.origin, X.cell, Z.cell).multiplyScalar(span)
  for (let i = 0; i < N * N; i++) pixels[4 * i + 2] = map.domains[i]
  const u = {
    field: { value: field },
    grid: { value: grid },
    rise: { value: rise },
    lift: { value: lift },
    time: { value: 0 },
    blend: { value: 1 },
    flash: { value: 0 },
    spacing: { value: spacing },
    resolution: { value: 1 },
    inks: {
      value: palette.map((c) => new T.Color(c).convertLinearToSRGB().multiplyScalar(1.09).addScalar(-0.09)),
    },
    selected: { value: -1 },
    focus: { value: new T.Vector3(50, 0, 50) },
  }
  cloud(scene, u)
  let started = 0,
    initial = true,
    first = true
  function setYear(year) {
    const goal = map.year(year)
    for (let i = 0; i < goal.length; i++) {
      const k = 4 * i
      pixels[k] += (pixels[k + 1] - pixels[k]) * u.blend.value
      pixels[k + 1] = goal[i]
    }
    field.needsUpdate = true
    started = performance.now() - (initial && resizing ? 950 : 0)
    u.blend.value = reduce.matches ? 1 : 0
    u.flash.value = 0
    first = initial
    initial = false
  }
  function tick(t) {
    const still = reduce.matches
    u.time.value = still ? 0 : t * 0.001
    const f = still ? 1 : clamp((t - started) / (first ? 950 : 470))
    u.blend.value = smooth(f)
    u.flash.value = first || still ? 0 : Math.sin(Math.PI * f)
  }
  function value(i) {
    const k = 4 * i
    return pixels[k] + (pixels[k + 1] - pixels[k]) * u.blend.value
  }
  function height(x, z) {
    const a = (x - grid.x) / grid.z,
      b = (z - grid.y) / grid.w
    if (a < 0 || b < 0 || a >= N - 1 || b >= N - 1) return lift
    const i = Math.floor(a),
      j = Math.floor(b),
      k = j * N + i
    const dx = a - i,
      dz = b - j
    const h =
      dx + dz <= 1
        ? value(k) * (1 - dx - dz) + value(k + 1) * dx + value(k + N) * dz
        : value(k + N + 1) * (dx + dz - 1) + value(k + N) * (1 - dx) + value(k + 1) * (1 - dz)
    return lift + h * rise
  }
  // Intersect the actual growing surface, including when aiming horizontally.
  function region(ray) {
    const { origin: o, direction: d } = ray
    const top = lift + 8 * rise
    let start = 0,
      end = 96
    for (const [pos, dir, min, max] of [
      [o.x, d.x, grid.x, grid.x + (N - 1) * grid.z],
      [o.z, d.z, grid.y, grid.y + (N - 1) * grid.w],
      [o.y, d.y, lift, top],
    ]) {
      if (Math.abs(dir) < 0.00001) {
        if (pos < min || pos > max) return -1
        continue
      }
      const a = (min - pos) / dir,
        b = (max - pos) / dir
      start = Math.max(start, Math.min(a, b))
      end = Math.min(end, Math.max(a, b))
    }
    for (let t = start; t <= end + 0.021; t += 0.041) {
      const x = o.x + t * d.x,
        z = o.z + t * d.z
      const h = height(x, z)
      if (h > lift + 0.056 && o.y + t * d.y <= h) {
        return map.domains[Math.round((z - grid.y) / grid.w) * N + Math.round((x - grid.x) / grid.z)]
      }
    }
    return -1
  }
  return { setYear, tick, height, region, uniforms: u, dispose: () => field.dispose() }
}
