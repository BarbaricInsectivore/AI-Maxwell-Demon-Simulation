import { VOLUME } from './gas.js'
import { K } from './kinetics.js'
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
    explanation: 'The graphs calculate pressure from kinetic energy. This check independently measures pressure from impacts on the outer walls. It subtracts the contribution from collisions between disks, then compares the result with the ideal gas prediction. Both calculations assume a thickness of 10 nm.',
    live: rows([
      ['Pressure from wall impacts', s.ticks ? (s.wallPressure / 1000).toFixed(3) + ' kPa' : '—'],
      ['Contact contribution', s.ticks ? (s.contactPressure / 1000).toFixed(3) + ' kPa' : '—'],
      ['Measured kinetic pressure', s.ticks ? ((s.wallPressure-s.contactPressure)/1000).toFixed(3) + ' kPa' : '—'],
      ['Ideal pressure', (expected / 1000).toFixed(3) + ' kPa'],
      ['PV / Nk<sub>B</sub>T', s.ticks ? s.ratio.toFixed(5) : '—'],
      ['Relative error', s.ticks ? percent(s.ratio - 1) : '—']
    ]),
    criterion: `The live check allows ${percent(LIMITS.ratio)} error after 0.20 ns. The pressure estimate includes all impacts since reset, so it usually becomes steadier over time.`,
    test: report => `<p>The reference test runs nine sealed boxes for 2 ns each. The particles have zero diameter, so they never collide with each other. The largest relative error is <strong>${percent(report.worstRatioError)}</strong> against a ${percent(LIMITS.benchmarkRatio)} limit.</p>
      <table><thead><tr><th>Disks</th><th>T (K)</th><th>Wall P (kPa)</th><th>PV / Nk<sub>B</sub>T</th></tr></thead>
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
    criterion: 'The check allows a relative drift of at most one part in 10¹⁰. The controller draws work from an external source. The model assumes that each reset releases the same amount of energy to a separate heat bath.',
    test: report => `<p>The test measures drift after each of nine sealed runs and after both sorting and remixing in ${report.trials} more runs. The largest relative drift is <strong>${report.maxDrift.toExponential(2)}</strong>.</p>`
  }
}

function second(s) {
  return {
    equation: '⟨ΔS<sub>gas</sub> + ΔS<sub>bath</sub>⟩ ≥ 0',
    explanation: 'Sorting can lower the entropy of the gas. Each time a disk reaches the opening in Demon mode, the controller records a decision and resets its one-bit memory. We assume each reset costs k<sub>B</sub>T₀ ln 2 in work and releases that energy as heat to a 300 K bath.',
    live: rows([
      ['Memory resets', s.decisions.toLocaleString('en-US')],
      ['Gas entropy change', entropy(s.gasEntropy)], ['Bath entropy change', entropy(s.bathEntropy)],
      ['Combined change', entropy(s.netEntropy)]
    ]),
    criterion: 'The live check flags a negative combined change. The gas estimate assumes equilibrium within each chamber, an approximation during sorting. The reset cost is fixed by the model. Individual runs fluctuate, so the reference test compares averages across many runs.',
    test: report => `<p>Each of ${report.trials} runs uses a different seed. The gate sorts for 1 ns, then opens for 4 ns. To pass, mean gas entropy must fall during sorting and rise during remixing. After sorting, the mean combined change must exceed zero by more than two standard errors.</p>` +
      rows([
        ['Mean gas entropy change', entropy(report.gas)], ['Mean bath entropy change', entropy(report.bath)],
        ['Combined mean ± std. error', `${report.net.toFixed(2)} ± ${report.se.toFixed(2)} k<sub>B</sub>`],
        ['Gas change on remixing', entropy(report.recovery)],
        ['Mean B − A after sorting', `${report.gap.toFixed(1)} K`],
        ['Mean absolute gap after mixing', `${report.finalGap.toFixed(1)} K`]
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
  return `<p>Maxwell’s demon sorts disks by speed. You can heat one side of the box and cool the other while keeping the total energy of the gas constant.</p>
    <h3>Try the experiment</h3>
    <ol>
      <li>Press <strong>Reset</strong> to start both chambers at 300 K with your current settings. The initial view includes 1 ns of simulated time.</li>
      <li>In <strong>Demon</strong> mode, disks at or above the threshold (orange) can cross from A to B. Slower disks (blue) can cross from B to A. A brief flash marks a collision.</li>
      <li>Choose <strong>0.1×</strong> and click a disk to follow its path and read its speed. Click empty space to clear the selection.</li>
      <li>Select <strong>Closed</strong> to keep each side’s energy fixed. Choose <strong>Open</strong> to let the gas mix again. The temperature gap usually narrows.</li>
      <li>Open a law check to see the calculation and independent trials. Expand any graph for more quantities, including entropy.</li>
    </ol>
    <h3>Inside the box</h3>
    <p>All 320 disks move in one plane. Their centers travel in straight lines until impact. At contact, equal masses exchange velocity along the line joining their centers. They keep the sideways component. The walls reflect disks and a blocked gate exit causes a bounce.</p>
    ${rows([['Current run', (s.ticks/1000).toFixed(3) + ' ns'], ['Gate decisions', s.decisions], ['Crossings in all modes', s.passed],
      ['Reset work', zj(s.resetWork)]])}
    <p>The controller resets its one-bit memory after every decision, even when it rejects a disk. The model assigns a fixed amount of work to that reset. The second-law check includes the heat released to an external bath.</p>
    <h3>Shortcuts</h3>
    ${rows([['Play or pause', 'Space'], ['Pause and advance 1 ps', '→'], ['Reset', 'R'], ['Expand or restore', 'F']])}
    <p>At 1×, the simulation aims to advance 40 picoseconds (ps) per second. Measurements use nanoseconds (ns), kelvin (K), kilopascals (kPa) and zeptojoules (zJ).</p>`
}
