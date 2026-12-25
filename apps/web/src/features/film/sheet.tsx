import type { Ref } from 'react';

/**
 * Two canvases, one on the other. The film sets their size, their pixels, and when the dust shows,
 * so this component never does.
 */
export function Sheet({
  stage,
  dust,
  over,
}: {
  stage: Ref<HTMLCanvasElement>;
  dust: Ref<HTMLCanvasElement>;
  over: boolean;
}) {
  return (
    <div
      className={`@container relative mx-auto aspect-94/107 w-[min(100%,calc((100svh-250px)*94/107))] min-w-[min(100%,300px)] ${over ? 'outline-2 -outline-offset-8 outline-[#5d6268] outline-dashed' : ''}`}
    >
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an img cannot be drawn on */}
      <canvas
        ref={stage}
        role="img"
        aria-label="A sheet of paper. Pastel dust slowly fills it while the distance, pace and heart rate go up and the route line grows."
        className="plain-sheet block size-full"
      />
      {/* The 70 mm picture on the 94 x 107 mm view. */}
      <canvas
        ref={dust}
        aria-hidden="true"
        className="invisible absolute top-[calc(100%*11/107)] left-[calc(100%*12/94)] h-[calc(100%*70/107)] w-[calc(100%*70/94)]"
      />
    </div>
  );
}
