import { T, D, clamp, smooth, loc, reduce, rng, tex, pi } from './common.js'
import { createHologram } from './holograms.js'
import { palette, regions, domainOf } from './regions.js'
import { experiments } from './phenomena.js'
const featured = new Set(regions.flatMap((s) => s.picks))
const demos = new Set(experiments)
for (const id of [...experiments, 'fermat-last-theorem', 'alphafold-2']) featured.add(id)

// Engraved glass, over a real volume of stars. The brass ticks are decorative.
function glass(scene, radius) {
  const face = tex(1536, 1536, (g, w) => {
    g.translate(w / 2, w / 2)
    const pool = g.createRadialGradient(0, 0, 50, 0, 0, 763)
    pool.addColorStop(0, '#060d2226')
    pool.addColorStop(0.8, '#040b1b2a')
    pool.addColorStop(1, '#4168b02c')
    g.fillStyle = pool
    g.fillRect(-768, -768, w, w)
    for (let r of [83, 90, 246, 422, 583, 700, 713, 755, 762]) {
      g.strokeStyle = r > 695 || r < 100 ? '#ffcd79ba' : '#b0d7ff22'
      g.lineWidth = r > 695 ? 2.3 : 1.55
      g.beginPath()
      g.arc(0, 0, r, 0, pi * 2)
      g.stroke()
    }
    for (let i = 0; i < 360; i++) {
      g.rotate(pi / 180)
      g.fillStyle = '#ffcb7fa6'
      g.fillRect(-1, 720, 2, i % 5 ? 10 : i % 15 ? 20 : 30)
      if (i % 15) continue
      g.fillStyle = '#aecff422'
      g.fillRect(-0.65, 95, 1.3, 604)
      g.fillStyle = '#ffd899cd'
      g.beginPath()
      g.moveTo(-5, 682)
      g.lineTo(0, 649)
      g.lineTo(5, 682)
      g.lineTo(0, 693)
      g.fill()
      g.beginPath()
      g.moveTo(-6, 13)
      g.lineTo(0, i % 90 === 0 ? 102 : i % 45 === 0 ? 66 : 34)
      g.lineTo(1, 13)
      g.fill()
    }
  })
  const floor = new T.Mesh(
    new T.CircleGeometry(radius, 192),
    new T.MeshBasicMaterial({ map: face, transparent: true, depthWrite: false, fog: false }),
  )
  floor.rotation.x = -pi / 2
  floor.renderOrder = 3
  scene.add(floor)
  // The glass and the mirror share the same aperture. No reflected scene passes.
  const mirror = new T.Mesh(floor.geometry, mirrorMaterial(radius))
  mirror.name = 'Infinity well'
  mirror.rotation.copy(floor.rotation)
  scene.add(mirror)
}

// A pair of horizontal mirrors repeats the engraved rim at equal depth intervals.
// Unfold the reflections into an infinite cylinder and intersect it once per pixel.
function mirrorMaterial(radius) {
  return new T.ShaderMaterial({
    // Keep the translucent compass above this coincident opaque surface.
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 4,
    uniforms: { radius: { value: radius } },
    vertexShader: `
      varying vec2 aperture;
      uniform float radius;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        aperture=p.xz/radius;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 aperture;
      uniform float radius;
      void main(){
        vec2 d=aperture-cameraPosition.xz/radius;
        float a=max(dot(d,d),1.e-10);
        float b=dot(aperture,d);
        float c=max(0.,1.-dot(aperture,aperture));
        float root=sqrt(b*b+a*c);
        // Use the stable form of the positive root near the outer lip.
        float t=b>0.?c/max(root+b,1.e-8):(root-b)/a;
        vec2 wall=aperture+t*d;
        float level=t*cameraPosition.y/(.23*radius);
        // Spread the deepest echoes logarithmically so the vanishing point
        // does not resolve into a solid disc on narrow screens.
        level=min(level,6.)+12.*log(1.+max(0.,level-6.)/12.);
        float band=abs(fract(level+.35)-.5);
        // Fade unresolved echoes into darkness before they can form moire.
        float footprint=max(.001,fwidth(level));
        float visibility=1.-smoothstep(.15,.55,footprint);
        float falloff=1./(1.+level*(.054+.00075*level));
        float width=.004+.72*footprint;
        float line=1.-smoothstep(0.,width,band);
        float haze=exp2(-band*13.);
        float fine=(1.-smoothstep(.01,.06,footprint))*(1.-smoothstep(0.,width,abs(band-.047)));
        // Twenty-four reflected brass lights echo the compass divisions.
        float azimuth=atan(wall.x,wall.y+1.e-7)*3.81971863;
        float dx=abs(fract(azimuth+.5)-.5);
        float bulb=exp2(-dx*47.-band*42.);
        float glint=exp2(-dx*13.-band*12.);
        float grazing=smoothstep(.08,.62,cameraPosition.y/length(vec3(d*radius,cameraPosition.y)));
        float strength=mix(.16,1.,grazing)*visibility*falloff;
        vec3 glow=vec3(.21,.49,.79)*(.73*line+.14*haze+.21*fine);
        glow+=vec3(1.,.75,.39)*(1.14*bulb+.22*glint);
        vec3 night=vec3(.004,.008,.038)+vec3(.031,.067,.135)*exp2(-.21*level);
        gl_FragColor=vec4(night+strength*glow,1.);
      }`,
  })
}

