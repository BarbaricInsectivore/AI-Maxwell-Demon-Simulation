# Maxwell’s Demon · Interactive gas simulation

[Run the lab](#run-locally) · [Read the four-page paper](research/demon-limit/limit.pdf) · [Explore the data](research/demon-limit/README.md) · [Check the results](#validation)

**Can one particle collect nearly all the energy in a gas and keep it?** In this browser experiment, 320 disks move between two chambers. Maxwell’s demon is the rule that controls the gate. It lets fast disks move from A to B and slow disks move from B to A. Watch the temperatures change and compare the gain in free energy from sorting with the assumed cost of erasing the demon’s memory.

In a 10-microsecond run, chamber B held just one disk on eight occasions. Seven times, a second disk entered before the run ended. The [research paper](research/demon-limit/limit.pdf) explains how to tell when a lone disk is guaranteed to stay alone.

![Simulation showing a colder chamber and a hotter chamber, three thermodynamic checks, and time series for temperature, pressure and free energy](docs/simulation.png)

## How I worked with Codex

I proposed the conjecture about long-term isolation, wrote the prompts, directed the experiments and reviewed the results. OpenAI Codex implemented the simulation, user interface, analysis and tests. Three questions shaped the work.

| Question | Implementation and evidence |
| --- | --- |
| Can a fast particle pass through another between frames? | The [collision engine](src/kinetics.js) predicts impact times independently of rendering. [Tests](test/gas.test.js) cover head-on impacts, glancing collisions, near misses and blocked gate exits. |
| Does faster playback change the result? | The full lab, worker and command line share one engine. [Trajectory tests](test/limit.test.js) compare every disk’s position and velocity at matched times. |
| How can we tell whether a lone disk will stay alone? | [72 trials and four extensions](research/demon-limit/README.md) test the conjecture. The [paper](research/demon-limit/limit.pdf) proves a sufficient stopping condition and explains why eventual convergence remains open for the physical simulation. |

## Run locally

Choose either a local server or an offline build. Both use local assets and require no third-party JavaScript packages.

**Local server.** From the repository root, run this command with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

On Windows, use `py -3` in place of `python3` if needed. Open [the full lab](https://barbaricinsectivore.github.io/AI-Maxwell-Demon-Simulation/) or [the long-run version](http://127.0.0.1:8000/lite.html).

**Offline build.** Run `node scripts/build.js` with Node.js 22 or newer. Open either generated HTML file directly.

| Edition | Portable file | Best for |
| --- | --- | --- |
| Full lab | `dist/maxwell-demon.html` | Following individual collisions and testing thermodynamic laws |
| Long runs | `dist/maxwell-long-run.html` | Tracking temperature and particle count at 10× or maximum speed |

Each file runs independently. Keep the two together to use the navigation links.

The source is also a static site. To host a copy on [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), publish the `main` branch from `/(root)`.

## Try a controlled experiment

1. Select **Demon**, set the threshold to 340 m/s and press **Reset**. Both sides start at 300 K. Press **Play** if paused. The first time you open the page, it already shows one nanosecond (ns) of simulated history.
2. Watch the temperatures and disk counts. A disk needs a speed of at least 340 m/s to cross from A to B. Only disks below that speed can cross back.
3. Select **Closed**. The gas keeps moving while the energy of each chamber stays fixed.
4. Select **Open**. The temperature gap usually narrows and the gas regains entropy as it mixes. Fluctuations remain visible with 320 disks.
5. Open any **thermodynamic check** for the current calculation and independent experiments. Expand a graph to inspect entropy, internal energy or population. **Export data** saves the full run as CSV, regardless of the time window.

To inspect a collision, select **0.1×** and click a disk. The gold ring follows the same particle through impacts. A brief highlight marks contact. At a head-on collision, equal masses exchange velocities. Without a marker, the two disks can look as if they passed through each other.

With focus on the page, **Space** toggles playback, **→** pauses and advances one picosecond (ps), **R** resets and **F** expands or restores the chamber. The full lab pauses while a dialog is open or the tab is hidden. Tracking a disk leaves playback unchanged.

## Long runs

![Temperature, population and the isolation test at 100 ns with a logarithmic temperature axis](docs/long-run.png)

The long-run page starts at time zero. A background worker handles collisions. **10×** targets 400 ps of simulation per real second. **Max** runs as fast as the device allows.

To reproduce the screenshot, choose **Demon**, set the threshold to 340 m/s, enter 100 ns under **Stop at** and use seed 42. Select **Max**, press **Reset** and enable **Log scale**.

The isolation panel checks whether B contains one fast disk while A has too little energy to send another. A certificate holds as long as the gate stays in Demon mode at that cutoff. Changing the settings starts a new comparison.

The browser retains up to 4,096 regular samples plus the current state. It starts by sampling every 100 ps. Each time the buffer fills, the browser keeps every other sample and doubles the interval. The simulation still resolves every impact.

Select **Research columns** before exporting to include the seed, gate settings, B’s energy share, A’s energy in cutoff units, the Lyapunov function and the isolation verdict. This export also records each manual gate change at the time it took effect. See the [CSV conventions](docs/physics.md#long-runs).

### Unattended runs

For a fixed sample interval over a long experiment, stream CSV directly with Node.js. This avoids browser background throttling and keeps memory independent of run duration.

```sh
node scripts/long-run.js --ns 1000 --sample-ps 100 --threshold 340 --seed 42 --mode demon > run.csv
```

This command records 1 µs of simulated time in 10,001 data rows, including the initial state. The columns are `time_ps,temp_a_K,temp_b_K,n_a,n_b`. Add `--research` before the redirection for the extended columns. Repeat with `--mode open` and `--mode closed` for controls. At very small populations the temperature is a kinetic-energy statistic for a few disks. An empty chamber has a blank temperature.

## What the experiments established

The [72 trials](research/demon-limit/README.md) cover six seeds, four cutoffs and three system sizes. None of the 24 runs with 320 disks met the sufficient condition for permanent isolation within 2 µs. With 8 or 16 disks, 19 of 48 runs met it within 20 µs. The smaller systems also differed in density, total energy and run duration, so these counts alone cannot isolate the effect of disk count.

## Validation

The browser and command line run the [same experiments](src/checks.js). The following results come from the seeded reference suite. The live checks report the current run separately.

| Check | Experiment | Observed result |
| --- | --- | --- |
| Ideal gas law | Compare momentum transferred to the walls with the prediction from kinetic temperature across nine sealed boxes in the point-particle limit | Maximum relative error **0.811%** |
| First law | Compare the initial gas energy with the energy at the end of each phase | Maximum relative drift **1.16 × 10⁻¹⁵** |
| Second law | Sort for 1 ns across 24 seeds with a fixed one-bit reset cost | Mean gas entropy change **−25.43 k<sub>B</sub>**, combined change **+132.20 ± 1.98 k<sub>B</sub>** |
| Remixing | Leave the aperture open for 4 ns after sorting | Mean difference (B − A) of **220.8 K** after sorting and mean absolute gap of **25.0 K** after mixing |

The live simulation uses disks of finite diameter. Collisions between disks contribute to the measured wall pressure. The lab subtracts this contribution before comparing the result with the ideal gas law.

The ± value is one standard error of the mean across seeds. The lab estimates gas entropy from the temperature and population of each chamber. It assigns a fixed cost to each memory reset. The second-law check tests whether the results are consistent with those assumptions. The [physics guide](docs/physics.md) explains the limits of that comparison.

| Command | Purpose |
| --- | --- |
| `npm test` | Run unit tests and seeded experiments, including deliberate error injection |
| `npm run verify` | Print the pressure sweep, energy drift and entropy statistics |
| `npm run test:browser` | Build both offline editions and exercise them in headless Firefox with a temporary profile |
| `python3 research/demon-limit/analyze.py --check` | Validate the committed checkpoints, energy ledger and summary using only Python’s standard library |

The npm commands require Node.js 22 or newer. The browser check also requires a recent `firefox` executable on the path. The [CI workflow](.github/workflows/check.yml) runs the checks and packages the portable HTML on pushes and pull requests. A manual workflow run also repeats the full research sweep and compares the CSV files.

## Project structure

| File | Responsibility |
| --- | --- |
| [kinetics.js](src/kinetics.js) | Continuous collision detection, spatial grid, priority queue and elastic impacts |
| [gas.js](src/gas.js) | Contact and wall impulses, energy, entropy and free energy |
| [runner.js](src/runner.js) and [series.js](src/series.js) | Worker scheduling, sample thinning and the isolation test |
| [checks.js](src/checks.js) | Live diagnostics and repeatable reference experiments |
| [history.js](src/history.js) | Fixed-interval sampling and CSV export |
| [scene.js](src/scene.js) and [graphs.js](src/graphs.js) | Particle tracking, gate rendering and time series |
| [app.js](src/app.js) and [details.js](src/details.js) | Experiment controls, timing and explanations |

## License and attribution

© 2026 BarbaricInsectivore. Code, including the research scripts, is distributed under the [MIT License](LICENSE). The paper, research data, figures, screenshots and documentation are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The bundled [Inter font](https://github.com/rsms/inter) has its own [SIL Open Font License](assets/Inter-OFL.txt).

When sharing the research, credit [BarbaricInsectivore, *Maxwell’s Demon* (2026)](https://github.com/BarbaricInsectivore/AI-Maxwell-Demon-Simulation), link to [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and indicate any changes.
