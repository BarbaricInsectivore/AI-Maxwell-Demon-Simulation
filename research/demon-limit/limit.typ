#set document(title: "When can one hot particle stay alone?")
#let ink = rgb("#17213c")
#let muted = rgb("#495775")
#let violet = rgb("#5939ba")
#let light = rgb("#f2effd")
#let rule = rgb("#dfe3ee")
#let sans = "Liberation Sans"
#let label(body) = text(font: sans, size: 9pt, weight: "bold", fill: violet, body)
#set page(paper: "a4", margin: (x: 48pt, top: 60pt, bottom: 56pt),
  header: context [
    #label[ MAXWELL’S DEMON ] #h(1em) #text(font: sans, size: 9pt, fill: muted)[Research note]
    #h(1fr) #label[ KINETIC THEORY ]
    #v(4pt)
    #line(length: 100%, stroke: 0.7pt + rule)
  ],
  footer: context [
    #line(length: 100%, stroke: .7pt + rule)
    #text(font: sans, size: 9pt, fill: muted)[Elastic disks  /  Fixed speed cutoff #h(1fr) #counter(page).display("1 / 1", both: true)]
  ])
#set text(font: "Libertinus Serif", size: 12.2pt, fill: ink, lang: "en")
#set par(leading: .63em, spacing: .88em)
#show heading: set text(font: sans, fill: ink)
#show heading.where(level: 1): set text(size: 23pt, tracking: -.45pt)
#show heading.where(level: 2): set text(size: 14pt)
#show link: set text(fill: violet)
#let note(body) = block(fill: light, radius: 6pt, inset: 12pt, width: 100%, body)
#let caption(body) = block(above: 8pt, text(font: sans, fill: muted, size: 9.6pt, body))
#let data(columns, ..args) = {
  set text(font: sans, size: 10pt)
  table(columns: columns, align: (x, y) => if x == 0 { left } else { right },
    fill: (_, y) => if y == 0 { light } else { white },
    inset: (x: 8pt, y: 6pt), stroke: (top: none, left: none, right: none, bottom: .55pt + rule), ..args)
}

= When can one hot particle stay alone?

#note[
  *A single fast disk stays alone if the cold chamber is below the proposed threshold.*
  If the combined energy in A cannot accelerate even one disk to the cutoff, no disk can leave A. The lone disk in B has no collision partner to slow it down. Reaching this state from an arbitrary initial condition is a separate question.
]

== One disk can carry most of the energy temporarily

At the default cutoff of 340 m/s, seed 42 first left one disk in chamber B at 1.678 µs. Another disk entered at 1.814 µs. The lone disk held 91.35% of the gas energy. Chamber A still held 29.92 times the energy needed for another crossing.

#label[ENERGY DISTRIBUTION AFTER 2 µs]
#image("shares.svg", width: 100%)
#caption[Mean fractions of the total gas energy for six seeds per cutoff. Each run has 320 particles. The fastest disk in B is measured directly from its velocity.]

#data((1fr, 1fr, 1fr, 1fr, 1fr),
  [*Cutoff*], [*Ever alone*], [*Rejoined¹*], [*Alone at end*], [*Mean $x$*],
  [200 m/s], [0 / 6], [0 / 6], [0 / 6], [32.29],
  [340 m/s], [4 / 6], [4 / 6], [0 / 6], [28.94],
  [500 m/s], [6 / 6], [6 / 6], [3 / 6], [27.54],
  [650 m/s], [6 / 6], [6 / 6], [5 / 6], [26.59],
)
#caption[¹ Runs in which a second disk later joined a lone disk. $x$ is the total cold energy divided by the energy of one disk at the cutoff. The conjectured threshold is $x < 1$.]

*Every one of the 16 runs that reached a lone disk also left that state.* Across all 24 runs the minimum $x$ was 24.73. Raising the cutoff made a lone disk more common at this horizon, while the mean energy share of the entire hot chamber fell. At 650 m/s a lone disk at the endpoint held about 71–74% of the total energy.

