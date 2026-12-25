# Website concept

Status: built in [`apps/web/`](../../apps/web/). The first moving sketch is in [`spikes/watch-it-draw`](../../spikes/watch-it-draw/).

## Idea

The page is one sheet of paper. Your run plays on it. Pastel dust slowly fills the sheet while the numbers go up and the route line grows, all at the same smooth pace. When the run ends, the sheet is your card.

There is no separate result page. The sheet you watched is the sheet you keep. The box and the sticks are not shown: a version with them looked worse.

## What the visitor sees

| Moment | On screen | Seconds |
|---|---|---|
| Arrive | A sample run plays by itself. One sentence, "choose a run file", and "try a sample run". | 0 |
| Start | An empty sheet. The numbers are at zero. A dot marks the start of the route. | 0.9 |
| Run | Dust, numbers, and route grow together, with a slow start and a slow end. | 12 |
| End | Nothing moves. The dot fades. | 1 |
| Keep | Save, change colours, or play it again. | |

"Skip" and "hold" are there from the start. Save appears when the picture is complete. With reduced motion on, the page shows the finished card.

## Look

- One material: paper. No cards, panels, or stock textures around it.
- Colour comes only from the pastel set. The page is a neutral grey-white, not cream.
- Buttons are pen lettering with a drawn line. Help text uses a plain font.
- The sheet never moves or shakes. Only the dust, the numbers, and the route change.
- Numbers use Caveat. It has one shape for each digit, so the page turns and stretches each digit a little.

## What we must not claim

- Heart rate and route do not shape the picture. They are only written on the card.
- The simulation uses the average step rate, because the tested files have no step rate over time.
- Power above 192 W or below 48 W does not change the shaking more. The amount of colour follows the power up to 200 W.
- At most 30% of the run is simulated, and less when it is longer than about 58 minutes.

## Missing data

| File | Shake | Text | Route |
|---|---|---|---|
| Outdoor FIT | Power and steps | All | Optional, on at first, start and end hidden. One tap takes it off the picture. When it is off, the dust and numbers still grow |
| No power (treadmill) | Steps, one fixed power level | All that exists | None |
| No heart rate | No change | Leave it out | No change |

## Open

- Strava exports files on its website, not in its app. A visitor on a phone may have no file, so the sample must be good enough alone.
- Physics speed, memory, and drawing speed on phones.
- Saving inside the LINE and Instagram browsers.
- 12 seconds is a guess. Test it with people.

## Sources

- [Mandara](https://www.yaohiko.co.jp/mandara/): prints of the food build a castle on bare paper.
- [Aoyagi](https://www.aoyagiuirou.co.jp): small paintings on real paper grain, good on a phone.
- [Tim Knowles, Tree Drawings](https://cabinetmagazine.org/issues/28/knowles.php): the wind moves the pens. Here the runner is the wind.
- [Buell and Norton, 2011](https://doi.org/10.1287/mnsc.1110.1376): showing work before a poor result scored worse than an instant result. So the film is short and can be skipped.
- [Nielsen Norman Group](https://www.nngroup.com/articles/animation-duration/): the more often people see an animation, the shorter it should be.
