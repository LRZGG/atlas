import { exhibit, experiments } from './phenomena.js'
import { displayControls } from './display.js'
import { mobileControls } from './mobile.js'
import { openAtlas } from './atlas.js'
import { $, get, set, D, tr, loc, esc, lang, audioButton, toggleMusic, sound, reduce } from './common.js'
import { regions, questions, engraving, placement, palette, domainOf } from './regions.js'
import { plans } from './galleries.js'
import {
  hallPlan,
  changeHall,
  canApproach,
  approach,
  world,
  travel,
  pause,
  roomId,
  performanceMode,
} from './world.js'
import { readBook, renderSections } from './book.js'
import { books, byId, rooms, instruments, norm, index, forRoom } from './catalog.js'
const dlg = $('panel'),
  out = $('content'),
  frame = document.querySelector('iframe')
const names = [
  tr('Vue d’ensemble', 'Overview'),
  ...D.D.map(loc),
  tr('Mystères', 'Mysteries'),
  tr('Folklore', 'Folklore'),
  tr('Lectures et indices', 'Reading and clues'),
]
let fallback = false,
  previous = '',
  query = '',
  sort = 'a',
  tab = 0,
  limit = 35,
  toastId,
  backPage = null
window.obsLang = lang
document.documentElement.lang = lang
for (let [id, label] of Object.entries({
  close: tr('Fermer', 'Close'),
  prev: tr('Page précédente', 'Previous page'),
  next: tr('Page suivante', 'Next page'),
  world: tr('Observatoire', 'Observatory'),
  desk: tr('Livre', 'Book'),
  sound: tr('Son', 'Sound'),
  help: tr('Aide', 'Help'),
  torch: tr('Lampe torche', 'Torch'),
}))
  $(id).setAttribute('aria-label', label)
const button = (k, id, label, cls = '') =>
  '<button class="' + cls + '" data-do="' + k + '" data-id="' + esc(id) + '">' + label + '</button>'
const line = (...a) => '<div class="line">' + a.join('') + '</div>'
const head = (x) => '<h1>' + esc(x) + '</h1>',
  sub = (x) => '<p class="sub">' + esc(x) + '</p>'