#note[
  *Check a run yourself.* In the long-run CSV, look for $N_B=1$. At the default cutoff, multiply A’s count by its unrounded temperature in kelvin. If the product is less than 277.708 K, the chamber totals are fixed. A larger value leaves another crossing energetically possible.
]

#caption[Six seeds (1–5 and 42) were used at each cutoff. Across the 72 main runs, including smaller systems, all 16,981 successful transfers lowered the Lyapunov function. The 10 µs extensions are excluded from these counts.]

#pagebreak()
= A Lyapunov function for the gate

Take a fixed speed cutoff $v_c$, disk mass $m$, and conserved total kinetic energy $E$. Write $epsilon = m v_c^2/2$ for one cutoff energy. In these units let
$ H = E / epsilon, quad x = E_A / epsilon, quad b = N_B, quad L = x + b. $
Here A and B are fixed sides of the box. All configurations tested have $H>2$.

== Why this quantity works

Elastic collisions within one side and reflections preserve both $x$ and $b$. A successful crossing carries energy $u epsilon$. The rule admits $u >= 1$ toward B and $u < 1$ toward A.

#data((1.6fr, 1fr, 1fr, 1.4fr),
  [*Direction*], [*$Delta x$*], [*$Delta b$*], [*$Delta L$*],
  [A to B], [$-u$], [$+1$], [$1-u <= 0$],
  [B to A], [$+u$], [$-1$], [$u-1 < 0$],
)

The energy of A alone can go up. Adding one cutoff energy per B disk pays exactly for the largest possible return from B. In fact, among $x+c b$ the rule requires $c <= 1$ on outward crossings and $c >= 1$ on returns arbitrarily close to the cutoff. Thus the coefficient is forced.

If $b=0$ then $L=H$. Otherwise $L>=1$. Along the sequence of successful transfers, $L$ converges and
$ sum_(j=1)^k abs(u_j-1) = L_0 - L_k <= L_0-1. $
Consequently infinitely many transfers would require their energies to approach the cutoff. Exact equality can occur on an outward crossing, so the decrease is weak in general.

== A certificate for the last transfer

#note[
  *Proposition.* For $H>2$, $L<2$ is equivalent to $b=1$ and $x<1$. Once this happens the populations and chamber energies remain fixed forever.
]

*Proof.* An empty B gives $L=H>2$ and two or more disks in B give $L>=2$. Thus $L<2$ leaves precisely one disk and $x<1$. The converse follows by addition. Every cold disk has energy at most $x epsilon < epsilon$. The lone disk carries $(H-x) epsilon > epsilon$ and its speed is unchanged by the walls. Both directions are therefore blocked.

Two qualifications matter. At $x=1$, one disk could carry the entire budget and meet the inclusive cutoff. And if $b>=2$, a slow disk can return and raise $x$ back above one. An absorbing state fixes chamber totals, while disks continue moving.

== What monotonicity leaves open

For any positive margin $delta$, at most $(L_0-1)/delta$ transfers can have $abs(u-1) >= delta$. But smaller and smaller decreases could have a finite sum, and the system could stop making transfers for geometric reasons. A proof of convergence to the absorbing region needs information about which gate encounters actually occur.

#pagebreak()
= How speed changes the result

At fixed temperature, a higher cutoff raises the energy required to leave A quadratically. In this planar model $E_A=N_A k_B T_A$. With one disk left in B, the test is
$ T_A < (m v_c^2) / (2 (N-1) k_B), quad E_B / E > 1-1/H. $
For 320 disks at 300 K and 340 m/s this means *below 0.871 K in A* and *over 99.71% of all energy in the lone disk*. The corresponding cold temperature boundaries at 200, 500 and 650 m/s are 0.301, 1.883 and 3.182 K.

#label[DEFAULT SEED 42  /  340 m/s  /  320 DISKS]
#image("trajectory.svg", width: 100%)
#caption[The curves follow every transfer from 1 to 10 µs. A return raises the blue curve and lowers the purple one. At 10 µs one disk held 92.86% of the energy, but A still held 24.68 cutoff units.]

