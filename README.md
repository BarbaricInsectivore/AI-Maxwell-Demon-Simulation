# Maxwell’s Demon

An interactive kinetic theory experiment in the browser. A gate sorts 320 elastic disks by speed. Watch the gas develop a temperature difference, then account for the work needed to erase the gatekeeper’s memory.

![Simulation showing a colder chamber and a hotter chamber, three thermodynamic checks, and time series for temperature, pressure and free energy](docs/simulation.png)

## Run locally

The site uses native JavaScript modules and Canvas 2D. All assets are local. With Python 3 installed, run

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the full lab](http://127.0.0.1:8000/) or [the long-run version](http://127.0.0.1:8000/lite.html). To run offline, use `npm run build` with Node.js 22 or newer. It produces two self-contained HTML files without installing packages.

| Edition | Portable file | Best for |
| --- | --- | --- |
| Full lab | `dist/maxwell-demon.html` | Following individual collisions and testing thermodynamic laws |
| Long runs | `dist/maxwell-long-run.html` | Tracking temperature and particle count at 10× or maximum speed |

Each file runs independently. Keep the two together to use the navigation links.

## Try a controlled experiment

1. Select **Demon** and press **Reset**. Both halves start at 300 K. The initial page view already includes 1 ns of simulated history so the curves are visible.
2. Keep the cutoff at 340 m/s. Fast disks can travel from A to B and slow disks from B to A. Try a different cutoff and observe how the populations change.
3. Select **Closed**. The gas keeps moving while the energy of each chamber stays fixed.
4. Select **Open**. The temperature gap usually narrows and the gas regains entropy as it mixes. Fluctuations remain visible with 320 disks.
5. Open any **thermodynamic check** for the current calculation and independent experiments. Expand a graph to inspect entropy, internal energy or population. **Export data** saves the full run as CSV, regardless of the time window.

To inspect a collision, select **0.1×** and click a disk. The gold ring follows the same particle through impacts. A brief highlight marks contact. At a head-on collision, equal masses exchange velocities. Without a marker, the two disks can look as if they passed through each other.

Space toggles playback, → advances 1 ps, R resets and F expands the chamber. Focused controls keep their native keyboard behavior. The simulation pauses during inspection and while the tab is hidden.

## Long runs

![Temperature and population trends at 100 ns with a logarithmic temperature axis](docs/long-run.png)

The lightweight page starts at time zero. Both editions use the same event-driven physics. A dedicated worker handles collisions while the page updates only two graphs and four readings. At **10×** the target is 400 ps of simulation per real second. **Max** advances as fast as the device allows. Set **Stop at** to 100 ns, choose a seed and press **Reset** to repeat the experiment above. The optional log scale keeps both curves readable when temperatures diverge.

The browser retains up to 4,096 regular samples and the latest endpoint. Starting at 100 ps, the interval doubles each time the buffer fills. Earlier data is thinned evenly across the entire run. CSV exports contain the retained readings. The simulation resolves all impacts regardless of sampling cadence.

### Unattended runs

For a fixed sample interval over a long experiment, stream CSV directly with Node.js. This avoids browser background throttling and keeps memory independent of run duration.

```sh
node scripts/long-run.js --ns 1000 --sample-ps 100 --threshold 340 --seed 42 --mode demon > run.csv
```

This command records 1 µs of simulated time in 10,001 rows including the initial state. The columns are `time_ps,temp_a_K,temp_b_K,n_a,n_b`. Repeat with `--mode open` and `--mode closed` for controls. Use different seeds to compare trajectories. At very small populations the temperature is a kinetic-energy statistic for a few disks. An empty chamber has a blank temperature.

## Can one particle keep nearly all the energy?

The [research note and data](research/demon-limit/README.md) test this question across six seeds, four speed cutoffs and three system sizes. In a 10 µs run at 340 m/s, the hot chamber reached one disk eight times. Seven times another disk joined it. The [mathematical note](research/demon-limit/limit.pdf) gives a Lyapunov function, a sufficient condition for permanent isolation and the limits of that argument.

## Validation

The browser and command line run the [same experiments](src/checks.js). The following results come from the seeded reference suite. The live checks report the current run separately.

| Check | Experiment | Observed result |
| --- | --- | --- |
| Ideal gas law | Compare momentum transferred to the walls with the prediction from kinetic temperature across nine sealed boxes in the point-particle limit | Maximum relative error **0.811%** |
| First law | Compare initial and measured gas energy at each reference phase endpoint | Maximum relative drift **1.16 × 10⁻¹⁵** |
| Second law | Sort for 1 ns across 24 seeds with a fixed one-bit reset cost | Mean gas change **−25.43 k<sub>B</sub>**, combined change **+132.20 ± 1.98 k<sub>B</sub>** |
| Remixing | Leave the aperture open for 4 ns after sorting | Mean temperature gap drops from **220.8 K** to **25.0 K** |

The live gas has a finite contact diameter. Its wall pressure includes an extra contribution that the lab measures from collision impulses. The ideal gas check compares the remaining kinetic pressure to the prediction from temperature. The uncertainty in the table is one standard error of the mean. The second-law result is a statistical consistency check under an explicit memory model. Gas entropy is estimated from coarse chamber measurements, and the controller’s heat is assigned by its reset protocol. [Physics, assumptions and verification methods](docs/physics.md) explains what these results establish and where the approximations matter.

| Command | Purpose |
| --- | --- |
| `npm test` | Run unit tests and seeded experiments, including deliberate error injection |
| `npm run verify` | Print the pressure sweep, energy drift and entropy statistics |
| `npm run test:browser` | Build both offline editions and exercise them in headless Firefox with a temporary profile |

The test commands require Node.js 22 or newer. The browser check also requires a recent `firefox` executable on the path. The [CI workflow](.github/workflows/check.yml) runs the checks and packages the portable HTML on pushes and pull requests.

## Project structure

| File | Responsibility |
| --- | --- |
| [kinetics.js](src/kinetics.js) | Continuous collision detection, spatial grid, priority queue and elastic impacts |
| [gas.js](src/gas.js) | Contact and wall impulses, energy, entropy and free energy |
| [runner.js](src/runner.js) and [series.js](src/series.js) | Worker scheduling and bounded long-run measurements |
| [checks.js](src/checks.js) | Live diagnostics and repeatable reference experiments |
| [history.js](src/history.js) | Fixed-interval sampling and CSV export |
| [scene.js](src/scene.js) and [graphs.js](src/graphs.js) | Particle tracking, gate rendering and time series |
| [app.js](src/app.js) and [details.js](src/details.js) | Experiment controls, timing and explanations |

## Publishing and credits

The repository root is a static site. For [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), select the `main` branch and `/(root)` as the publishing source.

This project was developed with OpenAI Codex. The numerical model, user interface and verification suite are available together so readers can inspect the assumptions and reproduce the results. The bundled [Inter font](https://github.com/rsms/inter) is distributed under the [SIL Open Font License](assets/Inter-OFL.txt).
