import type { FileProblem, Notice } from '@/engine/types';

const PROBLEMS: Record<FileProblem, string> = {
  'gpx-or-tcx':
    'That is a GPX or TCX file. It has no steps in it. On Strava, choose Export Original.',
  'not-fit': 'That is not a FIT file.',
  damaged: 'The file is damaged, so it could not be read.',
  'too-short': 'This run is too short. It needs at least one minute.',
  'no-distance': 'This file has no distance in it.',
  unreadable: 'The file could not be read.',
};

function textOf(notice: Notice) {
  switch (notice.code) {
    case 'reading':
      return 'Reading the file';
    case 'shaking':
      return `Shaking the pastels: ${notice.ready} of ${notice.parts}`;
    case 'file-problem':
      return PROBLEMS[notice.problem];
    case 'no-sample':
      return 'The sample did not load, but you can still choose a run file.';
    case 'no-webgl':
      return 'This browser cannot draw the dust, because WebGL is off.';
    case 'no-physics':
      return 'The physics did not start in this browser. Try a newer one.';
    case 'no-paint':
      return 'The dust could not be painted in this browser. Try a newer one.';
  }
}

/** Always on the page, so a screen reader hears each change. */
export function NoticeLine({ notice }: { notice: Notice | null }) {
  const isWork = notice?.code === 'reading' || notice?.code === 'shaking';
  return (
    <output
      className={`block min-h-[1.5em] ${notice && !isWork ? 'text-danger' : ''}`}
    >
      {notice && textOf(notice)}
    </output>
  );
}
