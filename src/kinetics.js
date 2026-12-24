// Two-dimensional event-driven hard-disk dynamics. Positions are in metres,
// velocities in m/s and the event clock is in picoseconds.
export const K = 1.380649e-23
export const MASS = 6.63352e-26
export const WIDTH = 100e-9
export const HEIGHT = 36e-9
export const DIAMETER = 0.68e-9
export const DT = 1e-12
export const OPENING = 0.34
export const DEFAULT_THRESHOLD = 340
const MID = WIDTH / 2
const COLS = 18, ROWS = 13
const DX = MID / COLS, DY = HEIGHT / ROWS

// Mulberry32 is used only when preparing the initial state.
function generator(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0
    let z = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    z ^= z + Math.imul(z ^ (z >>> 7), 61 | z)
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

export const speed = p => Math.sqrt(p.vx * p.vx + p.vy * p.vy)
export const xAt = (p, t) => p.x + p.vx * ((t - p.time) * DT)
export const yAt = (p, t) => p.y + p.vy * ((t - p.time) * DT)

export function allows(mode, fromA, velocity, threshold) {
  return mode === 'open' || (mode === 'demon' && fromA === (velocity >= threshold))
}

// Only the normal components are exchanged in an equal-mass elastic impact.
export function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y
  const length = Math.sqrt(dx*dx + dy*dy)
  const nx = dx / length, ny = dy / length
  const dv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny
  if (dv <= 0) return 0
  a.vx -= dv * nx
  a.vy -= dv * ny
  b.vx += dv * nx
  b.vy += dv * ny
  return dv
}

function initialGas(n, temperature, diameter, random) {
  // Round only the initial normal draws. Tiny differences between engines'
  // implementations of log and cos otherwise grow rapidly after impacts.
  const normal = () => {
    const z = Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random())
    return Math.round(z * 1e10) / 1e10
  }
  const particles = []
  for (let side = 0; side < 2; side++) {
    let sum = 0
    for (let j = 0; j < n / 2; j++) {
      let x, y, attempts = 0
      do {
        if (++attempts > 10000) throw new RangeError('Too many disks for this area')
        x = MID * (side + random())
        y = HEIGHT * random()
      } while (particles.some(p => (x-p.x)**2 + (y-p.y)**2 < diameter**2))
      const vx = normal(), vy = normal()
      sum += vx*vx + vy*vy
      particles.push({ x, y, vx, vy })
    }
    const scale = Math.sqrt(n * K * temperature / (sum * MASS))
    for (let j = side * n / 2; j < particles.length; j++) {
      particles[j].vx *= scale
      particles[j].vy *= scale
    }
  }
  return particles
}

// Binary min-heap. Events carry particle versions so a new trajectory
// invalidates old predictions in O(1). Reuse the high-water allocation.
class Calendar {
  items = []
  length = 0

  add(at, a, b = null) {
    let i = this.length++
    const items = this.items
    const e = items[i] ?? {}
    e.at = at
    e.a = a
    e.b = b
    e.av = a.version
    e.bv = b?.version
    while (i) {
      const parent = (i - 1) >> 1
      if (items[parent].at <= at) break
      items[i] = items[parent]
      i = parent
    }
    items[i] = e
  }

  pop() {
    const items = this.items
    const first = items[0]
    const n = --this.length
    const last = items[n]
    let i = 0
    while (2*i + 1 < n) {
      let child = 2*i + 1
      if (child + 1 < n && items[child+1].at < items[child].at) child++
      if (items[child].at >= last.at) break
      items[i] = items[child]
      i = child
    }
    items[i] = last
    items[n] = first
    return first
  }
}

function move(p, now) {
  p.x = xAt(p, now)
  p.y = yAt(p, now)
  p.time = now
  p.version++
}

export class Dynamics {
  constructor({ seed = 42, count = 320, temperature = 300, threshold = DEFAULT_THRESHOLD,
    mode = 'demon', diameter = DIAMETER, initial } = {}) {
    if (initial) count = initial.length
    if (!Number.isInteger(count) || count < 2 || count % 2) throw new RangeError('Expected a positive even count')
    if (!(diameter >= 0 && diameter < Math.min(DX, DY))) throw new RangeError('Invalid disk diameter')
    this.seed = seed
    this.count = count
    this.diameter = diameter
    this.bath = temperature
    this.mode = mode
    this.threshold = threshold
    this.ticks = 0
    this.calendar = new Calendar()
    this.cells = new Array(2 * COLS * ROWS).fill(null)
    const state = initial ?? initialGas(count, temperature, diameter, generator(seed))
    this.particles = state.map(({ x, y, vx, vy }) => ({
      x, y, vx, vy, time: 0, left: x < MID,
      col: Math.min(COLS-1, Math.floor((x < MID ? x : x - MID) / DX)),
      row: Math.min(ROWS-1, Math.floor(y / DY)),
      next: null, version: 0, until: 0, horizontal: false, edge: 0
    }))
    for (const p of this.particles) this.insert(p)
    this.rebuild()
  }

  cell(p) {
    return (p.left ? 0 : COLS * ROWS) + p.row * COLS + p.col
  }

  insert(p) {
    const i = this.cell(p)
    p.next = this.cells[i]
    this.cells[i] = p
  }

