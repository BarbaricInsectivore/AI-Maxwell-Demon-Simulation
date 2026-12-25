# When can one hot particle stay alone?

[Read the four-page mathematical note](limit.pdf) · [Typst source](limit.typ) · [Summary CSV](summary.csv)

**One fast disk in B stays alone if the entire energy of A is below one cutoff energy.** This gives a sufficient stopping test. The standard 320-disk runs did not reach that threshold during observation, even when one disk held most of the energy.

## A direct test of the conjecture

For a fixed cutoff $v_c$, let $\varepsilon=mv_c^2/2$ and $x=E_A/\varepsilon$. With $b=N_B$, consider

$$
L=x+b.
$$

A disk carrying $u$ cutoff energies changes $L$ by $1-u$ going from A to B and by $u-1$ returning to A. Both changes are nonpositive. Collisions and reflections preserve $L$. It fell on all 16,981 transfers in the main sweep, even though cold energy rose on 10,500 of them.

If total energy exceeds $2\varepsilon$, as in every trial, $L<2$ is equivalent to $b=1$ and $x<1$. That state is permanent. A has too little energy to send a disk through. The disk in B is above the cutoff and has no partner to slow it down. When $x=1$ the gate still admits a disk carrying the entire cold budget. And when $b>1$, a slow disk could return and replenish A.

For the default run, check the long-run CSV for **n_b = 1** and **n_a × temp_a_K < 277.708 K**. Use unrounded readings. The exact threshold is $mv_c^2/(2k_B)$. At 340 m/s with 319 cold disks the boundary is 0.87056 K per disk. A lone hot disk must carry over 99.71% of the total energy to satisfy this test.

The [proof](limit.pdf) also gives a counterexample to unconditional convergence and an almost-sure convergence theorem for a separate randomized mixing model. The latter replaces the billiard’s gate-arrival process with fresh energy splits. Its convergence and waiting-time results do not establish probabilities for the physical simulation. For context, [Simányi’s rectangular-box result](https://arxiv.org/abs/math/9703213) treats two hard balls in a box. Applying a mixing assumption to a variable population and a selective gate would need additional justification.

## Fixed-time observations

All chambers began at 300 K. The main sweep used seeds 1, 2, 3, 4, 5 and 42 at every cutoff. Runs are paired by seed across speeds. There were six trajectories per cell, so these are descriptive comparisons. Each run used the original [hard-disk engine](../../src/kinetics.js) in demon mode throughout.

| Cutoff | Ever one in B | Later rejoined | One at 2 µs | Mean share in B | Mean share of fastest disk in B |
| --- | ---: | ---: | ---: | ---: | ---: |
| 200 m/s | 0/6 | 0/6 | 0/6 | 96.8% | 40.5% |
| 340 m/s | 4/6 | 4/6 | 0/6 | 91.6% | 71.2% |
| 500 m/s | 6/6 | 6/6 | 3/6 | 82.8% | 73.8% |
| 650 m/s | 6/6 | 6/6 | 5/6 | 71.9% | 70.4% |

Energy shares use the whole gas as denominator and are measured at 2 µs. The fastest disk is selected anew at each checkpoint. The identity need not persist. A higher speed cutoff made single occupancy more common at this horizon while leaving more of the total energy in A.

![Two-panel time series of hot population, cold energy and Lyapunov function](trajectory.svg)

**Seed 42 at 340 m/s.** B was first down to one disk at 1.678 µs and accepted another at 1.814 µs. Over 10 µs B visited one disk eight times and left that state seven times. The graph shows every transfer from 1 to 10 µs.

| Cutoff | Disks in B at 10 µs | Fastest B disk’s share | Cold energy in cutoff units | Departures from one disk |
| --- | ---: | ---: | ---: | ---: |
| 200 m/s | 4 | 65.38% | 25.08 | 0 |
| 340 m/s | 1 | 92.86% | 24.68 | 7 |
| 500 m/s | 1 | 85.46% | 23.25 | 12 |
| 650 m/s | 1 | 76.06% | 22.65 | 14 |

The extensions replay seed 42 from the beginning and match the main runs at 2 µs. They count as longer observations of the same runs.

**Small-system comparison.** All 48 runs with 8 or 16 disks ended with one disk in B at 20 µs. Of these, 16/24 with 8 disks and 3/24 with 16 disks reached $L<2$. None then passed another disk. The rest were still energetically capable of a crossing. Reducing the population also changes density and total energy, and these runs lasted ten times as long as the main 320-disk runs.

**Speed controls.** Tests compare entire particle states at each integer nanosecond through 5 ns across full, 10× and Max update schedules. They match exactly for seeds 1, 3 and 42. Doubling every initial velocity and the cutoff, using four times the initial temperature, also gives the same paths in half the simulated time, verified for 300 versus 600 m/s. Changing only the gate threshold is a different physical experiment.

## Data and reproduction

To check the committed datasets without changing any files, run `python3 research/demon-limit/analyze.py --check` from the repository root. It uses only the Python standard library. It verifies the checkpoint grid, conservation, gate directions, transfer ledger and regenerated summary. The [CI workflow](../../.github/workflows/check.yml) runs this audit automatically. A manual **Run workflow** also repeats the main trials and extensions and compares their CSV files with the published records.

- [trials.csv](trials.csv) has checkpoints for all 72 runs. [extended.csv](extended.csv) has the four longer runs.
- [transfers.csv](transfers.csv) records every successful transfer for seed 42 at 340 m/s over 10 µs, with the updated values immediately after the event. This catches short single-disk visits between regular snapshots.
- [trial.js](trial.js) integrates transferred energy on every crossing. At each checkpoint it independently sums disk energies, compares the totals and populations against the transfer ledger, and measures the largest individual energy in B. The maximum relative total energy drift over the main checkpoints was below 5.2 × 10⁻¹⁴.
- Fields ending in `_units` use $\varepsilon$. Fields ending in `_share` are fractions of total energy. Times use the indicated ps or ns. A blank event time means the event had not occurred by that checkpoint. Counts, minima and maximum drift are cumulative. `exits_from_one` counts arrivals from A while B held one disk. `locked_ps` marks the first certified state.

Run from the repository root with Node.js 22 or newer. The sweep and extensions use six and four workers respectively. They can take several minutes. The standard tests use shorter trajectories.

```sh
npm test
node research/demon-limit/run.js
node research/demon-limit/extend.js
```

The saved records can be audited and the figures regenerated with Python 3 and Matplotlib. Typst compiles the PDF. The text and tables in the paper describe the committed run. Changing the experimental design requires updating them as well.

```sh
python3 research/demon-limit/analyze.py
typst compile research/demon-limit/limit.typ
```

## Attribution

The paper, data, figures and documentation are © 2026 [BarbaricInsectivore](https://github.com/BarbaricInsectivore/AI-Maxwell-Demon-Simulation), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The analysis and experiment scripts use the [MIT License](../../LICENSE).
