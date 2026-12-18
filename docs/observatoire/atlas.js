import { view } from './display.js'
import { $, D, pi, loc, tr, esc, lang, ornament, rng, tex } from './common.js'

const palette = ['#7addbf', '#ffbc75', '#8bbdff', '#f19499']
const numerals = ['I', 'II', 'III', 'IV']
const format = new Intl.NumberFormat(lang)
const label = (n) => format.format(n)
const fields = D.F.map((f, i) => ({ i, domain: f.d, name: loc(f.nn), items: [], children: [] }))
const areas = D.D.map((d, i) => ({
  i,
  domain: i,
  name: loc(d),
  items: [],
  children: fields.filter((f) => f.domain === i),
}))
const subs = D.S.map((s, i) => {
  let group = { i, domain: D.F[s.f].d, name: tr(s.nf, s.n), items: [] }
  fields[s.f].children.push(group)
  return group
})
for (let i = 0; i < D.T.length; i += 5) {
  let s = D.T[i + 3],
    f = D.S[s].f
  for (let group of [areas[D.F[f].d], fields[f], subs[s]]) group.items.push(i / 5)
}
export function publications(topic, year) {
  return year === 2026
    ? D.T[topic * 5 + 2]
    : 2 ** ((D.Y.a.charCodeAt(topic * D.Y.n + year - D.Y.y0) - 48) * 0.5) - 1
}
// Divide each sector into field bands. The radius is decorative, the dot
// size encodes publication volume. A deterministic layout keeps years comparable.
function layout(groups) {
  let random = rng(593),
    stars = []
  let arc = (2 * pi) / groups.length
  groups.forEach((g, k) => {
    let parts = g.children || [g]
    let span = arc / parts.length
    parts.forEach((part, j) => {
      let step = span * 0.94
      let offset = -pi / 2 + arc * k + j * span + span * 0.03
      for (let [n, id] of part.items.entries()) {
        let a = offset + step * ((n * 0.618034 + random() * 0.03) % 1)
        let r = Math.sqrt(107 ** 2 + ((342 ** 2 - 107 ** 2) * (n + random())) / part.items.length)
        stars.push({ id, k, domain: g.domain, x: Math.cos(a) * r, y: Math.sin(a) * r })
      }
    })
  })
  return stars
}
export const tableStars = layout(areas)
function paint(g, groups, stars, year, active, table = false) {
  g.save()
  g.scale(g.canvas.width / 800, g.canvas.height / 800)
  g.translate(400, 400)
  const circle = (r, start = 0, end = 2 * pi) => {
    g.beginPath()
    g.arc(0, 0, r, start, end)
    g.stroke()
  }
  let ink = g.createRadialGradient(0, 0, 20, 0, 0, 400)
  ink.addColorStop(0, '#060e1a')
  ink.addColorStop(0.7, '#102133')
  ink.addColorStop(1, '#070d17')
  g.fillStyle = ink
  g.beginPath()
  g.arc(0, 0, 400, 0, 2 * pi)
  g.fill()
  g.strokeStyle = '#cfae766e'
  for (let r of [88, 94, 351, 358, 385, 390]) circle(r)
  g.strokeStyle = '#b9ccdc23'
  for (let r = 125; r <= 342; r += 36) circle(r)
  for (let i = 0; i < 240; i++) {
    g.rotate(pi / 120)
    g.fillStyle = i % 5 ? '#bfa47477' : '#f1cb85'
    g.fillRect(-0.65, 367, 1.3, i % 5 ? 6 : 14)
  }
  let arc = (2 * pi) / groups.length
  for (let [k, d] of groups.entries()) {
    let a = -pi / 2 + k * arc,
      color = palette[d.domain]
    g.lineWidth = active === k ? 10 : 5
    g.strokeStyle = color
    circle(355, a + 0.009, a + arc - 0.009)
    g.lineWidth = 1
    g.fillStyle = color + (active === k ? '30' : '0d')
    g.beginPath()
    g.arc(0, 0, 350, a, a + arc)
    g.arc(0, 0, 95, a + arc, a, true)
    g.fill()
    g.save()
    g.rotate(a)
    g.fillStyle = '#ffdfa879'
    g.fillRect(95, -0.6, 263, 1.2)
    if (d.children)
      for (let j = 1; j < d.children.length; j++) {
        g.rotate(arc / d.children.length)
        g.fillStyle = color + '42'
        g.fillRect(112, -0.45, 236, 0.9)
      }
    g.restore()
  }
  for (let { id, k, domain, x, y } of stars) {
    let v = publications(id, year)
    if (!v) continue
    let size = Math.min(1, Math.sqrt(v / (year === 2026 ? 430000 : 30000)))
    g.globalAlpha = (active < 0 || k === active ? 1 : 0.35) * (0.42 + 0.58 * size)
    g.fillStyle = palette[domain]
    g.beginPath()
    g.arc(x, y, (0.89 + size * 1.95) * (groups === areas ? 1 : 1.29), 0, pi * 2)
    g.fill()
    if (size > 0.67) {
      g.fillStyle = '#fff4c9'
      g.fillRect(x - 1, y - 1, 2, 2)
    }
  }
  g.globalAlpha = 1
  g.textAlign = 'center'
  for (let [k, d] of groups.entries()) {
    let a = -pi / 2 + (k + 0.5) * arc
    g.save()
    let radius = groups.length > 28 ? (k % 2 ? 292 : 215) : 250
    g.translate(radius * Math.cos(a), radius * Math.sin(a))
    let width = groups === areas ? 162 : Math.min(44, 1340 / groups.length)
    let title =
      groups === areas
        ? tr(['Vivant', 'Société', 'Physique', 'Santé'], ['Life', 'Society', 'Physical', 'Health'])[k]
        : k + 1
    g.fillStyle = '#091322f5'
    g.fillRect(-width / 2, -21, width, 42)
    g.strokeStyle = palette[d.domain]
    g.strokeRect(-width / 2, -21, width, 42)
    g.fillStyle = '#fff1d2'
    g.font = groups === areas ? '28px Fell' : '24px Narrow'
    g.fillText(title, 0, 9, width - 6)
    g.restore()
  }
  g.strokeStyle = '#dfb575'
  if (table) ornament(g, 0, 0, 70, 12)
  else {
    g.fillStyle = '#ffe4b1'
    g.font = '43px Narrow'
    g.fillText(
      label((groups[active] ? [groups[active]] : groups).reduce((n, d) => n + d.items.length, 0)),
      0,
      3,
    )
    g.font = '20px Narrow'
    g.fillText(tr('SUJETS', 'TOPICS'), 0, 33)
  }
  g.restore()
}
export const dial = () => tex(1600, 1600, (g) => paint(g, areas, [], 2026, -1, true))

