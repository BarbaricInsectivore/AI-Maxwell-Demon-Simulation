import assert from 'node:assert/strict'
import test from 'node:test'
import { Gas, sample, VOLUME } from '../src/gas.js'
import { Dynamics, speed, xAt, yAt, allows, K, MASS, WIDTH, HEIGHT, DIAMETER, DT } from '../src/kinetics.js'
import { liveChecks, verify } from '../src/checks.js'

const close = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`)

test('initial state has equal populations, prescribed temperature and zero excess free energy', () => {
  const box = new Gas({ count: 240, temperature: 410 })
  const s = sample(box)
  assert.equal(s.a.n, 120)
  assert.equal(s.b.n, 120)
  close(s.a.temperature, 410)
  close(s.b.temperature, 410)
  close(s.energy / (240 * K * 410), 1)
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

const disk = (x, y, vx = 0, vy = 0) => ({ x: x*1e-9, y: y*1e-9, vx, vy })

test('a high-speed head-on collision exchanges velocities without tunnelling', () => {
  const box = new Gas({ initial: [disk(10, 18, 3000), disk(12, 18, -1000)] })
  const [a, b] = box.particles
  box.advance(0.3)
  assert.equal(a.vx, 3000)
  assert.equal(b.vx, -1000)
  box.advance(0.7)
  close(a.vx, -1000)
  close(b.vx, 3000)
  close(xAt(a, 1) * 1e9, 10.32)
  close(xAt(b, 1) * 1e9, 13.68)
  close(a.contact, 0.33)
})

test('a glancing collision preserves momentum, energy and tangential motion', () => {
  const box = new Gas({ initial: [disk(4, 2, 400), disk(6, 2.34)] })
  box.advance(8)
  const [a,b] = box.particles
  close(a.vx + b.vx, 400)
  close(a.vy + b.vy, 0)
  close((speed(a)**2 + speed(b)**2) / 400**2, 1)
  close(a.vx, 100, 1e-9)
  close(a.vy, -100*Math.sqrt(3), 1e-9)
  close(b.vx, 300, 1e-9)
})

test('a near miss and distant particles cannot exchange energy', () => {
  const box = new Gas({ initial: [disk(4, 2, 400), disk(6, 2.681)] })
  box.advance(15)
  assert.equal(box.particles[0].vx, 400)
  assert.equal(box.particles[1].vx, 0)
  assert.equal(box.pairMoment, 0)
})

test('the gate acts at the crossing and a disk at the exit blocks transfer', () => {
  for (const [velocity, outlet, pass] of [[390, 55, true], [250, 55, false], [390, 50.1, false]]) {
    const box = new Gas({ initial: [disk(49.8, 18, velocity), disk(outlet,18)] })
    box.advance(2)
    assert.equal(box.decisions, 1)
    assert.equal(box.passed, Number(pass))
    assert.equal(box.particles[0].left, !pass)
    assert.equal(box.particles[0].vx, pass ? velocity : -velocity)
  }
  const box = new Gas({ initial: [disk(49.8, 11.8, 400, 300), disk(80,18)] })
  box.advance(1)
  assert.equal(box.passed, 1)
})

test('a solid divider prevents collisions across the barrier', () => {
  const box = new Gas({ initial: [disk(49.9, 1, 100), disk(50.1,1,-300)] })
  box.advance(3)
  assert.equal(box.decisions, 0)
  assert.equal(box.pairMoment, 0)
  assert.equal(box.particles[0].vx, -100)
  assert.equal(box.particles[1].vx, 300)
})

test('multiple wall reflections preserve overshoot and transfer momentum', () => {
  const box = new Gas({ initial: [disk(0,0,-200,-300), disk(70,15)] })
  box.advance(1)
  const p = box.particles[0]
  close(xAt(p, 1) / DT, 200)
  close(yAt(p, 1) / DT, 300)
  close(box.wallMoment / (MASS * (200 * WIDTH + 300 * HEIGHT)), 1)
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
  assert.ok(Math.abs((t.wallPressure - t.contactPressure) * VOLUME / s.energy - 1) < 0.01)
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
    assert.ok(xAt(p,a.ticks) >= 0 && xAt(p,a.ticks) <= WIDTH && yAt(p,a.ticks) >= 0 && yAt(p,a.ticks) <= HEIGHT)
  }
})

test('wall-pressure sweep, conservation and independent second-law trials', async () => {
  const report = await verify()
  assert.deepEqual(report.pass, { ideal: true, first: true, second: true })
  assert.ok(report.gap > 120 && report.finalGap < 50)
})

test('each contact occurs at one diameter and sampled disks never overlap', () => {
  const box = new Dynamics({ seed: 519 })
  let hits = 0
  box.onPair = (a,b) => {
    assert.equal(a.left, b.left)
    close(Math.hypot(a.x-b.x, a.y-b.y) / DIAMETER, 1, 1e-9)
    hits++
  }
  for (let step = 0; step < 60; step++) {
    box.advance(13)
    const { particles, ticks } = box
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i]
      for (let j = 0; j < i; j++) {
        const b = particles[j]
        if (a.left !== b.left) continue
        const dx = xAt(a,ticks) - xAt(b,ticks)
        if (Math.abs(dx) >= DIAMETER) continue
        assert.ok(Math.hypot(dx, yAt(a,ticks) - yAt(b,ticks)) >= DIAMETER * (1 - 1e-9))
      }
    }
  }
  assert.ok(hits > 1000)
})
