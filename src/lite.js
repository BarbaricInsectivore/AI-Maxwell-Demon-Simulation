const $ = id => document.getElementById(id)
const worker = new Worker(new URL('./runner.js', import.meta.url), { type: 'module' })
const series = new Float64Array(4097 * 5)
let length = 0

// Only repaint when there are new data. One path per chamber and no
// per-particle or per-sample DOM objects, including on the longest runs.
function chart(canvas, column) {
  if (!length) return
  const w = canvas.clientWidth, h = canvas.clientHeight
  const scale = Math.min(2, devicePixelRatio)
  if (canvas.width !== Math.round(w*scale) || canvas.height !== Math.round(h*scale)) {
    canvas.width = Math.round(w*scale)
    canvas.height = Math.round(h*scale)
  }
  const c = canvas.getContext('2d')
  c.setTransform(scale, 0, 0, scale, 0, 0)
  c.clearRect(0, 0, w, h)
  const time = Math.max(1000, series[length-5])
  const x = t => 41 + t/time * (w-50)
  let lo = Infinity, hi = -Infinity
  for (let i = column; i < length; i += 5) {
    for (let j = i; j <= i+1; j++) {
      if (Number.isNaN(series[j])) continue
      lo = Math.min(lo, series[j])
      hi = Math.max(hi, series[j])
    }
  }
  const logarithmic = column === 1 && $('log').checked && lo > 0
  const project = logarithmic ? Math.log10 : v => v
  lo = project(lo)
  hi = project(hi)
  const target = Math.max(column === 1 ? 20 : 5, (hi-lo)/4)
  const power = 10**Math.floor(Math.log10(target))
  const step = logarithmic ? 1 : [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => n*power >= target) * power
  const bottom = logarithmic ? Math.floor(lo) : Math.max(0, Math.floor((lo+hi)/2/step - 2) * step)
  const top = Math.max(bottom + (logarithmic ? 1 : 4*step), Math.ceil(hi/step)*step)
  const y = value => h - 26 - (value-bottom)/(top-bottom) * (h-36)
  c.font = '12px system-ui'
  c.textBaseline = 'middle'
  c.textAlign = 'right'
  c.fillStyle = '#657189'
  c.strokeStyle = '#dce1ef'
  c.setLineDash([3,3])
  c.lineWidth = 1
  for (let v = bottom; v <= top; v += step) {
    const label = logarithmic ? Math.pow(10, v) : v
    c.fillText(label, 34, y(v), 34)
    c.beginPath()
    c.moveTo(x(0), y(v))
    c.lineTo(x(time), y(v))
    c.stroke()
  }
  c.setLineDash([])
  const divisions = w > 410 ? 4 : 2
  for (let i = 0; i <= divisions; i++) {
    const t = i*time/divisions
    c.textAlign = i === divisions ? 'right' : 'center'
    c.fillText(+(t/1000).toFixed(2) + (i === divisions ? ' ns' : ''), x(t), h-8)
  }
  for (let side = 0; side < 2; side++) {
    c.strokeStyle = c.fillStyle = side ? '#f36247' : '#3185f8'
    c.lineWidth = 2.25
    c.lineJoin = 'round'
    c.beginPath()
    let started = false
    for (let i = 0; i < length; i += 5) {
      const v = project(series[i+column+side])
      if (Number.isNaN(v)) { started = false; continue }
      if (started) c.lineTo(x(series[i]), y(v))
      else c.moveTo(x(series[i]), y(v))
      started = true
    }
    c.stroke()
    if (started) {
      c.beginPath()
      c.arc(x(series[length-5]), y(project(series[length-5+column+side])), 3.5, 0, 2*Math.PI)
      c.fill()
    }
  }
}

function draw() {
  chart($('temperature'), 1)
  chart($('counts'), 3)
}
$('log').onchange = draw
new ResizeObserver(draw).observe($('temperature'))

