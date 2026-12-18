import fs from 'node:fs'
import { createHash } from 'node:crypto'
const read = (p) => fs.readFileSync(p, 'utf8')
const source = read('docs/atlas/index.html')
const match = source.match(/const DATA = (.+);\r?\n/)
if (!match) throw Error('Build the atlas first')
const d = JSON.parse(match[1]),
  lab = JSON.parse(read('labo-data.json'))
// Concise French adaptations of the cited English extracts when the French page is absent or unrelated.
const briefs = {
  jersey: [
    'Diable de Jersey',
    'Dans les récits du sud du New Jersey et de Philadelphie, le diable de Jersey habite les forêts des Pine Barrens. Certaines versions lui donnent des ailes et deux pattes terminées par des sabots.',
  ],
  tengu: [
    'Tengu',
    'Les tengu apparaissent dans la tradition shinto. Leurs représentations mêlent des traits humains à ceux des singes et des oiseaux de proie.',
  ],
  dyatlov: [
    'Affaire du col Dyatlov',
    'En février 1959, neuf randonneurs soviétiques à ski ont perdu la vie dans le nord de l’Oural. Igor Dyatlov dirigeait cette expédition.',
  ],
  beale: [
    'Documents de Beale',
    'Une histoire de trésor enfoui accompagne trois documents attribués à Beale. Selon ce récit, le dépôt contiendrait de l’or, de l’argent et des bijoux.',
  ],
  earhart: [
    'Amelia Earhart',
    'L’aviatrice américaine Amelia Mary Earhart compte parmi les pionnières les plus célèbres de l’aviation.',
  ],
  oak: [
    'Mystère de l’île Oak',
    'En Nouvelle-Écosse, des récits de trésors cachés ont attiré de nombreux fouilleurs sur l’île Oak. L’emplacement précis du premier puits reste incertain.',
  ],
  taos: [
    'Le bourdonnement',
    'Dans différentes régions du monde, des habitants signalent un bruit grave et persistant que leurs voisins ne perçoivent pas toujours. Des témoignages viennent notamment du Canada, d’Australie et du Royaume-Uni.',
  ],
  hessdalen: [
    'Lumières de Hessdalen',
    'En Norvège, des lumières sont signalées par intermittence depuis au moins les années 1930 sur une douzaine de kilomètres dans la vallée de Hessdalen.',
  ],
}
d.extra = [...lab.folklore, ...lab.mystere.filter((x) => !d.Q.some((q) => q.id === x.id + '-e'))].map((x) => {
  let { id, qid, univ, en, fr, wd } = x
  if (!fr?.x && briefs[id]) fr = { t: briefs[id][0], x: briefs[id][1], u: en.u }
  if (['dameblanche', 'kappa'].includes(id))
    fr = {
      t: fr.t,
      x:
        id === 'kappa'
          ? 'Dans le folklore japonais, le kappa est une créature aquatique associée aux rivières et aux étangs.'
          : 'Dans différents récits de fantômes, une silhouette féminine vêtue de blanc apparaît près de lieux associés à une tragédie.',
      u: en.u,
    }
  return { id, qid, univ, en, fr, coord: wd?.coord }
})
for (let q of [...d.Q, ...d.extra])
  q.rev = createHash('sha256').update(JSON.stringify(q)).digest('hex').slice(0, 12)
let plate = source
  .replace(match[1], 'parent.library')
  .replace('let LANG = FORCED;', 'let LANG = parent.obsLang;')
  .replace(
    '<div class="q-share">',
    '<div class="q-share"><button type="button" data-obs="${esc(q.id)}">${LANG==="fr"?"Lire en 3D":"Read in 3D"}</button>',
  )
  .replace('if (!helloSeen &&', 'if (false &&')
  .replace(
    'norm(loc(qu.cc))',
    "norm(loc(qu.cc)+' '+[qu.f?.w?.fr?.t,qu.f?.w?.en?.t,qu.qq.en,qu.qq.fr,qu.nmm.en,qu.nmm.fr].join(' '))",
  )
  .replaceAll("history.replaceState(null, '', '#' + Q[i].id)", 'void 0')
  .replace(
    'applyLang(); resize(); openHash();',
    `applyLang(); resize(); window.navigateObs = (kind,item) => {
 if(kind==='submit')openSubmit('question');else if(kind==='q')openQ(item);else if(kind==='t')openT(item);else if(kind==='s'||kind==='f')sGoObs(kind,item);else if(kind==='claims')openClaims(item);else if(kind==='daily')openDaily('daily');else if(kind==='stats'||kind==='pr')openStats(kind==='pr'?'pr':'y');
 };function sGoObs(k,i){let p=k==='f'?FC[i]:S[i];flyTo(p.x,p.y,3)}`,
  )
  .replaceAll('url(/fonts/', 'url(../fonts/')
for (const hook of ['parent.library', 'parent.obsLang', 'window.navigateObs', 'data-obs=']) {
  if (!plate.includes(hook)) throw Error('Atlas markup changed, missing ' + hook)
}
fs.writeFileSync(
  'docs/observatoire/data.js',
  'window.library=' + JSON.stringify(d) + ';\nwindow.plate=' + JSON.stringify(plate) + ';\n',
)

// Serve the same application at both URLs. Resolve scripts, the import map,
// audio, and install icons from the original directory on the homepage.
const home = read('docs/observatoire/index.html').replace(
  '<meta charset="utf-8">',
  `<meta charset="utf-8"><base href="./observatoire/">
<meta name="description" content="Explore les grandes questions de la science dans la bibliothèque 3D d’Unknownpedia.">
<link rel="canonical" href="https://unknownpedia.org/">
<meta property="og:type" content="website">
<meta property="og:title" content="Unknownpedia • L’Observatoire">
<meta property="og:description" content="Explore les grandes questions de la science dans la bibliothèque 3D d’Unknownpedia.">
<meta property="og:url" content="https://unknownpedia.org/">
<meta property="og:image" content="https://unknownpedia.org/partage/carte.png">
<meta name="twitter:card" content="summary_large_image">`,
)
fs.writeFileSync('docs/index.html', home)
