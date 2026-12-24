// Optional portable edition. Preserve module boundaries with an import map
// and inline the small, fixed set of assets needed when opened over file://.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'

const read = path => readFileSync(path, 'utf8')
const data = (mime, bytes) => `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`
const imports = {}
for (const name of readdirSync('src').filter(file => file.endsWith('.js'))) {
  // A data URL has no parent directory. Give sibling imports a stable name.
  const source = read('src/' + name).replaceAll("from './", "from 'maxwell/")
  imports['maxwell/' + name] = data('text/javascript', source)
}
const logo = data('image/svg+xml', read('assets/demon.svg'))
const font = data('font/woff2', readFileSync('assets/inter-latin.woff2'))
const css = read('style.css').replace('./assets/inter-latin.woff2', font)
const page = read('index.html')
  .replaceAll('./assets/demon.svg', logo)
  .replace(/<link rel="preload".*?>/, '')
  .replace('<link rel="stylesheet" href="./style.css">', () => `<style>${css}</style>`)
  .replace('<script type="module" src="./src/app.js"></script>', () =>
    `<script type="importmap">${JSON.stringify({ imports })}</script>
  <script type="module">import 'maxwell/app.js'</script>
  <!-- ${read('assets/Inter-OFL.txt')} -->`)

if (page.includes('="./') || page.includes('url("./')) throw new Error('Unresolved asset')
mkdirSync('dist', { recursive: true })
writeFileSync('dist/maxwell-demon.html', page)
console.log('Created dist/maxwell-demon.html')
