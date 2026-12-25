# Papermile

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
cd web
pnpm install
pnpm dev
```

`pnpm test` checks the file reader. `pnpm build` writes the site to `web/dist`.

## Not done yet

- The first version stuttered on a phone. The new one does far less work for each frame, but it is not confirmed on a phone yet.
- There is one card shape. Tall, wide, and story shapes are planned.

## Folders

- `web/` is the site.
- `specs/website/` is the concept.
- `spikes/` holds the experiments: [physics in the browser](spikes/physics-in-browser/README.md) and [watch it draw](spikes/watch-it-draw/README.md).

## Credits

The idea comes from [Rundom Art](https://www.instagram.com/reel/DhFULkRh6sT/), who runs with real pastels and paper in a box. The lettering is [Caveat](https://github.com/googlefonts/caveat), under the SIL Open Font License.

## License

[MIT](LICENSE)
