// Optional portable edition. Preserve module boundaries with an import map
// and inline the small, fixed set of assets needed when opened over file://.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'

const read = path => readFileSync(path, 'utf8')
const license = `<!--\n${read('LICENSE')}-->\n`
const data = (mime, bytes) => `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`
const imports = {}
const lightweight = ['series.js', 'runner.js', 'lite.js']
for (const name of readdirSync('src').filter(file => file.endsWith('.js') && !lightweight.includes(file))) {
  // A data URL has no parent directory. Give sibling imports a stable name.
  const source = read('src/' + name).replaceAll("from './", "from 'maxwell/")
  imports['maxwell/' + name] = data('text/javascript', source)
}
const logo = data('image/svg+xml', read('assets/demon.svg'))
const font = data('font/woff2', readFileSync('assets/inter-latin.woff2'))
const css = read('style.css').replace('./assets/inter-latin.woff2', font)
const page = read('index.html')
  .replace('./lite.html', 'maxwell-long-run.html')
  .replaceAll('./assets/demon.svg', logo)
  .replace(/<link rel="preload".*?>/, '')
  .replace('<link rel="stylesheet" href="./style.css">', () => `<style>${css}</style>`)
  .replace('<script type="module" src="./src/app.js"></script>', () =>
    `<script type="importmap">${JSON.stringify({ imports })}</script>
  <script type="module">import 'maxwell/app.js'</script>
  <!-- ${read('assets/Inter-OFL.txt')} -->`)

if (page.includes('="./') || page.includes('url("./')) throw new Error('Unresolved asset')
mkdirSync('dist', { recursive: true })
writeFileSync('dist/maxwell-demon.html', page + license)
console.log('Created dist/maxwell-demon.html')

// Workers have no access to the document import map. Inline the three
// standalone worker modules into a single local Blob for file:// use.
const worker = ['kinetics', 'series', 'runner'].map(name =>
  read('src/' + name + '.js').replace(/^import .*$/gm, '').replace(/^export /gm, '')
).join('\n')
const lite = read('src/lite.js').replace("new URL('./runner.js', import.meta.url)", () =>
  `URL.createObjectURL(new Blob([${JSON.stringify(worker)}], { type: 'text/javascript' }))`)
const portable = read('lite.html')
  .replaceAll('./assets/demon.svg', logo)
  .replace('./index.html', 'maxwell-demon.html')
  .replace('<link rel="stylesheet" href="./lite.css">', () => `<style>${read('lite.css')}</style>`)
  .replace('<script type="module" src="./src/lite.js"></script>', () => `<script type="module">${lite}</script>`)
writeFileSync('dist/maxwell-long-run.html', portable + license)
console.log('Created dist/maxwell-long-run.html')
