import { D, clamp } from './common.js'
import { publications } from './atlas.js'
import { domainOf } from './regions.js'

// Same sample origins, kernel bounds, log weights and scale as density/computeV
// in carte.tpl.html. Precompute the two separable Gaussian factors per topic.
export const N = 220
export const scale = 3.96
export const extent = 4.46
const count = D.T.length / 5
function axis(offset) {
  let lo = Infinity,
    hi = -Infinity
  for (let i = offset; i < D.T.length; i += 5) {
    lo = Math.min(lo, D.T[i])
    hi = Math.max(hi, D.T[i])
  }
  return { origin: lo - 0.06, cell: (hi - lo + 0.12) / N }
}
export const X = axis(0),
  Z = axis(1)
function kernel(value, { origin, cell }) {
  const c = (value - origin) / cell,
    r = Math.ceil((3 * D.rl.sig) / cell)
  const start = Math.max(0, Math.floor(c) - r),
    end = Math.min(N - 1, Math.floor(c) + r)
  const a = new Float64Array(end - start + 1)
  for (let j = start; j <= end; j++) a[j - start] = Math.exp(-0.5 * (((j - c) * cell) / D.rl.sig) ** 2)
  return { start, a }
}
let source
export function reliefData() {
  if (source) return source
  const topics = Array.from({ length: count }, (_, i) => ({
    x: kernel(D.T[i * 5], X),
    z: kernel(D.T[i * 5 + 1], Z),
    region: domainOf(D.T[i * 5 + 3]),
  }))
  const weights = Array.from({ length: 4 }, () => new Float32Array(N * N))
  const cache = new Map()
  function density(year, ref = 0) {
    const grid = new Float32Array(N * N)
    for (let i = 0; i < count; i++) {
      const w = Math.log10(1 + publications(i, year))
      if (!w) continue
      const { x, z, region } = topics[i],
        area = year === 2026 ? weights[region] : null
      for (let j = 0; j < z.a.length; j++) {
        const row = (z.start + j) * N + x.start,
          v = w * z.a[j]
        for (let k = 0; k < x.a.length; k++) {
          const delta = v * x.a[k]
          grid[row + k] += delta
          if (area) area[row + k] += delta
        }
      }
    }
    if (!ref) for (const v of grid) ref = Math.max(ref, v)
    for (let k = 0; k < grid.length; k++) grid[k] = Math.min(1, grid[k] / ref) ** D.rl.gam * 8
    cache.set(year, grid)
    return ref
  }
  density(2026)
  const reference = density(D.Y.y1)
  const domains = new Uint8Array(N * N)
  for (let i = 0; i < domains.length; i++)
    for (let d = 1; d < 4; d++) if (weights[d][i] > weights[domains[i]][i]) domains[i] = d
  function region(x, z) {
    const k = cellAt(x, z)
    if (cache.get(2026)[k] > 0.2) return domains[k]
    let best = Infinity,
      d = 0
    for (let i = 0; i < count; i++) {
      const dist = (D.T[5 * i] - x / scale) ** 2 + (D.T[5 * i + 1] - z / scale) ** 2
      if (dist < best) {
        best = dist
        d = topics[i].region
      }
    }
    return d
  }
  source = {
    domains,
    region,
    year(y) {
      if (!cache.has(y)) density(y, reference)
      return cache.get(y)
    },
  }
  return source
}
export function cellAt(x, z) {
  return (
    clamp(Math.round((z / scale - Z.origin) / Z.cell), 0, N - 1) * N +
    clamp(Math.round((x / scale - X.origin) / X.cell), 0, N - 1)
  )
}
