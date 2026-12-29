# Maxwell’s Demon

**[Open the simulation](https://barbaricinsectivore.github.io/AI-Maxwell-Demon-Simulation/)** · [Open the long-run version](https://barbaricinsectivore.github.io/AI-Maxwell-Demon-Simulation/lite.html) · [Read the four-page paper (PDF)](research/demon-limit/limit.pdf)

Both versions run in your browser.

Can a gate make one side of a box hotter than the other? In this simulation, 320 disks bounce around two chambers. Maxwell’s demon is the rule that lets fast disks cross into chamber B and slow disks cross back into A.

## Try your first experiment

1. **Watch the temperatures.** The simulation opens in **Demon** mode. Press **Play** if it’s paused. Chamber B gets hotter while A cools.
2. **Select Closed.** The disks keep bouncing, but none can cross. The two lines on the temperature graph flatten out.
3. **Select Open.** Disks can now cross in either direction. Watch the temperature gap shrink as the gas mixes.

[![The simulation with chamber A on the left, chamber B on the right and the gate controls beside them](docs/simulation.png)](https://barbaricinsectivore.github.io/AI-Maxwell-Demon-Simulation/)

- **Start over** by selecting **Demon** and pressing **R** or the circular arrow. Both chambers start at 300 K.
- **Follow one disk** by selecting **0.1×** and clicking a disk. A gold ring follows it through collisions.
- **Explore the physics** by selecting **How it works** or any item under **Thermodynamic checks**.
- **Save your results** with **Export data**. You can open the CSV file in a spreadsheet.

## Long runs

[Open Long runs](https://barbaricinsectivore.github.io/AI-Maxwell-Demon-Simulation/lite.html) to track temperatures and particle counts over more simulated time.

1. Leave **Gate** on **Demon**, **Speed threshold** at **340 m/s** and **Seed on reset** at **42**.
2. Enter **100** in **Stop at** to run for 100 nanoseconds. Select **Max**, then **Reset**.
3. Watch the **Particle count** graph. How many disks are left in B when the run stops?

<details>
<summary>See the example graphs and save long-run data</summary>

![Temperature and particle count after 100 nanoseconds with Log scale enabled](docs/long-run.png)

Turn on **Log scale** to see both temperatures when they’re far apart. Select **Export CSV** to save the readings. The five columns are time in picoseconds (`time_ps`), temperatures in kelvin (`temp_a_K`, `temp_b_K`) and disk counts (`n_a`, `n_b`).

Select **Research columns** before exporting to include [gate settings, energy and the isolation test](docs/physics.md#long-runs). The browser spaces readings farther apart as the run gets longer. To keep a fixed interval, see [Run locally](#run-locally).

</details>

## Will one disk stay alone in chamber B?

In one 10-microsecond experiment, B held a single disk eight times. Seven times, another disk joined it. The experiment ended during the eighth stretch.

A lone fast disk will stay alone if all the disks in A together have too little energy to send even one disk through the gate. This assumes the gate stays in **Demon** mode at the same speed threshold.

The long-run page checks for this guarantee. None of the 24 trials with 320 disks met that condition within two microseconds.

[Read the four-page paper (PDF)](research/demon-limit/limit.pdf) · [Explore all 72 trials](research/demon-limit/README.md) · [Read the physics guide](docs/physics.md)

## Run locally

<details>
<summary>Download the project, run it offline or record an unattended experiment</summary>

[Download the project as a ZIP file](https://github.com/BarbaricInsectivore/AI-Maxwell-Demon-Simulation/archive/refs/heads/main.zip) and extract it. Open a terminal in the extracted folder that contains `index.html`. Choose the option you need.

### Run with Python 3

On Windows, run `py -3 -m http.server 8000 --bind 127.0.0.1`. On macOS or Linux, run the following command.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Keep the terminal open and visit [the local simulation](http://127.0.0.1:8000/) or [local long runs](http://127.0.0.1:8000/lite.html). Press **Ctrl+C** in the terminal to stop the server.

### Make offline copies with Node.js 22 or newer

Run `node scripts/build.js`. Open the `dist` folder and double-click `maxwell-demon.html` or `maxwell-long-run.html`. Keep the files together so you can switch between them.

### Record an unattended run with Node.js 22 or newer

```sh
node scripts/long-run.js --ns 1000 --sample-ps 100 --threshold 340 --seed 42 --mode demon > run.csv
```

This saves one microsecond of simulated time to `run.csv`, with a reading every 100 picoseconds. Add `--research` before `> run.csv` for the extra columns.

</details>

## Validation

<details>
<summary>See reference results and run the tests</summary>

The [reference experiments](src/checks.js) use repeatable starting conditions. The lab shows your current run separately.

| Check | Reference result |
| --- | --- |
| Ideal gas law | Maximum pressure error of 0.811% for point particles |
| Energy conservation | Maximum relative energy drift of 1.16 × 10⁻¹⁵ |
| Entropy after sorting | Mean change of −25.43 k<sub>B</sub> for the gas and +132.20 ± 1.98 k<sub>B</sub> including the assumed memory reset cost |
| Mixing | Mean temperature difference of 220.8 K after sorting and mean absolute gap of 25.0 K after mixing |

The ± value is one standard error across 24 starting conditions. See the [physics guide](docs/physics.md) for assumptions and limitations.

The npm commands require Node.js 22 or newer. Run them from the extracted project folder.

| Command | What it checks |
| --- | --- |
| `npm test` | Simulation behavior and reference experiments |
| `npm run verify` | Pressure, energy and entropy results |
| `npm run test:browser` | Both offline versions in Firefox (requires `firefox` on your path) |
| `python3 research/demon-limit/analyze.py --check` | Saved research data and summary (requires Python 3) |

</details>

## How I worked with Codex

I proposed the conjecture about long-term isolation, wrote the prompts, directed the experiments and reviewed the results. OpenAI Codex implemented the [simulation and interface](src/), [analysis](research/demon-limit/) and [tests](test/).

## License and attribution

© 2026 BarbaricInsectivore. Code, including the research scripts, is distributed under the [MIT License](LICENSE). The paper, research data, figures, screenshots and documentation are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The bundled [Inter font](https://github.com/rsms/inter) has its own [SIL Open Font License](assets/Inter-OFL.txt).

When sharing the research, credit [BarbaricInsectivore, *Maxwell’s Demon* (2026)](https://github.com/BarbaricInsectivore/AI-Maxwell-Demon-Simulation), link to [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) and indicate any changes.