  remove(p) {
    const i = this.cell(p)
    let q = this.cells[i]
    if (p === q) this.cells[i] = p.next
    else {
      while (q.next !== p) q = q.next
      q.next = p.next
    }
  }

  rebuild(now = 0) {
    this.calendar.length = 0
    for (const p of this.particles) {
      if (now) move(p, now)
      this.boundary(p)
    }
    for (const p of this.particles) this.contacts(p)
  }

  boundary(p) {
    const x = (p.left ? 0 : MID) + (p.col + (p.vx > 0 ? 1 : 0)) * DX
    const y = (p.row + (p.vy > 0 ? 1 : 0)) * DY
    const tx = p.vx ? (x - p.x) / p.vx : Infinity
    const ty = p.vy ? (y - p.y) / p.vy : Infinity
    p.horizontal = tx < ty
    p.edge = p.horizontal ? x : y
    p.until = p.time + Math.max(0, Math.min(tx, ty) / DT)
    this.calendar.add(p.until, p)
  }

  // A disk cannot touch anything beyond adjacent cells before the next
  // cell crossing. Solve |r + v*t|² = diameter² only for approaching pairs.
  contacts(p, skip = null) {
    if (!this.diameter) return
    const from = Math.max(0, p.col - 1), to = Math.min(COLS - 1, p.col + 1)
    const last = Math.min(ROWS - 1, p.row + 1)
    const offset = p.left ? 0 : COLS * ROWS
    for (let row = Math.max(0, p.row - 1); row <= last; row++) {
      for (let col = from; col <= to; col++) {
        for (let q = this.cells[offset + row*COLS + col]; q; q = q.next) {
          if (q === p || q === skip) continue
          const dx = xAt(q, p.time) - p.x, dy = yAt(q, p.time) - p.y
          const vx = q.vx - p.vx, vy = q.vy - p.vy
          const approach = -(dx*vx + dy*vy)
          if (approach <= 0) continue
          const c = dx*dx + dy*dy - this.diameter*this.diameter
          const limit = (Math.min(p.until, q.until) - p.time) * DT
          if (c > 2 * approach * limit) continue
          const discriminant = approach*approach - (vx*vx + vy*vy)*c
          if (discriminant <= 0) continue
          const dt = Math.max(0, c / (approach + Math.sqrt(discriminant)))
          if (dt <= limit) this.calendar.add(p.time + dt / DT, p, q)
        }
      }
    }
  }

  // The membrane transfers a centre from one contact plane to the other
  // instantaneously. A disk already at the outlet blocks the transfer.
  clearExit(p) {
    const col = p.left ? COLS * ROWS : COLS - 1
    for (let row = Math.max(0, p.row-1); row <= Math.min(ROWS-1, p.row+1); row++) {
      for (let q = this.cells[col + row*COLS]; q; q = q.next) {
        if ((xAt(q,p.time)-p.x)**2 + (yAt(q,p.time)-p.y)**2 < this.diameter**2) return false
      }
    }
    return true
  }

  cross(p) {
    this.remove(p)
    if (p.horizontal) {
      p.x = p.edge
      const col = p.col + (p.vx > 0 ? 1 : -1)
      if (col >= 0 && col < COLS) p.col = col
      else if (p.left === (p.vx > 0)) {
        const aperture = Math.abs(p.y - HEIGHT/2) < OPENING * HEIGHT/2
        const pass = aperture && allows(this.mode, p.left, speed(p), this.threshold) && this.clearExit(p)
        this.onGate?.(p, pass, aperture)
        if (pass) {
          p.left = !p.left
          p.col = p.left ? COLS - 1 : 0
        } else p.vx *= -1
      } else {
        this.onWall?.(p, p.vx, WIDTH)
        p.vx *= -1
      }
    } else {
      p.y = p.edge
      const row = p.row + (p.vy > 0 ? 1 : -1)
      if (row >= 0 && row < ROWS) p.row = row
      else {
        this.onWall?.(p, p.vy, HEIGHT)
        p.vy *= -1
      }
    }
    this.insert(p)
    this.boundary(p)
    this.contacts(p)
  }

  advance(steps = 1) {
    const end = this.ticks + steps
    const events = this.calendar
    while (events.items[0].at <= end) {
      const { at, a, b, av, bv } = events.pop()
      if (a.version !== av || (b && b.version !== bv)) continue
      move(a, at)
      if (!b) this.cross(a)
      else {
        move(b, at)
        const change = collide(a, b)
        this.onPair?.(a, b, change)
        this.boundary(a)
        this.boundary(b)
        this.contacts(a, b)
        this.contacts(b, a)
      }
      if (events.length > 5 * this.count) this.rebuild(at)
    }
    this.ticks = end
  }

  // Four observables. No history, work, pressure or entropy in the fast path.
  readings() {
    let na = 0, va = 0, vb = 0
    for (const p of this.particles) {
      const v2 = p.vx*p.vx + p.vy*p.vy
      if (p.left) {
        na++
        va += v2
      } else vb += v2
    }
    const nb = this.count - na
    return {
      na, nb,
      ta: na ? va*MASS / (2*K*na) : null,
      tb: nb ? vb*MASS / (2*K*nb) : null
    }
  }
}
