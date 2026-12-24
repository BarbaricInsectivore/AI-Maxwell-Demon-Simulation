import assert from 'node:assert/strict'
import test from 'node:test'
import { Gas, sample, scatter, speed, allows, K, MASS, VOLUME, WIDTH, HEIGHT, DEPTH, DT } from '../src/gas.js'
import { liveChecks, verify } from '../src/checks.js'

const close = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`)

test('initial state has equal populations, prescribed temperature and zero excess free energy', () => {
  const box = new Gas({ count: 240, temperature: 410 })
  const s = sample(box)
  assert.equal(s.a.n, 120)
  assert.equal(s.b.n, 120)
  close(s.a.temperature, 410)
  close(s.b.temperature, 410)
  close(s.energy / (360 * K * 410), 1)
  close(s.freeEnergy / (K * 410), 0)
  assert.equal(s.ratio, null)
  assert.deepEqual(liveChecks(s), { ideal: 'sampling', first: 'pass', second: 'idle' })
})

test('gate rules include the threshold on the fast side only', () => {
  for (const fromA of [true, false]) {
    assert.equal(allows('open', fromA, 400, 400), true)
    assert.equal(allows('closed', fromA, 400, 400), false)
    assert.equal(allows('demon', fromA, 400, 400), fromA)
    assert.equal(allows('demon', fromA, 399, 400), !fromA)
  }
})

test('uses speed in 3D and interpolated crossing position, counts both outcomes', () => {
  const box = new Gas()
  const p = { x: WIDTH/2 - 0.1e-9, y: HEIGHT/2, z: DEPTH/2, vx: 200, vy: 0, vz: 380 }
  box.drift(p)
  assert.ok(p.x > WIDTH/2)
  p.vx = -200
  box.drift(p)
  assert.ok(p.x > WIDTH/2 && p.vx === 200)
  assert.equal(box.decisions, 2)
  assert.equal(box.passed, 1)
  const q = { ...p, x: WIDTH/2 - 0.4e-9, y: HEIGHT * 0.33 - 0.1e-9, vx: 500, vy: 250 }
  box.drift(q)
  assert.ok(q.x > WIDTH/2)
  assert.equal(box.decisions, 3)
  assert.equal(box.passed, 2)
})

test('multiple wall reflections preserve overshoot and count the correct momentum transfer', () => {
  const box = new Gas()
  const p = { x: 0, y: 0, z: 0, vx: -200, vy: -300, vz: -400 }
  box.drift(p)
  close(p.x / DT, 200)
  close(p.y / DT, 300)
  close(p.z / DT, 400)
  close(box.wallMoment / (MASS * (200 * WIDTH + 300 * HEIGHT + 400 * DEPTH)), 1)
})

test('pair scattering conserves all momentum components and kinetic energy', () => {
  const a = { vx: 210, vy: -65, vz: 32 }, b = { vx: -96, vy: 61, vz: 500 }
  const before = speed(a)**2 + speed(b)**2
  scatter(a, b, () => 0.17)
  close(a.vx + b.vx, 114)
  close(a.vy + b.vy, -4)
  close(a.vz + b.vz, 532)
  close((speed(a)**2 + speed(b)**2) / before, 1)
})

test('changing the control leaves the gas unchanged until a new gate event', () => {
  const box = new Gas()
  box.advance(1200)
  const s = sample(box)
  assert.ok(s.a.temperature < 250 && s.b.temperature > 350)
  assert.ok(s.gasEntropy < 0 && s.netEntropy > 0)
  close(s.bathEntropy, s.decisions * Math.LN2)
  close(s.freeEnergy / (K * box.bath), -s.gasEntropy)
  box.mode = 'closed'
  box.advance(5000)
  const t = sample(box)
  assert.equal(t.decisions, s.decisions)
  assert.equal(t.a.n, s.a.n)
  close(t.a.energy / s.a.energy, 1)
  close(t.b.energy / s.b.energy, 1)
  assert.ok(Math.abs(t.wallPressure * VOLUME / s.energy - 2/3) < 0.01)
  box.mode = 'open'
  box.advance(5000)
  const u = sample(box)
  assert.equal(u.decisions, s.decisions)
  assert.ok(u.passed > s.passed)
  assert.ok(u.gasEntropy > s.gasEntropy)
})

test('live checks flag injected errors, without clamping a negative entropy estimate', () => {
  const box = new Gas()
  box.advance(1000)
  box.wallMoment *= 2
  box.particles[0].vx += 300
  box.decisions = 1
  const s = sample(box)
  assert.ok(s.netEntropy < 0)
  assert.deepEqual(liveChecks(s), { ideal: 'review', first: 'review', second: 'review' })
})

test('runs reproduce across different render schedules and remain confined', () => {
  const a = new Gas({ seed: 753, threshold: 210 })
  const b = new Gas({ seed: 753, threshold: 210 })
  for (let i = 0; i < 200; i++) a.advance(50)
  b.advance(10000)
  assert.deepEqual(sample(a), sample(b))
  for (const p of a.particles) {
    assert.ok(p.x >= 0 && p.x <= WIDTH && p.y >= 0 && p.y <= HEIGHT && p.z >= 0 && p.z <= DEPTH)
  }
})

test('wall-pressure sweep, conservation and independent second-law trials', async () => {
  const report = await verify()
  assert.deepEqual(report.pass, { ideal: true, first: true, second: true })
  assert.ok(report.gap > 120 && report.finalGap < 50)
})