== Smaller systems can cross the boundary

#data((1fr,1fr,1fr,1fr,1fr),
  [*Disks*], [*200 m/s*], [*340 m/s*], [*500 m/s*], [*650 m/s*],
  [8], [3 / 6], [3 / 6], [5 / 6], [5 / 6],
  [16], [1 / 6], [0 / 6], [0 / 6], [2 / 6],
)
#caption[Runs reaching $L<2$ by 20 µs, using the same box, initial temperature and seeds. The smaller systems also change density, collision rate and total energy.]

All 48 smaller runs ended with a single disk in B. Only 19 had the certificate. The other 29 outcomes are unresolved. No crossing followed a certified state within observation.

== Two other meanings of speed

Full, 10× and Max playback produced identical disk states at five matched simulation times for seeds 1, 3 and 42. Doubling *all* initial speeds and the cutoff together instead left the paths unchanged at half the simulated time. This follows because straight flights take half as long, the collision map is linear in velocity for fixed contact geometry, and the gate comparisons are unchanged. The tests checked this symmetry at 300 and 600 m/s.

#pagebreak()
= Will the system always get there?

The Lyapunov inequality alone cannot guarantee arrival. For example, arrange ten disks in each of sixteen horizontal rows per chamber, with all rows outside the aperture and separated by more than one diameter. Give every disk purely horizontal motion. Head-on impacts exchange horizontal speeds, and wall bounces preserve the rows. No disk can reach the opening. This exceptional initial state can have exactly the same populations and kinetic temperatures as the standard start.

== A convergence theorem with extra mixing

Consider an auxiliary chain of gate attempts. At each attempt choose A or B fairly. Skip an empty side. Redistribute the chosen side’s energy uniformly over the simplex of nonnegative disk energies with that sum. Test one uniformly chosen disk and apply the speed rule with a clear exit. All draws are fresh. These assumptions replace the actual approach to the aperture.

*Claim.* For $H>2$ and the tested initial states this chain reaches $L<2$ almost surely.

*Proof.* If $b>=2$ and B holds $y$ energy units, the probability that a nominated B disk holds at most half a unit is one for $y<=1/2$. Otherwise it is
$ 1-(1-1/(2y))^(b-1) >= 1/(2H). $
The complement follows by translating one coordinate of the simplex by half a unit and scaling the remaining simplex volume. Including the choice of B, the probability of losing at least half a unit of $L$ is at least $1/(4H)$. Summing the expected decrease over attempts bounds the expected number of attempts with $b>=2$ by $8H(L_0-1)$. Hence there are almost surely only finitely many such attempts.

At $b=0$, an outward transfer has positive probability and repeated trials eventually produce one. The chain cannot return to zero, because that would restore $L=H$ after a strictly decreasing reverse crossing. Thus eventually $b=1$ permanently. If $x>1$, repeated attempts from A have a fixed positive success probability, contradicting permanence almost surely. Exact $x=1$ has probability zero here by continuity of the energy splits entering $b=1$ from two or zero. This proves the claim.

== Why the last step can take so long

With $a$ cold disks and $x>1$, the same simplex argument gives a nominated disk probability $(1-1/x)^(a-1)$ of meeting the cutoff. For $a=319$ and $x=10$ this is about $2.9 times 10^(-15)$. The actual billiard has correlated impacts and speed-dependent encounter rates. This probability alone cannot predict its timing.

*In the auxiliary chain the mean absorption time is infinite.* To see why, first send one disk from A leaving $0<x<0.05$, then send disks back until $b=2$ with $0.1<x<0.2$. This has positive probability because $H/2>1.05$ in every test and the small returns can be chosen in open intervals. With two disks in B, a proposed energy is uniform on $[0,H-x]$, so the resulting $b=1$ state has density bounded below near $x=1+delta$ for small positive $delta$. B is then too fast to return. The mean wait for the next transfer is $2((1+delta)/delta)^(N-2)$ attempts, whose integral near zero diverges. This concerns the randomized chain only. Almost-sure convergence for the actual gate remains unproved.
