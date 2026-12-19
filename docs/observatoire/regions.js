import { D, tr } from './common.js'

export const palette = ['#52c9a0', '#ecaf58', '#75adf3', '#ec8591']
// Editorial proposal awaiting author approval. Titles always come from D.Q.
export const regions = [
  { name: tr('Le Vivant', 'Living things'), picks: ['origine-vie', 'conscience', 'memoire'] },
  { name: tr('Les Sociétés', 'Societies'), picks: ['neandertal', 'acquisition-langage', 'voynich-e'] },
  {
    name: tr('L’Univers et les nombres', 'The Universe and numbers'),
    picks: ['univers', 'riemann', 'wow-e'],
  },
  { name: tr('Le Corps', 'The body'), picks: ['anesthesie', 'groupes-sanguins', 'temperature-corps'] },
]
export const domainOf = (sub) => D.F[D.S[sub].f].d
export const questions = regions.map((_, i) =>
  D.Q.filter((q) => !q.adv && q.subs.some((sub) => domainOf(sub) === i)),
)
export const engraving = tr(
  "La hauteur montre combien on publie, pas ce qu'on sait.",
  'Height shows how much is published, not what is known.',
)
export const placement = tr(
  'Les positions reflètent aussi des choix éditoriaux.',
  'Positions also reflect editorial choices.',
)
