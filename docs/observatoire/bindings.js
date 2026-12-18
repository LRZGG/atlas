import { T, pi, tex, rng, grain, ornament, tr, get } from './common.js'
export function wrap(g, text, width) {
  let out = [],
    l = ''
  for (let word of text.split(/\s+/)) {
    let n = l ? l + ' ' + word : word
    if (g.measureText(n).width > width && l) {
      out.push(l)
      l = word
    } else l = n
  }
  if (l) out.push(l)
  return out
}
export function engraving(g, b, ink = '#7d4924') {
  let r = rng(b.id.split('').reduce((s, c) => s + c.charCodeAt(0), 0))
  g.save()
  g.translate(500, 567)
  g.strokeStyle = ink
  g.lineWidth = 2.4
  g.fillStyle = ink
  function line(...p) {
    g.beginPath()
    for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
    g.stroke()
  }
  for (let R of [265, 257, 242]) {
    g.beginPath()
    g.arc(0, 0, R, 0, 2 * pi)
    g.stroke()
  }
  for (let j = 0; j < 180; j++) {
    g.rotate(pi / 90)
    g.fillRect(-1, 245, 2, j % 5 ? 5 : 12)
  }
  if (b.id === 'wow-e') {
    g.rotate(-0.43)
    g.beginPath()
    g.moveTo(-167, -66)
    g.quadraticCurveTo(0, 172, 167, -66)
    g.stroke()
    for (let n = -6; n <= 6; n++) {
      g.beginPath()
      g.moveTo(n * 27, -66)
      g.quadraticCurveTo(n * 15, 70, 0, 53)
      g.stroke()
      line(n * 27, -66, 0, -166)
    }
    g.beginPath()
    g.ellipse(0, -66, 167, 28, 0, 0, pi * 2)
    g.stroke()
    g.fillRect(-10, -175, 20, 20)
    g.rotate(0.43)
    line(10, 48, -90, 164, 103, 164, 26, 48)
    line(-63, 132, 88, 132, 8, 66, -61, 132)
    line(-135, 165, 148, 165)
    for (let i = 0; i < 35; i++) line(-136 + i * 8, 168, -139 + i * 8, 173 + r() * 8)
  } else if (b.r === 1 || b.r === 4 || b.id === 'voynich-e') {
    line(0, 191, 0, -174)
    for (let i = 0; i < 11; i++) {
      let s = i % 2 ? 1 : -1
      g.save()
      g.translate(0, 140 - i * 27)
      g.rotate(s * (1.15 - i * 0.065))
      let l = 110 + r() * 62
      g.beginPath()
      g.moveTo(0, 0)
      g.bezierCurveTo(49, -59, 18, -79, 0, -l)
      g.bezierCurveTo(-31, -83, -49, -38, 0, 0)
      g.stroke()
      line(0, 0, 0, -l)
      for (let z = 1; z < 9; z++) {
        let y = (-z * l) / 10
        line(-17, y - 18, 0, y, 17, y - 18)
      }
      g.restore()
    }
  } else {
    for (let i = 0; i < 5; i++) {
      g.rotate(0.61)
      g.beginPath()
      g.ellipse(0, 0, 70 + r() * 145, 48 + r() * 55, 0, 0, 2 * pi)
      g.stroke()
      g.beginPath()
      g.arc(0, 0, 19, 0, 2 * pi)
      g.fill()
    }
    for (let i = 0; i < 75; i++) {
      let a = r() * 2 * pi,
        d = 205 * Math.sqrt(r())
      g.fillRect(d * Math.sin(a), d * Math.cos(a), 4, 4)
    }
  }
  g.restore()
}
export function coverTexture(book, width = 1000) {
  const W = 1000,
    H = 1350
  return tex(width, width * 1.35, (g, w, h) => {
    g.scale(width / W, width / W)
    g.fillStyle = book.color
    g.fillRect(0, 0, W, H)
    for (let i = 0; i < 42; i++) {
      g.strokeStyle = i % 2 ? '#ffffff09' : '#12040021'
      g.strokeRect(i, i, W - 2 * i, H - 2 * i)
    }
    g.fillStyle = '#f9d58b'
    g.strokeStyle = '#d2a463'
    g.lineWidth = 3
    for (let d of [51, 60, 95]) g.strokeRect(d, d, W - 2 * d, H - 2 * d)
    for (let x of [98, 902]) for (let y of [98, 1252]) ornament(g, x, y, 39, 7)
    g.save()
    g.translate(100, 19)
    g.scale(0.8, 0.8)
    g.lineWidth = 5
    engraving(g, book, '#e8b86b')
    g.restore()
    g.fillStyle = '#f9d58b'
    g.textAlign = 'center'
    g.font = '32px Narrow'
    g.fillText('U N K N O W N P E D I A', 500, 179)
    g.font = '72px Fell'
    let ls = wrap(g, book.name, 736)
    ls.slice(0, 4).forEach((s, j) => g.fillText(s, 500, 832 + j * 78, 743))
    g.font = '34px Narrow'
    g.fillText(book.code, 500, 1178)
    let a = g.createLinearGradient(0, 0, 180, 0)
    ;['#05020688', '#ffffff21', '#0007', '#ffd98922', '#0000'].forEach((c, j) => a.addColorStop(j * 0.25, c))
    g.fillStyle = a
    g.fillRect(0, 0, 180, H)
    let read = get('read:' + book.id, null)
    if (read && read.version !== book.version) {
      g.fillStyle = '#be3928'
      g.fillRect(787, 0, 66, 280)
    }
    grain(g, w, h, 38)
  })
}

