import { Dynamics, K, MASS } from './kinetics.js'

export const COLUMNS = 5
export const CAPACITY = 4096
export const HEADER = 'time_ps,temp_a_K,temp_b_K,n_a,n_b'
export const RESEARCH_HEADER = HEADER + ',seed,mode,threshold_m_s,b_energy_share,cold_units,lyapunov_units,isolation_certified'

export function validSettings({ mode, threshold, seed, limit }) {
  return ['demon', 'closed', 'open'].includes(mode) &&
    Number.isFinite(threshold) && threshold >= 200 && threshold <= 650 &&
    Number.isInteger(seed) && seed >= 0 && seed <= 4294967295 &&
    (limit === Infinity || (Number.isInteger(limit) && limit >= 1 && limit <= 1e10))
}

// Use unrounded kinetic temperatures. The isolation test assumes
// Demon mode with a fixed cutoff. Leave a numerical margin at the strict boundaries.
export function isolation(row, { mode, threshold }) {
  const a = row[3] ? row[3] * row[1] : 0
  const b = row[4] ? row[4] * row[2] : 0
  const share = b / (a + b)
  if (mode !== 'demon') return { share, cold: null, lyapunov: null, certified: null }
  const unit = MASS * threshold ** 2 / (2 * K)
  const cold = a / unit
  const certified = row[4] === 1 && cold < 1 - 1e-9 && (a + b) / unit > 2 + 1e-9
  return { share, cold, lyapunov: cold + row[4], certified }
}

export function researchRow(row, settings) {
  const { share, cold, lyapunov, certified } = isolation(row, settings)
  return [csvRow(row, 0), settings.seed, settings.mode, settings.threshold,
    share, cold, lyapunov, certified].join(',')
}

export function readRow(gas, buffer, offset) {
  const { ta, tb, na, nb } = gas.readings()
  buffer[offset] = gas.ticks
  buffer[offset+1] = ta ?? NaN
  buffer[offset+2] = tb ?? NaN
  buffer[offset+3] = na
  buffer[offset+4] = nb
}

export function csvRow(buffer, i) {
  return [buffer[i], buffer[i+1], buffer[i+2], buffer[i+3], buffer[i+4]]
    .map(n => Number.isNaN(n) ? '' : n).join(',')
}

// Thin regular measurements, but always retain manual gate changes so
// research exports can reconstruct a run even after chart compaction.
export class LongRun {
  constructor(settings) {
    this.gas = new Dynamics(settings)
    this.buffer = new Float64Array((CAPACITY + 1) * COLUMNS)
    this.stride = 100
    this.size = 1
    this.sent = 0
    readRow(this.gas, this.buffer, 0)
    this.changes = []
    this.recordSettings()
  }

  recordSettings() {
    const { mode, threshold, seed, ticks } = this.gas
    const last = this.changes.at(-1)
    if (last?.mode === mode && last.threshold === threshold) return
    if (last?.row[0] === ticks) this.changes.pop()
    const row = new Float64Array(COLUMNS)
    readRow(this.gas, row, 0)
    this.changes.push({ row, mode, threshold, seed })
  }

  advance(ps) {
    const until = this.gas.ticks + ps
    while (this.stride * this.size <= until) {
      this.gas.advance(this.stride * this.size - this.gas.ticks)
      if (this.size === CAPACITY) {
        for (let i = 1; i < CAPACITY/2; i++) {
          this.buffer.copyWithin(i*COLUMNS, 2*i*COLUMNS, (2*i+1)*COLUMNS)
        }
        this.stride *= 2
        this.size /= 2
        this.sent = 0
      }
      readRow(this.gas, this.buffer, this.size++ * COLUMNS)
    }
    if (until > this.gas.ticks) this.gas.advance(until - this.gas.ticks)
  }

  // A partial row belongs to the display and export only. The next update
  // overwrites that row rather than recording frame-dependent samples.
  capture() {
    if (this.gas.ticks === this.stride * (this.size-1)) return this.size
    readRow(this.gas, this.buffer, this.size * COLUMNS)
    return this.size + 1
  }

  patch() {
    const start = this.sent * COLUMNS
    const end = this.capture() * COLUMNS
    const rows = this.buffer.slice(start, end)
    this.sent = this.size
    const diagnostics = isolation(this.buffer.subarray(end - COLUMNS, end), this.gas)
    return { rows, start, stride: this.stride, diagnostics }
  }

  csv(research = false) {
    const end = this.capture() * COLUMNS
    const lines = [research ? RESEARCH_HEADER : HEADER]
    let next = 0, active
    for (let i = 0; i < end; i += COLUMNS) {
      if (!research) {
        lines.push(csvRow(this.buffer, i))
        continue
      }
      const row = this.buffer.subarray(i, i + COLUMNS)
      while (next < this.changes.length && this.changes[next].row[0] <= row[0]) {
        active = this.changes[next++]
        if (active.row[0] < row[0]) lines.push(researchRow(active.row, active))
      }
      lines.push(researchRow(row, active))
    }
    return lines.join('\r\n') + '\r\n'
  }
}
