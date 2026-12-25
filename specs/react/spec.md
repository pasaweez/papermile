# Move the site to React and TypeScript

Status: accepted by the owner on 2026-12-25.

## Goal

Show two things to a reader of this repo:

1. React can run heavy real-time work (Web Workers, WebGL, WASM) without stutter.
2. [react-nestjs-boilerplate](https://github.com/pasaweez/react-nestjs-boilerplate) (v0.3.0, `ac6a058`) works for a real product.

The picture, the look, and the smoothness stay the same. The first load may get a little slower, inside the limits below.

## What comes from the boilerplate

Sizes are gzip, measured with Vite on a small page. React alone is 65.4 KB.

| Part | Choice | Reason |
|---|---|---|
| React 19, strict TypeScript, Vite | Take | The point of the move. Vite stays at 8.4.6. |
| `apps/web`, pnpm workspace, `@/` alias, tests beside files | Take, as showcase | The same tree as the boilerplate. |
| Tailwind 4 | Take, as showcase | No JavaScript is added. |
| `components/ui/button.tsx` with cva | Adapt | Two looks: pen and swatch. +0.4 KB. |
| Vitest, Playwright, axe | Take | Workers and WebGL need a real browser. |
| oxlint, prettier, `pnpm check`, CI | Adapt | One gate. No Docker or API jobs. |
| `AGENTS.md`, `CLAUDE.md` | Adapt, short | An agent builds this. |
| Lingui | Later | +3.6 KB. It gets a job when the page has Thai, and Thai needs a second hand font. |
| TanStack Router | Leave out | One page. +25.0 KB. |
| TanStack Query | Leave out | No server. +9.5 KB. |
| cn, radix-ui | Leave out | No class conflicts, menus, or dialogs. cn adds about 10 KB. |
| turbo | Leave out | One package, so nothing to order or cache. |
| nginx image | In the deploy pull request | It needs gzip and a content policy. MuJoCo uses `new Function`, so test the policy with a real run. |

Send back to the boilerplate, as its own pull requests: `rules-of-hooks` is not on, `exhaustive-deps` only warns, and `nginx.conf` has no gzip.

## The border

React owns the choices and the words. One plain object, `Film`, owns the pixels and the time. The clock never enters React state.

```
apps/web/src/
  main.tsx  app.tsx  index.css  fonts/  components/ui/button.tsx
  features/film/   use-film.ts  sheet.tsx  film-controls.tsx  look-picker.tsx  notice.tsx  use-file-drop.ts
  engine/          no React here, and a lint rule checks it
    film.ts  types.ts  constants.ts  palette.ts  card.ts  dust.ts  sample.ts
    fit.ts  shake.ts  sim.ts  paint.worker.ts  shake.worker.ts  testing/fit-file.ts
```

```ts
export interface Film {
  attach(stage: HTMLCanvasElement, dust: HTMLCanvasElement): () => void;
  setLook(look: Look): void;
  warm(): void; // starts the engine download
  open(file: File): void; // never throws; a problem becomes a notice
  replay(): void;
  toggleHold(): void;
  skip(): void;
  keep(): Promise<void>;
  subscribe(listener: () => void): () => void;
  getSnapshot(): FilmState; // the same object until a field changes
}
type FilmState = Readonly<{
  source: 'none' | 'sample' | 'file';
  phase: 'playing' | 'held' | 'done';
  hasRoute: boolean;
  canKeep: boolean; // false while the WebGL context is lost
  notice: Notice | null; // a code, not a text
}>;
```

- `useFilm(look)` is the one hook: `useState(createFilm)`, `useSyncExternalStore`, one layout effect for the look, then one for `attach`.
- StrictMode attaches twice to the same canvases. `createFilm` has no side effects, and detach never calls `loseContext()`.
- Detach stops the frame loop, listeners, timer, sample fetch, and both kinds of worker. Late promises are dropped.
- Second file during a run: the first film plays until the new file is read. A bad file changes only the notice.
- `navigator.share` runs with no `await` before it when the picture is ready.

Small fixes, each in its own commit after the pixel check: the error of a bad file stays on screen; a late part cannot enter the next run; a colour change drops a save that is running; the paint worker reports a failure; no save while the context is lost; a plain sheet when WebGL is off. All six come from reading the code. None was reproduced.

## Steps

**Pull request 1: the engine in TypeScript, still under the old page.**

1. Keep a build of `a5efd16`. Write the browser tests against the old page. Compare old with old: 0 different pixels.
2. Scaffold: tree, configs, `types.ts`. Measure the first load of an empty React page here. Over the limit, use the fallback now.
3. Port the engine: move, add types, format. Check the hash of the grains after each commit.

**Pull request 2: the React page.** Three agents at the same time, each in its own worktree: the film object, the page, and the browser tests. Then join, compare, fix, and one new reviewer reads the diff.

**Pull request 3: deploy.** Only when the owner says so.

## Proof

Old and new run in the same browser on the same machine.

| What | Limit |
|---|---|
| Saved PNG: 6 colours x 2 papers, map on and off, a file with no power, one with no GPS | 0 different pixels |
| Page at 390 and 1280 px | Sheet: 0 different pixels. Rest: at most 0.1% |
| One frame in the middle of the film | 0 different pixels |
| Work for each frame, CPU 4x slower | p95 at most 1 ms over the old build |
| React commits while dust moves | At most 1, and the counter must see at least 1 in the whole film |
| Sheet on screen, first dust (174 and 497 ms today) | At most 225 and 550 ms |
| Page JavaScript | At most 85 KB gzip |
| Workers after 3 files (10 in StrictMode, checked once by hand) | 1 paint worker, 0 physics workers |
| WebGL context lost, then restored, then saved | Same PNG |
| A second file in the middle of a run | Same PNG as that file alone. A bad file leaves the first film running |
| axe | 0 serious problems |
| iPhone over HTTPS, old and new | At least 55 fps |

The hash of the grains, the browser tests, and axe stay in CI. The comparison with the old build runs only for this move. Safari is checked only on the owner's iPhone.

## Risks

1. **A slower first load.** React is 65 KB and today's page is 14 KB before gzip. Fallback: put the empty sheet in `index.html` and preload the sample. If that is not enough, stop and show the owner the numbers.
2. **Tailwind's reset moves the look.** The screenshots catch it.
3. **The port changes the picture.** The order of the random calls decides every grain, so types come first and clean-up later.
