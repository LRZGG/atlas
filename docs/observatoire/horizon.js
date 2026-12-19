import { T, pi, rng } from './common.js'

// The sky moves with the eye, the terrain stays in world coordinates.
// All windows share the same horizon, even at the joins between bays.
export function night(scene, outer = 20) {
  // Leave the distant skyline fixed. Move the lower slopes and tree line
  // out with the walls so they cannot intrude into the transparent well.
  const expansion = Math.max(0, outer - 20)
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
  // Each ridge has its own valley line. The foreground meets a continuous
  // cloud deck below the observatory, including directly under the viewer.
  const count = 640,
    rows = 16
  const stone = new T.Color(),
    snow = new T.Color(0xacc5da)
  for (const [layer, radius] of [144, 81, 40].entries()) {
    const start = vertices.length / 3
    const tint = new T.Color([0x405e81, 0x243f61, 0x0d253f][layer])
    const offset = rand() * 6.28
    const profile = Array.from({ length: count }, (_, j) => {
      const a = (j * 2 * pi) / count + offset
      return (
        [0.037, 0.003, -0.062][layer] +
        0.024 * Math.sin(5 * a) +
        0.019 * Math.sin(9 * a + 2) +
        0.015 * Math.sin(17 * a) +
        0.018 * Math.abs(Math.sin(29 * a)) +
        0.009 * Math.sin(47 * a) +
        0.004 * Math.sin(83 * a + 0.7) +
        0.008 * (rand() - 0.5)
      )
    })
    for (let k = 0; k <= rows; k++) {
      const t = k / rows
      for (let j = 0; j < count; j++) {
        const a = (2 * pi * j) / count
        const flank = a + offset
        const fold =
          Math.sin(21 * flank + 3 * t) +
          0.47 * Math.sin(43 * flank - 2 * t) +
          0.18 * Math.sin(81 * flank + 4 * t)
        const r =
          (expansion * layer) / 2 + radius * (1 - 0.66 * t + 0.06 * Math.sin(6 * flank + t) + 0.028 * fold)
        const crest = 1.6 + radius * profile[j]
        const y = crest * (1 - t) + (-13 - layer) * t + radius * 0.025 * Math.sin(pi * t) * fold
        vertices.push(r * Math.sin(a), y, -r * Math.cos(a))
        const grade = profile[j] - profile[(j + count - 1) % count]
        const value =
          0.84 + 0.16 * Math.cos(21 * flank + 3 * t) + 0.12 * Math.sin(43 * flank - 2 * t) + 0.06 * rand()
        stone.copy(tint).multiplyScalar(value)
        const frost = Math.min(1, Math.max(0, (y / radius - 0.048 + 0.007 * fold) * 22))
        stone.lerp(snow, frost * (grade > 0 ? 0.66 : 0.24))
        colors.push(stone.r, stone.g, stone.b)
        if (k === rows) continue
        const n = start + k * count + j,
          m = start + k * count + ((j + 1) % count)
        indices.push(n, m, n + count, m, m + count, n + count)
      }
    }
  }
  // Below the snow line, two wooded shoulders overlap the valley mist.
  // The tree tips and the slopes share the same world-space haze.
  for (const [layer, radius] of [28, 19].entries()) {
    const n = 900
    const start = vertices.length / 3
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * pi) / n,
        phase = a + layer * 1.3
      const r = expansion + radius + 1.6 * Math.cos(4 * phase) + 0.55 * Math.cos(11 * phase)
      const crest =
        -2.9 -
        layer * 1.75 +
        1.32 * Math.sin(5 * phase) +
        0.5 * Math.sin(12 * phase) +
        0.15 * Math.sin(31 * phase)
      const x = r * Math.sin(a),
        z = -r * Math.cos(a)
      vertices.push(x, crest, z, x * 0.76, -12, z * 0.76)
      colors.push(0.002, 0.009, 0.023, 0.005, 0.012, 0.02)
      const i = start + 2 * j,
        next = start + 2 * ((j + 1) % n)
      indices.push(i, next, i + 1, i + 1, next, next + 1)
    }
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * pi) / n,
        k = 3 * (start + j * 2)
      const x = vertices[k],
        y = vertices[k + 1] - 0.14,
        z = vertices[k + 2]
      const h = 0.29 + rand() ** 2 * 0.77,
        w = h * 0.21
      for (let b = 0; b < 3; b++) {
        const tip = vertices.length / 3
        const dx = w * (1 - 0.18 * b) * Math.cos(a),
          dz = w * (1 - 0.18 * b) * Math.sin(a)
        const foot = y + b * h * 0.24
        vertices.push(x - dx, foot, z - dz, x + dx, foot, z + dz, x, foot + h * 0.55, z)
        for (let l = 0; l < 3; l++) colors.push(0.002, 0.009, 0.023)
        indices.push(tip, tip + 1, tip + 2)
      }
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  const mist = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    vertexShader: `
      varying vec3 p,rock;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        rock=color;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 p,rock;
      void main(){
        vec2 uv=p.xz*.19;
        float vapor=.5+.23*sin(uv.x+.64*sin(uv.y*1.6))+.17*cos(uv.y+.6*sin(uv.x*2.))+.1*sin(uv.x*3.+uv.y);
        float depth=distance(cameraPosition,p);
        float floorFog=1.-smoothstep(-10.,-1.,p.y);
        float fog=mix(floorFog*.52,floorFog,max(smoothstep(8.,36.,depth),1.-smoothstep(-10.,-6.,p.y)));
        fog+=.34*exp(-abs(p.y+3.4+1.9*vapor)*1.3)*smoothstep(8.,25.,depth);
        fog=clamp(fog,0.,1.);
        vec3 cloud=mix(vec3(.033,.066,.123),vec3(.105,.175,.273),vapor);
        vec3 c=mix(rock,cloud,fog);
        c=mix(c,vec3(.09,.16,.28),.3*smoothstep(18.,154.,depth));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  scene.add(new T.Mesh(geo, mist))
  const valley = new T.PlaneGeometry(200, 200)
  valley.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(12), 3))
  const deck = new T.Mesh(valley, mist)
  deck.rotation.x = -pi / 2
  deck.position.y = -10.2
  scene.add(deck)
  return sky
}
