#set document(author: "BarbaricInsectivore", date: none, title: "When will one hot particle stay alone?")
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

= When will one hot particle stay alone?

After 1.678 microseconds (µs) of simulated time, chamber B held just one disk. That disk carried 91.35% of the energy of all 320 disks. Just 136 nanoseconds later, a second disk entered from chamber A. How much energy would guarantee that the first disk stays alone?

#note[
  *Look at the energy left on the other side.* A lone fast disk in B stays alone if the disks in A together have less energy than one disk needs to cross. This guarantees isolation for a fixed gate. Whether the gas ever reaches that point is a separate question.
]

== How the gate works

Equal-mass disks move in a plane and collide elastically. At the opening between chambers, a disk can cross from A to B at or above a fixed speed cutoff. Only slower disks can cross from B to A. A blocked exit causes a bounce. The gate never changes a disk’s speed.

The disk centers move in a 100~nm × 36~nm box divided into equal halves. The opening spans the middle 34% of the divider. Each disk has diameter 0.68~nm and mass $6.63352 times 10^(-26)$~kg.

Each chamber started with 160 disks at 300~K. We tracked every transfer for 2~µs at each cutoff, using the same six random seeds (1–5 and 42). The opening example used seed 42 at 340~m/s.

#label[WHERE THE ENERGY WAS AFTER 2 µs]
#image("shares.svg", width: 100%, alt: "The mean energy share of all disks in B fell from 96.8% to 71.9% as the cutoff rose from 200 to 650 m/s.")
#caption[Each bar averages six runs. In each run we identified the fastest disk in B at 2 µs and divided its kinetic energy by the total energy of the gas.]

#data((1fr, 1.2fr, 1.1fr, 1.1fr, 1fr),
  [*Cutoff*], [*Ever one in B*], [*Rejoined¹*], [*One at 2 µs*], [*Mean $x$*],
  [200 m/s], [0 / 6], [0 / 6], [0 / 6], [32.29],
  [340 m/s], [4 / 6], [4 / 6], [0 / 6], [28.94],
  [500 m/s], [6 / 6], [6 / 6], [3 / 6], [27.54],
  [650 m/s], [6 / 6], [6 / 6], [5 / 6], [26.59],
)
#caption[¹ Runs in which a second disk joined a lone disk in B at least once. The last column gives A’s mean energy at 2 µs in units of one disk’s energy at the cutoff speed.]

*In all 16 runs that reached one disk in B, another disk later joined it.* Eight of those runs ended with one disk again. Across the 24 runs, A’s energy never fell below 24.73 cutoff units. The test requires less than one.

#pagebreak()
= Why the energy test works

Let $m$ be the mass of a disk and $v_c$ the speed cutoff. Use $epsilon = m v_c^2/2$ as the unit of energy. Write $E$ for the total kinetic energy, $E_A$ for the energy in A and $N_B$ for the number of disks in B. Define
$ H = E / epsilon, quad x = E_A / epsilon, quad b = N_B, quad L = x + b. $

In every run, the gas holds more than two cutoff energies ($H>2$). The total energy is constant, but the energy in A can rise when a slow disk returns from B.

== A quantity that cannot increase

Suppose a disk crosses with energy $u epsilon$. A crossing changes both the energy in A and the number of disks in B. The gate rule determines the sign of their combined change.

#data((1.5fr, 1fr, 1fr, 1fr, 1.5fr),
  [*Direction*], [*Gate rule*], [*$Delta x$*], [*$Delta b$*], [*$Delta L$*],
  [A to B], [$u >= 1$], [$-u$], [$+1$], [$1-u <= 0$],
  [B to A], [$u < 1$], [$+u$], [$-1$], [$u-1 < 0$],
)

A return adds less than one unit to $x$ and subtracts exactly one from $b$. Collisions within a chamber and reflections leave both quantities unchanged. Thus $L$ is a Lyapunov function, a quantity that never increases. A disk crossing from A at exactly the cutoff leaves $L$ unchanged.

Why weight each disk in B by one? Suppose $x+c b$ must never increase. A crossing from A at the cutoff requires $c<=1$. A return arbitrarily close to the cutoff requires $c>=1$. Only $c=1$ works for every allowed crossing.

== When transfers must stop

#note[
  *Proposition.* If $H>2$, then $L<2$ holds exactly when $b=1$ and $x<1$. From then on, no disk can cross in either direction as long as the gate and cutoff stay fixed.
]

*Proof.* If B is empty, $L=H>2$. If B holds two or more disks, $L>=2$. For the remaining case $b=1$, $L=x+1$, so $L<2$ exactly when $x<1$. Each disk in A then has energy at most $x epsilon < epsilon$. The lone disk in B has energy $(H-x) epsilon > epsilon$. With no collision partner, it keeps its speed through every wall reflection. Neither side can send a disk across.

The strict inequality matters. At $x=1$, a single disk could carry all of A’s energy and meet the cutoff. If B holds several disks, a slow disk can return and raise A’s energy above the cutoff even when $x$ was initially below one.

== What remains possible

Since $L>=1$ and never increases, it converges. After $k$ transfers with energies $u_j epsilon$, its value $L_k$ satisfies
$ sum_(j=1)^k abs(u_j-1) = L_0 - L_k <= L_0-1. $
For any $delta>0$, at most $(L_0-1)/delta$ transfers can have $abs(u_j-1)>=delta$. Infinitely many transfers would therefore require their energies to approach the cutoff. This bound alone cannot rule out that possibility.

#pagebreak()
= What the simulations show

