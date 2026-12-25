import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { Gas, sample } from '../src/gas.js'
import { K, MASS } from '../src/kinetics.js'
import { LongRun, CAPACITY, COLUMNS, HEADER, isolation, validSettings } from '../src/series.js'

test('different sampling schedules in both editions preserve identical physics', () => {
  const long = new LongRun()
  const full = new Gas()
  for (const mode of ['demon', 'closed', 'open']) {
    long.gas.mode = full.mode = mode
    long.advance(1500)
    for (let i = 0; i < 3000; i++) full.advance(.5)
    const { a, b } = sample(full)
    assert.deepEqual(long.gas.readings(), { na: a.n, nb: b.n, ta: a.temperature, tb: b.temperature })
  }
  assert.equal('wallMoment' in long.gas, false)
  assert.equal('decisions' in long.gas, false)
})

test('bounded history survives repeated compaction and retains the current endpoint', () => {
  const run = new LongRun({ count: 2, mode: 'closed' })
  const buffer = run.buffer
  run.advance(123)
  let patch = run.patch()
  assert.equal(patch.rows.at(-COLUMNS), 123)
  run.advance(55)
  patch = run.patch()
  assert.equal(patch.start, 2*COLUMNS)
  assert.equal(patch.rows.at(-COLUMNS), 178)
  run.advance(1000000 - 178)
  assert.equal(run.stride, 400)
  assert.equal(run.buffer, buffer)
  assert.equal(run.patch().start, 0)
  assert.ok(run.size <= CAPACITY)
  const [header, ...lines] = run.csv().trim().split('\r\n')
  assert.equal(header, HEADER)
  assert.equal(lines.length, 2501)
  for (const [i, line] of lines.entries()) {
    const row = line.split(',').map(Number)
    assert.equal(row.length, COLUMNS)
    assert.equal(row[0], i * run.stride)
    assert.equal(row[3] + row[4], 2)
  }
})

test('CLI exports the selected cadence and a partial final interval', () => {
  const args = ['scripts/long-run.js', '--ns', '0.35', '--sample-ps', '100', '--seed', '77']
  const result = execFileSync(process.execPath, args, { encoding: 'utf8' })
  const run = new LongRun({ seed: 77 })
  run.advance(350)
  assert.equal(result, run.csv().replaceAll('\r\n', '\n'))
  const research = execFileSync(process.execPath, [...args, '--research'], { encoding: 'utf8' })
  assert.equal(research, run.csv(true).replaceAll('\r\n', '\n'))
})

test('worker settings reject a disabled blank threshold and invalid run limits', () => {
  const settings = { mode: 'demon', seed: 0, threshold: 340, limit: Infinity }
  assert.ok(validSettings(settings))
  for (const invalid of [{ threshold: 0 }, { threshold: NaN }, { threshold: 651 },
    { threshold: '340' }, { mode: 'unknown' }, { seed: 2**32 }, { limit: 0 }, { limit: 1.5 }]) {
    assert.equal(validSettings({ ...settings, ...invalid }), false)
  }
})

test('isolation requires a fixed demon gate, one disk and a strict energy margin', () => {
  const threshold = 340
  const unit = MASS * threshold**2 / (2*K)
  const check = (x, nb = 1, mode = 'demon', b = 3) =>
    isolation([0, x*unit, b*unit/nb, 1, nb], { mode, threshold })
  assert.equal(check(0.5).certified, true)
  assert.equal(check(0.5).lyapunov, 1.5)
  assert.equal(check(0.5, 2).certified, false)
  assert.equal(check(1).certified, false)
  assert.equal(check(1 - 1e-12).certified, false)
  assert.equal(check(0.5, 1, 'demon', 1).certified, false)
  for (const mode of ['open', 'closed']) assert.equal(check(0.5, 1, mode).certified, null)
  assert.equal(isolation([0, NaN, 600, 0, 2], { mode: 'demon', threshold }).share, 1)
})

test('research CSV preserves off-grid gate changes after thinning without duplicate ticks', () => {
  const run = new LongRun({ count: 2, seed: 5 })
  run.advance(123)
  run.gas.mode = 'open'
  run.recordSettings()
  run.advance(277)
  run.gas.mode = 'demon'
  run.recordSettings()
  run.gas.threshold = 500
  run.recordSettings()
  run.advance(999601)
  const [, ...rows] = run.csv(true).trim().split('\r\n').map(line => line.split(','))
  assert.deepEqual(rows.slice(0, 3).map(r => r[0]), ['0', '123', '400'])
  assert.deepEqual(rows[0].slice(5, 8), ['5', 'demon', '340'])
  assert.deepEqual(rows[1].slice(9), ['', '', ''])
  assert.equal(rows[1][6], 'open')
  assert.deepEqual(rows[2].slice(5, 8), ['5', 'demon', '500'])
  assert.equal(rows.at(-1)[0], '1000001')
  assert.equal(rows.length, 2503)
  assert.equal(run.csv().includes('\n123,'), false)
})
