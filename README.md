# Papermile

Give it the file of your run, and pastel dust fills a sheet of paper while your distance, pace, heart rate, and route grow with it.

Papermile is a free web page. It needs no account, and your file never leaves your device.

**[Open Papermile](https://papermile.helix-code-labs.com)**

<p align="center">
  <a href="https://papermile.helix-code-labs.com"><img src="docs/showcase/phone.gif" width="300" alt="On a phone: choose a run file, watch blue dust fill the empty sheet while the numbers count up and the route line grows, then change the dust to sunset colors and the paper to black."></a>
</p>

This clip shows it on a phone, with a made-up run. It leaves out the wait while the page works out the dust.

## What you can do

- **Watch your run become a picture.** Choose a FIT file, or drop it on the page. The film takes about 13 seconds. You can hold it, skip it, or play it again.
- **Change the look.** Pick one of six color sets, and white or black paper. The picture changes at once.
- **Keep the sheet.** On a phone it opens the share menu. On a computer it saves a PNG of 1560 × 1820 pixels.
- **Take the route off.** Press "map", and the line is gone from the sheet and from the PNG.

This is a finished sheet on a computer.

<a href="https://papermile.helix-code-labs.com">
  <img src="docs/showcase/papermile.png" alt="Papermile with a finished sheet. Blue dust covers the paper, thick at the bottom and thin near the top. Below it are 7.20 km, 5:33 /km, 148 bpm, the date, and a small line of the route. Under the sheet are the buttons, six color sets, two papers, and the map switch.">
</a>

## Get your run file

Open the run on [strava.com](https://www.strava.com) in a browser and choose Export Original in the "…" menu. The Strava app cannot export it.

Papermile reads `.fit` and `.fit.gz`. It does not read GPX or TCX, because they have no step count. I have tested real files only from an Apple Watch, exported from Strava.

## Is it safe to give it my run?

- The server only sends the page. The page reads your file in your browser and saves nothing.
- The map leaves out every part of the route within 200 meters of the start or the finish. The rest of the line keeps its real shape, so someone who knows the area may still recognize it.
- The PNG has no location data in it.

## How the dust is made

The page simulates a small box with five pastel sticks in it. One wall of the box is the paper. Your power and your average step rate shake the box, and a speck appears where a stick rubs the paper. The physics engine is [MuJoCo](https://mujoco.org), and it runs in your browser.

- Heart rate and route do not change the dust. They are only written on the sheet.
- The page simulates at most 30% of the run and makes the color stronger to match.
- It also evens out the color, so a walk is not an empty sheet and a marathon is not a solid block. A longer or harder run is still fuller.
- A file with no power in it gets the same middle power for the whole run.

## Known problems

- The date on the sheet uses the time zone of your device. A run from a trip can show the day before or after.
- A file with more than one activity in it, such as a triathlon, shows the wrong distance and pace. Export the run alone.
- A screen reader does not get the numbers on the sheet.

## Run it

You need Node.js 24 or newer and pnpm.

```sh
pnpm install
pnpm dev
```

Then open http://localhost:5173.

| Command         | What it does                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------- |
| `pnpm check`    | Types, unit tests, lint, and format                                                                                 |
| `pnpm test:e2e` | Browser tests on the built site. Run `pnpm --filter @papermile/web exec playwright install chromium` once before it |
| `pnpm build`    | Builds the site into `apps/web/dist`                                                                                |

## Files

| Path                          | What                                                                                                                                                                                                            |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/features/film/` | The page, in React and Tailwind                                                                                                                                                                                 |
| `apps/web/src/engine/`        | The film, in TypeScript, web workers, and WebGL. It does not use React                                                                                                                                          |
| `docs/showcase/record.mjs`    | Makes the picture and the clip on this page                                                                                                                                                                     |
| `specs/website/spec.md`       | The concept: what the visitor sees, and why                                                                                                                                                                     |
| `specs/react/`                | The plan for the move to React, and the decisions on the way                                                                                                                                                    |
| `spikes/`                     | Experiments: [physics in the browser](spikes/physics-in-browser/README.md), [the first moving sketch](spikes/watch-it-draw/README.md), and [the old page against the React page](spikes/react-parity/README.md) |

The folders, lint rules, and libraries come from [react-nestjs-boilerplate](https://github.com/pasaweez/react-nestjs-boilerplate).

## License

[MIT](LICENSE). The idea comes from [Rundom Art](https://www.instagram.com/reel/DhFULkRh6sT/), who runs with real pastels and paper in a box. The lettering is [Caveat](https://github.com/googlefonts/caveat), under the [SIL Open Font License](apps/web/src/fonts/OFL.txt). The licenses of the code in the site are in [licenses.txt](apps/web/public/licenses.txt).
