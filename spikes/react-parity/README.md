# The old page against the React page

**Question.** Does the picture or the speed change when the page moves from plain JavaScript to React and TypeScript?

**Result.** The pictures are the same, pixel for pixel. The moving dust costs the same. The first load is up to about 0.08 seconds later on a slowed phone profile.

## Pictures

25 of 25 are the same: 17 saved PNG files and 8 screenshots of the page. They cover six colour sets on white and black paper, the map turned off, a run with no power, a run with no GPS and no heart rate, a long run, and a phone and a desktop window.

## Speed

Phone-size window, processor slowed 4 times, 10 Mbps, files sent with gzip, median of 10 loads in Chromium on a Mac.

| | Old page | React page |
|---|---|---|
| First paint | 176 ms | 200 ms |
| Canvas draws the sheet | 155 ms | 227 ms |
| Dust starts | 420 ms | 498 ms |
| Work for one frame, 95th percentile | 0.5 ms | 0.5 ms |
| Longest frame | 1.1 ms | 24 ms, once in some runs |
| React commits while the dust moves | none | 0 or 1 |

The React page shows an empty sheet from HTML and CSS before any script runs, so the first paint is what a visitor sees. The build puts that HTML and CSS in `index.html`. Without this step the first paint waited for the script.

The slowed profile is not a phone. It missed a real problem once: Safari on an iPhone runs this page many times slower over `http://` than over `https://`. Test a phone over `https://`.

## Run it

It needs a build of the old page, which is commit `a5efd16`, and a build of the new one.

```sh
node spikes/react-parity/compare.mjs <old dist> <new dist> [pictures|pages|speed]
```

The runs are made up by `apps/web/src/engine/testing/fit-file.ts`. No real run is in this repo.
