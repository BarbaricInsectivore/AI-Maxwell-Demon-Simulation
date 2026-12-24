import { trial } from './trial.js'
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'
import { once } from 'node:events'
import { writeFileSync } from 'node:fs'

const seeds = [1, 2, 3, 4, 5, 42]
const cutoffs = [200, 340, 500, 650]
const jobs = [320, 8, 16].flatMap(count => cutoffs.flatMap(threshold => seeds.map(seed => ({
  count, seed, threshold,
  checkpoints: count === 320 ? [0, 10, 100, 500, 1000, 2000] : [0, 100, 1000, 10000, 20000]
}))))

if (!isMainThread) {
  parentPort.postMessage(trial(workerData))
} else {
  const results = []
  let next = 0
  async function work() {
    while (next < jobs.length) {
      const i = next++
      const worker = new Worker(new URL(import.meta.url), { workerData: jobs[i] })
      const [rows] = await once(worker, 'message')
      results[i] = rows
      const r = rows.at(-1)
      console.log(r.count, r.cutoff_m_s, r.seed, r.hot_n, r.min_hot_n, r.cold_units.toFixed(3), r.exits_from_one)
    }
  }
  await Promise.all(Array.from({ length: 6 }, work))
  const rows = results.flat()
  const csv = [Object.keys(rows[0]).join(','), ...rows.map(row => Object.values(row).join(','))]
  writeFileSync(new URL('trials.csv', import.meta.url), csv.join('\n')+'\n')
}