// Decorative spiral below the glass. All publication data lives in the hologram.
function stars(scene, time, radius) {
  const random = rng(3263),
    positions = [],
    tints = []
  for (let i = 0; i < 12500; i++) {
    const u = random(),
      r = Math.sqrt(u) * (radius - 0.18)
    const mist = i % 3 === 0
    const a = mist ? random() * pi * 2 : ((i % 4) * pi) / 2 + u * 5 + (random() - 0.5) * 0.84
    const depth = mist ? 0.07 + random() ** 2 * 4.5 : 0.16 + (1 - u) * 1.48 + random() * 0.11
    positions.push(r * Math.cos(a), -radius * depth, r * Math.sin(a))
    const light = 0.04 + 0.38 * random() ** 5
    tints.push(0.55 * light, 0.73 * light, light)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('tint', new T.Float32BufferAttribute(tints, 3))
  const stars = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: { time, radius: { value: radius } },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `uniform float time, radius; attribute vec3 tint; varying vec3 color;
  void main(){
   vec3 p=position;
   float t=time*.016;
   p.xz=mat2(cos(t),sin(t),-sin(t),cos(t))*p.xz;
   vec4 v=modelViewMatrix*vec4(p,1.);
   // Project each star onto the opening along its ray. Keep its actual
   // perspective and parallax while depth-testing against the room.
   vec2 glass=mix(cameraPosition.xz,p.xz,cameraPosition.y/(cameraPosition.y-p.y));
   gl_Position=projectionMatrix*viewMatrix*vec4(glass.x,0.,glass.y,1.);
   gl_Position.z-=.000001*gl_Position.w;
   if(dot(glass,glass)>radius*radius) gl_Position=vec4(2.,2.,2.,1.);
   gl_PointSize=clamp(42./max(1.,-v.z),1.35,4.);
   color=tint*(.81+.19*sin(time+position.x*26.));
  }`,
      fragmentShader: `varying vec3 color;
  void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(color*exp(-dot(q,q)*12.),1.);}`,
    }),
  )
  stars.name = 'Star well'
  stars.frustumCulled = false
  scene.add(stars)
}

function labels(scene, spacing) {
  // Keep each caption anchored over its own massif as the year changes.
  const anchors = [
    [3.06, -5.7],
    [-1.85, 6.1],
    [-5.58, -2.61],
    [6.26, 0.34],
  ]
  return regions.map(({ name }, i) => {
    let labelWidth
    const texture = tex(768, 144, (g, w, h) => {
      g.textAlign = 'center'
      g.font = '64px Fell, Georgia, serif'
      labelWidth = (Math.min(w - 32, g.measureText(name).width) * 235) / w
      g.shadowColor = '#030610'
      g.shadowBlur = 14
      g.strokeStyle = '#050916c9'
      g.lineWidth = 7
      g.lineJoin = 'round'
      g.strokeText(name, w / 2, 80, w - 32)
      g.fillStyle = '#ffefd7'
      g.fillText(name, w / 2, 80, w - 32)
      g.fillStyle = palette[i]
      g.fillRect(w / 2 - 89, 112, 71, 3)
      g.fillRect(w / 2 + 18, 112, 71, 3)
      g.translate(w / 2, 113)
      g.rotate(pi / 4)
      g.fillRect(-6, -6, 12, 12)
    })
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        fog: false,
      }),
    )
    sprite.name = name
    sprite.renderOrder = 10
    scene.add(sprite)
    return { sprite, x: anchors[i][0] * spacing, z: anchors[i][1] * spacing, width: labelWidth }
  })
}