function notify(s, duration = 2900) {
  $('toast').classList.remove('hallSize')
  clearTimeout(toastId)
  $('toast').textContent = s
  toastId = setTimeout(() => ($('toast').textContent = ''), duration)
}
function panel(label, html) {
  pause(true)
  $('label').textContent = label
  out.innerHTML = html
  if (!dlg.open) dlg.showModal()
  dlg.scrollTop = 0
}
function hide() {
  if (dlg.open) dlg.close()
  pause(false)
}
function pin(b) {
  return get('pin:' + b.id, false)
}
function state(b) {
  return get('read:' + b.id, null)
}
function entry(b) {
  let st = state(b)
  return button(
    'detail',
    b.id,
    '<small>' +
      (pin(b) ? '★  ' : '') +
      esc(b.kind) +
      (st
        ? st.version !== b.version
          ? tr(' • Nouvelle édition', ' • New edition')
          : tr(' • page ', ' • page ') + (st.index + 1)
        : '') +
      '</small>' +
      esc(b.name),
  )
}
function list(a) {
  return '<div class="list">' + a.map(entry).join('') + '</div>'
}
function places() {
  panel(
    tr('Plan de l’observatoire', 'Observatory plan'),
    head(tr('Les huit salles', 'Eight rooms')) +
      sub(
        tr(
          'Choisis une destination ou marche vers une porte dans la salle « La Carte ».',
          'Choose a room or walk to a door in The Map room.',
        ),
      ) +
      '<div class="grid">' +
      rooms
        .map((r, i) =>
          button(
            'room',
            i,
            '<small>' + ('0' + i) + ' &nbsp; ' + names[i] + '</small>' + r + (i === roomId() ? '  ◆' : ''),
          ),
        )
        .join('') +
      '</div>' +
      line(
        button('catalog', 0, tr('Tous les livres', 'All books')),
        button('domains', 0, tr('Domaines de recherche', 'Research areas')),
        button('map', 0, tr('Carte interactive', 'Interactive map')),
      ),
  )
}
function showCatalog(id = 0) {
  tab = Number(id)
  let l = tab === 7 ? books.filter((b) => pin(b) || state(b)) : tab ? forRoom(tab) : books
  panel(
    tr('Catalogue bilingue', 'Bilingual catalogue'),
    '<input type="search" id="search" autocomplete="off" aria-label="' +
      tr('Recherche', 'Search') +
      '" placeholder="' +
      tr('Matière noire, conscience, Kraken…', 'Dark matter, consciousness, Kraken…') +
      '">' +
      button('textMap', 0, mapText) +
      '<div class="line"><select id="category" aria-label="' +
      tr('Salle', 'Room') +
      '">' +
      rooms
        .map(
          (r, i) =>
            '<option value="' +
            i +
            '" ' +
            (tab === i ? 'selected' : '') +
            '>' +
            (i ? names[i] : tr('Toutes les salles', 'All rooms')) +
            '</option>',
        )
        .join('') +
      '</select><select id="order" aria-label="Tri"><option value="a">A – Z</option><option value="k">' +
      tr('Par type', 'By type') +
      '</option><option value="r">' +
      tr('Dernières lectures', 'Recent reads') +
      '</option></select>' +
      button('random', tab, tr('Au hasard', 'Random')) +
      button('domains', 0, tr('Disciplines', 'Fields')) +
      ([1, 2, 3, 4, 6].includes(tab) ? button('instrument', tab, instruments[tab]) : '') +
      '</div><div id="results"></div>',
  )
  let search = $('search')
  search.value = query
  $('order').value = sort
  $('order').onchange = (e) => {
    sort = e.target.value
    render()
  }
  $('category').onchange = (e) => {
    limit = 35
    showCatalog(e.target.value)
  }
  function render() {
    let q = norm(query),
      rows
    if (!q) {
      let a = l
        .slice()
        .sort((a, b) =>
          sort === 'r'
            ? (state(b)?.time || 0) - (state(a)?.time || 0)
            : sort === 'k'
              ? a.kind.localeCompare(b.kind, lang) || a.name.localeCompare(b.name, lang)
              : a.name.localeCompare(b.name, lang),
        )
      rows = a.map(entry)
    } else {
      let tokens = q.split(' ')
      let a = index.filter(
        (b) =>
          tokens.every((t) => b[4].includes(t)) && (!tab || (b[2] === 'detail' && l.includes(byId(b[3])))),
      )
      let score = (b) =>
        (b[5] === q ? 100 : b[5].startsWith(q) ? 40 : b[5].includes(q) ? 20 : 0) +
        (b[2] === 'detail' ? 12 : 0) +
        (b[2] === 'detail' && Object.values(D.Q[byId(b[3]).i]?.f?.w || {}).some((v) => norm(v?.t) === q)
          ? 70
          : 0)
      rows = a
        .sort((a, b) => score(b) - score(a))
        .map((b) => button(b[2], b[3], '<small>' + esc(b[1]) + '</small>' + esc(b[0])))
    }
    $('results').innerHTML =
      sub(rows.length + tr(' résultat(s)', ' result(s)')) +
      '<div class="list">' +
      rows.slice(0, limit).join('') +
      '</div>' +
      (rows.length > limit ? button('more', 0, tr('Afficher la suite', 'Show more')) : '') +
      (!rows.length && tab ? button('all', 0, tr('Chercher partout', 'Search all rooms')) : '')
  }
  search.oninput = () => {
    query = search.value
    limit = 35
    render()
  }
  search.onkeydown = (e) => {
    // A native search input consumes Escape to clear its text first.
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      hide()
      return
    }
    if (e.key === 'Enter') $('results').querySelector('button')?.click()
    if (e.key === 'ArrowDown') $('results').querySelector('button')?.focus()
  }
  render()
  search.focus({ preventScroll: true })
}
function detail(id) {
  let b = byId(id)
  if (!b) return
  panel(
    b.room + ' • ' + b.code,
    head(b.name) +
      (b.title !== b.name ? '<h2>' + esc(b.title) + '</h2>' : '') +
      sub(b.status) +
      '<p>' +
      esc(b.sections[0][1]?.slice(0, 315) || '') +
      '</p>' +
      line(
        button(
          'book',
          id,
          state(b) ? tr('Reprendre', 'Resume') : tr('Ouvrir le livre', 'Open book'),
          'primary',
        ),
        button('text', id, tr('Texte seul', 'Text only')),
        button('pin', id, pin(b) ? tr('★ Suivi', '★ Saved') : tr('☆ Suivre', '☆ Save')),
      ) +
      line(
        !fallback
          ? button('guide', id, tr('Me guider', 'Guide me')) +
              button('shelf', id, tr('Aller au rayon', 'Go to shelf'))
          : '',
        b.i !== undefined ? button('question', b.i, tr('Sur la carte', 'On the map')) : '',
        id === 'wow-e' ? button('case', 0, tr('Enquêter', 'Investigate')) : '',
      ) +
      sub(tr('Sources et références', 'Sources and references')) +
      b.refs
        .map(
          (a) =>
            '<p class="sub"><a href="' +
            esc(a.u) +
            '" target="_blank" rel="noopener">' +
            esc(a.t || a.u) +
            '</a></p>',
        )
        .join('') +
      button('again', tab, tr('← Catalogue', '← Catalogue')),
  )
}
function study() {
  let a = books.filter((b) => state(b)).sort((a, b) => state(b).time - state(a).time),
    saved = books.filter(pin)
  let passages = books.flatMap((b) =>
    Object.entries(get('passages:' + b.id, {})).map(([a, m]) =>
      button(
        'passage',
        b.id + '|' + a,
        '<small>' +
          esc(b.name) +
          (m.version !== b.version ? tr(' • Nouvelle édition', ' • New edition') : '') +
          '</small>' +
          esc(m.excerpt) +
          '…',
      ),
    ),
  )
  panel(
    rooms[7],
    head(tr('Mon carnet', 'My notebook')) +
      sub(
        tr(
          'Lectures et indices enregistrés sur cet appareil.',
          'Reading and evidence are saved on this device.',
        ),
      ) +
      line(
        button('case', 0, tr('Signal Wow! · ', 'Wow! signal · ') + get('evidence', []).length + '/3'),
        button('room', 7, tr('Rejoindre le bureau', 'Enter the study')),
        button('memo', 0, tr('Écrire une note', 'Write a note')),
      ) +
      (get('memo', '')
        ? '<p style="white-space:pre-wrap;overflow-wrap:anywhere">' + esc(get('memo', '')) + '</p>'
        : '') +
      '<h3>' +
      tr('Passages marqués', 'Bookmarks') +
      '</h3>' +
      (passages.length
        ? '<div class="list">' + passages.join('') + '</div>'
        : sub(
            tr(
              'En mode Texte, touche l’étoile d’un paragraphe pour le garder ici.',
              'In text mode, star a paragraph to keep it here.',
            ),
          )) +
      '<h3>' +
      tr('Suivis', 'Saved') +
      ' · ' +
      saved.length +
      '</h3>' +
      list(saved) +
      '<h3>' +
      tr('Dernières lectures', 'Recent reads') +
      '</h3>' +
      list(a) +
      (!a.length ? button('catalog', 0, tr('Trouver un livre', 'Browse books')) : ''),
  )
}
function fields(i = -1) {
  let a =
    i < 0
      ? D.D.map((d, k) => button('fields', k, '<small>' + rooms[k + 1] + '</small>' + esc(loc(d))))
      : D.F.map((f, k) => (f.d === i ? button('field', k, esc(loc(f.nn))) : ''))
  panel(
    tr('Recherche mondiale', 'World research'),
    head(i < 0 ? tr('Les quatre domaines', 'Four research areas') : loc(D.D[i])) +
      sub(
        tr(
          '27 disciplines • 250 sous-disciplines • 4 516 sujets OpenAlex',
          '27 fields • 250 subfields • 4,516 OpenAlex topics',
        ),
      ) +
      '<div class="grid">' +
      a.join('') +
      '</div>' +
      line(
        i < 0
          ? button('map', 0, tr('Carte', 'Map'))
          : button('room', i + 1, rooms[i + 1]) + button('domains', 0, tr('Tous les domaines', 'All areas')),
      ),
  )
}
function field(i) {
  let a = D.S.map((s, j) => (s.f === i ? button('sub', j, esc(tr(s.nf, s.n))) : ''))
  let linked = books.filter((b) => b.i != null && D.Q[b.i].subs.some((n) => D.S[n].f === i))
  panel(
    loc(D.D[D.F[i].d]),
    head(loc(D.F[i].nn)) +
      line(
        button('showField', i, tr('Voir la carte', 'View map')),
        button('fields', D.F[i].d, tr('← Disciplines', '← Fields')),
      ) +
      '<div class="grid">' +
      a.join('') +
      '</div>' +
      list(linked),
  )
}
function subfield(i) {
  let s = D.S[i],
    a = []
  for (let j = 0; j < D.T.length; j += 5)
    if (D.T[j + 3] === i) a.push(button('topic', j / 5, esc(D.T[j + 4])))
  panel(
    loc(D.F[s.f].nn),
    head(tr(s.nf, s.n)) +
      line(
        button('showSub', i, tr('Sur la carte', 'On the map')),
        button('field', s.f, tr('← Discipline', '← Field')),
      ) +
      '<div class="list">' +
      a.join('') +
      '</div>',
  )
}
function atlas() {
  if (dlg.open) dlg.close()
  pause(true)
  $('ui').inert = true
  $('exitAtlas').textContent = $('return').textContent
  $('upLevel').textContent = tr('← Niveau précédent', '← Back one level')
  $('relief').textContent = tr('Relief détaillé', 'Detailed terrain')
  $('atlasRoom').textContent = tr('Visiter la salle', 'Visit room')
  $('legend').textContent = tr(
    'Un point par sujet OpenAlex. Les plus grands correspondent aux sujets qui comptent le plus de publications.',
    'Each dot is an OpenAlex topic. Larger dots indicate more publications.',
  )
  openAtlas((k, id) => {
    $('exitAtlas').click()
    if (k === 'relief') plate()
    else if (k === 'questions')
      panel(tr('Questions ouvertes', 'Open questions'), list(id.map((q) => byId(q.id))))
    else dispatch(k, id)
  })
}
$('exitAtlas').onclick = () => {
  $('atlas').hidden = true
  $('ui').inert = false
  pause(false)
}
function plate(k = '', id) {
  hide()
  pause(true)
  $('ui').inert = true
  $('map').hidden = false
  frame.onload = () => {
    let w = frame.contentWindow
    w.navigateObs?.(k, id)
    w.document.addEventListener('click', (e) => {
      let b = e.target.closest('[data-obs]')
      if (b) {
        $('return').click()
        read(b.dataset.obs, false)
      }
    })
    if (location.protocol === 'file:')
      w.document.addEventListener(
        'click',
        (e) => {
          let a = e.target.closest('a')
          if (a?.getAttribute('href')?.startsWith('/')) {
            a.href = 'https://unknownpedia.org' + a.getAttribute('href')
            a.target = '_blank'
            a.rel = 'noopener'
          }
        },
        true,
      )
    w.addEventListener('keydown', (e) => {
      if (
        e.key === 'Escape' &&
        !w.document.querySelector('#panel:not([hidden]),#claims:not([hidden]),#stats:not([hidden])')
      )
        $('return').click()
    })
  }
  frame.srcdoc = window.plate
  $('return').focus()
}
$('return').onclick = () => {
  $('map').hidden = true
  $('ui').inert = false
  frame.onload = null
  frame.removeAttribute('srcdoc')
  pause(false)
}
function setReadingLink(id = '') {
  try {
    history.replaceState(null, '', location.href.split('#')[0] + (id ? '#' + id : ''))
  } catch {}
}
function read(id, txt, anchor) {
  discovery.hidden = true
  let b = byId(id)
  if (!b) return
  if (dlg.open) dlg.close()
  pause(true)
  $('ui').inert = true
  setReadingLink(id)
  readBook(
    b,
    (k) => {
      if (k === 'leave') {
        $('ui').inert = false
        pause(false)
        setReadingLink()
        if (fallback) showCatalog()
      }
    },
    txt || fallback,
    anchor,
  )
  const link = document.createElement('button')
  link.textContent = mapText
  link.onclick = () => {
    $('back').click()
    textMap()
  }
  $('plain').prepend(link)
}
// Each table offers a different way into the same referenced records.
function instrument(i, choice = 0) {
  let html = '',
    menu = (labels) =>
      line(...labels.map((s, n) => button('instrument', i + '-' + n, s, n === choice ? 'active' : '')))
  if (i === 1 || i === 4) {
    let ids =
      i === 1
        ? ['repliement-proteines', 'origine-vie', 'memoire', 'conscience', 'longevite']
        : ['anesthesie', 'conscience', 'memoire']
    let labels =
      i === 1
        ? tr(
            ['Protéine', 'Vie', 'Mémoire', 'Conscience', 'Longévité'],
            ['Protein', 'Life', 'Memory', 'Consciousness', 'Longevity'],
          )
        : ids.map((id) => byId(id).name)
    let b = byId(ids[choice]),
      f = D.Q[b.i].f[lang]
    html =
      menu(labels) +
      '<h2>' +
      esc(b.title) +
      '</h2><div class="grid">' +
      [
        [tr('Observations', 'Observations'), f.s],
        [tr('Inconnues', 'Open questions'), f.i],
      ]
        .map(
          ([h, v]) =>
            '<section class="paper"><h2>' +
            h +
            '</h2>' +
            v
              .slice(0, 2)
              .map((p) => '<p>' + esc(p) + '</p>')
              .join('') +
            '</section>',
        )
        .join('') +
      '</div>' +
      sub(b.status) +
      line(
        button('book', b.id, tr('Lire le livre', 'Read book')),
        button('detail', b.id, tr('Sources', 'Sources')),
      )
  } else if (i === 2) {
    let fieldIds = D.F.map((f, n) => (f.d === 1 ? n : -1)).filter((n) => n >= 0)
    let n = fieldIds[choice],
      matches = books.filter((b) => b.i != null && D.Q[b.i].subs.some((s) => D.S[s].f === n))
    html =
      menu(fieldIds.map((k) => loc(D.F[k].nn))) +
      line(
        button('field', n, tr('Voir les sous-disciplines', 'View subfields')),
        button('showField', n, tr('Localiser sur la carte', 'View on map')),
        button('stats', '', tr('Publications par année', 'Publications by year')),
      ) +
      sub(
        tr(
          'Une même question peut relever de plusieurs disciplines. Sur le plan détaillé, la hauteur indique le volume de publications.',
          'Questions may span fields. On the detailed map, height shows publication volume.',
        ),
      ) +
      list(matches)
  } else if (i === 3) {
    let sets = [
      ['univers', 'tension-hubble'],
      ['trous-noirs-info', 'neutrinos'],
      ['wow-e', 'tunguska-e'],
    ]
    let angle = (choice - 1) * 0.92,
      x = 200 + 106 * Math.sin(angle),
      y = 149 - 106 * Math.cos(angle)
    html =
      menu(
        tr(
          ['Cosmologie', 'Matière', 'Signaux et phénomènes'],
          ['Cosmology', 'Matter', 'Signals and phenomena'],
        ),
      ) +
      '<svg viewBox="0 0 400 170" style="width:100%;height:160px" aria-hidden="true"><path d="M56 149 A144 144 0 0 1 344 149 M80 149H320" fill="none" stroke="#b88c57"/>' +
      Array.from(
        { length: 75 },
        (_, n) =>
          '<circle fill="#bba97e" cx="' +
          (200 + 136 * Math.sin(n * 0.042 - 1.55)) +
          '" cy="' +
          (149 - 136 * Math.cos(n * 0.042 - 1.55)) +
          '" r="' +
          (n % 5 ? 0.7 : 2) +
          '"/>',
      ).join('') +
      '<path d="M200 149 L' +
      x +
      ' ' +
      y +
      '" stroke="#b88c57" stroke-width="9"/><circle fill="#ffe5ae" cx="' +
      x +
      '" cy="' +
      y +
      '" r="7"/></svg>' +
      list(sets[choice].map(byId))
  } else if (i === 6) {
    let geo = D.extra.filter((q) => q.univ === 'folklore')
    let records = geo.filter((q) => choice === 0 || (choice === 1 ? !!q.coord : !q.coord))
    html =
      menu(tr(['Tous les récits', 'Avec repère', 'Sans repère'], ['All stories', 'Located', 'Unlocated'])) +
      sub(
        tr(
          'Les coordonnées de Wikidata indiquent parfois un pays entier. Elles ne prouvent aucun événement.',
          'Wikidata coordinates may refer to a whole country. They are not evidence of an event.',
        ),
      ) +
      '<div class="list">' +
      records
        .map((q) =>
          button(
            'detail',
            q.id,
            '<small>' +
              (q.coord
                ? q.coord.map((c) => c.toFixed(2) + '°').join(' · ')
                : tr('Lieu non renseigné', 'Location unavailable')) +
              '</small>' +
              esc(byId(q.id).name),
          ),
        )
        .join('') +
      '</div>'
  }
  panel(
    rooms[i],
    head(instruments[i]) +
      html +
      line(button('catalog', i, tr('Tous les livres de la salle', 'Browse this room'))),
  )
}
function activity() {
  panel(
    tr('Pupitre', 'Lectern'),
    head(tr('Enquêtes et veille', 'Cases and research')) +
      '<div class="grid">' +
      [
        ['case', tr('Le signal Wow!', 'The Wow! signal'), tr('Enquête • 3 pièces', 'Case • 3 exhibits')],
        ['daily', tr('Illusion de savoir', 'Illusion of knowledge'), tr('Défi du jour', 'Daily challenge')],
        [
          'claims',
          tr('Annonces à vérifier', 'Claims under review'),
          tr('Registre et prévisions', 'Registry and forecasts'),
        ],
        ['stats', tr('Statistiques', 'Statistics'), 'OpenAlex 1990–2025'],
        ['pr', tr('Priorités', 'Priorities'), tr('Comparer les efforts', 'Compare efforts')],
        ['adv', tr('Avancées', 'Advances'), tr('Chronologie', 'Timeline')],
      ]
        .map(([k, t, d]) => button(k, '', '<small>' + d + '</small>' + t))
        .join('') +
      '</div>' +
      line(
        button('catalog', 5, tr('Les 20 mystères', '20 mysteries')),
        button('catalog', 6, tr('Les 20 récits', '20 stories')),
      ),
  )
}
function investigation(n = 0) {
  let q = D.Q.find((q) => q.id === 'wow-e'),
    data = q.f[lang],
    pinned = get('evidence', [])
  let titles = tr(
    ['Le relevé', 'L’antenne', 'La seconde écoute'],
    ['The printout', 'The antenna', 'Listening again'],
  )
  let chart = [
    '<path d="M25 92 H555 M25 43 H555 M25 68 H555" stroke="#ad9374"/><path d="M25 90 L146 89 L185 85 L210 65 L246 32 L274 17 L298 23 L320 48 L343 75 L381 88 L539 90" fill="none" stroke="#84261a" stroke-width="4"/>',
    '<path d="M143 12 Q266 245 411 12 L275 56 Z M275 56 V115 M225 115 L275 74 L331 115" fill="none" stroke="#352e26" stroke-width="4"/><circle cx="275" cy="56" r="6" fill="#aa3024"/>',
    '<path d="M30 30 H530 M30 65 H530 M30 100 H530" stroke="#ad9374"/><path d="M30 65 l56 -2 43 3 62 -2 30 3 18 -4 57 5 25 -4 43 2 44 -1 82 1 36 -2" stroke="#84261a" fill="none" stroke-width="3"/>',
  ]
  panel(
    tr('Archives • 15 août 1977', 'Archives • 15 August 1977'),
    head(tr('D’où venait ce signal ?', 'Where did the signal come from?')) +
      sub(
        tr(
          'Examine et épingle les trois pièces avant de rendre ton verdict.',
          'Inspect and pin all three exhibits before reaching a conclusion.',
        ),
      ) +
      line(
        ...titles.map((s, i) =>
          button('evidence', i, (pinned.includes(i) ? '✓ ' : '') + s, n === i ? 'active' : ''),
        ),
      ) +
      '<div class="paper"><h2>' +
      titles[n] +
      '</h2><svg viewBox="0 0 560 125" aria-hidden="true">' +
      chart[n] +
      '</svg>' +
      sub(tr('Schéma illustratif • reconstitution', 'Illustrative diagram • reconstruction')) +
      '<p>' +
      esc(data.s[n]) +
      '</p>' +
      button(
        'collect',
        n,
        pinned.includes(n) ? tr('✓ Épinglé', '✓ Pinned') : tr('Épingler la pièce', 'Pin exhibit'),
      ) +
      '</div>' +
      (pinned.length === 3
        ? '<h3>' +
          tr('Que peut-on conclure ?', 'What can we conclude?') +
          '</h3>' +
          line(
            button(
              'answer',
              0,
              tr('Une origine extraterrestre est établie', 'An alien origin is established'),
            ),
            button('answer', 1, tr('Une détection, origine indéterminée', 'One detection, origin unknown')),
            button('answer', 2, tr('Le signal se répète', 'The signal repeats')),
          )
        : sub(pinned.length + ' / 3')) +
      (get('solved', false)
        ? '<div class="paper"><h2>' +
          tr('Conclusion enregistrée', 'Conclusion saved') +
          '</h2><p>' +
          esc(data.i[0]) +
          '</p><p>' +
          esc(data.d[0]) +
          '</p><p>' +
          esc(data.c[1]) +
          '</p></div>'
        : '') +
      line(
        button('detail', 'wow-e', tr('Sources du dossier', 'Sources')),
        button('notes', 0, tr('Mon carnet', 'My notes')),
      ) +
      sub(tr('Brouillon IA • sans relecture experte', 'AI draft • no expert review')),
  )
}
$('exhibitTag').textContent = tr('Illustration 3D', '3D illustration')
const swatch = (i) => '<i aria-hidden="true" style="--ink:' + palette[i] + '"></i>'
$('sprint').textContent = tr('Sprint', 'Sprint')
$('jump').textContent = tr('Sauter', 'Jump')
const mapText = tr('Carte en texte', 'Text map')
function textMap() {
  const lists = regions
    .map(
      ({ name }, i) =>
        '<details><summary>' +
        swatch(i) +
        name +
        ' · ' +
        questions[i].length +
        '</summary>' +
        (!fallback && roomId() === 0
          ? line(
              mobile.enabled() && canApproach()
                ? button('visitRegion', i, tr('Voir cette région', 'View this region'))
                : '',
              button('surprise', i, tr('Surprenez-moi', 'Surprise me')),
            )
          : '') +
        '<div class="list">' +
        questions[i].map((q) => button('text', q.id, esc(loc(q.qq)))).join('') +
        '</div></details>',
    )
    .join('')
  panel(
    mapText,
    head(rooms[0]) +
      sub(engraving + ' ' + placement) +
      (fallback
        ? ''
        : head(tr('Illustrations 3D', '3D illustrations')) +
          line(...experiments.map((id) => button('record', id, '✧ ' + esc(byId(id).title))))) +
      '<div class="regionList">' +
      lists +
      '</div>' +
      line(button('catalog', 0, tr('Catalogue', 'Catalogue')), button('adv', 0, tr('Avancées', 'Advances'))),
  )
}
const discovery = $('discovery')
function discover(i) {
  const area = regions[i]
  discovery.dataset.region = i
  discovery.innerHTML =
    '<header><strong>' +
    swatch(i) +
    esc(area.name) +
    '</strong>' +
    button('dismissMap', 0, tr('Fermer', 'Close')) +
    '</header>' +
    area.picks
      .map((id, j) => button('record', id, '<kbd>' + (j + 1) + '</kbd>' + esc(byId(id).title)))
      .join('') +
    line(button('surprise', i, '<kbd>4</kbd>' + tr('Surprenez-moi', 'Surprise me')))
  discovery.hidden = false
}

