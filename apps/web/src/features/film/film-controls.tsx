import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import type { Film } from '@/engine/film';
import type { FilmState } from '@/engine/types';

export function FilmControls({
  film,
  state,
}: {
  film: Film;
  state: FilmState;
}) {
  const input = useRef<HTMLInputElement>(null);
  const mine = state.source === 'file';
  const done = state.phase === 'done';
  const problem = state.notice?.code;
  const off = problem === 'no-webgl' || problem === 'no-paint';
  const still = off || problem === 'no-physics' || state.source === 'none';
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1">
      {done && mine && (
        <Button disabled={!state.canKeep} onClick={film.keep}>
          keep it
        </Button>
      )}
      <Button
        disabled={off}
        onClick={() => {
          film.warm();
          input.current?.click();
        }}
      >
        {mine ? 'another run' : 'choose a run file'}
      </Button>
      {!done && (
        <Button disabled={still} onClick={film.toggleHold}>
          {state.phase === 'held' ? 'go on' : 'hold'}
        </Button>
      )}
      {/* One button with two jobs, so the keyboard focus stays on it. */}
      <Button disabled={still} onClick={done ? film.replay : film.skip}>
        {done ? 'play again' : 'skip'}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) film.open(file);
          event.target.value = ''; // the same file can be chosen again
        }}
      />
    </div>
  );
}
