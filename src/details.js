import { VOLUME, K } from './gas.js'
import { liveChecks, LIMITS } from './checks.js'
import { icon } from './icons.js'

export const laws = { ideal: 'Ideal gas law', first: 'First law', second: 'Second law' }
const status = { pass: 'Passed', sampling: 'Sampling', review: 'Review', idle: 'Idle' }
const percent = n => (100 * Math.abs(n)).toFixed(2) + '%'
const zj = n => (n * 1e21).toFixed(2) + ' zJ'
const entropy = n => (n > 0 ? '+' : '') + n.toFixed(2) + ' k<sub>B</sub>'
const rows = pairs => '<dl>' + pairs.map(([term, value]) =>
  `<div><dt>${term}</dt><dd>${value}</dd></div>`).join('') + '</dl>'

export function updateChecks(s) {
  const values = {
    ideal: percent(s.ratio - 1) + ' error',
    first: Math.abs(s.drift) < 1e-12 ? 'ΔU ≈ 0' : s.drift.toExponential(1) + ' drift',
    second: entropy(s.netEntropy)
  }
  for (const [key, result] of Object.entries(liveChecks(s))) {
    const button = document.querySelector(`[data-law="${key}"]`)
    const glyph = ['idle', 'sampling'].includes(result) ? 'clock' : result
    if (button.className !== result) {
      button.className = result
      button.title = `${status[result]} · View calculation and tests`
      button.innerHTML = `${icon(glyph)}${laws[key]}<span></span>${icon('right')}`
    }
    const detail = button.querySelector('span')
    const value = glyph === 'clock' ? status[result] : values[key]
    if (detail.innerHTML !== value) detail.innerHTML = value
    button.ariaLabel = `${laws[key]}, ${status[result]}. ${detail.textContent}. View checks`
  }
}

function ideal(s) {
  const expected = (s.a.n + s.b.n) * K * s.temperature / VOLUME
  const table = report => report.sweep.map(v => `<tr><td>${v.count}</td><td>${v.temperature}</td>
    <td>${(v.wallPressure/1000).toFixed(2)}</td><td>${v.ratio.toFixed(4)}</td></tr>`).join('')
  return {
    equation: 'PV = Nk<sub>B</sub>T',
    explanation: 'Every outer-wall bounce transfers momentum. The average pressure on the three pairs of walls gives an independent measurement for the full box. Compare it with the pressure predicted from the particle speeds.',
    live: rows([
      ['Pressure from wall impacts', s.ticks ? (s.wallPressure / 1000).toFixed(3) + ' kPa' : '—'],
      ['Predicted pressure', (expected / 1000).toFixed(3) + ' kPa'],
      ['PV / Nk<sub>B</sub>T', s.ticks ? s.ratio.toFixed(5) : '—'],
      ['Relative error', s.ticks ? percent(s.ratio - 1) : '—']
    ]),
    criterion: `The live check allows ${percent(LIMITS.ratio)} error after 0.20 ns. The measured pressure averages all impacts since reset, so noise typically falls with time.`,
    test: report => `<p>Nine sealed boxes run for 2 ns each. The largest relative error is <strong>${percent(report.worstRatioError)}</strong> against a ${percent(LIMITS.benchmarkRatio)} limit.</p>
      <table><thead><tr><th>Atoms</th><th>T (K)</th><th>Wall P (kPa)</th><th>PV / Nk<sub>B</sub>T</th></tr></thead>
      <tbody>${table(report)}</tbody></table>`
  }
}

function first(s) {
  return {
    equation: 'ΔU = Q − W = 0',
    explanation: 'The gas is insulated and its walls are fixed. No heat enters and the gas does no work. Particles move energy between chambers, while elastic bounces and collisions preserve the total.',
    live: rows([
      ['Chamber A', zj(s.a.energy)], ['Chamber B', zj(s.b.energy)], ['Total gas energy', zj(s.energy)],
      ['Relative drift |ΔU / U₀|', Math.abs(s.drift).toExponential(2)],
      ['External work to reset memory', zj(s.resetWork)], ['Heat released to bath', zj(s.resetWork)]
    ]),
    criterion: 'The measured drift must stay below one part in 10¹⁰. The controller is separate from the gas. By assumption, its external work input leaves as heat to the bath each cycle.',
    test: report => `<p>Across nine sealed runs and ${report.trials} sorting and remixing runs, the largest measured relative drift at the phase endpoints is <strong>${report.maxDrift.toExponential(2)}</strong>.</p>`
  }
}