// Map pins reveal records in place. Only physical volumes use the 3D reader.
const record = $('record'),
  article = $('recordBody')
let closeExhibit
function showRecord(id, point) {
  const b = byId(id),
    q = D.Q[b.i]
  const region = point?.region ?? domainOf(q.subs[0])
  if (dlg.open) dlg.close()
  discovery.hidden = true
  pause(true)
  document.body.classList.add('inspecting')
  record.style.setProperty('--origin-x', (point?.sx ?? innerWidth / 2) - innerWidth / 2 + 'px')
  record.style.setProperty('--origin-y', (point?.sy ?? innerHeight / 2) - innerHeight / 2 + 'px')
  record.classList.toggle('advance', !!q.adv)
  $('recordMark').textContent = q.adv ? '!' : '?'
  $('recordType').innerHTML = swatch(region) + esc(regions[region].name)
  $('recordClose').setAttribute('aria-label', tr('Retour à la carte', 'Back to the map'))
  const status = q.k || q.adv ? b.status : b.status.replace(b.kind, tr('Question ouverte', 'Open question'))
  article.innerHTML =
    '<div class="recordMeta">' + esc(status) + '</div><h1 id="recordTitle">' + esc(b.title) + '</h1>'
  renderSections(article, b, 'map-')
  const save = $('recordSave')
  function saved() {
    save.textContent = pin(b) ? tr('★ Suivi', '★ Saved') : tr('☆ Suivre', '☆ Save')
    save.setAttribute('aria-pressed', String(pin(b)))
  }
  save.onclick = () => {
    set('pin:' + id, !pin(b))
    saved()
  }
  saved()
  $('recordRefs').textContent = tr('Sources ↓', 'Sources ↓')
  record.showModal()
  closeExhibit = exhibit(id, article)
  setReadingLink(id)
  article.scrollTop = 0
  article.focus({ preventScroll: true })
}
function closeRecord() {
  if (!record.open) return
  closeExhibit?.()
  closeExhibit = null
  record.close()
  setReadingLink()
  document.body.classList.remove('inspecting')
  pause(false)
}
$('recordRefs').onclick = () => {
  const sources = $('map-citations')
  sources.tabIndex = -1
  sources.focus({ preventScroll: true })
  sources.scrollIntoView({ block: 'start', behavior: reduce.matches ? 'instant' : 'smooth' })
}
$('recordClose').onclick = closeRecord
record.oncancel = (e) => {
  e.preventDefault()
  closeRecord()
}
record.oncontextmenu = (e) => {
  if (e.target.closest('a')) return
  e.preventDefault()
  closeRecord()
}
record.onclick = (e) => {
  if (e.target !== record) return
  const b = record.getBoundingClientRect()
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) closeRecord()
}
$('textMap').textContent = mapText
$('textMap').onclick = textMap