// One texture atlas for the entire stack room. The arc of each spine and
// the raised bands are geometry, including at the edges of a shelf.
export function bindings(archive) {
  const inks = archive
    ? ['#543831', '#76513b', '#55302c', '#734230']
    : ['#214455', '#613334', '#233e34', '#372839', '#57342a', '#223049', '#6f352a', '#534029']
  const names = [
    'NATURA',
    'COSMOS',
    'FLORA',
    'ARCANA',
    'LUMEN',
    'ASTRA',
    'ATLAS',
    'TERRA',
    'OPERA',
    'NOCTIS',
    'HISTORIA',
    'FORMA',
    'VITA',
    'ANNALIS',
    'MATERIA',
    'ORBIS',
  ]
  const map = tex(1536, 768, (g, w, h) => {
    for (let i = 0; i < 16; i++) {
      g.save()
      g.translate((i % 8) * 192, Math.floor(i / 8) * 384)
      g.fillStyle = inks[(i * 5 + (i >= 8 ? 3 : 0)) % inks.length]
      g.fillRect(0, 0, 192, 384)
      let shade = g.createLinearGradient(0, 0, 192, 0)
      for (let [x, c] of [
        [0, '#000b'],
        [0.21, '#0004'],
        [0.34, '#ffd9a32f'],
        [0.5, '#e1bc7708'],
        [0.74, '#14040743'],
        [1, '#000d'],
      ])
        shade.addColorStop(x, c)
      g.fillStyle = shade
      g.fillRect(0, 0, 192, 384)
      g.strokeStyle = g.fillStyle = i % 3 ? '#d1a96a' : '#edd4a1'
      for (let y of [15, 59, 157, 290, 353, 368]) {
        g.fillRect(40, y, 112, 2)
        if (i % 3) g.fillRect(40, y + 5, 112, 1)
      }
      g.fillStyle = i % 2 ? '#280d13a1' : '#0c141bb0'
      g.fillRect(41, 77, 110, 66)
      g.fillStyle = g.strokeStyle
      g.strokeRect(48, 81, 96, 57)
      g.textAlign = 'center'
      g.font = '20px Fell'
      g.fillText(names[i], 96, 108, 82)
      g.font = '14px Fell'
      g.fillText('✦', 96, 128)
      ornament(g, 96, 222, 21 + (i % 4) * 3, 5 + (i % 6))
      g.font = '22px Fell'
      g.fillText(['I', 'II', 'III', 'IV', 'V'][i % 5], 96, 332)
      g.fillStyle = '#12070261'
      g.fillRect(0, 0, 192, 6)
      g.fillRect(0, 379, 192, 5)
      g.restore()
    }
    grain(g, w, h, 39)
  })
  let material = new T.MeshStandardMaterial({ map, roughness: 0.6 })
  const shapes = names.map((_, i) => {
    let sections = [
      [-0.5, -0.5],
      [-0.5, 0.389],
      [-0.46, 0.452],
      [-0.29, 0.49],
      [0, 0.506],
      [0.29, 0.49],
      [0.46, 0.452],
      [0.5, 0.389],
      [0.5, -0.5],
    ]
    let rows = [0, 0.012, 0.085, 0.095, 0.107, 0.39, 0.402, 0.414, 0.83, 0.842, 0.854, 0.99, 1]
    let xyz = [],
      uv = [],
      indices = []
    for (let [j, t] of rows.entries()) {
      for (let [k, [x, z]] of sections.entries()) {
        let n = xyz.length / 3,
          m = sections.length
        let lift = [3, 6, 9].includes(j) ? 0.016 : j === 0 || j === rows.length - 1 ? -0.019 : 0
        xyz.push(x, 0.5 - t, z + (z > 0 ? lift : 0))
        uv.push(((i % 8) + 0.02 + (0.96 * k) / (m - 1)) / 8, 1 - (Math.floor(i / 8) + 0.01 + 0.98 * t) / 2)
        if (j && k) indices.push(n - m - 1, n - 1, n, n - m - 1, n, n - m)
      }
    }
    let g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    return g
  })
  return { material, shapes }
}