function second(s) {
  return {
    equation: '⟨ΔS<sub>gas</sub> + ΔS<sub>bath</sub>⟩ ≥ 0',
    explanation: 'Sorting can lower the gas entropy. After each decision the controller resets a one-bit memory. Our fixed-cost model spends k<sub>B</sub>T₀ ln 2 of work per reset and releases that energy as heat to a 300 K bath.',
    live: rows([
      ['Memory resets', s.decisions.toLocaleString('en-US')],
      ['Gas entropy change', entropy(s.gasEntropy)], ['Bath entropy change', entropy(s.bathEntropy)],
      ['Combined change', entropy(s.netEntropy)]
    ]),
    criterion: 'The gas estimate treats each half as locally equilibrated. This is approximate during sorting. The reset cost assumes an uncompressed, symmetric memory with a fixed protocol. Correlations or bias can lower the minimum. Individual runs can fluctuate, so the ensemble below is the stronger check.',
    test: report => `<p>${report.trials} seeds each run the demon for 1 ns, then open the gate for 4 ns. After sorting, the gas should lose entropy and the combined mean should exceed zero by two standard errors. Remixing should increase gas entropy on average.</p>` +
      rows([
        ['Mean gas change', entropy(report.gas)], ['Mean bath change', entropy(report.bath)],
        ['Combined mean ± std. error', `${report.net.toFixed(2)} ± ${report.se.toFixed(2)} k<sub>B</sub>`],
        ['Gas change on remixing', entropy(report.recovery)],
        ['Mean temperature gap', `${report.gap.toFixed(1)} → ${report.finalGap.toFixed(1)} K`]
      ])
  }
}

export function lawDetails(key, s) {
  const result = liveChecks(s)[key]
  const { equation, explanation, live, criterion } = { ideal, first, second }[key](s)
  return `<div class="formula">${equation}</div><p>${explanation}</p>
    <h3>Current run · ${(s.ticks/1000).toFixed(3)} ns <span class="badge ${result}">${status[result]}</span></h3>
    ${live}<p>${criterion}</p>
    <div id="reference"><h3>Reference experiment</h3><p role="status">Running independent trials…</p></div>`
}

export function referenceDetails(key, s, report) {
  const { test } = { ideal, first, second }[key](s)
  const verdict = report.pass[key] ? 'pass' : 'review'
  return `<h3>Reference experiment <span class="badge ${verdict}">${status[verdict]}</span></h3>${test(report)}`
}

export function guide(s) {
  return `<p>A tiny gatekeeper can make one side of an insulated box hotter than the other. Play with the gate to see what that costs.</p>
    <h3>Try the experiment</h3>
    <ol>
      <li><strong>Reset</strong> to start both chambers at 300 K. The opening view has already run the demon for 1 ns. Reset keeps your controls.</li>
      <li>In <strong>Demon</strong> mode, the gate lets fast atoms move right and slow atoms move left. Change the threshold to shift the balance. The colors show speed, including motion in depth.</li>
      <li>Select <strong>Closed</strong> to trap the energy on each side. Choose <strong>Open</strong> to let the gas mix again through the same opening. Watch the temperatures converge.</li>
      <li>Open a law check to see the calculation and independent trials. Expand any graph for more quantities, including entropy.</li>
    </ol>
    <h3>Inside the box</h3>
    <p>You’re watching a projection of 320 idealized argon atoms in a 100 × 36 × 10 nm box. The dots are enlarged for visibility. Elastic collisions use random pairs from each chamber. They model thermal mixing without resolving atomic forces.</p>
    ${rows([['Current run', (s.ticks/1000).toFixed(3) + ' ns'], ['Gate decisions', s.decisions], ['Crossings in all modes', s.passed],
      ['Reset work', zj(s.resetWork)]])}
    <p>The controller erases one bit per decision. This takes work and heats an external bath. The combined entropy check includes that heat. The check describes a statistical model with an assumed erasure cost.</p>
    <h3>Shortcuts</h3>
    ${rows([['Play or pause', 'Space'], ['Pause and advance 10 ps', '→'], ['Reset', 'R'], ['Expand or restore', 'F']])}
    <p>One second at 1× advances 40 picoseconds. Measurements use nanoseconds (ns), kelvin (K), kilopascals (kPa) and zeptojoules (zJ).</p>`
}
