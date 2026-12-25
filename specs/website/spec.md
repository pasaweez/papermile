# Website concept

Status: proposal. The site is not built. A moving sketch is in [`spikes/watch-it-draw`](../../spikes/watch-it-draw/).

## Idea

The page is one sheet of paper. Your run plays on it, step by step. With each step the sheet dips, pastel dust lands, the numbers go up, and the route line grows. When the run ends, the sheet is your card.

There is no separate result page. The sheet you watched is the sheet you keep. The box and the sticks are not shown: a version with them looked worse.

## What the visitor sees

| Moment | On screen | Seconds |
|---|---|---|
| Arrive | A sample run plays by itself. One sentence, "choose a run file", and "try a sample run". | 0 |
| Start | An empty sheet. The numbers are at zero. A dot marks the start of the route. | 0.9 |
| Run | 24 beats at the average step rate of the run. Dust, numbers, and route grow together. | about 12 |
| End | The sheet lies still. The dot fades. | 1.2 |
| Keep | Save, change colours, or play it again. | |

"Skip" and "hold" are there from the start. Save appears when the picture is complete. With reduced motion on, the page shows the finished card.

## Look

- One material: paper. No cards, panels, or stock textures around it.
- Colour comes only from the pastel set. The page is a neutral grey-white, not cream.
- Buttons are pen lettering with a drawn line. Help text uses a plain font.
- Only the sheet moves, about 1 mm. The paper grain never moves on the sheet.
- Numbers use Caveat. It has one shape for each digit, so the page turns and stretches each digit a little.

## What we must not claim

- Heart rate and route do not shape the picture. They are only written on the card.
- One beat on screen is not one real step. The shake uses the average step rate, because the tested files have no step rate over time.
- Power above 192 W or below 48 W changes nothing more.
- 30% of the run is simulated.

## Missing data

| File | Shake | Text | Route |
|---|---|---|---|
| Outdoor FIT | Power and steps | All | Optional, off at first, start and end hidden. When it is off, the dust and numbers still grow |
| No power (treadmill) | Steps, one fixed power level | All that exists | None |
| No heart rate | No change | Leave it out | No change |

## Open

- Strava exports files on its website, not in its app. A visitor on a phone may have no file, so the sample must be good enough alone.
- Physics speed, memory, and drawing speed on phones.
- Saving inside the LINE and Instagram browsers.
- 24 beats and 12 seconds are guesses. Test them with people.

## Sources

- [Mandara](https://www.yaohiko.co.jp/mandara/): prints of the food build a castle on bare paper.
- [Aoyagi](https://www.aoyagiuirou.co.jp): small paintings on real paper grain, good on a phone.
- [Tim Knowles, Tree Drawings](https://cabinetmagazine.org/issues/28/knowles.php): the wind moves the pens. Here the runner is the wind.
- [Buell and Norton, 2011](https://doi.org/10.1287/mnsc.1110.1376): showing work before a poor result scored worse than an instant result. So the film is short and can be skipped.
- [Nielsen Norman Group](https://www.nngroup.com/articles/animation-duration/): the more often people see an animation, the shorter it should be.
