// Lengths in metres, velocities in m/s, energies in J. One step is one ps.
export const K = 1.380649e-23
export const MASS = 6.63352e-26 // argon
export const WIDTH = 100e-9
export const HEIGHT = 36e-9
export const DEPTH = 10e-9
export const VOLUME = WIDTH * HEIGHT * DEPTH
export const DT = 1e-12
export const OPENING = 0.34 // fraction of divider height
export const DEFAULT_THRESHOLD = 400
const MID = WIDTH / 2
const COLLISION_STEPS = 220

// Mulberry32. Every run owns its random stream, including collision sampling.
function generator(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0
    let z = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    z ^= z + Math.imul(z ^ (z >>> 7), 61 | z)
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

export function speed(p) {
  return Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz)
}

export function allows(mode, fromA, velocity, threshold) {
  return mode === 'open' || (mode === 'demon' && fromA === (velocity >= threshold))
}

// Rotate the relative velocity isotropically about the pair's centre of mass.
export function scatter(a, b, random) {
  const x = (a.vx + b.vx) / 2
  const y = (a.vy + b.vy) / 2
  const z = (a.vz + b.vz) / 2
  const r = Math.sqrt((a.vx-x)**2 + (a.vy-y)**2 + (a.vz-z)**2)
  const cos = 2 * random() - 1
  const phi = 2 * Math.PI * random()
  const planar = r * Math.sqrt(1 - cos * cos)
  const dx = planar * Math.cos(phi)
  const dy = planar * Math.sin(phi)
  const dz = r * cos
  a.vx = x + dx
  a.vy = y + dy
  a.vz = z + dz
  b.vx = x - dx
  b.vy = y - dy
  b.vz = z - dz
}

function initialGas(n, temperature, random) {
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
  const particles = []
  for (let side = 0; side < 2; side++) {
    let sum = 0
    for (let j = 0; j < n / 2; j++) {
      const p = {
        x: MID * (side + random()), y: HEIGHT * random(), z: DEPTH * random(),
        vx: normal(), vy: normal(), vz: normal()
      }
      sum += speed(p)**2
      particles.push(p)
    }
    // Begin with the same kinetic temperature on both sides, even for small n.
    const scale = Math.sqrt(3 * (n / 2) * K * temperature / (sum * MASS))
    for (let j = side * n / 2; j < particles.length; j++) {
      const p = particles[j]
      p.vx *= scale
      p.vy *= scale
      p.vz *= scale
    }
  }
  return particles
}

export class Gas {
  constructor({ seed = 42, count = 320, temperature = 300, threshold = DEFAULT_THRESHOLD, mode = 'demon' } = {}) {
    if (!Number.isInteger(count) || count < 2 || count % 2) throw new RangeError('Expected a positive even count')
    this.seed = seed
    this.random = generator(seed)
    this.count = count
    this.bath = temperature
    this.initialEnergy = 1.5 * count * K * temperature
    this.mode = mode
    this.threshold = threshold
    this.particles = initialGas(count, temperature, this.random)
    this.ticks = 0
    this.decisions = 0
    this.passed = 0
    this.lastPass = -Infinity
    this.wallMoment = 0
  }

  // Ballistic drift and specular reflection. At these speeds a step is shorter
  // than a chamber in every coordinate. Interpolate y at the actual gate hit.
  drift(p) {
    const fromA = p.x < MID
    let x = p.x + p.vx * DT
    let y = p.y + p.vy * DT
    let z = p.z + p.vz * DT
    if (x < 0 || x > WIDTH) {
      this.wallMoment += MASS * Math.abs(p.vx) * WIDTH
      p.vx *= -1
      x = x < 0 ? -x : 2 * WIDTH - x
    } else if (fromA !== (x < MID)) {
      const hit = p.y + p.vy * ((MID - p.x) / p.vx)
      const atGate = Math.abs(hit - HEIGHT / 2) < OPENING * HEIGHT / 2
      if (atGate && this.mode === 'demon') this.decisions++
      if (atGate && allows(this.mode, fromA, speed(p), this.threshold)) {
        this.passed++
        this.lastPass = this.ticks
      } else {
        p.vx *= -1
        x = WIDTH - x
        if (x === MID && fromA) x = MID * (1 - Number.EPSILON)
      }
    }
    if (y < 0 || y > HEIGHT) {
      this.wallMoment += MASS * Math.abs(p.vy) * HEIGHT
      p.vy *= -1
      y = y < 0 ? -y : 2 * HEIGHT - y
    }
    if (z < 0 || z > DEPTH) {
      this.wallMoment += MASS * Math.abs(p.vz) * DEPTH
      p.vz *= -1
      z = z < 0 ? -z : 2 * DEPTH - z
    }
    p.x = x
    p.y = y
    p.z = z
  }

  advance(steps = 1) {
    for (let i = 0; i < steps; i++) {
      this.ticks++
      for (const p of this.particles) this.drift(p)
      // Dilute-gas Monte Carlo model. Choose random partners in the same
      // half-box. The collision rate sets relaxation time, not equilibrium.
      const attempts = this.count / COLLISION_STEPS
      for (let j = Math.floor(attempts + this.random()); j > 0; j--) {
        const a = this.particles[Math.floor(this.count * this.random())]
        const b = this.particles[Math.floor(this.count * this.random())]
        if (a !== b && (a.x < MID) === (b.x < MID)) scatter(a, b, this.random)
      }
    }
  }
}

// S/k relative to the initial density and temperature. The omitted constant
// per particle cancels when summing the two chambers, since N is fixed.
function chamber(n, v2, gas) {
  const energy = v2 * MASS / 2
  const temperature = n ? energy / (1.5 * n * K) : null
  const entropy = n ? n * (1.5 * Math.log(temperature / gas.bath) - Math.log(2 * n / gas.count)) : 0
  const pressure = 2 * energy / (3 * VOLUME / 2)
  return { n, temperature, pressure, energy, entropy }
}

export function sample(gas) {
  let na = 0, va = 0, vb = 0
  for (const p of gas.particles) {
    const v2 = p.vx * p.vx + p.vy * p.vy + p.vz * p.vz
    if (p.x < MID) {
      na++
      va += v2
    } else {
      vb += v2
    }
  }
  const a = chamber(na, va, gas)
  const b = chamber(gas.count - na, vb, gas)
  const seconds = gas.ticks * DT
  const energy = a.energy + b.energy
  const deltaU = energy - gas.initialEnergy
  const gasEntropy = a.entropy + b.entropy
  // Fixed reset protocol, one uncompressed binary register per observation.
  const resetWork = gas.decisions * K * gas.bath * Math.LN2
  const bathEntropy = resetWork / (K * gas.bath)
  const netEntropy = gasEntropy + bathEntropy
  const freeEnergy = deltaU - gas.bath * K * gasEntropy
  // Each outer-wall impact contributes (2 m |v_normal|) times half the
  // corresponding box length. The centre divider has zero lever arm.
  const wallPressure = seconds ? gas.wallMoment / (3 * VOLUME * seconds) : null
  const temperature = energy / (1.5 * K * gas.count)
  const ratio = seconds ? wallPressure * VOLUME / (gas.count * K * temperature) : null
  return {
    ticks: gas.ticks, mode: gas.mode, threshold: gas.threshold,
    decisions: gas.decisions, passed: gas.passed, a, b, energy, temperature,
    drift: deltaU / gas.initialEnergy, wallPressure, ratio,
    gasEntropy, bathEntropy, netEntropy, resetWork, freeEnergy
  }
}
