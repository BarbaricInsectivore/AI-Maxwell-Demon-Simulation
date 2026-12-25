# Physics and verification

The experiment asks how a gate can increase the useful energy stored in a gas while leaving its total energy unchanged. Maxwell’s [speed-sorting thought experiment](https://plato.stanford.edu/entries/statphys-statmech/) motivates the gate. The model tracks the gas, a cyclic one-bit controller, a work source and a heat bath.

## Microscopic model

| Parameter | Interactive run |
| --- | --- |
| Particles | 320 equal-mass disks with argon mass, $6.63352 \times 10^{-26}$ kg each |
| Accessible area | $100 \times 36$ nm in one plane, divided into equal halves |
| Disk diameter | 0.68 nm, chosen for visible contact in a dilute gas |
| Aperture | Central 34% of the divider height |
| Initial state | 160 particles per side at 300 K |
| Integration | Continuous motion between analytically predicted events |
| Initial random stream | Mulberry32, seed 42 by default |
| Speed threshold | 340 m/s by default, adjustable from 200 to 650 m/s |

Positions are sampled uniformly in each chamber with rejection of overlaps. Two Gaussian components give each disk a velocity. The code rounds the initial normal draws to ten decimal places to reduce differences between math libraries, then applies a common rescaling in each chamber to set its kinetic energy exactly. The seed is used only during initialization. This is a model of a planar gas. Disk size and mass do not constitute a realistic interaction potential for argon.

### When disks collide

The engine follows [event-driven hard-disk dynamics](https://journals.aps.org/pre/abstract/10.1103/PhysRevE.87.042134). A disk travels at constant velocity until it hits a boundary or another disk. For approaching disks with relative position $\mathbf{r}$ and relative velocity $\mathbf{u}$, the first positive root of

$$
|\mathbf{r}+\mathbf{u}\tau|^2=d^2
$$

gives the contact time for diameter $d$. A negative discriminant means the disks miss. At contact, let $\hat{\mathbf{n}}$ point from disk 1 to disk 2. With $q=(\mathbf{v}_1-\mathbf{v}_2)\cdot\hat{\mathbf{n}}>0$, the update is

$$
\mathbf{v}'_1=\mathbf{v}_1-q\hat{\mathbf{n}},\qquad
\mathbf{v}'_2=\mathbf{v}_2+q\hat{\mathbf{n}}.
$$

Exchanging only the normal components preserves pair momentum and kinetic energy. A fixed wall reverses the normal velocity and preserves speed. Contacts are processed in chronological order. Exact simultaneous contacts are resolved sequentially.

Each chamber has an 18 × 13 grid. Cells are wider than a disk, so the engine only considers nearby pairs and schedules events up to their next cell crossing. A binary heap holds the predicted impacts and crossings. Particle versions invalidate outdated events. A rebuild bounds the number of stale entries. Cell crossings update the search without altering velocities. Sampling and playback speed do not determine the collision step.

The visible cores use the same coordinate transform as the collision diameters. The glow and speed trails extend beyond the physical disks. The display can stretch with the window, and at high playback speeds several contacts can occur between frames. Select a disk and choose 0.1× to follow it through a head-on exchange.

### Gate

The two accessible half-boxes join at an idealized membrane. From A, a disk passes if its speed meets or exceeds the threshold. From B, it passes only below the threshold. The open control permits both directions. The closed control reflects both. Neither control makes measurements.

A transfer moves the disk center from one contact face to the other instantaneously at the same height and velocity. Occupied outlets cause reflection. This rule prevents overlaps and collisions through the solid divider. It approximates a gate with zero transit time. In demon mode each encounter in the aperture consumes a decision even when the outlet is blocked.

## Temperature and pressure

Two translational degrees of freedom give $U_i=N_i k_BT_i$ in each chamber. The [kinetic theory](https://openstax.org/books/university-physics-volume-2/pages/2-2-pressure-temperature-and-rms-speed) observables are

$$
U_i=\sum_{j\in i}\frac{m|\mathbf{v}_j|^2}{2},\qquad
T_i=\frac{U_i}{N_i k_B},\qquad
P_{i,\mathrm{kin}}=\frac{U_i}{V_i}.
$$

Here $k_B=1.380649\times10^{-23}$ J/K. Planar pressure is force per length. For display in Pa, divide by a nominal thickness of 10 nm. Equivalently, $V_i$ is the accessible area times this thickness. No third velocity component is introduced. Temperature includes any transient flow in the box frame. Empty chambers have zero kinetic pressure, undefined temperature and zero entropy contribution.

The pressure and temperature plots share an energy estimator. To check the ideal gas relation independently, the code measures the momentum delivered at impacts. Each external wall bounce transfers $J=2m|v_n|$. Average over both pairs of outer walls. The central membrane has zero lever arm in the accessible coordinates.

$$
P_{\rm wall}=\frac{1}{4Vt}\sum_{\rm wall\ hits}L_{\rm axis}J,\qquad
P_{\rm contact}=\frac{1}{2Vt}\sum_{\rm pairs}d\,m q.
$$

Finite disks transfer momentum across their diameter. This [virial contribution](https://journals.aps.org/pre/abstract/10.1103/PhysRevE.87.042134) increases the wall pressure above the ideal prediction. The live inspector shows both measured terms separately. Its reported ratio is

$$
Z_{\rm kin}=\frac{(P_{\rm wall}-P_{\rm contact})V}{Nk_BT}.
$$

Finite observation times cause fluctuations. The whole gas temperature is constant even as the chambers separate.

- **Live** measures $|Z_{\rm kin}-1|$ after 0.2 ns and flags values above 5%.
- **Reference** uses the point-particle limit $d=0$ to test the uncorrected ideal gas law directly. Each combination of 160, 320 and 480 particles and 200, 300 and 450 K runs sealed for 2 ns with seed $N+T$ using the numerical temperature in kelvin. All nine relative errors must be at most 2%.

## First law

Use positive $Q$ for heat into the gas and positive $W$ for work done by the gas. The fixed insulated box has $Q=W=0$. The ideal gate transmits particles unchanged or reflects them elastically. A crossing transfers energy between the chambers. The full gas must satisfy

$$
\Delta U=Q-W=0,\qquad
\epsilon_U=\frac{|U_A+U_B-Nk_BT_0|}{Nk_BT_0}.
$$

The live and reference checks use a relative tolerance of $10^{-10}$. The reference suite takes the maximum drift at the ends of the nine equilibrium runs and both phases of the 24 sorting runs. Tests separately exercise conservation in pair collisions, reflection and long sealed intervals.

The controller operates in cycles. Its external work input is dissipated as heat into a separate bath. The source loses the same energy that the bath receives. This equality is an assumption of the controller model. The gas energy is recomputed directly from particle velocities.

## Second law and free energy

Using the two-dimensional form of the [monatomic ideal-gas entropy](https://web.stanford.edu/~cantwell/AA210A_Course_Material/AA210A_Course_BOOK/AA210_Fundamentals_of_Compressible_Flow_BOOK_Brian_J_Cantwell_Jan_2022.pdf#page=435), terms linear in the conserved total population cancel when summing changes in both halves. The result relative to the symmetric initial state is

$$
\frac{\Delta S_{\rm gas}}{k_B}=\sum_{i=A,B}N_i\left[\ln\frac{T_i}{T_0}-\ln\frac{N_i}{N/2}\right].
$$

The density term matters because sorting can change both populations. The expression estimates entropy by treating each chamber as internally equilibrated. It neglects the finite area excluded by disks, fine correlations, spatial variation and nonthermal speed distributions. The approximation becomes less reliable at small populations and during strong sorting. Even an uncontrolled open gate can show a negative change relative to the perfectly balanced initial macrostate.

Each aperture encounter in demon mode produces a binary pass or reflect outcome, including rejected attempts. The controller immediately resets the register. For $M$ decisions the model charges a fixed work cost and bath entropy increase

$$
W_{\rm reset}=Q_{\rm bath}=M k_B T_0\ln 2,\qquad
\Delta S_{\rm bath}=Q_{\rm bath}/T_0.
$$

This uses the [Landauer erasure scale](https://physicstoday.aip.org/features/information-from-maxwells-demon-to-landauers-eraser) for a symmetric one-bit memory and a fixed reset protocol. It assumes ideal sensing and actuation and no compression. Biased or correlated outcomes can have a lower information content. The chosen cost is not a universal minimum for every measurement. See [Sagawa and Ueda](https://arxiv.org/abs/0809.4098) for the role of memory design.

The free energy graph shows the change in availability at the common bath temperature,

$$
\Delta F_{T_0}=\Delta U-T_0\Delta S_{\rm gas}.
$$

This is the change in $U-T_0 S$ for the gas with its two constrained halves. It is distinct from summing equilibrium Helmholtz energies evaluated at two different temperatures. At constant gas energy the modeled entropy budget satisfies

$$
T_0(\Delta S_{\rm gas}+\Delta S_{\rm bath})=W_{\rm reset}-\Delta F_{T_0}.
$$

This explains the visible effect. Sorting can store useful energy in the temperature and density difference while the reset work pays for it. The simulation does not extract that work through an engine.

### Statistical test

The [second law for feedback systems](https://arxiv.org/abs/1712.06858) is statistical. The live readout reports the signed combined change from reset, including any negative value. It stays idle until the first measurement. A negative snapshot calls for review of fluctuations and assumptions.

The reference experiment runs 24 independent streams, seeds 1 through 24. Each starts in the same prepared macrostate, sorts for 1 ns at 340 m/s, then leaves the aperture open for another 4 ns. The check requires all three outcomes.

1. The mean gas entropy decreases during sorting.
2. The mean combined change after sorting exceeds zero by more than two standard errors. The standard error is the sample standard deviation divided by $\sqrt{24}$.
3. The mean gas entropy increases during remixing with the controller idle.

The two-standard-error margin is a regression criterion. It quantifies run-to-run scatter for this protocol and leaves model uncertainty unmeasured. The experiment demonstrates consistency with the second law under the stated assumptions. It cannot prove a general law or independently validate the assigned heat cost.

## Reproducing a run

Run `npm run verify` to print the measurements from [checks.js](../src/checks.js). The same suite runs on first opening a law dialog, with separate random streams and no changes to the displayed trajectory. Floating-point arithmetic can differ slightly across JavaScript engines.

Full-lab CSV rows contain elapsed picoseconds, settings, populations, kinetic temperatures, kinetic pressures, energies, entropy changes, reset work, gate counters, cumulative wall and contact pressures, $Z_{\rm kin}$, signed energy drift and seed. Quantities use SI units except time in ps and entropy in units of $k_B$. The display converts joules to zeptojoules and pascals to kilopascals.

The file includes time zero, regular 10 ps samples, gate-setting changes and the final state. A setting recorded at a given tick applies to subsequent steps. Blank fields represent undefined values. The graph renderer may skip intermediate samples for long runs. Export always uses the full history since the last reset.

### Long runs

The lightweight worker and the command-line runner import the same [collision engine](../src/kinetics.js) as the full lab. They omit the pressure and entropy instrumentation. The browser keeps the initial measurement, uniformly thinned samples and the current endpoint. The command line writes each requested sample as it runs. Both use the same five default columns documented in the [README](../README.md#long-runs).

Select **Research columns** in the browser or add `--research` on the command line to append these fields.

| Field | Meaning |
| --- | --- |
| `seed`, `mode`, `threshold_m_s` | Initial seed and gate settings effective from this timestamp forward. Open and Closed retain the last cutoff for the next Demon interval. |
| `b_energy_share` | Fraction of total kinetic energy in B, between 0 and 1. |
| `cold_units` | Energy of A divided by the cutoff energy, $x = 2N_A k_B T_A/(m v_c^2)$. |
| `lyapunov_units` | $L=x+N_B$, nonincreasing during each fixed-cutoff Demon interval. |
| `isolation_certified` | Whether the sufficient condition for permanent isolation holds if the gate settings remain fixed. |

The last three fields are blank in Open and Closed modes. The browser keeps one additional measurement per distinct manual gate-change time, even across chart thinning. Simultaneous edits keep the final setting. To replay a run, initialize with the seed and first settings, advance to each change in ps, then apply the settings on that row. Playback speed and pauses do not affect the trajectory.

The [proof](../research/demon-limit/README.md) assumes total energy greater than two cutoff energies. The display and research export require that condition, exactly one disk in B and $x<1$. The implementation uses unrounded readings and a conservative margin of $10^{-9}$ cutoff units at both strict boundaries. A false result leaves isolation unresolved. Sampled exports can miss brief visits between measurements. Use the [transfer ledger](../research/demon-limit/trial.js) for event-level analysis.

At long times, a few particles may carry most of the energy. A large kinetic temperature in a chamber with a handful of disks does not establish an equilibrium temperature or predict the behavior of real argon at that temperature. Compare different seeds, and examine counts alongside temperatures. A useful conservation check on any exported run is that the sum of count times temperature across both sides stays at 96,000 K for the default 320 disks. An empty chamber contributes zero.
