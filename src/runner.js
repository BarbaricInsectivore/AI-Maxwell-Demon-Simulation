import { LongRun, validSettings } from './series.js'

// Dedicated worker. Playback follows wall time at 400 ps/s. Max mode works
// in bounded batches so pause, stop limits and export stay responsive.
let run, timer
let playing = true, fast = false, visible = true, limit = Infinity
let epoch, base, lastPaint

function publish() {
  const patch = run.patch()
  postMessage({ ...patch, playing, finished: run.gas.ticks >= limit }, [patch.rows.buffer])
  lastPaint = performance.now()
}

function pump() {
  const start = performance.now()
  const target = fast ? limit : Math.min(limit, base + Math.floor((start - epoch) * 0.4))
  while (run.gas.ticks < target) {
    run.advance(Math.min(500, target - run.gas.ticks))
    if (performance.now() - start >= 18) break
  }
  if (run.gas.ticks >= limit) playing = false
  if (!playing || (visible && performance.now() - lastPaint >= 245)) publish()
  if (playing) timer = setTimeout(pump, fast || run.gas.ticks < target ? 0 : 50)
}

self.onmessage = ({ data }) => {
  if (data.type === 'export') {
    postMessage({ csv: run.csv(data.research), research: data.research, time: run.gas.ticks })
    return
  }
  if (data.type === 'visibility') {
    visible = data.visible
    if (visible) publish()
    return
  }
  const settings = {
    mode: run?.gas.mode, threshold: run?.gas.threshold, seed: run?.gas.seed, limit, ...data
  }
  if (!validSettings(settings)) {
    postMessage({ error: 'Invalid run settings. Check the inputs and reset.' })
    return
  }
  clearTimeout(timer)
  if (data.type === 'reset') run = new LongRun(data)
  if (data.type === 'toggle') playing = !playing
  if (data.type === 'reset') playing = true
  if (data.fast !== undefined) fast = data.fast
  if (data.limit !== undefined) limit = data.limit
  if (data.mode !== undefined) run.gas.mode = data.mode
  if (data.threshold !== undefined) run.gas.threshold = data.threshold
  run.recordSettings()
  epoch = performance.now()
  base = run.gas.ticks
  if (base >= limit) playing = false
  publish()
  if (playing) pump()
}
