import { context } from './scene.js'
import { icon } from './icons.js'

export const quantities = {
  temperature: {
    title: 'Temperature', unit: 'K', minSpan: 100,
    data: s => [s.a.temperature, s.b.temperature],
    note: 'The kinetic temperature of each chamber is U / (NkB). A particle carries its kinetic energy across the gate. Sending faster particles right and slower particles left separates the temperatures.'
  },
  pressure: {
    title: 'Pressure', unit: 'kPa', minSpan: 10,
    data: s => [s.a.pressure / 1000, s.b.pressure / 1000],
    note: 'Each curve shows kinetic pressure, U / V, using the energy and volume of that chamber. Here V is the accessible area times a nominal 10 nm thickness. The ideal gas check separates the effect of finite disk size from the wall measurement.'
  },
  freeEnergy: {
    title: 'Free energy', unit: 'zJ', minSpan: 10,
    data: s => [s.freeEnergy * 1e21],
    note: 'The change in gas free energy relative to the 300 K environment is ΔU − T₀ΔSgas. Sorting lowers the estimated gas entropy, storing free energy even though the gas gains no energy. One zeptojoule (zJ) is 10⁻²¹ J.'
  },
  entropy: {
    title: 'Entropy change', unit: 'kB', minSpan: 10,
    data: s => [s.gasEntropy, s.bathEntropy, s.netEntropy],
    labels: ['Gas', 'Bath', 'Total'],
    note: 'The gas estimate uses each chamber’s density and kinetic temperature. The bath receives the heat of erasing a one-bit register at each decision. A single trajectory can fluctuate. See the second law check for an ensemble test.'
  },
  energy: {
    title: 'Internal energy', unit: 'zJ', minSpan: 100,
    data: s => [s.a.energy * 1e21, s.b.energy * 1e21, s.energy * 1e21],
    note: 'The sum of the particle kinetic energies is constant. Individual chamber energies can change as particles carry energy through the opening.'
  },
  population: {
    title: 'Population', unit: 'atoms', minSpan: 10,
    data: s => [s.a.n, s.b.n],
    note: 'The total stays at 320. Because a faster atom encounters the gate more often, the two particle currents need not balance at the chosen speed threshold.'
  }
}

const colors = ['#3085fc', '#f46649', '#7651f6']
const classes = ['blue', 'red', 'purple']
const defaultLabels = ['Chamber A', 'Chamber B', 'Total']
const colorIndex = (i, n) => n === 1 ? 2 : i

export function chartBody(key) {
  const { title, unit } = quantities[key]
  return `<div class="line">
    <h3>${title} <small>(${unit})</small></h3>
    <button class="plain square" title="Explore ${title.toLowerCase()}" aria-label="Explore ${title.toLowerCase()}">${icon('grow')}</button>
  </div><div class="plot"></div>`
}

