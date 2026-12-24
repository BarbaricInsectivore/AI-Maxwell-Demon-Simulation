import assert from 'node:assert/strict'
import test from 'node:test'
import { Gas, VOLUME, sample } from '../src/gas.js'
import { K, MASS } from '../src/kinetics.js'
import { History } from '../src/history.js'

test('the CSV retains changes, regular samples and the endpoint without duplicate ticks', () => {
  const box = new Gas({ seed: 11 })
  const run = new History(box)
  run.advance(4)
  run.advance(9)
  box.mode = 'open'
  run.record()
  run.advance(2)
  run.advance(25)
  box.mode = 'closed'
  run.record()
  run.advance(1)
  const [header, ...lines] = run.csv().trim().split('\r\n').map(row => row.split(','))
  assert.ok(lines.every(line => line.length === header.length))
  assert.deepEqual(lines.map(line => +line[0]), [0, 10, 13, 20, 30, 40, 41])
  assert.deepEqual(lines.map(line => line[1]), ['demon', 'demon', 'open', 'open', 'open', 'closed', 'closed'])
  assert.equal(lines[0][header.indexOf('wall_pressure_Pa')], '')
  assert.equal(lines.at(-1)[header.indexOf('seed')], '11')
  assert.equal(+lines.at(-1)[header.indexOf('energy_J')], sample(box).energy)
})

test('history does not depend on intermediate animation frames', () => {
  const single = new History(new Gas())
  const variable = new History(new Gas())
  single.advance(109)
  for (const length of [2, 15, 30, 1, 40, 21]) variable.advance(length)
  assert.equal(single.csv(), variable.csv())
})

test('known temperatures give the analytic entropy of mixing and energy available', () => {
  const box = new Gas({ count: 2 })
  // Two equal populations at T₀/2 and 3T₀/2 with the same total energy as the initial state.
  for (const [i, p] of box.particles.entries()) {
    p.vx = Math.sqrt(2 * K * (0.5 + i) * box.bath / MASS)
    p.vy = 0
  }
  const s = sample(box)
  const mixingEntropy = Math.log(4/3)
  assert.ok(Math.abs(s.gasEntropy + mixingEntropy) < 1e-12)
  assert.ok(Math.abs(s.freeEnergy / (box.bath * K) - mixingEntropy) < 1e-12)
  assert.ok(Math.abs(s.a.pressure * VOLUME / (K * box.bath) - 1) < 1e-12)
})

test('an empty chamber has zero pressure and no assigned temperature', () => {
  const box = new Gas()
  for (const p of box.particles) p.left = true
  const s = sample(box)
  assert.equal(s.b.n, 0)
  assert.equal(s.b.temperature, null)
  assert.equal(s.b.pressure, 0)
  assert.ok(Math.abs(s.gasEntropy + box.count * Math.LN2) < 1e-10)
})