worker.onmessage = ({ data }) => {
  if (data.error) {
    $('settings-error').textContent = data.error
    $('settings-error').hidden = false
    return
  }
  if (data.csv) {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([data.csv], { type: 'text/csv;charset=utf-8' }))
    link.download = `maxwell-${data.research ? 'research' : 'long-run'}-${data.time}ps.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 5000)
    return
  }
  series.set(data.rows, data.start)
  length = data.start + data.rows.length
  const [ps, ta, tb, na, nb] = series.subarray(length-5, length)
  $('time').textContent = (ps/1000).toFixed(3) + ' ns'
  $('ta').textContent = na ? ta.toFixed(1) + ' K' : '—'
  $('tb').textContent = nb ? tb.toFixed(1) + ' K' : '—'
  $('na').textContent = na
  $('nb').textContent = nb
  const { share, cold, lyapunov, certified } = data.diagnostics
  $('hot-count').textContent = nb
  $('share').textContent = (share * 100).toFixed(2) + '%'
  $('cold').textContent = cold == null ? '—' : cold.toFixed(3)
  $('lyapunov').textContent = lyapunov == null ? '—' : lyapunov.toFixed(3)
  $('certificate').classList.toggle('certified', certified === true)
  $('certificate').textContent = certified == null ? 'Inactive'
    : certified ? 'Permanent isolation certified' : 'Isolation unconfirmed'
  $('reason').textContent = certified == null ? 'Select Demon to test a fixed speed cutoff.'
    : certified ? 'The lone disk stays isolated while the gate and threshold remain unchanged.'
    : nb !== 1 ? 'The test requires exactly one disk in B and less than one cutoff energy in A.'
    : 'One disk remains in B. A’s energy has yet to fall safely below one cutoff energy.'
  $('few').hidden = Math.min(na, nb) >= 10
  $('interval').textContent = 'Sample interval · ' + data.stride/1000 + ' ns'
  $('status').textContent = data.finished ? 'Finished' : data.playing ? 'Running' : 'Paused'
  $('status').classList.toggle('paused', !data.playing)
  $('play').textContent = data.playing ? 'Pause' : 'Resume'
  $('play').disabled = data.finished
  draw()
}

worker.onerror = () => {
  $('status').textContent = 'Worker failed'
  $('play').disabled = true
}
const limit = () => $('stop').value ? Math.round(Number($('stop').value)*1000) : Infinity
let threshold = Number($('threshold').defaultValue)
const reset = () => {
  if (!['seed', 'threshold', 'stop'].every(id => $(id).reportValidity())) return
  if (!$('threshold').disabled) threshold = $('threshold').valueAsNumber
  $('settings-error').hidden = true
  worker.postMessage({
    type: 'reset', mode: $('mode').value, seed: Number($('seed').value), threshold, limit: limit()
  })
}
$('reset').onclick = reset
$('play').onclick = () => worker.postMessage({ type: 'toggle' })
$('export').onclick = () => worker.postMessage({ type: 'export', research: $('research').checked })
$('mode').onchange = () => {
  // Disabled number inputs bypass native validation. Restore the last
  // committed cutoff before switching modes, including across resets.
  $('threshold').value = threshold
  $('threshold').disabled = $('mode').value !== 'demon'
  worker.postMessage({ mode: $('mode').value })
}
$('threshold').onchange = () => {
  if (!$('threshold').reportValidity()) return
  threshold = $('threshold').valueAsNumber
  worker.postMessage({ threshold })
}
$('stop').onchange = () => {
  if ($('stop').reportValidity()) worker.postMessage({ limit: limit() })
}
for (const id of ['ten', 'max']) {
  $(id).onclick = () => {
    $('ten').setAttribute('aria-pressed', String(id === 'ten'))
    $('max').setAttribute('aria-pressed', String(id === 'max'))
    worker.postMessage({ fast: id === 'max' })
  }
}
document.onvisibilitychange = () => worker.postMessage({ type: 'visibility', visible: !document.hidden })
reset()
