// Exercise the portable edition with a throwaway Firefox profile via WebDriver BiDi.
// Uses only Node's built-in WebSocket client and a local Firefox installation.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const profile = mkdtempSync(join(tmpdir(), 'maxwell-browser-'))
const browser = spawn('firefox', [
  '--headless', '--no-remote', '--profile', profile, '--remote-debugging-port', '0', 'about:blank'
])
const exit = once(browser, 'exit')
const pending = new Map()
const errors = []
let socket, id = 0

async function connect() {
  const address = await new Promise((resolve, reject) => {
    browser.on('error', reject)
    browser.on('exit', code => reject(new Error('Firefox exited with ' + code)))
    browser.stderr.on('data', data => {
      const url = String(data).match(/WebDriver BiDi listening on (ws:\/\/\S+)/)
      if (url) resolve(url[1])
    })
  })
  socket = new WebSocket(address + '/session')
  await once(socket, 'open')
  socket.onmessage = ({ data }) => {
    const msg = JSON.parse(data)
    if (msg.type === 'event') {
      if (msg.params.level === 'error') { console.error(msg.params.text?.slice(0,350)); errors.push(msg.params.text) }
      return
    }
    const command = pending.get(msg.id)
    pending.delete(msg.id)
    if (msg.type === 'error') command.reject(new Error(msg.message))
    else command.resolve(msg.result)
  }
}

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject })
    socket.send(JSON.stringify({ id, method, params }))
  })
}

