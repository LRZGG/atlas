// Optional offline preview. Requires esbuild (tested with 0.28.2).
import fs from 'node:fs'
import { buildSync } from 'esbuild'
import './build-observatory.mjs'
let dir = 'docs/observatoire/'
const read = (p) => fs.readFileSync(p, 'utf8'),
  font = (s, f) => 'url(data:font/woff2;base64,' + fs.readFileSync('docs/fonts/' + f).toString('base64') + ')'
const embed = (s) => s.replace(/url\(\.\.\/fonts\/([\w-]+\.woff2)\)/g, font)
let js = buildSync({ entryPoints: [dir + 'app.js'], bundle: true, minify: true, write: false }).outputFiles[0]
  .text
let page = read(dir + 'index.html')
  .replace(
    '<link rel="stylesheet" href="style.css">',
    () => '<style>' + embed(read(dir + 'style.css')) + '</style>',
  )
  .replace(
    /<script src="data.js".*?<\/script><script type="module".*?<\/script>/,
    () => '<script>' + (embed(read(dir + 'data.js')) + js).replace(/<\/script/gi, '<\\/script') + '</script>',
  )
for (let l of ['labo/vendor/LICENSE-three.txt', 'fonts/OFL-archivo-narrow.txt', 'fonts/OFL-im-fell.txt'])
  page += '\n<!--' + read('docs/' + l) + '-->'
fs.writeFileSync(process.argv[2] || 'Observatoire.html', page)
