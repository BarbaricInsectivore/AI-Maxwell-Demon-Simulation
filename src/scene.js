import { WIDTH, HEIGHT, OPENING, DT, speed, xAt, yAt } from './kinetics.js'

export function context(canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight
  const ratio = Math.max(1, Math.min(devicePixelRatio, 3))
  const cw = Math.round(w * ratio), ch = Math.round(h * ratio)
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw
    canvas.height = ch
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  return { ctx, w, h }
}

// Pre-render luminous heads and velocity traces once, in particle coordinates.
function sprite(rgb, center, edge) {
  const head = document.createElement('canvas')
  head.width = head.height = 96
  const ctx = head.getContext('2d')
  const glow = ctx.createRadialGradient(48, 48, 8, 48, 48, 48)
  glow.addColorStop(0, `rgba(${rgb},.54)`)
  glow.addColorStop(0.44, `rgba(${rgb},.13)`)
  glow.addColorStop(1, `rgba(${rgb},0)`)
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, 96, 96)
  const sphere = ctx.createRadialGradient(43, 42, 2, 48, 48, 17)
  sphere.addColorStop(0, center)
  sphere.addColorStop(.53, `rgb(${rgb})`)
  sphere.addColorStop(1, edge)
  ctx.fillStyle = sphere
  ctx.beginPath()
  ctx.arc(48, 48, 16, 0, 2 * Math.PI)
  ctx.fill()

  const tail = document.createElement('canvas')
  tail.width = 100
  tail.height = 32
  const t = tail.getContext('2d')
  const line = t.createLinearGradient(0, 0, 100, 0)
  line.addColorStop(0, `rgba(${rgb},0)`)
  line.addColorStop(.55, `rgba(${rgb},.16)`)
  line.addColorStop(1, `rgba(${rgb},.72)`)
  t.fillStyle = line
  t.beginPath()
  t.moveTo(0, 10)
  t.lineTo(100, 0)
  t.lineTo(100, 32)
  t.lineTo(0, 22)
  t.fill()
  return { head, tail }
}

const blue = sprite('77,171,255', '#a0eaff', '#278dfc')
const orange = sprite('255,126,85', '#ffd2a1', '#ff533d')

function grid(ctx, w, h) {
  const step = w < 520 ? 18 : 24
  ctx.fillStyle = '#bbbbff26'
  for (let x = w / 2 % step; x < w; x += step) {
    for (let y = h / 2 % step; y < h; y += step) {
      ctx.fillRect(Math.floor(x), Math.floor(y), 1.2, 1.2)
    }
  }
  const edge = ctx.createLinearGradient(0, 0, w, 0)
  edge.addColorStop(0, '#4276b5')
  edge.addColorStop(.5, '#4f516e')
  edge.addColorStop(1, '#965560')
  ctx.strokeStyle = edge
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.roundRect(.6, .6, w - 1.2, h - 1.2, 11)
  ctx.stroke()
}

function gate(ctx, w, h, gas) {
  const x = w / 2
  const half = gas.mode === 'closed' ? 0 : h * OPENING / 2
  const y = h / 2 - half
  const size = w < 530 ? 3 : 4
  const metal = ctx.createLinearGradient(x - size, 0, x + size, 0)
  metal.addColorStop(0, '#adb8d5')
  metal.addColorStop(.22, '#657397')
  metal.addColorStop(.51, '#505875')
  metal.addColorStop(1, '#a7a4bc')
  ctx.fillStyle = metal
  ctx.fillRect(x - size, 0, 2 * size, y)
  ctx.fillRect(x - size, h - y, 2 * size, y)
  if (!half) return
  ctx.save()
  const flash = Math.max(0, 1 - (gas.ticks - gas.lastPass) / 8)
  if (gas.mode === 'demon') {
    const beam = ctx.createLinearGradient(x - 18, 0, x + 18, 0)
    beam.addColorStop(0, '#7643ff00')
    beam.addColorStop(.5, `rgba(147,91,255,${.26 + .28*flash})`)
    beam.addColorStop(1, '#7643ff00')
    ctx.fillStyle = beam
    ctx.fillRect(x - 18, y, 36, half * 2)
    ctx.setLineDash([4, 6])
    ctx.lineWidth = 2.4
    ctx.strokeStyle = flash > 0.6 ? '#f1e7ff' : '#b692ff'
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x, h - y)
    ctx.stroke()
  }
  ctx.shadowColor = gas.mode === 'open' ? '#6adcca' : '#9654ff'
  ctx.shadowBlur = 13 + flash * 6
  ctx.fillStyle = gas.mode === 'open' ? '#adffef' : '#dbbaff'
  for (const edge of [y, h - y]) {
    ctx.beginPath()
    ctx.roundRect(x - size - 2, edge - 2.5, 2 * size + 4, 5, 2)
    ctx.fill()
    ctx.fill()
  }
  ctx.restore()
}

// Use the same transformation for centre positions, disk radii and hit tests.
// Leave room for a radius at the outer walls and both faces of the divider.
function geometry(w, h, gas) {
  const rail = w < 530 ? 3 : 4
  const sx = (w/2 - rail) / (WIDTH/2 + gas.diameter)
  const sy = h / (HEIGHT + gas.diameter)
  const rx = sx * gas.diameter / 2
  const ry = sy * gas.diameter / 2
  return { sx, sy, rx, ry, gap: 2*(rail + rx) }
}

export function nearest(canvas, gas, px, py) {
  const { sx, sy, rx, ry, gap } = geometry(canvas.clientWidth, canvas.clientHeight, gas)
  let best = 18**2, selection = null
  for (const p of gas.particles) {
    const x = rx + sx*xAt(p, gas.ticks) + (p.left ? 0 : gap)
    const y = ry + sy*yAt(p, gas.ticks)
    const distance = (px-x)**2 + (py-y)**2
    if (distance < best) {
      selection = p
      best = distance
    }
  }
  return selection
}

export function renderScene(canvas, gas, trails, selected) {
  const { ctx, w, h } = context(canvas)
  ctx.clearRect(0, 0, w, h)
  grid(ctx, w, h)
  const { sx, sy, rx, ry, gap } = geometry(w, h, gas)
  let marker
  for (const p of gas.particles) {
    const x = rx + sx*xAt(p, gas.ticks) + (p.left ? 0 : gap)
    const y = ry + sy*yAt(p, gas.ticks)
    const sprite = speed(p) >= gas.threshold ? orange : blue
    if (trails) {
      const vx = p.vx * sx, vy = p.vy * sy
      const age = Math.min(5.5, gas.ticks - p.turn) * DT
      const length = Math.min(12 * rx, Math.sqrt(vx*vx + vy*vy) * age)
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(Math.atan2(vy, vx))
      ctx.drawImage(sprite.tail, -length, -ry*.87, length, ry*1.74)
      ctx.restore()
    }
    ctx.drawImage(sprite.head, x - 3*rx, y - 3*ry, 6*rx, 6*ry)
    const flash = 1 - (gas.ticks - p.contact) / 1.6
    if (flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${flash*.85})`
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI*2)
      ctx.fill()
    }
    if (p === selected) marker = { x, y }
  }
  gate(ctx, w, h, gas)
  if (marker) {
    ctx.strokeStyle = '#ffde78'
    ctx.lineWidth = 1.7
    ctx.beginPath()
    ctx.arc(marker.x, marker.y, Math.max(rx, ry) + 5, 0, 2*Math.PI)
    ctx.stroke()
  }
}