export function openAtlas(action) {
  let path = [],
    active = -1,
    groups,
    stars
  const screen = $('atlas'),
    canvas = $('dial'),
    rows = $('sectors'),
    year = $('period')
  year.value = $('year').value
  screen.hidden = false
  const repaint = () => {
    $('date').textContent = year.value === '2026' ? tr('Cumul', 'All years') : year.value
    year.setAttribute('aria-valuetext', $('date').textContent)
    paint(canvas.getContext('2d'), groups, stars, +year.value, active)
  }
  function choose(i) {
    if (!groups[i]) return
    if (path.length === 2) return action('sub', groups[i].i)
    path.push(groups[i])
    draw()
  }
  function highlight(i) {
    if (i === active) return
    if (active >= 0) rows.children[active]?.classList.remove('lit')
    active = i
    if (i >= 0) rows.children[i].classList.add('lit')
    repaint()
  }
  function draw() {
    active = -1
    let selected = path.at(-1)
    groups = selected?.children || areas
    stars = selected ? layout(groups) : tableStars
    $('atlasName').textContent = selected?.name || tr('Atlas de la recherche', 'Research atlas')
    $('scope').textContent = [
      tr('Choisis un domaine', 'Choose an area'),
      tr('Choisis une discipline', 'Choose a field'),
      tr('Choisis une sous-discipline', 'Choose a subfield'),
    ][path.length]
    $('upLevel').hidden = !selected
    rows.innerHTML = groups
      .map(
        (d, k) =>
          '<button style="--tone:' +
          palette[d.domain] +
          '"><b>' +
          (selected ? k + 1 : numerals[k]) +
          '</b><span>' +
          esc(d.name) +
          '<small>' +
          label(d.items.length) +
          tr(' sujets', ' topics') +
          '</small></span><i>›</i></button>',
      )
      .join('')
    rows.scrollTop = 0
    Array.from(rows.children).forEach((el, k) => {
      el.onmouseenter = el.onfocus = () => highlight(k)
      el.onclick = () => choose(k)
    })
    $('atlasRoom').hidden = !selected
    $('atlasRoom').onclick = selected ? () => action('room', selected.domain + 1) : null
    let questions = D.Q.filter(
      (q) =>
        !q.adv &&
        q.subs.some((i) =>
          path.length === 2 ? D.S[i].f === selected.i : !selected || subs[i].domain === selected.domain,
        ),
    )
    $('atlasBooks').hidden = !questions.length
    $('atlasBooks').textContent =
      questions.length === 1
        ? tr('1 question ouverte', '1 open question')
        : questions.length + tr(' questions ouvertes', ' open questions')
    $('atlasBooks').onclick = () => action('questions', questions)
    repaint()
  }
  function sector(e) {
    let box = canvas.getBoundingClientRect()
    let x = (e.clientX - box.left) / box.width - 0.5,
      y = (e.clientY - box.top) / box.height - 0.5
    if (view.rotated) [x, y] = [y, -x]
    if (Math.hypot(x, y) > 0.47 || Math.hypot(x, y) < 0.12) return -1
    return Math.floor((((Math.atan2(y, x) + 2.5 * pi) % (2 * pi)) * groups.length) / (2 * pi))
  }
  canvas.onpointermove = (e) => highlight(sector(e))
  canvas.onpointerleave = rows.onpointerleave = () => highlight(-1)
  canvas.onclick = (e) => choose(sector(e))
  $('upLevel').onclick = () => {
    path.pop()
    draw()
  }
  year.oninput = () => {
    $('year').value = year.value
    $('year').dispatchEvent(new Event('input'))
    repaint()
  }
  $('relief').onclick = () => action('relief')
  draw()
  $('exitAtlas').focus()
}
