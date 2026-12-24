# Maxwell’s Demon

An interactive kinetic theory experiment in the browser. A gate sorts individual atoms by speed. Watch the gas develop a temperature difference, then account for the work needed to erase the gatekeeper’s memory.

![Simulation showing a 150.5 K chamber and a 419.3 K chamber, three thermodynamic checks, and time series for temperature, pressure and free energy](docs/simulation.png)

## Run locally

The site uses native JavaScript modules and Canvas 2D. All assets are local. With Python 3 installed, run

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the lab](http://127.0.0.1:8000). For a portable copy, run `npm run build` with Node.js 22 or newer and open `dist/maxwell-demon.html` directly. The single file works offline. Both paths work without installing packages.

## Try a controlled experiment

1. Select **Demon** and press **Reset**. Both halves start at 300 K. The initial page view already includes 1 ns of simulated history so the curves are visible.
2. Keep the cutoff at 400 m/s. Fast atoms can travel from A to B and slow atoms from B to A. Try a different cutoff and observe how the populations change.
3. Select **Closed**. The gas keeps moving while the energy of each chamber stays fixed.
4. Select **Open**. The temperature gap usually narrows and the gas regains entropy as it mixes. Fluctuations remain visible with 320 atoms.
5. Open any **thermodynamic check** for the current calculation and independent experiments. Expand a graph to inspect entropy, internal energy or population. **Export data** saves the full run as CSV, regardless of the time window.

Space toggles playback, → advances 10 ps, R resets and F expands the chamber. Focused controls keep their native keyboard behavior. The simulation pauses during inspection and while the tab is hidden.

## Validation

The browser and command line run the [same experiments](src/checks.js). The following results come from the seeded reference suite. The live checks report the current run separately.

| Check | Experiment | Observed result |
| --- | --- | --- |
| Ideal gas law | Compare momentum transferred to the walls with the prediction from kinetic temperature across nine sealed boxes | Maximum relative error **0.536%** |
| First law | Compare initial and measured gas energy at each reference phase endpoint | Maximum relative drift **9.69 × 10⁻¹⁶** |
| Second law | Sort for 1 ns across 24 seeds with a fixed one-bit reset cost | Mean gas change **−29.26 k<sub>B</sub>**, combined change **+119.54 ± 2.31 k<sub>B</sub>** |
| Remixing | Leave the aperture open for 4 ns after sorting | Mean temperature gap drops from **194.9 K** to **19.4 K** |

The uncertainty is one standard error of the mean. The second-law result is a statistical consistency check under an explicit memory model. Gas entropy is estimated from coarse chamber measurements, and the controller’s heat is assigned by its reset protocol. [Physics, assumptions and verification methods](docs/physics.md) explains what these results establish and where the approximations matter.

| Command | Purpose |
| --- | --- |
| `npm test` | Run unit tests and seeded experiments, including deliberate error injection |
| `npm run verify` | Print the pressure sweep, energy drift and entropy statistics |
| `npm run test:browser` | Build the offline edition and exercise it in headless Firefox with a temporary profile |

The test commands require Node.js 22 or newer. The browser check also requires a recent `firefox` executable on the path. The [CI workflow](.github/workflows/check.yml) runs the checks and packages the portable HTML on pushes and pull requests.

## Project structure

| File | Responsibility |
| --- | --- |
| [gas.js](src/gas.js) | Seeded 3D particle dynamics, elastic scattering and thermodynamic observables |
| [checks.js](src/checks.js) | Live diagnostics and repeatable reference experiments |
| [history.js](src/history.js) | Fixed-interval sampling and CSV export |
| [scene.js](src/scene.js) and [graphs.js](src/graphs.js) | Particle projection, gate rendering and time series |
| [app.js](src/app.js) and [details.js](src/details.js) | Experiment controls, timing and explanations |

## Publishing and credits

The repository root is a static site. For [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), select the `main` branch and `/(root)` as the publishing source.

This project was developed with OpenAI Codex. The numerical model, user interface and verification suite are available together so readers can inspect the assumptions and reproduce the results. The bundled [Inter font](https://github.com/rsms/inter) is distributed under the [SIL Open Font License](assets/Inter-OFL.txt).
