// Audit every successful crossing of an unmodified Dynamics trajectory.
// All energy columns use the single-disk gate energy as their unit.
import { Dynamics, MASS, K } from '../../src/kinetics.js'

export function trial({count, seed, threshold, checkpoints}, onTransfer) {
  const gas = new Dynamics({ count, seed, threshold })
  const unit = MASS * threshold**2 / 2
  const total = count * K * gas.bath / unit
  const kinetic = p => (p.vx*p.vx + p.vy*p.vy) / threshold**2
  let cold = total/2, hotN = count/2, minCold = cold
  let firstOne = null, firstLocked = null, lastPass = null, lastExitOne = null
  let forward = 0, reverse = 0, exits = 0, increases = 0, rises = 0
  let minDrop = Infinity, maxDrift = 0, minN = hotN
  const result = []
  gas.onGate = (p, pass) => {
    if (!pass) return
    const before = cold + hotN
    const energy = kinetic(p)
    if (firstLocked !== null) throw new Error('Escape from predicted absorbing state')
    if (p.left) {
      if (hotN === 1) {
        exits++
        lastExitOne = p.time
      }
      forward++
      cold -= energy
      hotN++
    } else {
      reverse++
      cold += energy
      hotN--
      if (energy > 0) rises++
    }
    lastPass = p.time
    minCold = Math.min(minCold, cold)
    minN = Math.min(minN, hotN)
    const drop = before - (cold + hotN)
    if (drop < -1e-10) increases++
    minDrop = Math.min(minDrop, drop)
    onTransfer?.({ time_ps: p.time, direction: p.left ? 'A-B' : 'B-A',
      energy_units: energy, hot_n: hotN, cold_units: cold, lyapunov_units: cold + hotN })
    if (hotN === 1) {
      firstOne ??= p.time
      if (cold < 1 && total - cold >= 1) firstLocked ??= p.time
    }
  }

  for (const time of checkpoints) {
    gas.advance(time * 1000 - gas.ticks)
    let a = 0, b = 0, nb = 0, largestB = 0
    for (const p of gas.particles) {
      const e = kinetic(p)
      if (p.left) a += e
      else {
        b += e
        largestB = Math.max(largestB, e)
        nb++
      }
    }
    maxDrift = Math.max(maxDrift, Math.abs((a+b)/total-1))
    if (nb !== hotN || Math.abs(a-cold) > 1e-8 || maxDrift > 1e-9) throw new Error('Ledger mismatch')
    result.push({
      count, seed, cutoff_m_s: threshold, time_ns: time, hot_n: nb,
      cold_units: a, min_cold_units: minCold, hot_share: b/total,
      top_hot_share: largestB/total, lyapunov_units: a+nb,
      min_hot_n: minN, first_one_ps: firstOne, exits_from_one: exits, last_exit_one_ps: lastExitOne,
      locked_ps: firstLocked, last_pass_ps: lastPass, a_to_b: forward, b_to_a: reverse,
      cold_rises: rises, lyapunov_rises: increases,
      min_drop_units: Number.isFinite(minDrop) ? minDrop : null, max_relative_drift: maxDrift
    })
  }
  return result
}
