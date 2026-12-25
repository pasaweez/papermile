import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createFilm } from '@/engine/film';
import type { Look } from '@/engine/types';

/**
 * The one place where React meets the film. React gives it two canvases and the look, and hears
 * about a change of state a few times in a run. It does nothing on the frames in between.
 */
export function useFilm(look: Look) {
  const [film] = useState(createFilm);
  const stage = useRef<HTMLCanvasElement>(null);
  const dust = useRef<HTMLCanvasElement>(null);
  const state = useSyncExternalStore(
    film.subscribe,
    film.getSnapshot,
    film.getSnapshot, // for the HTML that is made at build time
  );
  // The look goes first, so the first sheet has the right paper.
  useLayoutEffect(() => film.setLook(look), [film, look]);
  useLayoutEffect(() => film.attach(stage.current!, dust.current!), [film]);
  return { film, state, stage, dust };
}
