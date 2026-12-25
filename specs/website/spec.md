# Website concept

Status: proposal. The site is not built. A moving sketch is in [`spikes/watch-it-draw`](../../spikes/watch-it-draw/).

## Idea

The page is a paper box with five pastels in it. You look in, your run shakes it, and the back wall fills with colour. Then the box unfolds and its back wall is your card.

There is no separate result page. The sheet you watched is the sheet you keep.

## What the visitor sees

| Moment | On screen | Seconds | What it is |
|---|---|---|---|
| Arrive | A sample run shakes the box by itself. One sentence, "choose a run file", and "try a sample run". | 0 | Recording of a made-up run |
| Rest | Five sticks lie in the box. The visitor picks a pastel set. | 1 | Staged |
| True speed | The sticks bounce at the average step rate of the run. A little dust lands. | 2 | Simulation |
| Time-lapse | The rest of the run. The sheet fills. "minute 23" below. | 5 | Simulation, sped up |
| Stillness | The shaking stops. The sticks fall and lie still. | 1.7 | Simulation |
| Box opens | The walls fold flat and become the card border. | 1.3 | Animation |
| Writing | Distance, pace, heart rate, and date. The route, if it is on. | 2.5 | Real numbers, animated |
| Keep | Save, change colours, or shake it again. | | |

"Skip" and "hold" are there from the start. Save appears when the picture is complete. The next visits skip the slow parts. With reduced motion on, the page shows the finished card and six still steps.

## Look

- One material: paper. No cards, panels, or stock textures around it.
- Colour comes only from the pastel set. The page is a neutral grey-white, not cream.
- Buttons are pen lettering with a drawn line. Help text uses a plain font.
- The pencil lines of the box wobble during the shake and then stop. The paper grain never moves.
- Numbers use Caveat. It has one shape for each digit, so the page turns and stretches each digit a little.

## What we must not claim

- Heart rate and route do not shape the picture. They are only written on the card.
- The shake uses the average step rate, because the tested files have no step rate over time.
- Power above 192 W or below 48 W changes nothing more.
- 30% of the run is simulated.

## Missing data

| File | Shake | Text | Route |
|---|---|---|---|
| Outdoor FIT | Power and steps | All | Optional, off at first, start and end hidden |
| No power (treadmill) | Steps, one fixed power level | All that exists | None |
| No heart rate | No change | Leave it out | No change |

## Open

- Strava exports files on its website, not in its app. A visitor on a phone may have no file, so the sample must be good enough alone.
- Physics speed, memory, and drawing speed on phones.
- Saving inside the LINE and Instagram browsers.
- 12 positions a second and the 8 second shake are guesses. Test them with people.

## Sources

- [Mandara](https://www.yaohiko.co.jp/mandara/): prints of the food build a castle on bare paper.
- [Aoyagi](https://www.aoyagiuirou.co.jp): small paintings on real paper grain, good on a phone.
- [Tim Knowles, Tree Drawings](https://cabinetmagazine.org/issues/28/knowles.php): the wind moves the pens. Here the runner is the wind.
- [Buell and Norton, 2011](https://doi.org/10.1287/mnsc.1110.1376): showing work before a poor result scored worse than an instant result. So the shake is short and can be skipped.
- [Nielsen Norman Group](https://www.nngroup.com/articles/animation-duration/): the more often people see an animation, the shorter it should be.
