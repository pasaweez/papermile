# Papermile

**[Try it](https://papermile.helix-code-labs.com)**

Papermile turns a run file into a picture on paper. Give it a FIT file, and dust slowly fills a sheet of paper while the distance, pace, heart rate, and route grow with it. At the end you keep the sheet as a PNG.

![A made-up run fills the sheet](spikes/watch-it-draw/storyboard.png)

The file stays on your device. There is no server and no account.

## How the picture is made

Five pastel sticks lie in a box, and the back wall of the box is the paper. The page simulates that box with [MuJoCo](https://mujoco.org). Your power and your average step rate shake it, and each speck is a place where a stick rubbed the paper. Longer sticks leave more colour.

- Heart rate and route do not shape the picture. They are only written on the card.
- The page simulates up to 30% of the run and scales the colour up.
- The amount of colour is evened out, so a walk is not an empty sheet and a marathon is not a solid block. A longer or harder run is still fuller.
- The map leaves out 200 metres around the start and the finish. You can turn it off.

## Get your run file

On Strava, open the run on the website and choose Export Original in the "…" menu. The app cannot export it. A `.fit` or `.fit.gz` file from another service should also work, but only files recorded on an Apple Watch and exported from Strava have been tested.

## Run it

You need Node.js and pnpm.

```sh
pnpm install
pnpm dev
```

`pnpm check` runs the types, the unit tests, the lint, and the format check. `pnpm test:e2e` opens the built site in Chromium; run `pnpm --filter @papermile/web exec playwright install chromium` once before it. `pnpm build` writes the site to `apps/web/dist`.

## Not done yet

- The page is tested in Chromium. A full run also worked in Playwright's WebKit. Only the version before React was tried on an iPhone.
- The date on the card uses the time zone of your device, not the one of the run.
- A file with several sports in it can show a wrong distance.
- A screen reader does not get the numbers on the card.
- There is one card shape. Tall, wide, and story shapes are planned.

## Folders

- `apps/web/` is the site. `src/engine/` makes the picture in plain TypeScript and web workers, and knows nothing about the page. `src/features/film/` is the React page. React does almost no work while the dust moves.
- `specs/` holds the [concept](specs/website/spec.md) and the [move to React](specs/react/spec.md).
- `spikes/` holds the experiments: [physics in the browser](spikes/physics-in-browser/README.md), [watch it draw](spikes/watch-it-draw/README.md), and [the old page against the new one](spikes/react-parity/README.md).

## Credits

The folders, the lint rules, and the libraries come from [react-nestjs-boilerplate](https://github.com/pasaweez/react-nestjs-boilerplate), without the parts a page with no server does not need.

The idea comes from [Rundom Art](https://www.instagram.com/reel/DhFULkRh6sT/), who runs with real pastels and paper in a box. The lettering is [Caveat](https://github.com/googlefonts/caveat), under the SIL Open Font License. The site ships the [licences](apps/web/public/licenses.txt) of the code it uses.

## License

[MIT](LICENSE)
