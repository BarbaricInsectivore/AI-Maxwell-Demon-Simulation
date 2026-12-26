# When will one hot particle stay alone?

[Read the four-page mathematical note](limit.pdf) · [Typst source](limit.typ) · [Summary CSV](summary.csv)

**A lone fast disk in B stays alone if all the disks in A together have less energy than one disk needs to cross.** This guarantee assumes a fixed cutoff in Demon mode. The disks keep moving, but the gate transfers stop. None of the 320-disk runs met this sufficient condition during observation.

## Why the test works

At a clear opening, a disk may pass from A to B if its speed is at least $v_c$. Only slower disks can return. For a disk of mass $m$, one cutoff energy is $\varepsilon=mv_c^2/2$. Divide A’s total kinetic energy by this value to get $x=E_A/\varepsilon$. Let $b$ be the number of disks in B. Their sum is a Lyapunov function, a quantity that cannot increase under the gate rule.

$$
L=x+b.
$$

A disk carrying $u$ cutoff energies changes $L$ by $1-u$ going from A to B and by $u-1$ returning to A. A disk leaving A exactly at the cutoff leaves $L$ unchanged. All other transfers lower it. Collisions and reflections preserve $L$. In the main sweep, all 16,981 transfers lowered $L$, even though 10,500 of them increased A’s energy.

If total energy exceeds $2\varepsilon$, as in every trial, $L<2$ is equivalent to $b=1$ and $x<1$. That state is permanent. A has too little energy to send a disk through. The disk in B is above the cutoff and has no partner to slow it down. At $x=1$, one disk could carry all of A’s energy and meet the cutoff. When $b>1$, a slow disk could return and add energy to A.

## Check a run yourself

