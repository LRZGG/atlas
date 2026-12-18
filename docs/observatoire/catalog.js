import { tr, loc, D, lang } from './common.js'
export const rooms = [
  tr('La Rotonde', 'Rotunda'),
  tr('La Serre', 'Conservatory'),
  tr('Le Salon des cartes', 'Map Room'),
  tr('La Coupole', 'The Dome'),
  tr('Le Laboratoire', 'Laboratory'),
  tr('Les Archives', 'The Archives'),
  tr('Le Cabinet des légendes', 'Folklore Cabinet'),
  tr('Le Bureau', 'Study'),
]
export const instruments = [
  '',
  tr('Planches du vivant', 'Life plates'),
  tr('Croiser les disciplines', 'Cross-reference fields'),
  tr('Lunette astronomique', 'Telescope'),
  tr('Comparer les observations', 'Compare observations'),
  tr('Enquête Wow!', 'Wow! case'),
  tr('Géographie des récits', 'Geography of stories'),
  tr('Mon carnet', 'My notebook'),
]
export const bookColors = [
  '#233f52',
  '#234e44',
  '#6c3622',
  '#173864',
  '#285055',
  '#691e1a',
  '#432145',
  '#37332a',
]
const words = [
  tr('Ce qu’on sait', 'What we know'),
  tr('Ce qu’on ignore', 'Open questions'),
  tr('Les obstacles', 'Obstacles'),
  tr('L’enjeu', 'Why it matters'),
  tr('Premières pistes', 'First steps'),
]
const num = (n) => String(n + 1).padStart(3, '0')
function item(q, i) {
  let f = q.f?.[lang] || q.f?.en,
    field = D.S[q.subs[0]].f,
    r = q.k ? 5 : 1 + D.F[field].d
  let title = loc(q.qq),
    name = q.f?.w?.[lang]?.t || loc(q.nmm) || title,
    src = D.SRC[q.s]
  let sections = [[q.adv ? tr('Avancée', 'Advance') : tr('Contexte', 'Context'), loc(q.cc)]]
  if (f)
    for (let [n, k] of ['s', 'i', 'd', 'e', 'c'].entries())
      if (f[k]) sections.push([words[n], ...[f[k]].flat()])
  let refs = [...(src ? [{ u: src.u, t: loc(src.n) }] : []), ...(q.f?.r || q.ar || [])]
  if (q.ia?.length)
    for (let e of q.ia) {
      sections.push([loc(e.title), e[lang]])
      refs.push(...(e.r || []))
    }
  if (!f && !q.adv)
    sections.push([tr('Disciplines', 'Disciplines'), ...q.subs.map((j) => tr(D.S[j].nf, D.S[j].n))])
  let kind = q.adv
    ? tr('Avancée', 'Advance') + ' · ' + q.year
    : q.k
      ? tr('Énigme', 'Mystery')
      : f
        ? tr('Livre', 'Book')
        : tr('Notice', 'Brief')
  return {
    i,
    r,
    kind,
    id: q.id,
    name,
    title,
    room: rooms[r],
    code: 'UP  ·  ' + num(i),
    status: kind + ' · ' + (q.f?.rv ? q.f.rv.par : tr('Brouillon IA', 'AI draft')),
    sections,
    refs: refs.filter((a) => a.u),
    color: bookColors[r],
    aliases: [q.f?.w?.fr?.t, q.f?.w?.en?.t, q.qq.en, q.qq.fr, q.nmm.en, q.nmm.fr, q.cc.fr, q.cc.en].join(' '),
    version: q.rev,
  }
}
export const books = D.Q.map(item)
for (let q of D.extra) {
  let f = q.univ === 'folklore',
    r = f ? 6 : 5,
    l = q[lang]?.x ? q[lang] : q.en,
    name = q[lang]?.t || l.t
  let kind = f ? tr('Folklore', 'Folklore') : tr('Dossier', 'Record')
  books.push({
    r,
    id: q.id,
    name,
    title: name,
    kind,
    room: rooms[r],
    color: bookColors[r],
    code: (f ? 'FOL' : 'ARC') + '  ·  ' + num(books.length - D.Q.length),
    status: kind + tr(' · À vérifier', ' · Unreviewed'),
    aliases: q.en.t + ' ' + q.fr?.t,
    sections: [
      [f ? tr('Le récit', 'The story') : tr('Le dossier', 'The record'), l.x || l.d],
      [
        tr('Provenance', 'Provenance'),
        tr(
          'Extrait ou adaptation de Wikipédia. Consulter la source et son historique.',
          'Wikipedia excerpt or adaptation. Check source and revision history.',
        ),
        f
          ? tr(
              'Récit culturel ou légendaire. Les événements racontés ne constituent pas une observation scientifique.',
              'Cultural or legendary account. The narrative is not scientific evidence.',
            )
          : tr(
              'Archive expérimentale. Le statut actuel du dossier reste à vérifier.',
              'Experimental record. Current status requires review.',
            ),
      ],
    ],
    refs: [
      { t: 'Wikipedia · ' + l.t, u: l.u },
      { t: 'Wikidata · ' + q.qid, u: 'https://www.wikidata.org/wiki/' + q.qid },
    ],
    version: q.rev,
  })
}
export const byId = (id) => books.find((b) => b.id === id)
export function forRoom(i) {
  if (i === 0)
    return [
      'wow-e',
      'univers',
      'voynich-e',
      'conscience',
      'origine-vie',
      'yeti',
      'riemann',
      'kappa',
      'antikythere-e',
      'phaistos-e',
      'anesthesie',
      'trous-noirs-info',
    ]
      .map(byId)
      .filter(Boolean)
  return books.filter((b) => b.r === i)
}
export const norm = (x) =>
  String(x)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
export const index = books.map((b) => [b.name, b.kind, 'detail', b.id, b.aliases])
for (let [i, f] of D.F.entries())
  index.push([loc(f.nn), tr('Discipline', 'Field'), 'field', i, f.nn.en + f.nn.fr])
for (let [i, s] of D.S.entries())
  index.push([tr(s.nf, s.n), tr('Sous-discipline', 'Subfield'), 'sub', i, s.n + s.nf])
for (let i = 0; i < D.T.length; i += 5)
  index.push([D.T[i + 4], tr('Sujet OpenAlex', 'OpenAlex topic'), 'topic', i / 5, ''])
for (let q of D.IA.filter((x) => x.lad))
  index.push([loc(q.title), tr('Annonce', 'Claim'), 'claim', q.id, q.title.en + q.title.fr])
for (let b of index) {
  b[5] = norm(b[0])
  b[4] = b[5] + ' ' + norm(b[4])
}
