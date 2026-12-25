// Stream fixed-interval samples without a browser, animation or in-memory history.
import { parseArgs } from 'node:util'
import { once } from 'node:events'
import { Dynamics } from '../src/kinetics.js'
import { COLUMNS, HEADER, RESEARCH_HEADER, csvRow, readRow, researchRow, validSettings } from '../src/series.js'

const { values } = parseArgs({ options: {
  research: { type: 'boolean' },
  ns: { type: 'string', default: '100' },
  'sample-ps': { type: 'string', default: '100' },
  threshold: { type: 'string', default: '340' },
  seed: { type: 'string', default: '42' },
  mode: { type: 'string', default: 'demon' }
} })

const duration = Math.round(Number(values.ns) * 1000)
const stride = Number(values['sample-ps'])
const threshold = Number(values.threshold), seed = Number(values.seed)
if (!validSettings({ mode: values.mode, threshold, seed, limit: duration }) ||
    !Number.isFinite(duration) || !Number.isSafeInteger(stride) || stride < 1) {
  console.error('Expected --ns 0.001…10000000, --sample-ps positive integer, --seed 0…4294967295, --threshold 200…650 and --mode demon|open|closed')
  process.exit(1)
}

const gas = new Dynamics({ seed, threshold, mode: values.mode })
const row = new Float64Array(COLUMNS)
process.stdout.write((values.research ? RESEARCH_HEADER : HEADER) + '\n')
while (true) {
  readRow(gas, row, 0)
  const line = values.research ? researchRow(row, gas) : csvRow(row, 0)
  if (!process.stdout.write(line + '\n')) await once(process.stdout, 'drain')
  if (gas.ticks >= duration) break
  gas.advance(Math.min(stride, duration - gas.ticks))
}