function dispatch(k, id, point) {
  let n = Number(id)
  switch (k) {
    case 'hallSize': {
      const next = plans[n]
      if (!next || !changeHall(next)) return
      notify(
        n +
          1 +
          tr(' · Salle Ø ', ' · Hall Ø ') +
          next.diameter +
          tr(' m / Carte Ø ', ' m / Map Ø ') +
          next.disc.toLocaleString(lang) +
          ' m',
        1500,
      )
      $('toast').classList.add('hallSize')
      break
    }
    case 'instrument':
      instrument(...String(id).split('-').map(Number))
      break
    case 'record':
      showRecord(id, point)
      break
    case 'textMap':
      textMap()
      break
    case 'sight':
      $('sight').hidden = n < 0
      if (n >= 0) $('sight').textContent = regions[n].name
      $('pinPreview').style.setProperty('--tone', palette[n] || '#e4bd7a')
      break
    case 'visitRegion':
      hide()
      approach(n, () => {
        discover(n)
        discovery.querySelector('button').focus()
      })
      break
    case 'region':
      if (!discovery.hidden && +discovery.dataset.region === n) discovery.hidden = true
      else discover(n)
      break
    case 'dismissMap':
      discovery.hidden = true
      break
    case 'surprise': {
      const pool = questions[n]
      showRecord(pool[Math.floor(Math.random() * pool.length)].id)
      break
    }
    case 'crank':
      $('years').classList.add('visible')
      if (!document.pointerLockElement && !mobile.enabled()) $('year').focus({ preventScroll: true })
      notify(
        tr(
          'Maintiens le clic sur la poignée en bois et suis son cercle.',
          'Hold the wooden grip and trace its circle.',
        ),
      )
      break
    case 'rooms':
      places()
      break
    case 'room':
    case 'guide':
    case 'shelf': {
      let i = k === 'room' ? n : byId(id).r
      if (fallback) {
        showCatalog(i)
        break
      }
      hide()
      sound('cover')
      travel(i, k === 'room' ? null : id, k === 'guide')
      if (k !== 'room')
        notify(tr('Le livre est sur le pupitre de gauche.', 'Your book is on the left lectern.'))
      break
    }
    case 'catalog':
      query = ''
      limit = 35
      showCatalog(n)
      break
    case 'all':
      showCatalog(0)
      break
    case 'more': {
      let top = dlg.scrollTop
      limit += 40
      showCatalog(tab)
      dlg.scrollTop = top
      break
    }
    case 'again':
      showCatalog(tab)
      break
    case 'detail':
      detail(id)
      break
    case 'book':
    case 'text':
      read(id, k === 'text')
      break
    case 'pin':
      set('pin:' + id, !pin(byId(id)))
      detail(id)
      break
    case 'passage': {
      let [b, a] = id.split('|')
      read(b, false, a)
      break
    }
    case 'notes':
      study()
      break
    case 'memo':
      panel(
        rooms[7],
        head(tr('Ma note', 'Note')) +
          '<textarea id="memo" rows="8" style="width:100%;padding:12px;font:18px Georgia">' +
          esc(get('memo', '')) +
          '</textarea>' +
          line(button('notes', 0, tr('Terminé', 'Done'))),
      )
      $('memo').oninput = (e) => set('memo', e.target.value)
      $('memo').focus()
      break
    case 'domains':
      fields()
      break
    case 'fields':
      fields(n)
      break
    case 'field':
      field(n)
      break
    case 'sub':
      subfield(n)
      break
    case 'topic':
      plate('t', n)
      break
    case 'showSub':
      plate('s', n)
      break
    case 'showField':
      plate('f', n)
      break
    case 'question':
      plate('q', n)
      break
    case 'map':
      atlas()
      break
    case 'stats':
    case 'pr':
    case 'daily':
    case 'claims':
      plate(k)
      break
    case 'claim':
      plate('claims', id)
      break
    case 'adv':
      panel(
        tr('Chronologie', 'Timeline'),
        head(tr('Les avancées', 'Advances')) +
          list(books.filter((b) => D.Q[b.i]?.adv).sort((a, b) => D.Q[b.i].year - D.Q[a.i].year)),
      )
      break
    case 'case':
    case 'evidence':
      investigation(n)
      break
    case 'collect': {
      let a = get('evidence', [])
      if (!a.includes(n)) a.push(n)
      set('evidence', a)
      sound()
      investigation([0, 1, 2].find((i) => !a.includes(i)) ?? n)
      break
    }
    case 'answer':
      if (n === 1) {
        set('solved', true)
        investigation(2)
        dlg.scrollTop = dlg.scrollHeight
      } else
        panel(
          tr('Recouper les indices', 'Compare the evidence'),
          head(tr('Que dit le relevé ?', 'What does the record show?')) +
            '<p>' +
            esc(D.Q.find((q) => q.id === 'wow-e').f[lang].i[n === 2 ? 1 : 0]) +
            '</p>' +
            button('case', 2, tr('Réexaminer les pièces', 'Revisit the evidence')),
        )
      break
    case 'activity':
      activity()
      break
    case 'random': {
      let a = n && n !== 7 ? forRoom(n) : books
      detail(a[Math.floor(Math.random() * a.length)].id)
      break
    }
    case 'perf':
      performanceMode()
      hide()
      break
    case 'music':
      toggleMusic()
      help()
      break
  }
}
function help() {
  panel(
    tr('Mode d’emploi', 'Visitor guide'),
    head(tr('Visiter l’Observatoire', 'Visiting the Observatory')) +
      sub(
        tr(
          'Marche sur le verre pour faire apparaître les repères. Choisis une région ou vise un anneau doré ou un point scintillant pour ouvrir une fiche. Maintiens la poignée et suis son cercle pour changer d’année. Les deux grands anneaux ouvrent des illustrations 3D. La hauteur indique le volume de publications. Emprunte les escaliers ou vise une échelle pour changer d’étage.',
          'Step onto the glass to reveal the markers. Choose a region or aim at a gold ring or a glimmering point to open its record. Hold the grip and follow its circle to change years. The two large rings open 3D illustrations. Height shows publication volume. Use the stairs or aim at a ladder to change floors.',
        ) +
          ' ' +
          placement,
      ) +
      (mobile.enabled()
        ? sub(
            tr(
              'Glisse en bas à gauche pour marcher et à droite pour regarder. Touche Sprint pour courir. Touche un losange doré pour interagir. Dans le menu, ouvre Réglages pour changer l’affichage ou Revoir le guide pour retrouver les gestes.',
              'Drag at bottom left to walk and on the right to look around. Tap Sprint to run. Tap a gold diamond to interact. In the menu, open Settings to change the display or Replay guide to review the gestures.',
            ),
          )
        : sub(
            tr(
              'Les quatre coins activent le plein écran. Le téléphone avec une flèche active le mode paysage. Touche à nouveau pour revenir.',
              'Tap the corners for fullscreen, or the phone with an arrow for landscape. Tap again to go back.',
            ),
          ) +
          '<p>' +
          tr(
            'Clique dans la salle pour capturer la souris. Vise et clique ou appuie sur E pour interagir. Échap met la visite en pause. Marche avec ZQSD ou les flèches. Maintiens Maj pour sprinter. Espace pour sauter.',
            'Click the room to capture the mouse. Aim and click or press E. Escape pauses the visit. Walk with WASD or arrows. Hold Shift to sprint. Press Space to jump.',
          ) +
          '</p>') +
      '<p>' +
      (mobile.enabled()
        ? tr(
            'Sur un pupitre, touche un livre. Glisse le coin de la page ou utilise les flèches. Touche « Ranger » pour revenir.',
            'Tap a book on a stand. Drag a page corner or use the arrows. Tap Return to go back.',
          )
        : tr(
            'Prends un livre sur un pupitre. Tire un coin vers la page opposée ou utilise les flèches. Clic droit pour ranger immédiatement.',
            'Take a book from a stand. Pull a corner across or use the arrow keys. Right-click to put it back immediately.',
          )) +
      '</p>' +
      sub(
        mobile.enabled()
          ? tr(
              'La hauteur du relief représente les publications, pas le degré de certitude.',
              'Height represents publications, not certainty.',
            )
          : tr(
              'Compare les tailles de la salle avec les touches 1 à 5. La taille 2 est celle par défaut. Après un clic sur une région, les touches 1 à 4 choisissent une fiche. G ouvre la carte en texte, L le catalogue, M la carte, F la lampe, C le carnet. La hauteur du relief représente les publications, pas le degré de certitude.',
              'Compare hall sizes with 1–5. The default is 2. After clicking a region, keys 1–4 choose a record. G opens the text map, L search, M the map, F the light, C the notebook. Height represents publications, not certainty.',
            ),
      ) +
      line(
        button('music', 0, (get('music', true) ? '✓ ' : '') + tr('Musique d’ambiance', 'Ambient music')),
        button('domains', 0, tr('Domaines', 'Fields')),
        button('perf', 0, tr('Compteur FPS', 'FPS counter')),
      ) +
      sub(
        tr(
          'Sources • Unknownpedia, OpenAlex, Wikipédia et Wikidata. Brouillons IA sans relecture experte, sauf indication contraire. Les récits folkloriques sont présentés séparément.',
          'Sources • Unknownpedia, OpenAlex, Wikipedia and Wikidata. AI drafts without expert review unless noted. Folklore is presented separately.',
        ),
      ) +
      '<a target="_blank" rel="noopener" href="https://unknownpedia.org/atlas/">' +
      tr('Atlas 2D', '2D atlas') +
      '</a> · ' +
      '<a target="_blank" rel="noopener" href="https://github.com/LRZGG/atlas/blob/main/METHOD.md">' +
      tr('Méthode', 'Methods') +
      '</a> · <a target="_blank" rel="noopener" href="https://github.com/LRZGG/atlas/blob/main/LICENSES.md">Licences</a>',
  )
}
document.addEventListener('click', (e) => {
  let b = e.target.closest('[data-do]')
  if (b) dispatch(b.dataset.do, b.dataset.id)
})
$('menu').innerHTML =
  button('catalog', 0, tr('Recherche', 'Search')) +
  button('rooms', 0, tr('Salles', 'Rooms')) +
  button('map', 0, tr('Carte', 'Map')) +
  button('activity', 0, tr('Enquêtes', 'Cases')) +
  button('notes', 0, tr('Carnet', 'Notes'))
