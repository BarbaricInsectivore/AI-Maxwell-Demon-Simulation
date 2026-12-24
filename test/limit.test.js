import test from 'node:test'
import assert from 'node:assert/strict'
import { Dynamics, xAt, yAt, K, MASS } from '../src/kinetics.js'
import { Gas, sample } from '../src/gas.js'
import { History } from '../src/history.js'
import { LongRun } from '../src/series.js'
import { trial } from '../research/demon-limit/trial.js'

function snapshot(gas, scale = 1) {
  return gas.particles.map(p =>
    [p.left, xAt(p, gas.ticks), yAt(p, gas.ticks), p.vx/scale, p.vy/scale])
}

test('full, 10× and Max schedules give identical trajectories at fixed physical time', () => {
  for (const seed of [1, 3, 42]) {
    const full = new History(new Gas({ seed }))
    const ten = new LongRun({ seed })
    const max = new LongRun({ seed })
    for (let checkpoint = 0; checkpoint < 5; checkpoint++) {
      // 1 ns at 64 frames/s in full mode, 50 ms worker wakes at 10×,
      // or the 500 ps maximum worker batch.
      for (let i = 0; i < 1600; i++) full.advance(0.625)
      for (let i = 0; i < 50; i++) ten.advance(20)
      max.advance(500)
      max.advance(500)
      assert.deepEqual(snapshot(full.box), snapshot(ten.gas))
      assert.deepEqual(snapshot(full.box), snapshot(max.gas))
    }
  }
})

test('doubling all speeds including the cutoff halves the time for the same orbit', () => {
  for (const seed of [1, 3, 42]) {
    const regular = new Dynamics({ seed, threshold: 300, temperature: 300 })
    const fast = new Dynamics({ seed, threshold: 600, temperature: 1200 })
    regular.advance(5000)
    fast.advance(2500)
    assert.deepEqual(snapshot(regular), snapshot(fast, 2))
  }
})

const disk = (x, y, vx) => ({ x: x*1e-9, y: y*1e-9, vx, vy: 0 })

test('a lone fast disk stays isolated below budget, but equality permits another arrival', () => {
  for (const vx of [299, 300]) {
    const gas = new Dynamics({ threshold: 300, initial: [disk(49,18,vx), disk(80,18,550)] })
    gas.advance(10)
    assert.equal(gas.readings().nb, vx === 299 ? 1 : 2)
  }
})

test('a cold side below budget can receive energy when B has multiple disks', () => {
  const gas = new Dynamics({ threshold: 300, initial: [
    disk(25,2,250), disk(22,3,0), disk(51,18,-220), disk(80,30,750)
  ] })
  gas.advance(10)
  assert.equal(gas.readings().nb, 1)
  const cold = gas.particles.filter(p => p.left).reduce((sum,p) => sum + p.vx**2, 0)
  assert.ok(cold > 300**2)
})

test('measured cold energy can rise while the Lyapunov function falls', () => {
  const [row] = trial({count: 320, seed: 42, threshold: 340, checkpoints: [10]})
  assert.ok(row.cold_rises > 0)
  assert.equal(row.lyapunov_rises, 0)
  assert.ok(row.min_drop_units > 0)
})

test('horizontal lanes can avoid the aperture indefinitely at 300 K per chamber', () => {
  const initial = []
  const velocity = Math.sqrt(2*K*300/MASS)
  for (const side of [0, 50]) {
    for (let row=0; row<16; row++) {
      const y = row < 8 ? 1 + row : 26 + row - 8
      for (let j=0; j<10; j++) initial.push(disk(side + 2 + 5*j, y, velocity))
    }
  }
  const gas = new Gas({ initial })
  gas.advance(5000)
  assert.equal(gas.decisions, 0)
  assert.equal(gas.readings().nb, 160)
  assert.ok(gas.particles.every(p => p.vy === 0))
  assert.ok(Math.abs(sample(gas).drift) < 1e-11)
})
