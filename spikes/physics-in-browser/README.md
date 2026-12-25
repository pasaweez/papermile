# Can the physics run in a browser?

Yes. A 45 minute run takes 2.5 to 2.9 seconds on an Apple M3, and the result matches the Python version. No phone has been tested yet.

![The picture the browser drew](result.png)

## What it does

[MuJoCo](https://github.com/google-deepmind/mujoco/tree/main/wasm) moves five sticks in a 98 x 70 x 34 mm box. Where a stick rubs the paper, it leaves colour: contact force times slide distance. Long sticks leave more colour, and gravity makes one side dense.

The run in `run.json` is made up. The page simulates 30% of it, in 24 pieces spread over the run, and scales the colour up.

## Speed

Measured on an Apple M3 on 2026-12-25. Each row is one run, but the last row is two runs.

| Browser | Threads | Shake | Paint | Total |
|---|---|---|---|---|
| Safari 27.2 | 4 | 2.2 s | 0.7 s | 2.9 s |
| Safari 27.2 | 1 | 5.6 s | 0.6 s | 6.2 s |
| Chromium 158, front window | 4 | 1.7 s | 0.8 s | 2.5 s |
| Chromium 158, automated background tab | 4 | 11.8 to 16.1 s | 0.8 to 0.9 s | 12.6 to 17.0 s |

The background tab is slow because its workers run about 6 times slower. A plain JavaScript loop slows down by the same amount, and so does Node when macOS holds it on the efficiency cores. A person who switches tabs during the shake may have to wait longer.

The engine is a 6.1 MB file, 1.8 MB with gzip.

## Same result as Python

Three seeds each, from `node-check.mjs` and `reference.py`:

| | Browser code | Python |
|---|---|---|
| Total wear | 19.6 to 20.1 | 19.4 to 20.5 |
| Share from the longest stick | 32 to 34% | 33 to 34% |
| Share in the bottom seventh | 38 to 39% | 36 to 37% |

The first try gave 35% less wear. It read the speed of a stick after the step, when the impact had already slowed it down. The force belongs to the state before the step, so the speed must come from there too.

## Limits

- The foot strike strength and the amount of colour were tuned by eye.
- The page does not read run files yet.
- Phones may be much slower. That is the next test.

## Run it

```sh
pnpm install
pnpm dev
```

To compare with Python:

```sh
node node-check.mjs 1
uv run --no-project --with numpy --with mujoco==4.2.0 python reference.py 1
```
