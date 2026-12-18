import { T, pi, rng } from './common.js'

// The sky moves with the eye, the terrain stays in world coordinates.
// All windows share the same horizon, even at the joins between bays.
export function night(scene) {
  const rand = rng(8702),
    sky = new T.Group()
  scene.add(sky)
  const dome = new T.Mesh(
    new T.SphereGeometry(224, 48, 28),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 direction;
      void main(){
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 direction;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx)*.1031);
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 d=normalize(direction);
        float h=max(d.y,0.);
        vec3 c=mix(vec3(.006,.013,.043), vec3(.074,.17,.34), exp(-h*7.7));
        c=mix(c,vec3(.001,.002,.013),smoothstep(.09,.86,h));
        vec2 p=vec2(d.x+d.z*.49,d.y-d.z*.22)*5.;
        float dust=noise(p)*.45 + noise(p*3.)*.28 + noise(p*8.)*.2 + noise(p*24.)*.12;
        float belt=abs(dot(d,normalize(vec3(.86,-.57,.065))) + .15*(dust-.5));
        c+=vec3(.058,.093,.19) * exp(-belt*8.) * dust*dust;
        float r=distance(d,normalize(vec3(-.068,.123,-1.)));
        c+=vec3(.27,.44,.6)*exp(-r*36.)+vec3(.65,.62,.49)*(1.-smoothstep(.018,.0195,r));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
  dome.renderOrder = 2
  sky.add(dome)
  let positions = [],
    magnitudes = []
  for (let i = 0; i < 12800; i++) {
    let a = rand() * 2 * pi,
      y = rand(),
      r = Math.sqrt(1 - y * y)
    let x = Math.sin(a) * r,
      z = Math.cos(a) * r
    if (i > 7600 && Math.abs(0.86 * x - 0.57 * y + 0.065 * z) > 0.115) continue
    positions.push(x * 210, y * 210, z * 210)
    magnitudes.push(rand() ** 5)
  }
  let points = new T.BufferGeometry()
  points.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  points.setAttribute('magnitude', new T.Float32BufferAttribute(magnitudes, 1))
  let stars = new T.Points(
    points,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      attribute float magnitude;
      varying float brightness;
      void main(){
        brightness = (.32+.68*magnitude)*smoothstep(4.,28.,position.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        gl_PointSize=1.35+3.1*magnitude;
      }`,
      fragmentShader: `
      varying float brightness;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(mix(vec3(.63,.78,1.),vec3(1.,.95,.81),brightness),brightness*exp(-r*r*16.));
      }`,
    }),
  )
  sky.add(stars)
  const geo = new T.BufferGeometry(),
    vertices = [],
    colors = [],
    indices = []
  // Ridged, irregular slopes in three depth bands, with snow on the high flanks.
  for (let [layer, radius] of [144, 78, 35].entries()) {
    let count = 768,
      rows = 9,
      start = vertices.length / 3
    let tint = new T.Color([0x36557c, 0x1b3555, 0x0b1c34][layer])
    let peaks = Array.from({ length: count }, (_, j) => {
      let a = (2 * pi * j) / count
      let ridge =
        0.037 * Math.abs(Math.sin(13 * a + layer + 0.4)) +
        0.022 * Math.abs(Math.sin(29 * a + 0.63)) +
        0.009 * Math.sin(61 * a + layer) +
        0.006 * Math.sin(123 * a) +
        0.012 * rand()
      return ridge + [0.021, -0.012, -0.061][layer]
    })
    for (let k = 0; k <= rows; k++) {
      let t = k / rows
      for (let j = 0; j < count; j++) {
        let a = (2 * pi * j) / count + 0.022 * t * Math.sin(j / 9 + layer)
        let r = radius * (1 - 0.42 * t + 0.032 * rand())
        let elevation = peaks[j] - t * 0.25 + 0.016 * rand()
        vertices.push(r * Math.sin(a), 1.6 + radius * elevation, -r * Math.cos(a))
        let c = tint.clone().multiplyScalar(0.8 + 0.34 * Math.sin(j * 0.45) + 0.29 * rand())
        if (!layer && elevation > 0.072 + rand() * 0.02) c.lerp(new T.Color(0x9ab8cf), rand() * 0.69)
        colors.push(c.r, c.g, c.b)
        if (k === rows) continue
        let n = start + k * count + j,
          m = start + k * count + ((j + 1) % count)
        indices.push(n, m, n + count, m, m + count, n + count)
      }
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  scene.add(new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true, fog: false })))
  return sky
}
