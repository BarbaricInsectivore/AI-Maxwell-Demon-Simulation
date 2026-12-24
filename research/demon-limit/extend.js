import { Worker, workerData, isMainThread, parentPort } from 'node:worker_threads'
import { once } from 'node:events'

import { trial } from './trial.js'
import { writeFileSync } from 'node:fs'

// Follow the default seed for five times the main horizon. Preserve every
// transfer at the default cutoff for an event-by-event audit and plot.
function save(file, rows) {
  const csv = [Object.keys(rows[0]).join(','), ...rows.map(row => Object.values(row).join(','))]
  writeFileSync(new URL(file, import.meta.url), csv.join('\n')+'\n')
}

if (isMainThread) {
  const batches = await Promise.all([200,340,500,650].map(async threshold => {
    const w = new Worker(new URL(import.meta.url), {workerData: threshold})
    return (await once(w, 'message'))[0]
  }))
  save('extended.csv', batches.flat())
} else {
  const threshold = workerData, trace = []
  const checkpoints = [2000, 3000, 4000, 5000, 7500, 10000]
  const results = trial({count: 320, seed: 42, threshold, checkpoints},
    threshold === 340 ? event => trace.push(event) : undefined)
  if (threshold === 340) save('transfers.csv', trace)
  console.log(threshold, results.at(-1))
  parentPort.postMessage(results)
}
