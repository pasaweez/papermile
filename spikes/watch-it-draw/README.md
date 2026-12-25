# Watch it draw

Question: can the page show how a Jostle picture is made, and still look like a sheet of paper?

Yes, on a computer. The page shows one sheet. With each step the sheet dips, dust lands, the numbers go up, and the route line grows. Phones are not tested.

![Eight moments of the film](storyboard.png)

Open `index.html` in a browser. It is one file and needs no server. The run, the numbers, and the route are made up.

## How it works

- `record.mjs` runs the simulation from `../physics-in-browser` once, in 24 parts, and saves all 75,465 contacts.
- The film has 24 beats, one for each part. A beat lasts as long as one average step of the run, 0.49 seconds here.
- Colour, numbers, and route read the same clock. Most of the change in a beat comes right after the foot lands.
- Every speck comes from a contact in the simulation, in the order of the run.

## Result

- An earlier version showed the box and five 3D sticks. The sticks hid the picture and looked like toys, so they are gone.
- Drawing one frame took 34 ms (median) and 42 ms at most in Chromium on an Apple M3, at 752 x 856 pixels. New colour comes 24 times a second, which leaves 42 ms. That is tight, so a slower device will drop frames.

## Limits

- One beat on screen stands for about 229 real steps. The rhythm is the average step rate, not the real steps.
- The recording is made ahead of time. The page does not run the physics.
- The simulation covers 30% of the run and scales the colour up.
- The sticks are 60% of the size in `physics-in-browser`. They rub less, so the colour is scaled up again by eye.

## Build

Install `../physics-in-browser`, make a WOFF2 file of [Caveat](https://github.com/google/fonts/tree/main/ofl/caveat) (its licence is in `OFL.txt`), then run `node record.mjs caveat.woff2`.
