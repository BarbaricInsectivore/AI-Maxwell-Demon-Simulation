import { verify } from '../src/checks.js'

const result = await verify()
console.table(result.sweep)
console.log('Maximum |PV/NkT − 1|:', result.worstRatioError)
console.log('Maximum |ΔU/U₀|:', result.maxDrift)
console.log(`Mean of ${result.trials} sorting runs (entropy in kB)`)
console.table({
  gas: result.gas, bath: result.bath, net: result.net, standardError: result.se,
  entropyRegainedOnMixing: result.recovery, sortedGapK: result.gap, remixedGapK: result.finalGap
})
for (const [name, passed] of Object.entries(result.pass)) {
  console.log(name, passed ? 'PASS' : 'REVIEW')
  if (!passed) process.exitCode = 1
}