const limit = 10
// Screen-facing ribbons keep a subpixel core and a diffuse edge at every distance.
// An upward drift fades in from the relief instead of starting at a hard endpoint.
function lightThreads(scene, time) {
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3))
  geo.setIndex([0, 1, 2, 2, 1, 3])
  const data = new T.InstancedBufferAttribute(new Float32Array(4 * limit), 4).setUsage(T.DynamicDrawUsage)
  const birth = new T.InstancedBufferAttribute(new Float32Array(limit), 1).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('ends', data)
  geo.setAttribute('birth', birth)
  const viewport = new T.Vector2()
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time, viewport: { value: viewport } },
    vertexShader: `
    attribute vec4 ends;
    attribute float birth;
    uniform vec2 viewport;
    uniform float time;
    varying vec2 uvThread;
    varying float phase,fade;
    void main(){
      vec4 foot=projectionMatrix*modelViewMatrix*vec4(ends.xyz,1.);
      vec4 top=projectionMatrix*modelViewMatrix*vec4(ends.x,ends.w,ends.z,1.);
      vec2 axis=(top.xy/max(top.w,.01)-foot.xy/max(foot.w,.01))*viewport;
      vec2 right=vec2(axis.y,-axis.x)/max(.001,length(axis));
      gl_Position=mix(foot,top,position.y);
      gl_Position.xy+=right*position.x*9./viewport*gl_Position.w;
      uvThread=position.xy;
      phase=ends.x*.91+ends.z*1.03;
      fade=smoothstep(.0,.32,time-birth);
    }`,
    fragmentShader: `
    uniform float time;
    varying vec2 uvThread;
    varying float phase,fade;
    void main(){
      float r=uvThread.x*uvThread.x;
      float y=uvThread.y;
      float plume=smoothstep(.0,.65,y)*(1.-smoothstep(.88,1.,y)*.38);
      float drift=sin(5.*y-1.6*time+phase);
      float light=(.46*exp(-r*36.)+.15*exp(-r*4.8))*plume;
      gl_FragColor=vec4(1.,.84,.56,light*fade*(.90+.10*drift));
    }`,
  })
  const stems = new T.Mesh(geo, material)
  stems.name = 'Atlas stems'
  stems.frustumCulled = false
  stems.renderOrder = 8
  scene.add(stems)
  return {
    put(i, p, end) {
      if (!p.hit) p.began = reduce.matches ? -1 : time.value
      data.setXYZW(i, p.position.x, p.base, p.position.z, end)
      birth.setX(i, reduce.matches ? -1 : p.began)
    },
    update(count, w, h) {
      viewport.set(w, h)
      geo.instanceCount = count
      data.needsUpdate = birth.needsUpdate = true
    },
  }
}
function beacons(scene, time) {
  const texture = tex(192, 192, (g) => {
    g.translate(96, 96)
    g.beginPath()
    g.arc(0, 0, 49, 0, pi * 2)
    g.fillStyle = '#061127ae'
    g.fill()
    g.strokeStyle = '#060b16ac'
    g.lineWidth = 15
    g.stroke()
    g.strokeStyle = '#ffcf70'
    g.lineWidth = 7
    g.shadowColor = '#ffbf4a'
    g.shadowBlur = 20
    g.beginPath()
    g.arc(0, 0, 49, 0, pi * 2)
    g.stroke()
    g.shadowBlur = 0
    g.strokeStyle = '#fff4c0'
    g.lineWidth = 3
    g.stroke()
    g.fillStyle = '#fff5c3'
    g.beginPath()
    g.arc(0, 0, 7, 0, pi * 2)
    g.fill()
  })
  const batch = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, fog: false }),
    D.Q.length,
  )
  batch.name = 'Atlas markers'
  batch.frustumCulled = false
  batch.renderOrder = 9
  scene.add(batch)
  const threads = lightThreads(scene, time)
  const points = new T.BufferGeometry(),
    dots = new T.BufferAttribute(new Float32Array(3 * D.Q.length), 3)
  points.setAttribute('position', dots)
  const flicker = new T.Points(
    points,
    new T.ShaderMaterial({
      uniforms: { time },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `uniform float time;varying float light;
    void main(){
     light=.65+.35*sin(time*2.6+position.x*43.+position.z*19.);
     vec4 v=modelViewMatrix*vec4(position,1.);
     gl_Position=projectionMatrix*v;
     gl_PointSize=clamp(108./max(-v.z,1.),5.,12.);
    }`,
      fragmentShader: `varying float light;
    void main(){vec2 q=gl_PointCoord-.5;float r=dot(q,q);gl_FragColor=vec4(vec3(1.,.79,.42)*light*(1.55*exp(-r*28.)+.2*exp(-r*11.)),1.);}`,
    }),
  )
  flicker.name = 'Atlas glints'
  flicker.renderOrder = 7
  flicker.frustumCulled = false
  scene.add(flicker)
  return { threads, dots, points, batch }
}