async function check() {
  await connect()
  await send('session.new', { capabilities: {} })
  await send('session.subscribe', { events: ['log.entryAdded'] })
  const context = (await send('browsingContext.getTree')).contexts[0].context
  const url = process.env.PAGE || new URL('../dist/maxwell-demon.html', import.meta.url).href
  await send('browsingContext.navigate', { context, url, wait: 'complete' })

  const evaluate = async expression => {
    const result = await send('script.evaluate', { expression, target: { context }, awaitPromise: true })
    assert.equal(result.type, 'success', result.exceptionDetails?.text)
    return result.result.value
  }
  const click = selector => evaluate(`document.querySelector('${selector}').click()`)
  const text = selector => evaluate(`document.querySelector('${selector}').textContent`)
  const key = code => evaluate(`document.body.dispatchEvent(new KeyboardEvent("keydown", {bubbles:true, code:"${code}"}))`)
  const paint = () => evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))')
  await paint()
  if (await text('#play') === 'Pause') await click('#play')
  assert.equal(await text('#play'), 'Play')
  for (const [width, height] of [[1440, 960], [1280, 768], [768, 1024], [360, 800]]) {
    await send('browsingContext.setViewport', { context, viewport: { width, height } })
    await paint()
    assert.equal(await evaluate('document.documentElement.scrollWidth'), width)
    assert.equal(await evaluate('Array.from(document.querySelectorAll("canvas")).every(c => c.width > 100 && c.height > 50)'), true)
  }

  for (const law of ['second', 'ideal', 'first']) {
    await click('[data-law=' + law + ']')
    for (let i = 0; i < 300 && !await evaluate('!!document.querySelector("#reference .badge")'); i++) await delay(50)
    assert.equal(await text('#reference .badge'), 'Passed')
    await click('#close')
  }
  await click('.chart button')
  await evaluate('const select=document.querySelector("#contents select"); select.value="entropy"; select.onchange()')
  await paint()
  assert.match(await text('#contents .key'), /Gas.*Bath.*Total/)
  await click('#close')

  await click('#reset')
  await paint()
  assert.equal(await text('#time'), '0.000 ns')
  assert.equal(await text('#temp-a'), '300.0 K')
  await key('ArrowRight')
  await paint()
  assert.equal(await text('#time'), '0.001 ns')
  await click('[data-mode=closed]')
  assert.equal(await evaluate('document.querySelector("#threshold").disabled'), true)
  await click('[data-speed="5"]')
  await click('#play')
  await delay(270)
  await click('#play')
  await paint()
  assert.notEqual(await text('#time'), '0.001 ns')
  await click('[data-mode=open]')
  await click('[data-mode=demon]')
  await evaluate('const slider=document.querySelector("#threshold");slider.value=520;slider.oninput()')
  assert.equal(await text('#threshold-label'), '520 m/s')
  await click('#trails')
  await click('#particles')
  await paint()
  assert.match(await text('#tracking'), /#1 .* m\/s/)
  await click('#tracking')
  await click('[data-speed="0.1"]')
  await click('#expand')
  assert.equal(await evaluate('document.querySelector("aside").inert'), true)
  await key('KeyF')
  assert.equal(await evaluate('document.querySelector("aside").inert'), false)
  // Capture the real download contents without writing into the user's downloads.
  await evaluate('URL.createObjectURL = b => {window.csv = b;return "blob:test"}; HTMLAnchorElement.prototype.click = function(){window.filename=this.download}')
  await click('#export')
  assert.match(await evaluate('window.filename'), /maxwell-demon-\d+(?:\.\d+)?ps\.csv/)
  const csv = await evaluate('window.csv.text()')
  assert.match(csv, /^time_ps,mode,threshold_m_s/)
  assert.match(csv.trim().split('\n').at(-1), /^\d+(?:\.\d+)?,demon,520,/)
  // Test the second page in the same browser, including offline worker creation.
  await evaluate('delete HTMLAnchorElement.prototype.click')
  await click('.lite-link')
  await delay(100)
  const waitFor = async (expression, expected = true) => {
    for (let i=0; i<100; i++) {
      if (await evaluate(expression) === expected) return
      await delay(50)
    }
    assert.fail('Timed out waiting for ' + expression)
  }
  const running = 'document.querySelector("#status")?.textContent'
  await waitFor(running, 'Running')
  const started = performance.now()
  await click('#reset')
  await delay(1300)
  await click('#play')
  await waitFor(running, 'Paused')
  const rate = parseFloat(await text('#time')) / ((performance.now()-started)/1000)
  assert.ok(Math.abs(rate-.4) < .10, 'Unexpected playback rate ' + rate)
  console.log('10× measured at', rate.toFixed(3), 'ns/s including UI latency')
  await evaluate('const stopAt=document.querySelector("#stop"); stopAt.value="1";stopAt.onchange()')
  await click('#max')
  await click('#reset')
  await waitFor(running, 'Finished')
  await click('#log')
  await paint()
  assert.equal(await text('#time'), '1.000 ns')
  assert.equal(Number(await text('#na')) + Number(await text('#nb')), 320)
  const { Dynamics } = await import('../src/kinetics.js')
  const reference = new Dynamics()
  reference.advance(1000)
  const { ta, tb, na, nb } = reference.readings()
  assert.equal(await text('#ta'), ta.toFixed(1) + ' K')
  assert.equal(await text('#tb'), tb.toFixed(1) + ' K')
  assert.equal(Number(await text('#na')), na)
  assert.equal(Number(await text('#nb')), nb)
  assert.equal(await evaluate('document.documentElement.scrollWidth'), 360)
  assert.equal(await evaluate('document.querySelectorAll("canvas").length'), 2)
  await evaluate('URL.createObjectURL = b => {window.csv=b;return "blob:test"}; HTMLAnchorElement.prototype.click=function(){}')
  await click('#export')
  await waitFor('!!window.csv')
  const rows = (await evaluate('window.csv.text()')).trim().split('\r\n')
  assert.equal(rows[0], 'time_ps,temp_a_K,temp_b_K,n_a,n_b')
  assert.equal(rows.length, 12)
  assert.equal(rows.at(-1).split(',')[0], '1000')
  assert.equal(await text('#certificate'), 'Isolation unconfirmed')
  assert.equal(await text('#hot-count'), String(nb))
  // A blank, disabled number field used to send a zero cutoff on reset.
  await evaluate(`const cutoff = document.querySelector('#threshold'), gate = document.querySelector('#mode')
    cutoff.value = 420; cutoff.onchange()
    cutoff.value = ''; gate.value = 'open'; gate.onchange()`)
  await click('#reset')
  await waitFor('document.querySelector("#certificate").textContent', 'Inactive')
  await waitFor(running, 'Finished')
  await evaluate("gate.value = 'demon'; gate.onchange()")
  await waitFor('document.querySelector("#certificate").textContent', 'Isolation unconfirmed')
  assert.equal(await evaluate('cutoff.value'), '420')
  await evaluate('window.csv = null')
  await click('#research')
  await click('#export')
  await waitFor('!!window.csv')
  const audit = (await evaluate('window.csv.text()')).trim().split('\r\n')
  assert.match(audit[0], /seed,mode,threshold_m_s,b_energy_share,cold_units,lyapunov_units,isolation_certified$/)
  assert.match(audit[1], /,42,open,420,[^,]+,,,$/)
  assert.match(audit.at(-1), /,42,demon,420,[^,]+,[^,]+,[^,]+,false$/)
  assert.equal(await evaluate('document.documentElement.scrollWidth'), 360)
  assert.deepEqual(errors, [])
  await send('session.end')
  console.log('Firefox checks passed')
}

const timeout = new Promise((_, reject) => {
  setTimeout(() => reject(new Error('Browser checks timed out')), 30000).unref()
})
try {
  await Promise.race([check(), timeout])
} finally {
  socket?.close()
  if (browser.pid) {
    browser.kill()
    await exit
  }
  // Firefox child processes can briefly retain SQLite locks on Windows.
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 })
}
