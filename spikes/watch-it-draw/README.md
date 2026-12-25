# Watch it draw

Question: can the page show how a Jostle picture is made without faking it?

Yes, on a computer. The back wall of the box is the paper, so you look straight in and see colour land on the same sheet that becomes the card. Phones are not tested.

![Ten moments of the film](storyboard.png)

Open `index.html` in a browser. It is one file and needs no server. The run is made up.

## How it works

- `record.mjs` runs the simulation from `../physics-in-browser` once. It saves the position of the sticks at 193 moments and all 75,470 contacts.
- The first 2 seconds play at true speed. Then 5 seconds cover the rest of the simulated run, at up to about 200 times true speed. In the last second the shaking stops and the sticks fall.
- Every stick position comes from the simulation. Every mark is a contact that happened before that moment.
- The page draws 12 stick positions a second. The card moves at screen speed.

## Result

- Drawing one position took 24 ms (median) and 38 ms at most in Chromium on an Apple M3, at 1120 x 1206 pixels. At 12 positions a second there are 83 ms for each.
- Two seconds at true speed leave almost no colour. The film needs the time-lapse.

## Limits

- The recording is made ahead of time. The page does not run the physics.
- The simulation covers 30% of the run and scales the colour up.
- The sticks are 60% of the size in `physics-in-browser`, because the full size looked too big in this box. They rub less, so the colour is scaled up again by eye.
- The box opening, the falling sticks after it opens, and the writing are plain animation.
- Nobody has compared 12 and 24 positions a second yet. The page has a switch for it.

## Build

Install `../physics-in-browser`, make a WOFF2 file of [Caveat](https://github.com/google/fonts/tree/main/ofl/caveat) (its licence is in `OFL.txt`), then run `node record.mjs caveat.woff2`.