In two dimensions, $E_A=N_A k_B T_A$, where $T_A$ is A’s kinetic temperature and $k_B$ is Boltzmann’s constant. When B holds just one of the $N$ disks, we can test $x<1$ using either A’s temperature or B’s share of the energy.
$ T_A < (m v_c^2) / (2 (N-1) k_B) quad "or, equivalently," quad E_B / E > 1-1/H. $

For 320 disks starting at 300 K with a 340~m/s cutoff, the test requires A’s temperature to fall below about *0.87056 K*, or B’s share to exceed about *99.71072%*. At 200, 500 and 650~m/s, the corresponding temperatures are 0.301, 1.883 and 3.182 K, rounded to three decimal places.

#label[SEED 42  /  340 m/s  /  320 DISKS]
#image("trajectory.svg", width: 100%, alt: "Eight visits to one disk in B between 1 and 10 microseconds. A’s energy sometimes rises while L falls.")
#caption[Each step marks a transfer. When a disk returns to A, the blue curve rises and the purple curve falls. The upper graph shows eight intervals with one disk in B. Seven ended when a second disk arrived.]

At 10 µs the lone disk held 92.86% of the gas energy. A still held 24.68 cutoff units, so the test could not establish permanent isolation. In the long-run lab, select *Research columns* to export the verdict at each sample. The test uses unrounded data.

== Smaller systems reached permanent isolation

#data((1fr,1fr,1fr,1fr,1fr),
  [*Disks*], [*200 m/s*], [*340 m/s*], [*500 m/s*], [*650 m/s*],
  [8], [3 / 6], [3 / 6], [5 / 6], [5 / 6],
  [16], [1 / 6], [0 / 6], [0 / 6], [2 / 6],
)
#caption[Runs reaching $L<2$ by 20 µs. The box, starting temperature and seeds were the same as on page 1. Each run lasted ten times as long. Changing the disk count also changes density and total energy.]

All 48 smaller runs ended with one disk in B. Only 19 met the sufficient condition. None of those 19 had a later transfer. The other 29 outcomes remain unresolved.

Across the 72 main runs, all 16,981 transfers lowered $L$, even though 10,500 raised A’s energy. These counts exclude the four 10 µs extensions of seed 42.

#caption[#link("https://github.com/BarbaricInsectivore/AI-Maxwell-Demon-Simulation/tree/main/research/demon-limit")[Data, code and reproduction instructions] #h(1fr) © 2026 BarbaricInsectivore · #link("https://creativecommons.org/licenses/by/4.0/")[CC BY 4.0]]

#pagebreak()
= Is permanent isolation inevitable?

*No.* Place ten disks in each of sixteen horizontal rows per chamber. Keep the rows outside the opening and more than one diameter apart. Give every disk horizontal motion only. Head-on collisions exchange horizontal velocities and the walls reverse them. No disk can reach the opening, even with the usual starting counts and temperatures.

This leaves open whether a randomly prepared gas reaches isolation with probability one. We can prove more by replacing disk trajectories with random energy splits.

== A randomized model of gate attempts

Choose A or B with equal probability. Skip an empty side. Otherwise split its energy uniformly among all nonnegative allocations with the same sum. Pick a disk on that side uniformly and apply the gate rule with a clear exit. Repeat with independent draws.

*Claim.* For the initial populations and energies tested here, the process reaches $L<2$ almost surely (with probability one), yet the mean number of attempts is infinite.

*Energy splits.* For $n>=2$ disks sharing $y>0$ units, the probability that a chosen disk has at least $s$ units, for $0<=s<=y$, is $(1-s/y)^(n-1)$. Reserving $s$ for that disk leaves $y-s$ to divide. The set of possible splits is an $(n-1)$-dimensional simplex, so its volume scales by $(1-s/y)^(n-1)$.

*Why B eventually holds one disk.* Let B hold $y$ units and $b>=2$ disks. If $y<=1/2$, every disk has at most half a unit. Otherwise the probability that a chosen B disk has at most half a unit is
$ 1-(1-1/(2y))^(b-1) >= 1/(2H). $
Such a disk returns to A, lowering $L$ by at least half a unit. Including the chance of choosing B, the expected drop per attempt with $b>=2$ is at least $1/(8H)$. Since $L$ can drop by at most $L_0-1$ in total, the expected number of such attempts is at most $8H(L_0-1)$. Almost surely, only finitely many occur.

If B empties, A holds $H>2$ units. Repeated attempts then send a disk to B with probability one. B cannot empty a second time. That would restore $L=H$ despite a strict decrease on the last return. Hence $b=1$ eventually persists.

If $x>1$, repeated draws from A would almost surely send another disk across. Even with 319 disks in A and $x=10$, the chance per draw from A is positive ($0.9^318 approx 2.81 times 10^(-15)$). Entering $b=1$ at exactly $x=1$ has probability zero since the transferred energy has a continuous distribution. Thus eventually $x<1$ and $b=1$ almost surely.

== Why the mean waiting time is infinite

Since A starts with $H/2>1.05$, its first transfer can leave $0<x<0.05$. A sequence of small returns can then leave two disks in B and $0.1<x<0.2$. Each step allows an open interval of energies, so this sequence has positive probability. A chosen B disk now has uniform energy on $[0,H-x]$. A return can leave $b=1$ and $x=1+delta$ with density bounded away from zero for small $delta>0$.

B’s disk is then too fast to return. With $N-1$ disks in A and a one-half chance of choosing A, the mean wait for the next crossing is $2((1+delta)/delta)^(N-2)$ attempts. Integrating near zero gives an infinite mean even for this one wait. This result concerns only the randomized model.
