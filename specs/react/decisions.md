# Decisions while building

The plan is in [spec.md](spec.md). This file says what was decided on the way, and why. Newest last.

| # | Decision | Why |
|---|---|---|
| 1 | The engine is rewritten for reading in the same commit as the types, not in small steps. | The comparison with the old build checks every pixel, so small steps add work and no safety. |
| 2 | The hash of the grains is not kept in CI. | A browser test saves the picture twice and compares it with itself. A fixed hash can differ between processors. |
| 3 | The engine sends codes for a bad file, and the page has the words. | A second language needs only the page. |
| 4 | The comparison tool lives in `spikes/react-parity/`. | It needs a build of the old page, so it is not part of the checks. |