// Positive yaw moves the near ridge to the right as seen from the entrance.
export const mapAngle = (9 * pi) / 180
export function createWell(scene, plan, resizing) {
  const { radius, span } = plan
  glass(scene, radius)
  // Project and pick everything in the atlas frame. The rail and the crank stay fixed.
  const atlas = new T.Group()
  atlas.name = 'Research relief'
  atlas.rotation.y = mapAngle
  scene.add(atlas)
  const inverse = atlas.quaternion.clone().invert()
  const toAtlas = new T.Matrix4().makeRotationFromQuaternion(inverse)
  const localRay = new T.Ray(),
    cam = new T.PerspectiveCamera()
  const terrain = createHologram(atlas, span, resizing),
    u = terrain.uniforms
  stars(scene, u.time, radius)
  const markers = new T.Group()
  markers.name = 'Map details'
  markers.visible = false
  atlas.add(markers)
  const titles = labels(markers, span / 8.65)
  const { threads, dots, points: dotGeo, batch } = beacons(markers, u.time)
  const points = D.Q.map((q, i) => ({
    i,
    region: domainOf(q.subs[0]),
    demo: demos.has(q.id),
    feature: featured.has(q.id),
    position: new T.Vector3(q.x * span, 0, q.y * span),
    userData: {
      action: ['record', q.id, loc(q.qq)],
    },
  }))
  const areas = regions.map(({ name }, i) => ({ userData: { action: ['region', i, name] } }))
  const v = new T.Vector3(),
    m = new T.Matrix4(),
    size = new T.Vector3(),
    visible = [],
    occupied = []
  const trace = new T.BufferGeometry(),
    links = new T.BufferAttribute(new Float32Array(6 * 6), 3)
  trace.setAttribute('position', links)
  trace.setDrawRange(0, 0)
  const constellation = new T.LineSegments(
    trace,
    new T.LineBasicMaterial({ color: 0xffe6ac, transparent: true, depthWrite: false }),
  )
  constellation.frustumCulled = false
  constellation.renderOrder = 7
  markers.add(constellation)
  let aimed,
    began = 0,
    neighbors = []
  return {
    dispose: terrain.dispose,
    setYear: terrain.setYear,
    animate(t) {
      terrain.tick(t)
      return !reduce.matches
    },
    highlight(region, hover) {
      u.selected.value = region
      const pin = hover?.userData.action[0] === 'record' ? hover : null
      if (pin !== aimed) {
        aimed = pin
        began = performance.now()
        if (pin) {
          const subs = D.Q[pin.i].subs
          neighbors = points
            .filter((p) => p !== pin && D.Q[p.i].subs.some((s) => subs.includes(s)))
            .sort(
              (a, b) =>
                a.position.distanceToSquared(pin.position) - b.position.distanceToSquared(pin.position),
            )
            .slice(0, 6)
        } else {
          u.focus.value.set(50, 0, 50)
          trace.setDrawRange(0, 0)
        }
      }
      if (!pin) return
      u.focus.value.copy(pin.position)
      let n = 0
      for (const other of neighbors) {
        for (const p of [pin, other]) links.setXYZ(n++, p.position.x, p.position.y, p.position.z)
      }
      links.needsUpdate = true
      trace.setDrawRange(0, n)
      constellation.material.opacity = 0.32 * (reduce.matches ? 1 : clamp((performance.now() - began) / 190))
    },
    project(camera, w, h, pixelRatio, inside) {
      if (inside && !markers.visible) for (const p of points) p.hit = 0
      markers.visible = inside
      u.resolution.value = clamp((h * pixelRatio) / 730, 0.43, 1.58)
      if (!inside) return
      cam.position.copy(camera.position).applyQuaternion(inverse)
      cam.quaternion.copy(inverse).multiply(camera.quaternion)
      cam.projectionMatrix.copy(camera.projectionMatrix)
      cam.updateMatrixWorld()
      const unit = (2 * Math.tan((camera.fov * pi) / 360)) / h
      visible.length = occupied.length = 0
      for (const p of points) {
        const a = p.position
        p.base = terrain.height(a.x, a.z)
        const reach = (p.feature ? 0.61 : 0.4) + 0.15 * ((p.i * 17) % 5)
        a.y = p.demo ? Math.max(p.base + 0.86, 2.28) : p.base + reach
        v.copy(a).project(cam)
        p.sx = ((1 + v.x) * w) / 2
        p.sy = ((1 - v.y) * h) / 2
        p.range = a.distanceTo(cam.position)
        p.inView = v.z >= 0 && v.z < 1 && Math.abs(v.x) < 0.985 && Math.abs(v.y) < 0.98
        // Reserve room for the two exhibit beacons before placing captions.
        if (p.demo && p.inView) occupied.push({ exhibit: p, sx: p.sx, sy: p.sy, rx: 22, ry: 22 })
        p.score = p.range - (p.demo ? 26 : p.feature ? 6 : 0)
      }
      const scale = clamp(w / 1130, 0.75, 1.36)
      for (const { sprite, x, z, width } of titles) {
        const y = terrain.height(x, z)
        const depth = -v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse).z
        const px = unit * depth
        sprite.position.set(x, y + 0.58 + px * 65 * scale, z)
        v.copy(sprite.position).project(cam)
        const cx = ((1 + v.x) * w) / 2,
          cy = ((1 - v.y) * h) / 2
        const alpha = smooth((depth - 2.9) / 3.5) * smooth((1.09 - Math.abs(v.x)) / 0.17)
        sprite.visible = depth > 0 && alpha > 0 && Math.abs(v.y) < 1.02
        if (!sprite.visible) continue
        const rx = (width * scale) / 2 + 9,
          ry = 18 * scale
        const sx = clamp(cx, rx, w - rx)
        let sy = cy
        // Keep the text inside narrow viewports without moving the data anchors.
        for (const b of occupied) {
          if (Math.abs(sx - b.sx) < rx + b.rx && Math.abs(sy - b.sy) < ry + b.ry)
            sy = b.sy + (b.exhibit || sy < b.sy ? -1 : 1) * (ry + b.ry)
        }
        const actualUnit = -v.copy(sprite.position).applyMatrix4(cam.matrixWorldInverse).z * unit
        // Let the question take precedence when a domain title crosses the reticle.
        const clearance = Math.max(
          Math.abs(sx - w / 2) - rx - Math.min(196, w * 0.38),
          Math.abs(sy - h / 2 + 76) - ry - 51,
        )
        sprite.material.opacity = aimed ? alpha * smooth(clearance / 40) : alpha
        sprite.center.set(0.5 - (sx - cx) / (235 * scale), 0.5 + (sy - cy) / (44 * scale))
        sprite.scale.set(235 * actualUnit * scale, 44 * actualUnit * scale, 1)
        occupied.push({ sx, sy, rx, ry })
      }
      // The reservations have done their job. Only actual rings count below.
      while (occupied[0]?.exhibit) occupied.shift()
      points.sort((a, b) => a.score - b.score)
      let n = 0
      for (const p of points) {
        const a = p.position
        const px = (p.demo ? 52 : clamp(60 - p.range * 1.35, 31, 44)) * clamp(h / 605, 0.78, 1)
        const show =
          p.inView &&
          visible.length < Math.min(limit, Math.ceil(w / 91)) &&
          !occupied.some(
            (b) => Math.abs(p.sx - b.sx) < b.rx + px * 0.31 && Math.abs(p.sy - b.sy) < b.ry + px * 0.31,
          )
        let s = 0
        if (show) {
          s = px * unit * -v.copy(a).applyMatrix4(cam.matrixWorldInverse).z
          threads.put(visible.length, p, a.y - Math.min(s * 0.25, (a.y - p.base) * 0.38))
          visible.push(p)
          occupied.push({ sx: p.sx, sy: p.sy, rx: 24, ry: 22 })
        } else {
          a.y = p.base + 0.075
          dots.setXYZ(n++, a.x, a.y, a.z)
          v.copy(a).project(cam)
          p.sx = ((1 + v.x) * w) / 2
          p.sy = ((1 - v.y) * h) / 2
          p.inView = v.z >= 0 && v.z < 1
        }
        p.hit = show ? px * 0.34 : 0
        m.compose(a, cam.quaternion, size.set(s, s, 1))
        batch.setMatrixAt(p.i, m)
      }
      threads.update(visible.length, w, h)
      dotGeo.setDrawRange(0, n)
      dots.needsUpdate = batch.instanceMatrix.needsUpdate = true
    },
    pick(ray, x, y, touch) {
      if (!markers.visible) return
      let best = Infinity,
        hit
      for (const p of points) {
        if (!p.inView) continue
        const d = Math.hypot(p.sx - x, p.sy - y)
        const reach = p.hit ? Math.max(touch ? 22 : 11, p.hit) : touch ? 9 : 4
        // A faint point behind a ring must never intercept its activation.
        const score = p.hit ? d * 0.48 : d + 6
        if (score < best && d < reach) {
          best = score
          hit = p
        }
      }
      return hit || areas[terrain.region(localRay.copy(ray).applyMatrix4(toAtlas))]
    },
  }
}
