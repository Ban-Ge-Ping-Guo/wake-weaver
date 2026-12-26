# Wake Weaver

After downloading and extracting the repository, open the [new workspace](studio/index.html) in your browser. Open the bus conflict example and check whether a merged schedule is possible. The [original interface](index.html) and [architecture diagram](studio/architecture.html) also open locally.

[中文指南](README.zh-CN.md)

![wake-weaver in the browser](docs/preview.jpg)

Plan wake-ups for short sensor or housekeeping jobs on a single processor. Compare a naive release-order policy with an exact search for fewer wake-ups. Input stays in your browser.

## Try it

Open `index.html` locally. The Chinese UI starts with [seven sensor tasks](examples/sensor.csv). A one-millisecond wake latency yields three batches instead of seven, saving four milliseconds of startup overhead in the model. Toggle **逐次** and **合并**. Try **总线冲突** to see why overlapping windows can still be infeasible.

Paste or import UTF-8 CSV, set latency and click **计算最少唤醒次数**. **保存输入** saves the job list, while **导出时序** exports a trace for both policies. Keep the latency from the trace with the inputs. When no feasible plan exists only the baseline is exported.

```csv
task,release,deadline,duration,fixed
ADC,10,20,3,0
Radio,18,22,4,1
```

Use 1–8 distinct names of at most 32 characters. Formula-like prefixes are rejected. All times are integer milliseconds from 0 to 1,000,000. Release is earliest start and deadline is latest completion. A fixed job starts exactly at release. Duration may be zero for a pure trigger. Single-line quoted CSV fields and a UTF-8 BOM are supported. Import limit is 100,000 bytes.

## Algorithm and verification

- `csv.js` handles the table format. `core.js` subtracts wake latency and preceding work from each execution window to form a feasible interval for the start of each uninterrupted batch. Each batch permutation is considered. For a given completed subset and wake count, retaining the earliest finish suffices because waiting in sleep is allowed. The result minimizes wakes first, finish time second.
- `app.js` shows permitted windows, actual work, wake times and violations. A diamond marks a fixed job. Minimum sleep excludes the time before the first wake and after the last batch. Bar widths have a minimum pixel size, so use the table or exported CSV for exact times.
- Run `node --test` with Node 20+. An independent small integer-time oracle enumerates orders, cuts and possible starts. Other tests cover fixed jobs, startup latency, zero duration, invalid CSV and [infeasible serial work](examples/conflict.csv).

## Boundaries and next steps

One serial resource, no preemption, no awake idle gaps inside a batch. A new batch pays its latency even for a zero sleep gap. Baseline follows release order and starts each wake as early as needed, even when a job will miss. Check violations before comparing policies. This is an offline design aid, with no claims of board-level energy savings or hard real-time guarantees.

Useful extensions include measured startup costs by sleep state, periodic job expansion, optional idle energy and separate bus/CPU resources.
