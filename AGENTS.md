# Papermile

A static web page that turns a run file into a picture on paper. No backend. The tree, the tools, and the checks come from [react-nestjs-boilerplate](https://github.com/pasaweez/react-nestjs-boilerplate).

## Commands

- Node 24 (`.nvmrc`), pnpm 11 (`packageManager`). Install: `pnpm install`
- `pnpm dev`, `pnpm build`
- `pnpm check` must exit with 0 before you say you are done. It runs types, unit tests, lint, and format check. Fix the format: `pnpm format`
- The page or the engine changed: also run `pnpm test:e2e`. Once: `pnpm --filter @papermile/web exec playwright install chromium`

## Rules

- `apps/web/src/engine/` owns the pixels, the workers, and the time. It never imports the page. Oxlint checks it.
- The engine sends codes. The page has the words.
- The order of the random calls in `paint.worker.ts` and `sim.ts` decides every grain. A change there changes every picture.
- A run file holds a route and a heart rate. Never commit one. Tests build their files with `engine/testing/fit-file.ts`.
- Test the speed on a phone over HTTPS. Safari is many times slower on an `http://` address.
