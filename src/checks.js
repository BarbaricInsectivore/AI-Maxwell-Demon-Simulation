import { Gas, sample } from './gas.js'

export const LIMITS = { ratio: 0.05, drift: 1e-10, warmup: 200, benchmarkRatio: 0.02 }

// A single short trajectory can fluctuate. Keep "sampling" and unpowered
// controls separate from a successful demon entropy balance.
export function liveChecks(s) {
  return {
    ideal: s.ticks < LIMITS.warmup ? 'sampling'
      : Math.abs(s.ratio - 1) <= LIMITS.ratio ? 'pass' : 'review',
    first: Math.abs(s.drift) <= LIMITS.drift ? 'pass' : 'review',
    second: !s.decisions ? 'idle' : s.netEntropy >= 0 ? 'pass' : 'review'
  }
}

function mean(values) {
  return values.reduce((a, b) => a + b, 0) / values.length
}

// Same independent experiments in the browser, CLI and automated tests.
// Each trial starts with equal populations and temperatures, independent of the UI.
export async function verify(betweenTrials = () => {}) {
  const sweep = []
  let maxDrift = 0
  function measure(gas) {
    const result = sample(gas)
    maxDrift = Math.max(maxDrift, Math.abs(result.drift))
    return result
  }
  for (const count of [160, 320, 480]) {
    for (const temperature of [200, 300, 450]) {
      await betweenTrials()
      const box = new Gas({ seed: count + temperature, count, temperature, diameter: 0, mode: 'closed' })
      box.advance(2000)
      const { wallPressure, ratio } = measure(box)
      sweep.push({ count, temperature, wallPressure, ratio })
    }
  }

  const runs = []
  for (let seed = 1; seed <= 24; seed++) {
    await betweenTrials()
    const box = new Gas({ seed })
    box.advance(1000)
    const sorted = measure(box)
    box.mode = 'open'
    box.advance(4000)
    const mixed = measure(box)
    runs.push({
      gas: sorted.gasEntropy,
      bath: sorted.bathEntropy,
      total: sorted.netEntropy,
      gap: sorted.b.temperature - sorted.a.temperature,
      finalGap: Math.abs(mixed.b.temperature - mixed.a.temperature),
      recovery: mixed.gasEntropy - sorted.gasEntropy
    })
  }
  const average = key => mean(runs.map(r => r[key]))
  const net = average('total')
  const se = Math.sqrt(mean(runs.map(r => (r.total - net) ** 2)) / (runs.length - 1))
  const worstRatioError = Math.max(...sweep.map(s => Math.abs(s.ratio - 1)))
  const pass = {
    ideal: worstRatioError <= LIMITS.benchmarkRatio,
    first: maxDrift <= LIMITS.drift,
    second: average('gas') < 0 && net - 2 * se > 0 && average('recovery') > 0
  }
  return {
    sweep, worstRatioError, maxDrift,
    trials: runs.length, gas: average('gas'), bath: average('bath'), net, se,
    gap: average('gap'), finalGap: average('finalGap'), recovery: average('recovery'), pass
  }
}