$('close').onclick = hide
dlg.oncancel = (e) => {
  e.preventDefault()
  hide()
}
dlg.onclick = (e) => {
  if (e.target === dlg) {
    let b = dlg.getBoundingClientRect()
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) hide()
  }
}
$('return').textContent = tr('← Retour à la salle', '← Back to room')
$('lang').textContent = tr('EN', 'FR')
$('lang').onclick = () => {
  let next = tr('en', 'fr')
  set('lang', next)
  let url = new URL(location.href)
  url.searchParams.set('lang', next)
  if (location.href === url.href) location.reload()
  else location.href = url.href
}
$('help').onclick = help
$('torch').title = tr('Lampe torche', 'Torch')
audioButton()
const mobile = mobileControls(displayControls(notify), pause, hallPlan)
addEventListener('keydown', (e) => {
  if (
    e.ctrlKey ||
    e.altKey ||
    e.metaKey ||
    record.open ||
    !$('resumeVisit').hidden ||
    !$('reader').hidden ||
    dlg.open ||
    $('mobile').open
  )
    return
  if (!$('atlas').hidden) {
    if (e.key === 'Escape') $('exitAtlas').click()
    return
  }
  if (!$('map').hidden) {
    if (e.key === 'Escape') $('return').click()
    return
  }
  let k = e.key.toLowerCase()
  if (e.repeat) return
  const digit = /^Digit[1-5]$/.test(e.code) ? e.code.slice(-1) : k
  if (!discovery.hidden && /^[1-4]$/.test(digit)) {
    const choice = discovery.querySelectorAll('[data-do=record],[data-do=surprise]')[Number(digit) - 1]
    if (choice) dispatch(choice.dataset.do, choice.dataset.id)
    return
  }
  if (!fallback && hallPlan() && /^[1-5]$/.test(digit)) {
    e.preventDefault()
    dispatch('hallSize', Number(digit) - 1)
    return
  }
  if (k === 'l' || k === '/') {
    e.preventDefault()
    dispatch('catalog', 0)
  }
  if (k === 'g') textMap()
  if (k === 'Escape' && !discovery.hidden) {
    discovery.hidden = true
    return
  }
  if (k === 'm') atlas()
  if (k === 'f') $('torch').click()
  if (k === 'c') study()
  if (k === '?') help()
})
async function boot() {
  await Promise.all(['20px Fell', '18px Narrow'].map((f) => document.fonts.load(f).catch(() => {})))
  try {
    world(dispatch, notify)
  } catch (e) {
    fallback = true
    console.warn(e)
    $('hint').textContent = tr('Catalogue', 'Catalogue')
    $('hint').onclick = () => showCatalog(0)
    $('torch').hidden = true
    $('room').hidden = true
    showCatalog(0)
  }
  $('loading').hidden = true
  let h = location.hash.slice(1)
  if (byId(h)) read(h, false)
  else if (
    ['defi', 'daily', 'annonces', 'claims', 'stats', 'statistiques', 'priorites', 'priorities'].includes(h)
  )
    plate(
      { defi: 'daily', annonces: 'claims', statistiques: 'stats', priorites: 'pr', priorities: 'pr' }[h] || h,
    )
  else if (h === 'proposer' || h === 'submit') plate('submit')
  else if (h.startsWith('claim=')) plate('claims', h.slice(6))
  else if (!fallback && mobile.enabled()) mobile.welcome()
  else if (!fallback && !get('intro', false)) {
    notify(
      tr(
        'Clique pour entrer • Maj pour sprinter • Espace pour sauter',
        'Click to enter • Shift to sprint • Space to jump',
      ),
    )
    set('intro', true)
  }
}
boot()
