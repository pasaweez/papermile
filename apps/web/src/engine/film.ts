// The film: one object that owns the pixels and the time. The page talks to it only through this
// interface, and it knows nothing about the page.
import { DEFAULT_LOOK } from './palette.ts';
import { project, type Projector } from './projector.ts';
import type { FilmState, Look } from './types.ts';

export interface Film {
  /** Starts on these two canvases, with the sample. Returns the full clean-up. */
  attach: (stage: HTMLCanvasElement, dust: HTMLCanvasElement) => () => void;
  setLook: (look: Look) => void;
  /** Starts to download the engine before the file is there. */
  warm: () => void;
  /** Never throws. A problem becomes a notice. */
  open: (file: File) => void;
  replay: () => void;
  toggleHold: () => void;
  skip: () => void;
  /** Shares or downloads the finished picture. */
  keep: () => void;
  subscribe: (listener: () => void) => () => void;
  /** The same object until a field changes. The time of the film is not in it. */
  getSnapshot: () => FilmState;
}

const START: FilmState = {
  source: 'none',
  phase: 'playing',
  hasRoute: true,
  canKeep: false,
  notice: null,
};

/** No worker, no canvas and no download until attach, so React may call it twice. */
export function createFilm(): Film {
  const listeners = new Set<() => void>();
  let state = START;
  let look: Look = DEFAULT_LOOK;
  let projector: Projector | null = null;

  function publish(change: Partial<FilmState>) {
    const keys = Object.keys(change) as (keyof FilmState)[];
    if (keys.every((key) => state[key] === change[key])) return;
    state = { ...state, ...change };
    for (const listener of listeners) listener();
  }

  return {
    attach(stage, dust) {
      publish(START);
      const mine = project(stage, dust, look, publish);
      projector = mine;
      return () => {
        mine.stop();
        if (projector === mine) projector = null;
      };
    },
    setLook(next) {
      look = next;
      projector?.setLook(next);
    },
    warm: () => projector?.warm(),
    open: (file) => void projector?.open(file),
    replay: () => projector?.replay(),
    toggleHold: () => projector?.toggleHold(),
    skip: () => projector?.skip(),
    keep: () => void projector?.keep(),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => state,
  };
}
