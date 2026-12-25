// The card: a sheet of paper with the numbers and the route. Everything is a function of the film
// time T, in seconds. Sizes are in mm.
import { PAPERS, SETS, type PaperName } from './palette.ts';
import { random } from './random.ts';
import type { CardData, Look } from './types.ts';

/** The view, the sheet on it, and the picture on the sheet. */
export const VIEW = { width: 94, height: 107 };
export const SHEET = { x: 8, y: 7, width: 78, height: 91 };
export const PICTURE = { margin: 4, size: 70 };

const BEFORE = 0.9; // a still sheet before the dust
const RUN = 12;
const SOFT = 2.5; // the slow start and the slow end
/** The dust is complete, and then the film is over. */
export const FULL = BEFORE + RUN;
export const END = FULL + 1;

/** Share of the run at time T, 0 to 1: a slow start, a steady middle, a slow end. */
export function shareAt(T: number) {
  const t = Math.min(RUN, Math.max(0, T - BEFORE));
  const up = (x: number) =>
    x >= SOFT ? x - SOFT / 2 : SOFT * ((x / SOFT) ** 3 - (x / SOFT) ** 4 / 2);
  return (t <= RUN / 2 ? up(t) : RUN - SOFT - up(RUN - t)) / (RUN - SOFT);
}

/** Each digit has its own slot and its own small tilt, so the text does not jump when it counts. */
function write(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
) {
  g.font = `500 ${size}px Hand`;
  const slot = size * 0.4;
  let n = 0;
  for (const piece of text.match(/\d|[^\d]+/g) ?? []) {
    const width = g.measureText(piece).width;
    if (!/\d/.test(piece)) {
      g.fillText(piece, x, y);
      x += width;
      continue;
    }
    const wobble = random(n++ + size * 10);
    g.save();
    g.translate(x + slot / 2, y + (wobble() - 0.5) * size * 0.07);
    g.rotate((wobble() - 0.5) * 0.13);
    g.scale(1 + (wobble() - 0.5) * 0.09, 1 + (wobble() - 0.5) * 0.11);
    g.fillText(piece, -width / 2, 0);
    g.restore();
    x += slot;
  }
}

/** The empty card with its shadow. It never changes, so it is drawn once and then copied. */
export function drawSheet(
  width: number,
  grain: HTMLCanvasElement | null, // null until the grain of the paper is ready
  paper: PaperName,
) {
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d')!;
  const k = width / VIEW.width;
  canvas.width = width;
  canvas.height = Math.round((width * VIEW.height) / VIEW.width);
  g.setTransform(k, 0, 0, k, 0, 0);
  g.translate(SHEET.x, SHEET.y);
  g.save();
  g.shadowColor = 'rgba(20,28,36,.22)';
  g.shadowBlur = 3.6 * k;
  g.shadowOffsetY = 1.3 * k;
  g.fillStyle = `rgb(${PAPERS[paper].ground.join()})`;
  g.fillRect(0, 0, SHEET.width, SHEET.height);
  g.restore();
  g.beginPath();
  g.rect(0, 0, SHEET.width, SHEET.height);
  g.clip();
  if (grain) g.drawImage(grain, 0, 0, SHEET.height, SHEET.height);
  return canvas;
}

const minutes = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function drawNumbers(
  g: CanvasRenderingContext2D,
  { track, date }: CardData,
  p: number,
) {
  const at = p * (track.length - 1);
  const i = Math.min(track.length - 2, Math.floor(at));
  const between = (q: 0 | 1 | 2) => {
    const from = track[i][q] ?? 0;
    return from + ((track[i + 1][q] ?? 0) - from) * (at - i);
  };
  const km = between(0);
  const far = Math.floor(km * 100 + 1e-6) / 100;
  const pace = far < 0.1 ? '0:00' : minutes(between(1) / km + 0.5);
  const left = PICTURE.margin + 0.5;
  write(g, `${far.toFixed(2)} km`, left, 82, 7.2);
  write(g, `${pace} /km`, PICTURE.margin + (km >= 10 ? 28.4 : 25.5), 82, 7.2);
  const hasHeart = track[0][2] !== null;
  if (hasHeart)
    write(g, `${p ? Math.round(between(2)) : 0} bpm`, left, 88.2, 5.2);
  write(g, date, PICTURE.margin + (hasHeart ? 19 : 0.5), 88.2, 5.2);
}

function drawRoute(
  g: CanvasRenderingContext2D,
  route: CardData['route'],
  p: number,
  dot: number, // 1 to 0: the dot at the front of the line
  dotColor: string,
) {
  g.save();
  g.translate(PICTURE.margin + PICTURE.size - 20.2, 75.6);
  g.lineWidth = 0.5;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  let front: [x: number, y: number] | null = null;
  let n = 0;
  for (; n < route.length && route[n][0] <= p; n++) {
    const [, x, y, joined] = route[n];
    if (joined) g.lineTo(x, y);
    else g.moveTo(x, y);
    front = [x, y];
  }
  if (n && n < route.length) {
    const [p0, x0, y0] = route[n - 1];
    const [p1, x1, y1, joined] = route[n];
    const t = (p - p0) / (p1 - p0);
    if (joined) {
      front = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
      g.lineTo(...front);
    } else front = null;
  }
  g.stroke();
  if (dot && front) {
    g.globalAlpha = dot;
    g.fillStyle = dotColor;
    g.beginPath();
    g.arc(...front, 0.95, 0, 7);
    g.fill();
  }
  g.restore();
}

/** Everything but the dust. sheet is from drawSheet(). */
export function drawCard(
  g: CanvasRenderingContext2D,
  T: number,
  sheet: HTMLCanvasElement,
  data: CardData | null,
  { set, paper, map }: Look,
) {
  const { width, height } = g.canvas;
  const k = width / VIEW.width;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, width, height);
  g.drawImage(sheet, 0, 0);
  if (!data) return;
  g.setTransform(k, 0, 0, k, 0, 0);
  const p = shareAt(T);
  g.save();
  g.translate(SHEET.x, SHEET.y);
  g.fillStyle = g.strokeStyle = PAPERS[paper].ink;
  drawNumbers(g, data, p);
  const dot = T < FULL ? 1 : Math.max(0, 1 - (T - FULL) / 0.5);
  if (map) drawRoute(g, data.route, p, dot, SETS[set][0]);
  g.restore();
}
