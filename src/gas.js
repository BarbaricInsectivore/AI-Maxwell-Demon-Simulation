import { Dynamics, WIDTH, HEIGHT, MASS, K, DT } from './kinetics.js'

// A nominal thickness converts the planar pressure (force/length) to Pa.
export const VOLUME = WIDTH * HEIGHT * 10e-9

// Instrumentation is isolated here so the long-run version only loads dynamics.
export class Gas extends Dynamics {
  constructor(options) {
    super(options)
    this.initialEnergy = this.count * K * this.bath
    this.decisions = 0
    this.passed = 0
    this.lastPass = -Infinity
    this.wallMoment = 0
    this.pairMoment = 0
    for (const p of this.particles) p.turn = p.contact = -Infinity
  }

  onGate(p, pass, aperture) {
    p.turn = p.time
    if (aperture && this.mode === 'demon') this.decisions++
    if (pass) {
      this.passed++
      this.lastPass = p.time
    }
  }

  onWall(p, v, length) {
    p.turn = p.time
    this.wallMoment += MASS * Math.abs(v) * length
  }

  onPair(a, b, change) {
    a.turn = b.turn = a.contact = b.contact = a.time
    this.pairMoment += MASS * change * this.diameter
  }
}

// Dilute 2D entropy relative to equal populations at the bath temperature.
function chamber(n, temperature, gas) {
  const energy = n ? n * K * temperature : 0
  const entropy = n ? n * (Math.log(temperature / gas.bath) - Math.log(2 * n / gas.count)) : 0
  const pressure = energy / (VOLUME / 2)
  return { n, temperature, pressure, energy, entropy }
}

export function sample(gas) {
  const { na, nb, ta, tb } = gas.readings()
  const a = chamber(na, ta, gas)
  const b = chamber(nb, tb, gas)
  const seconds = gas.ticks * DT
  const energy = a.energy + b.energy
  const deltaU = energy - gas.initialEnergy
  const gasEntropy = a.entropy + b.entropy
  const resetWork = gas.decisions * K * gas.bath * Math.LN2
  const bathEntropy = resetWork / (K * gas.bath)
  const netEntropy = gasEntropy + bathEntropy
  const freeEnergy = deltaU - gas.bath * K * gasEntropy
  // Finite disks transfer momentum over one diameter on contact. Separate
  // that collisional virial from the wall measurement to test kinetic PV.
  const wallPressure = seconds ? gas.wallMoment / (2 * VOLUME * seconds) : null
  const contactPressure = seconds ? gas.pairMoment / (2 * VOLUME * seconds) : null
  const temperature = energy / (K * gas.count)
  const ratio = seconds ? (wallPressure - contactPressure) * VOLUME / (gas.count * K * temperature) : null
  return {
    ticks: gas.ticks, mode: gas.mode, threshold: gas.threshold,
    decisions: gas.decisions, passed: gas.passed, a, b, energy, temperature,
    drift: deltaU / gas.initialEnergy, wallPressure, contactPressure, ratio,
    gasEntropy, bathEntropy, netEntropy, resetWork, freeEnergy
  }
}
