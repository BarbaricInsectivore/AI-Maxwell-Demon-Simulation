import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { Gas, sample } from '../src/gas.js'
import { LongRun, CAPACITY, COLUMNS, HEADER } from '../src/series.js'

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
})
