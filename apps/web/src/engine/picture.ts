// The picture that the visitor keeps: the sheet without the desk around it.
import { drawCard, drawSheet, END, PICTURE, SHEET, VIEW } from './card.ts';
import type { Dust } from './dust.ts';
import type { CardData, Look } from './types.ts';

const SCALE = 20; // pixels for one mm

function canvasOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width * SCALE;
  canvas.height = height * SCALE;
  return { canvas, g: canvas.getContext('2d')! };
}

export function drawPicture(
  card: CardData,
  look: Look,
  grain: HTMLCanvasElement,
  dust: Dust,
) {
  const view = canvasOf(VIEW.width, VIEW.height);
  const sheet = drawSheet(view.canvas.width, grain, look.paper);
  drawCard(view.g, END, sheet, card, look);
  // These two stay together: the browser clears the WebGL canvas after this task.
  dust.show(1, look, true);
  view.g.drawImage(
    dust.canvas,
    (SHEET.x + PICTURE.margin) * SCALE,
    (SHEET.y + PICTURE.margin) * SCALE,
    PICTURE.size * SCALE,
    PICTURE.size * SCALE,
  );
  const cut = canvasOf(SHEET.width, SHEET.height);
  cut.g.drawImage(view.canvas, -SHEET.x * SCALE, -SHEET.y * SCALE);
  return new Promise<File | null>((resolve) =>
    cut.canvas.toBlob(
      (blob) =>
        resolve(
          blob && new File([blob], 'papermile.png', { type: 'image/png' }),
        ),
      'image/png',
    ),
  );
}

/** The share sheet on a phone, a download elsewhere. */
export async function keepFile(file: File) {
  const canShare =
    matchMedia('(pointer: coarse)').matches &&
    navigator.canShare?.({ files: [file] });
  if (canShare) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
    }
  }
  const link = document.createElement('a');
  const url = URL.createObjectURL(file);
  link.href = url;
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
