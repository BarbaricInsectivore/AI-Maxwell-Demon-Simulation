import { Gas } from './gas.js'
import { History } from './history.js'
import { verify } from './checks.js'
import { guide, lawDetails, laws, referenceDetails, updateChecks } from './details.js'
import { icon } from './icons.js'
import { speed as magnitude } from './kinetics.js'
import { renderScene, nearest } from './scene.js'
import { chartBody, Plot, quantities } from './graphs.js'

const $ = selector => document.querySelector(selector)
const modal = $('#modal')
const simulation = $('#simulation')
const threshold = $('#threshold')
const trails = $('#trails')
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const modeHints = {
  demon: 'Fast particles move right and slow ones left.',
  open: 'Particles can pass through the gate both ways.',
  closed: 'The divider keeps both chambers sealed.'
}
let running = !reducedMotion
let speed = 1
let box = new Gas()
let run = new History(box)
let report, expandedPlot
let remainder = 0
let lastTime = performance.now()
let dirty = true
const plots = []
let selected = null
const latest = () => run.rows.at(-1)
const invalidate = () => { dirty = true }

// Start with one simulated nanosecond of history. Reset always starts at t = 0.
run.advance(1000)

document.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon) })
for (const key of ['temperature', 'pressure', 'freeEnergy']) {
  const card = document.createElement('article')
  card.className = 'card chart'
  card.innerHTML = chartBody(key)
  $('.charts').append(card)
  plots.push(new Plot(card.querySelector('.plot'), key, invalidate))
  card.querySelector('button').onclick = () => explore(key)
}
for (const key of Object.keys(laws)) {
  const button = document.createElement('button')
  button.dataset.law = key
  button.onclick = async () => {
    const snapshot = latest()
    show(laws[key], lawDetails(key, snapshot))
    const target = $('#reference')
    // Yield between independent trials so the live calculations open immediately.
    report ??= verify(() => new Promise(resolve => setTimeout(resolve, 0)))
    target.innerHTML = referenceDetails(key, snapshot, await report)
  }
  $('#checks').append(button)
}

function show(title, body) {
  $('#modal-title').textContent = title
  $('#contents').innerHTML = body
  modal.showModal()
  modal.scrollTop = 0
  document.body.style.overflow = 'hidden'
}

function explore(key) {
  const options = Object.entries(quantities).map(([value, q]) =>
    `<option value="${value}">${q.title} (${q.unit})</option>`).join('')
  show('Graph explorer', `
    <div class="line"><select aria-label="Quantity">${options}</select>
    <span>At ${(box.ticks/1000).toFixed(3)} ns</span></div>
    <div class="plot"></div><div class="key"></div><p></p>`)
  const select = $('#contents select')
  select.value = key
  select.onchange = () => {
    const q = quantities[select.value]
    expandedPlot = new Plot($('#contents .plot'), select.value, invalidate)
    const n = q.data(latest()).length
    const labels = q.labels || ['Chamber A', 'Chamber B', 'Total']
    $('#contents .key').innerHTML = q.data(latest()).map((v, i) => {
      const j = n === 1 ? 2 : i
      return `<span><b class="dot ${['blue', 'red', 'purple'][j]}"></b>${labels[j]} · ${v == null ? '—' : v.toFixed(select.value === 'population' ? 0 : 2)}</span>`
    }).join('')
    $('#contents p').textContent = q.note
    invalidate()
  }
  select.onchange()
}

