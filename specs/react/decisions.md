# Decisions while building

The plan is in [spec.md](spec.md). This file says what was decided on the way, and why. Newest last.

| # | Decision | Why |
|---|---|---|
| 1 | The engine is rewritten for reading in the same commit as the types, not in small steps. | The comparison with the old build checks every pixel, so small steps add work and no safety. |
| 2 | The hash of the grains is not kept in CI. | A browser test saves the picture twice and compares it with itself. A fixed hash can differ between processors. |
| 3 | The engine sends codes for a bad file, and the page has the words. | A second language needs only the page. |
| 4 | The comparison tool lives in `spikes/react-parity/`. | It needs a build of the old page, so it is not part of the checks. |
| 5 | The build renders the page to HTML and puts the CSS in `index.html`. | React made the first paint wait for its script. Now the first sheet needs one file. First paint is 208 ms, against 176 ms for the old page. The limit was 225. |
| 6 | The sample file loads early, at low priority. | The dust starts at 501 ms, against 420 ms. The limit was 550. |
| 7 | No Lingui, TanStack Query, Router, or `cn` from the boilerplate. | There is one page, one language, and no server. Together they add about 42 KB. Lingui comes with a Thai page. |
| 8 | The engine that starts with the file dialog also runs the first file. | A reviewer saw that it was thrown away and started again. The old page did not do that. |
| 9 | A file over 50 MB, or a gzip that unpacks to more, is refused. | A small gzip can unpack to gigabytes. A 10 hour run is about 2 MB. |
| 10 | The map stays on at first. The first concept said off. | The route is part of the picture the owner chose. The page says that 200 m at each end is left out, and one tap removes the map. |
| 11 | Four small limits stay for now and are in the README. | The date uses the time zone of the device, a multisport file can give a wrong distance, a screen reader does not get the numbers, and Safari on a Mac is not tested. |
| 12 | Only the MuJoCo worker may use `unsafe-eval` in the content policy. The page may not. | MuJoCo builds functions from text. A worker gets the policy of its own file, so the rest can stay strict. |
| 13 | Number 6 is undone: the page does not ask for the sample early. | WebKit does not use a preload for `fetch`, so it downloaded the 218 KB sample twice. All nine forms of the tag gave two downloads. In Chromium the dust starts at 498 ms without it and 493 ms with it. |
