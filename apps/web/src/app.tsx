import { useState } from 'react';
import { DEFAULT_LOOK } from '@/engine/palette';
import type { Look } from '@/engine/types';
import { FilmControls } from '@/features/film/film-controls';
import { LookPicker } from '@/features/film/look-picker';
import { NoticeLine } from '@/features/film/notice';
import { Sheet } from '@/features/film/sheet';
import { useFileDrop } from '@/features/film/use-file-drop';
import { useFilm } from '@/features/film/use-film';

export function App() {
  const [look, setLook] = useState<Look>(DEFAULT_LOOK);
  const { film, state, stage, dust } = useFilm(look);
  const over = useFileDrop({ enter: film.warm, drop: film.open });
  return (
    <main className="mx-auto max-w-[572px] px-4 pt-3.5 pb-7 text-center">
      <h1 className="mt-1 font-hand text-[42px]/none font-medium">Papermile</h1>
      <p className="mt-1 font-hand text-2xl/[1.2] font-medium">
        Turn your run into a picture on paper.
      </p>
      <Sheet stage={stage} dust={dust} over={over} />
      <NoticeLine notice={state.notice} />
      <FilmControls film={film} state={state} />
      <LookPicker look={look} hasRoute={state.hasRoute} onChange={setLook} />
      <footer className="mt-5 space-y-1.5 pb-1.5 text-sm/normal text-ink-soft">
        {state.source !== 'file' && (
          <p>
            This one is a made-up run. To get yours, open the run on strava.com
            in a browser, then choose Export Original in the “…” menu. The
            Strava app cannot export it.
          </p>
        )}
        <p>
          Your file stays on this device. The map leaves out 200 metres around
          the start and the finish.
        </p>
      </footer>
    </main>
  );
}
