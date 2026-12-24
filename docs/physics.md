# Physics and verification

The experiment asks how a gate can increase the useful energy stored in a gas while leaving its total energy unchanged. Maxwell’s [speed-sorting thought experiment](https://plato.stanford.edu/entries/statphys-statmech/) motivates the gate. The model tracks the gas, a cyclic one-bit controller, a work source and a heat bath.

## Microscopic model

| Parameter | Interactive run |
| --- | --- |
| Particles | 320 classical point particles with argon mass, $6.63352 \times 10^{-26}$ kg each |
| Box | $100 \times 36 \times 10$ nm, divided into equal volumes |
| Aperture | Central 34% of the divider height, spanning the full depth |
| Initial state | 160 particles per side at $T_0=300$ K |
| Integration | Fixed 1 ps drift and scattering steps |
| Random stream | Mulberry32, seed 42 for the interactive run |
| Default speed threshold | 400 m/s, adjustable from 200 to 650 m/s |

Positions are uniform in each half. The three initial velocity components are independent Gaussian draws before a common rescaling in each chamber sets its kinetic energy exactly. This conditions the initial state on equal energies and populations. Reset reuses the seed. The time step and random stream are independent of playback speed.

During a drift the code reflects coordinates about the wall, retaining the overshoot. At the divider it interpolates the height at the crossing time. A particle from A passes the aperture if its three-dimensional speed meets or exceeds the cutoff. From B, it passes only below the cutoff. The open control admits either direction and the closed control reflects every particle. Neither control makes measurements. The display projects away the depth coordinate and exaggerates particle radii. Trails indicate projected velocity.

The model uses random elastic scattering within each half. For equal masses, a collision keeps the centre-of-mass velocity $\mathbf{c}$ and chooses a uniform random unit vector $\hat{\mathbf{n}}$. The outgoing velocities are

$$
\mathbf{v}'_{1,2} = \mathbf{c} \pm \frac{|\mathbf{v}_1-\mathbf{v}_2|}{2}\hat{\mathbf{n}}.
$$

This conserves pair momentum and energy. The expected number of candidate pairs per step is $N/220$. Sampling skips identical particles and pairs spanning the divider. The choice controls relaxation time. This model does not resolve interatomic potentials, realistic argon transport rates or phase changes. The quantitative time scale for mixing is illustrative. The two chambers can be far from equilibrium, especially during prolonged sorting.

## Temperature and pressure

For chamber $i$ of volume $V_i$, the [kinetic theory](https://openstax.org/books/university-physics-volume-2/pages/2-2-pressure-temperature-and-rms-speed) observables are

$$
U_i=\sum_{j\in i}\frac{m|\mathbf{v}_j|^2}{2},\qquad
T_i=\frac{2U_i}{3N_i k_B},\qquad
P_i=\frac{2U_i}{3V_i}.
$$

Here $k_B=1.380649\times10^{-23}$ J/K. Temperature describes the mean kinetic energy in the box frame. This includes transient flow. Pressure is the scalar trace average of the kinetic momentum flux. An empty chamber has zero pressure, undefined temperature and a zero entropy contribution.

The plotted pressure and temperature share the same energy estimator. Substituting those two into the ideal gas law would give an identity. The **ideal gas check** measures wall impulses independently.

A collision with an outer wall normal to axis $d$ transfers impulse $J=2m|v_d|$. Sum the impulses from both walls on that axis and divide by their combined area $2V/L_d$ and elapsed time $t$. Averaging over the three axes gives

$$
P_{\rm wall}=\frac{1}{6Vt}\sum_d L_d\sum_{\text{impacts on }d} J,\qquad
Z=\frac{P_{\rm wall}V}{Nk_BT}.
$$

The measurement uses the full external boundary. The interior divider is at the centre of the box, so its normal impulses have zero moment about the centre. The comparison uses the whole gas temperature, which stays constant even as the chambers separate. Directional stresses and the pressures in A and B may differ. Finite counting time and stochastic scattering cause fluctuations in $Z$.

- **Live** measures $|Z-1|$ after 0.2 ns and flags values above 5%. This is a diagnostic tolerance for a short observation.
- **Reference** uses the Cartesian product of 160, 320 and 480 atoms with 200, 300 and 450 K. Each sealed run lasts 2 ns with seed $N+T$ using the numerical temperature in kelvin. All nine errors must be at most 2%.

## First law

Use positive $Q$ for heat into the gas and positive $W$ for work done by the gas. The fixed insulated box has $Q=W=0$. The ideal gate transmits particles unchanged or reflects them elastically. A crossing transfers energy between the chambers. The full gas must satisfy

$$
\Delta U=Q-W=0,\qquad
\epsilon_U=\frac{|U_A+U_B-\tfrac32 Nk_BT_0|}{\tfrac32 Nk_BT_0}.
$$

The live and reference checks use a relative tolerance of $10^{-10}$. The reference suite takes the maximum drift at the ends of the nine equilibrium runs and both phases of the 24 sorting runs. Tests separately exercise conservation in pair scattering, reflection and long sealed intervals.

The controller operates in cycles. Its external work input is dissipated as heat into a separate bath. The source loses the same energy that the bath receives. This equality is an assumption of the controller model. The gas energy is recomputed directly from particle velocities.

## Second law and free energy

Combining the two halves of the [monatomic ideal-gas entropy](https://web.stanford.edu/~cantwell/AA210A_Course_Material/AA210A_Course_BOOK/AA210_Fundamentals_of_Compressible_Flow_BOOK_Brian_J_Cantwell_Jan_2022.pdf#page=435) cancels all terms linear in the conserved total population. The result relative to the symmetric initial state is

$$
\frac{\Delta S_{\rm gas}}{k_B}=\sum_{i=A,B}N_i\left[\frac32\ln\frac{T_i}{T_0}-\ln\frac{N_i}{N/2}\right].
$$

The density term matters because sorting can change both populations. The expression estimates entropy by treating each chamber as internally equilibrated. It misses fine correlations, spatial variation and nonthermal speed distributions. The approximation becomes less reliable at small populations and during strong sorting. Even an uncontrolled open gate can show a negative change relative to the perfectly balanced initial macrostate.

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

The reference experiment runs 24 independent streams, seeds 1 through 24. Each starts in the same prepared macrostate, sorts for 1 ns at 400 m/s, then leaves the aperture open for another 4 ns. The check requires all three outcomes.

1. The mean gas entropy decreases during sorting.
2. The mean combined change after sorting exceeds zero by more than two standard errors. The standard error is the sample standard deviation divided by $\sqrt{24}$.
3. The mean gas entropy increases during remixing with the controller idle.

The two-standard-error margin is a regression criterion. It quantifies run-to-run scatter for this protocol and leaves model uncertainty unmeasured. The experiment demonstrates consistency with the second law under the stated assumptions. It cannot prove a general law or independently validate the assigned heat cost.

## Reproducing a run

Run `npm run verify` to print the measurements from [checks.js](../src/checks.js). The same suite runs on first opening a law dialog, with separate random streams and no changes to the displayed trajectory. Floating-point arithmetic can differ slightly across JavaScript engines.

CSV rows contain elapsed picoseconds, settings, populations, kinetic temperatures, kinetic pressures, energies, entropy changes, reset work, gate counters, cumulative wall pressure, $Z$, signed energy drift and seed. Quantities use SI units except time in ps and entropy in units of $k_B$. The display converts joules to zeptojoules and pascals to kilopascals.

The file includes time zero, regular 10 ps samples, gate-setting changes and the final state. A setting recorded at a given tick applies to subsequent steps. Blank fields represent undefined values. The graph renderer may skip intermediate samples for long runs. Export always uses the full history since the last reset.