Select **Research columns** in the long-run lab and export a CSV. For each row in Demon mode, look at `n_b`, `cold_units` and `isolation_certified`. A value of `true` certifies permanent isolation while the gate and cutoff remain fixed. A value of `false` leaves the outcome open. The [browser and command line](../../docs/physics.md#long-runs) use a small safety margin for rounding.

With the default settings, look for `n_b` equal to 1 and multiply `n_a` by `temp_a_K`. To certify isolation, the product must be strictly below $mv_c^2/(2k_B)$, about 277.70813 K. For 319 disks in A, the corresponding temperature is about 0.87056 K. The lone disk in B must hold more than about 99.71072% of the total energy. Use unrounded values near the boundary.

## Does the gas always reach this state?

No. The [paper](limit.pdf) describes an arrangement in which every disk moves horizontally and misses the opening forever. Whether typical random starts lead to permanent isolation remains open. In a separate model that randomly redistributes energy at each attempt, isolation occurs with probability one even though the expected number of attempts is infinite. That result depends on the extra randomness. For context, [Simányi’s rectangular-box result](https://arxiv.org/abs/math/9703213) treats two hard balls in a box. Applying a mixing assumption to a variable population and a selective gate would need additional justification.

## Results for 320 disks

Both chambers began at 300 K. For each disk count we used the same six seeds (1, 2, 3, 4, 5 and 42) at every cutoff. This lets us compare different gate settings from the same initial positions and velocities. Each run used the [hard-disk engine](../../src/kinetics.js) in Demon mode throughout. The table describes these six runs per cutoff.

| Cutoff | Ever one in B | Later rejoined | One at 2 µs | Mean share in B | Mean share of fastest disk in B |
| --- | ---: | ---: | ---: | ---: | ---: |
| 200 m/s | 0/6 | 0/6 | 0/6 | 96.8% | 40.5% |
| 340 m/s | 4/6 | 4/6 | 0/6 | 91.6% | 71.2% |
| 500 m/s | 6/6 | 6/6 | 3/6 | 82.8% | 73.8% |
| 650 m/s | 6/6 | 6/6 | 5/6 | 71.9% | 70.4% |

“Later rejoined” counts runs in which a second disk entered B after B had been down to one. We measured energy shares at 2 µs as fractions of the entire gas’s energy. The fastest disk can change between checkpoints. In these runs, higher cutoffs left more energy in A and more often left B with just one disk at 2 µs.

![Two-panel time series of hot population, cold energy and Lyapunov function](trajectory.svg)

**Seed 42 at 340 m/s.** At 1.678 µs, chamber B held just one disk for the first time. Another entered at 1.814 µs. Over 10 µs we observed eight intervals with one disk in B. Seven ended with a second disk entering. The eighth was still in progress when the run ended. The graph shows every transfer from 1 to 10 µs.

| Cutoff | Disks in B at 10 µs | Fastest B disk’s share | Cold energy in cutoff units | Times a second disk joined |
| --- | ---: | ---: | ---: | ---: |
| 200 m/s | 4 | 65.38% | 25.08 | 0 |
| 340 m/s | 1 | 92.86% | 24.68 | 7 |
| 500 m/s | 1 | 85.46% | 23.25 | 12 |
| 650 m/s | 1 | 76.06% | 22.65 | 14 |

The extensions replay seed 42 from the beginning and match the main runs at 2 µs. They count as longer observations of the same runs.

## Results for 8 and 16 disks

All 48 smaller runs ended with one disk in B at 20 µs. The condition $L<2$ held in 16 of 24 runs with 8 disks and 3 of 24 with 16 disks. We observed no further transfers in those 19 runs. The other 29 outcomes remain unresolved. Reducing the population also changes density and total energy, and these runs lasted ten times as long as the main 320-disk runs.

## Playback speed and particle speed

[Tests](../../test/limit.test.js) compare each disk’s side, position and velocity after 1, 2, 3, 4 and 5 ns. For seeds 1, 3 and 42, the full lab, 10× and Max update schedules gave identical results.

Doubling every initial velocity and the cutoff preserves the paths while halving the travel times. Elastic impacts scale both outgoing velocities by the same factor, and the gate comparisons stay the same. The test compares a 300 m/s cutoff at 300 K with a 600 m/s cutoff at 1,200 K. Changing only the cutoff changes which disks can cross.

## Data and reproduction

To check the committed datasets without changing any files, run `python3 research/demon-limit/analyze.py --check` from the repository root. It uses only the Python standard library. It verifies the checkpoint grid, conservation, gate directions, transfer ledger and regenerated summary. The [CI workflow](../../.github/workflows/check.yml) runs this audit automatically. A manual **Run workflow** also repeats the main trials and extensions and compares their CSV files with the published records.

- [trials.csv](trials.csv) has checkpoints for all 72 runs. [extended.csv](extended.csv) has the four longer runs.
- [transfers.csv](transfers.csv) records every successful transfer for seed 42 at 340 m/s over 10 µs, with the updated values immediately after the event. This catches short single-disk visits between regular snapshots.
- [trial.js](trial.js) integrates transferred energy on every crossing. At each checkpoint it independently sums disk energies, compares the totals and populations against the transfer ledger, and measures the largest individual energy in B. The maximum relative total energy drift over the main checkpoints was below 5.2 × 10⁻¹⁴.
- Fields ending in `_units` use $\varepsilon$. Fields ending in `_share` are fractions of total energy. Times use the indicated ps or ns. A blank event time means the event had not occurred by that checkpoint. `hot_n` is the current disk count in B. Transfer counts, minima and maximum drift are cumulative. `exits_from_one` counts arrivals from A while B held one disk. `locked_ps` marks the first certified state.

To regenerate the CSV files, run these commands from the repository root with Node.js 22 or newer. The sweep and extensions use six and four workers respectively. They can take several minutes. The standard tests use shorter trajectories.

```sh
npm test
node research/demon-limit/run.js
node research/demon-limit/extend.js
```

The first command below audits the records and regenerates the summary and figures with Python 3 and Matplotlib. The second compiles the paper with Typst. The text and tables in the paper describe the committed run. If you change the experimental design, update them separately.

```sh
python3 research/demon-limit/analyze.py
typst compile research/demon-limit/limit.typ
```

## Attribution

The paper, data, figures and documentation are © 2026 [BarbaricInsectivore](https://github.com/BarbaricInsectivore/AI-Maxwell-Demon-Simulation), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The analysis and experiment scripts use the [MIT License](../../LICENSE).
