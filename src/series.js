import { Dynamics } from './kinetics.js'

export const COLUMNS = 5
export const CAPACITY = 4096
export const HEADER = 'time_ps,temp_a_K,temp_b_K,n_a,n_b'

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

// The clock and four readings are the entire time series. When full, keep
// every second measurement, including time zero. Never thin the simulation.
export class LongRun {
  constructor(settings) {
    this.gas = new Dynamics(settings)
    this.buffer = new Float64Array((CAPACITY + 1) * COLUMNS)
    this.stride = 100
    this.size = 1
    this.sent = 0
    readRow(this.gas, this.buffer, 0)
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
    const rows = this.buffer.slice(start, this.capture() * COLUMNS)
    this.sent = this.size
    return { rows, start, stride: this.stride }
  }

  csv() {
    const end = this.capture() * COLUMNS
    const lines = [HEADER]
    for (let i = 0; i < end; i += COLUMNS) lines.push(csvRow(this.buffer, i))
    return lines.join('\r\n') + '\r\n'
  }
}