function scale(rows, minimum) {
  let low = Infinity, high = -Infinity
  for (const { values } of rows) {
    for (const v of values) {
      if (v == null) continue
      low = Math.min(low, v)
      high = Math.max(high, v)
    }
  }
  const target = Math.max((high - low) / 3.85, minimum / 4)
  const power = 10 ** Math.floor(Math.log10(target))
  const step = power * [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(v => v * power >= target)
  const first = Math.floor(low / step + 1e-8) * step
  const last = Math.ceil(high / step - 1e-8) * step
  const extra = Math.max(0, 3 - Math.round((last - first) / step))
  const before = Math.min(Math.floor(extra / 2), Math.max(0, Math.floor(first / step)))
  return { min: first - before * step, max: last + (extra - before) * step, step }
}

function timeLabels(ctx, start, end, left, right, y) {
  // Keep tick spacing regular as the plot grows. Reserve the far right
  // for the current endpoint and its unit.
  const span = end - start
  const width = right - left
  const desired = span * (end >= 10000 ? 68 : 56) / width
  const power = 10 ** Math.floor(Math.log10(desired))
  const spacing = power * [1, 2, 2.5, 5, 10].find(n => n * power >= desired)
  const decimals = spacing < 10 ? 3 : spacing < 100 || spacing === 250 ? 2 : 1
  ctx.textAlign = 'center'
  for (let t = Math.ceil(start / spacing) * spacing; t < end; t += spacing) {
    const x = left + (t - start) * width / span
    if (right - x < (end >= 10000 ? 78 : 56)) break
    ctx.fillText(t === 0 ? '0' : (t / 1000).toFixed(decimals), x, y)
  }
  ctx.textAlign = 'right'
  ctx.fillText((end / 1000).toFixed(2) + ' ns', right + 9, y)
}

export class Plot {
  constructor(container, key, redraw) {
    this.key = key
    container.innerHTML = '<canvas role="img"></canvas><div class="tooltip" hidden></div>'
    this.canvas = container.firstElementChild
    this.tip = container.lastElementChild
    this.canvas.onpointermove = e => {
      this.cursor = e.clientX - this.canvas.getBoundingClientRect().x
      redraw()
    }
    this.canvas.onpointerleave = () => {
      this.cursor = null
      redraw()
    }
  }

  render(history, windowPs) {
    const q = quantities[this.key]
    const { ctx, w, h } = context(this.canvas)
    if (!w || !h) return
    const now = history.at(-1).ticks
    const start = windowPs ? Math.max(0, now - windowPs) : 0
    const end = Math.max(start + 100, now)
    const span = end - start
    const left = 39, right = w - 12, top = 10, bottom = h - 26
    const toX = t => left + (t - start) / span * (right - left)
    // Bound drawing work on long runs while keeping the latest measurement.
    let from = history.length - 1
    while (from && history[from - 1].ticks >= start) from--
    const stride = Math.ceil((history.length - from) / (2 * w))
    const rows = []
    for (let i = from; i < history.length - 1; i += stride) {
      rows.push({ t: history[i].ticks, values: q.data(history[i]) })
    }
    rows.push({ t: now, values: q.data(history.at(-1)) })
    const { min, max, step } = scale(rows, q.minSpan)
    const toY = v => bottom - (v - min) / (max - min) * (bottom - top)
    ctx.clearRect(0, 0, w, h)
    ctx.font = '500 11px Inter, sans-serif'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#717a90'
    ctx.lineWidth = 1
    ctx.strokeStyle = '#dee2ec'
    ctx.setLineDash([3, 3])
    for (let v = min; v <= max + step / 2; v += step) {
      const y = toY(v)
      ctx.fillText(String(+v.toFixed(2)), left - 10, y, 31)
      ctx.beginPath()
      ctx.moveTo(left, Math.round(y) + .5)
      ctx.lineTo(right, Math.round(y) + .5)
      ctx.stroke()
    }
    ctx.setLineDash([])
    timeLabels(ctx, start, end, left, right, h - 7)

    const count = rows[0].values.length
    for (let i = 0; i < count; i++) {
      const color = colors[colorIndex(i, count)]
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.strokeStyle = color
      ctx.lineWidth = 2.25
      const path = new Path2D()
      let connected = false
      for (const { t, values } of rows) {
        if (values[i] == null) {
          connected = false
          continue
        }
        const x = toX(t), y = toY(values[i])
        if (connected) path.lineTo(x, y)
        else path.moveTo(x, y)
        connected = true
      }
      ctx.stroke(path)
      if (count === 1) {
        const gradient = ctx.createLinearGradient(0, top, 0, bottom)
        gradient.addColorStop(0, color + '36')
        gradient.addColorStop(1, color + '03')
        path.lineTo(toX(now), bottom)
        path.lineTo(toX(rows[0].t), bottom)
        path.closePath()
        ctx.fillStyle = gradient
        ctx.fill(path)
      }
    }
    let picked = rows.at(-1)
    this.tip.hidden = this.cursor == null
    if (!this.tip.hidden) {
      const target = start + (this.cursor - left) * span / (right - left)
      picked = rows.reduce((a, b) => Math.abs(b.t - target) < Math.abs(a.t - target) ? b : a)
      const cx = toX(picked.t)
      ctx.strokeStyle = '#757e974f'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(cx, top)
      ctx.lineTo(cx, bottom)
      ctx.stroke()
      this.tip.innerHTML = `<strong>${(picked.t/1000).toFixed(3)} ns</strong>` +
        picked.values.map((v,i) => {
          const j = colorIndex(i, count)
          const label = (q.labels || defaultLabels)[j]
          const value = v == null ? '—' : v.toFixed(this.key === 'population' ? 0 : 2)
          return `<p><b class="dot ${classes[j]}"></b>${label} · ${value} ${q.unit}</p>`
        }).join('')
      this.tip.style.left = (cx > w / 2 ? cx - this.tip.offsetWidth - 10 : cx + 10) + 'px'
    }
    picked.values.forEach((v, i) => {
      if (v == null) return
      ctx.fillStyle = colors[colorIndex(i, count)]
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.arc(toX(picked.t), toY(v), 4, 0, 2*Math.PI)
      ctx.fill()
      ctx.stroke()
    })
    this.canvas.ariaLabel = `${q.title} at ${now} ps, ${rows.at(-1).values.map(v => v?.toFixed(1)).join(', ')} ${q.unit}`
  }
}