$('#guide').onclick = () => show('How it works', guide(latest()))
$('#close').onclick = () => modal.close()
modal.onclick = e => {
  if (e.target !== modal) return
  const b = modal.getBoundingClientRect()
  if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) modal.close()
}
modal.onclose = () => {
  expandedPlot = null
  document.body.style.overflow = ''
  lastTime = performance.now()
  invalidate()
}
$('#export').onclick = () => {
  const url = URL.createObjectURL(new Blob([run.csv()], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `maxwell-demon-${box.ticks}ps.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

function setRunning(value) {
  running = value
  lastTime = performance.now()
  $('#play').innerHTML = running ? icon('pause') + 'Pause' : icon('play') + 'Play'
}
setRunning(running)
$('#play').onclick = () => setRunning(!running)
$('#step').onclick = () => {
  setRunning(false)
  run.advance(1)
  invalidate()
}
$('#reset').onclick = () => {
  box = new Gas({ mode: box.mode, threshold: box.threshold })
  selected = null
  run = new History(box)
  remainder = 0
  lastTime = performance.now()
  invalidate()
}
function enlarge() {
  const active = simulation.classList.toggle('enlarged')
  for (const el of document.querySelectorAll('aside, .graphs, .masthead')) el.inert = active
  document.body.style.overflow = active ? 'hidden' : ''
  $('#expand').innerHTML = icon(active ? 'shrink' : 'expand')
  $('#expand').ariaLabel = active ? 'Restore simulation' : 'Expand simulation'
  $('#expand').title = $('#expand').ariaLabel + ' (F)'
  if (active) $('#expand').focus()
  invalidate()
}
$('#expand').onclick = enlarge

function segments(id, key, choose) {
  const buttons = $(id).querySelectorAll('button')
  for (const button of buttons) {
    button.setAttribute('aria-pressed', button.getAttribute('aria-pressed') || 'false')
    button.onclick = () => {
      for (const b of buttons) b.setAttribute('aria-pressed', String(b === button))
      choose(button.dataset[key])
    }
  }
}
function refreshMode() {
  $('#mode-hint').textContent = modeHints[box.mode]
  threshold.disabled = box.mode !== 'demon'
}
segments('#speeds', 'speed', value => { speed = Number(value) })
segments('#modes', 'mode', value => {
  box.mode = value
  run.record()
  refreshMode()
  invalidate()
})
refreshMode()
threshold.oninput = () => {
  box.threshold = Number(threshold.value)
  const position = (box.threshold - Number(threshold.min)) / (threshold.max - threshold.min)
  threshold.style.setProperty('--value', position * 100 + '%')
  $('#threshold-label').textContent = threshold.value + ' m/s'
  threshold.setAttribute('aria-valuetext', threshold.value + ' metres per second')
  run.record()
  invalidate()
}
threshold.value = box.threshold
threshold.oninput()
trails.onchange = invalidate
$('#window').onchange = invalidate
document.addEventListener('keydown', e => {
  if (modal.open || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('select, input')) return
  if (e.code === 'Space' && !e.target.matches('button')) {
    e.preventDefault()
    if (!e.repeat) setRunning(!running)
  }
  if (e.code === 'ArrowRight') $('#step').click()
  if (e.code === 'KeyR' && !e.repeat) $('#reset').click()
  if ((e.code === 'KeyF' && !e.repeat) || (e.key === 'Escape' && simulation.classList.contains('enlarged'))) enlarge()
})

const canvas = $('#particles')
canvas.onclick = event => {
  const hit = event.detail ? nearest(canvas, box, event.offsetX, event.offsetY) : box.particles[0]
  selected = hit === selected ? null : hit
  invalidate()
}
canvas.onkeydown = event => {
  if (event.code === 'Enter') canvas.click()
}
$('#tracking').onclick = () => {
  selected = null
  invalidate()
}

function draw() {
  const s = latest()
  renderScene($('#particles'), box, trails.checked, selected)
  $('.legend').hidden = !!selected
  $('#tracking').hidden = !selected
  if (selected) $('#tracking').textContent = `#${box.particles.indexOf(selected)+1} · ${magnitude(selected).toFixed(0)} m/s ×`
  for (const side of ['a', 'b']) {
    const chamber = s[side]
    $('#temp-' + side).textContent = chamber.n ? chamber.temperature.toFixed(1) + ' K' : '—'
    $('#count-' + side).textContent = chamber.n + (chamber.n === 1 ? ' particle' : ' particles')
  }
  $('#time').textContent = (box.ticks/1000).toFixed(3) + ' ns'
  updateChecks(s)
  const windowPs = Number($('#window').value) * 1000
  if (!simulation.classList.contains('enlarged')) {
    for (const plot of plots) plot.render(run.rows, windowPs)
  }
  expandedPlot?.render(run.rows, windowPs)
}

function frame(now) {
  if (running && !modal.open && !document.hidden) {
    remainder += Math.min(100, Math.max(0, now - lastTime)) * .04 * speed
    const steps = Math.floor(remainder * 8) / 8
    if (steps) {
      run.advance(steps)
      remainder -= steps
      invalidate()
    }
  }
  lastTime = now
  if (dirty) {
    draw()
    dirty = false
  }
  requestAnimationFrame(frame)
}
new ResizeObserver(invalidate).observe(document.body)
window.addEventListener('resize', invalidate)
document.fonts.ready.then(invalidate)
document.addEventListener('visibilitychange', () => { lastTime = performance.now() })
requestAnimationFrame(frame)
