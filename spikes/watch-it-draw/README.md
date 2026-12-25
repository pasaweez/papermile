# Watch it draw

Question: can the page show how a Papermile picture is made, and still look like a sheet of paper?

Yes, on a computer. The page shows one sheet. Dust slowly fills it while the numbers go up and the route line grows. Phones are not tested.

![Eight moments of the film](storyboard.png)

Open `index.html` in a browser. It is one file and needs no server. The run, the numbers, and the route are made up.

## How it works

- `record.mjs` runs the simulation from `../physics-in-browser` once, in 24 parts, and saves all 75,465 contacts.
- Colour, numbers, and route read the same clock. It runs for 12 seconds, with a slow start and a slow end.
- While it moves, the page repaints a quarter of the sheet in each frame. The last frame is a full repaint.
- Every speck comes from a contact in the simulation, in the order of the run.

## Result

- An earlier version showed the box and five 3D sticks. The sticks hid the picture and looked like toys, so they are gone. A second version shook the sheet with each step. The owner wanted smooth growth, so the shake is gone too.
- Drawing one frame took 7 ms (median), 9 ms (95th percentile), and 22 ms at most in Chromium on an Apple M3, at 1056 x 1202 pixels. At 60 frames a second there are 16.7 ms for each. Repainting the whole sheet each time took about 34 ms.

- A real run file also works. The distance, pace, and heart rate on the card come from the file and grow with it. The time in motion counts only seconds faster than 0.7 m/s. On one run this gave the same pace as Strava, and the time was 3 seconds longer. The real run is not in this repo.

## Limits

- The recording is made ahead of time. The page does not run the physics.
- The simulation covers 30% of the run and scales the colour up.
- The sticks are 60% of the size in `physics-in-browser`. They rub less, so the colour is scaled up again by eye.

## Build

Install `../physics-in-browser`, make a WOFF2 file of [Caveat](https://github.com/google/fonts/tree/main/ofl/caveat) (its licence is in `OFL.txt`), then run `node record.mjs caveat.woff2`. Add a run file in JSON and an output path to use another run. Keep a real run in `scratch/`.
