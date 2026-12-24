import { sample } from './gas.js'

// Store at regular intervals, plus interaction boundaries. A transient
// endpoint keeps the chart, chamber readings and export on the same tick.
export class History {
  constructor(box) {
    this.box = box
    this.rows = [sample(box)]
    this.temporary = false
  }

  record(temporary = false) {
    if (this.temporary || this.rows.at(-1).ticks === this.box.ticks) this.rows.pop()
    this.rows.push(sample(this.box))
    this.temporary = temporary
  }

  advance(ticks) {
    while (ticks > 0) {
      const step = Math.min(ticks, 10 - this.box.ticks % 10)
      this.box.advance(step)
      ticks -= step
      this.record(this.box.ticks % 10 !== 0)
    }
  }

  csv() {
    const columns = [
      'time_ps', 'mode', 'threshold_m_s', 'n_a', 'n_b', 'temp_a_K', 'temp_b_K',
      'pressure_a_Pa', 'pressure_b_Pa', 'energy_a_J', 'energy_b_J', 'energy_J',
      'delta_free_energy_J', 'delta_gas_entropy_kB', 'delta_bath_entropy_kB',
      'delta_net_entropy_kB', 'reset_work_J', 'decisions', 'crossings', 'wall_pressure_Pa',
      'contact_pressure_Pa', 'kinetic_PV_over_NkT', 'relative_energy_drift', 'seed'
    ]
    const lines = this.rows.map(s => [
      s.ticks, s.mode, s.threshold, s.a.n, s.b.n, s.a.temperature, s.b.temperature,
      s.a.pressure, s.b.pressure, s.a.energy, s.b.energy, s.energy, s.freeEnergy,
      s.gasEntropy, s.bathEntropy, s.netEntropy, s.resetWork, s.decisions, s.passed,
      s.wallPressure, s.contactPressure, s.ratio, s.drift, this.box.seed
    ].join(','))
    return [columns.join(','), ...lines].join('\r\n') + '\r\n'
  }
}
