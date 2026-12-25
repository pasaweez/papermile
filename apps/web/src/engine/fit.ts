// Reads a run file and keeps only what the sheet needs. Nothing leaves the device.
import FitParser from 'fit-file-parser';
import type { FileProblem, RoutePoint, Run, TrackPoint } from './types.ts';

const HIDE = 200; // metres around the start and the end that the map leaves out
const MOVING = 0.7; // m/s. Slower seconds do not count in the pace. Matches Strava on the one run we compared.
const MIN = 60;

/** A file that cannot become a picture. The page has the words. */
export class RunError extends Error {
  readonly problem: FileProblem;
  constructor(problem: FileProblem) {
    super(problem);
    this.problem = problem;
  }
}

/** The part of a parsed FIT file that we read. */
interface FitRecord {
  timestamp: Date;
  distance?: number;
  speed?: number;
  enhanced_speed?: number;
  heart_rate?: number;
  power?: number;
  position_lat?: number;
  position_long?: number;
}
interface FitSession {
  start_time?: Date;
  total_distance?: number;
  total_strides?: number;
  total_cycles?: number;
}
interface FitData {
  sessions?: FitSession[];
  records?: FitRecord[];
}

// A 10 hour run is about 2 MB.
const LIMIT = 50e6;

/** Unpacks gzip, and stops when a small file turns out to be a huge one. */
async function unpack(bytes: Uint8Array<ArrayBuffer>) {
  let size = 0;
  const count = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      size += chunk.length;
      if (size > LIMIT) controller.error(new RunError('not-fit'));
      else controller.enqueue(chunk);
    },
  });
  const plain = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'))
    .pipeThrough(count);
  return new Uint8Array(await new Response(plain).arrayBuffer());
}

export async function readRun(file: Blob): Promise<Run> {
  if (file.size > LIMIT) throw new RunError('not-fit');
  let bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    // Strava's bulk export gives .fit.gz
    try {
      bytes = await unpack(bytes);
    } catch (error) {
      throw error instanceof RunError ? error : new RunError('damaged');
    }
  }
  if (String.fromCharCode(...bytes.slice(8, 12)) !== '.FIT') {
    const text = new TextDecoder().decode(bytes.slice(0, 600));
    throw new RunError(
      /<gpx|<TrainingCenter/i.test(text) ? 'gpx-or-tcx' : 'not-fit',
    );
  }
  const parser = new FitParser({
    force: true,
    mode: 'list',
    speedUnit: 'm/s',
    lengthUnit: 'm',
  });
  const data = await new Promise<FitData>((resolve, reject) =>
    parser.parse(bytes.slice().buffer, (error, parsed) => {
      if (error) reject(new RunError('damaged'));
      else resolve(parsed as unknown as FitData);
    }),
  );
  return toRun(data);
}

/** A Gaussian blur of a line of numbers. The ends repeat. */
function smooth(a: number[], r: number) {
  const kernel = Array.from({ length: 6 * r + 1 }, (_, i) =>
    Math.exp(-(((i - 3 * r) / r) ** 2) / 2),
  );
  const sum = kernel.reduce((x, y) => x + y);
  const last = a.length - 1;
  return a.map(
    (_, i) =>
      kernel.reduce(
        (s, w, j) => s + w * a[Math.min(last, Math.max(0, i + j - 3 * r))],
        0,
      ) / sum,
  );
}

function toRun({ sessions = [], records = [] }: FitData): Run {
  const session = sessions[0] ?? {};
  const rows = records
    .filter((r) => r.timestamp)
    .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  // Time on the run: a gap of more than 15 s is a pause and does not count.
  let clock = 0;
  const time = rows.map((r, i) => {
    const gap = i
      ? (r.timestamp.getTime() - rows[i - 1].timestamp.getTime()) / 1000
      : 0;
    return (clock += gap > 15 ? 0 : gap);
  });
  const seconds = Math.floor(clock) + 1;
  if (rows.length < 2 || seconds < MIN) throw new RunError('too-short');

  /** One value for each second. */
  const series = (key: Exclude<keyof FitRecord, 'timestamp'>) => {
    const points = rows.flatMap((r, i) => {
      const value = r[key];
      return Number.isFinite(value) ? [[time[i], value as number]] : [];
    });
    if (points.length < 2) return null;
    let j = 1;
    return Array.from({ length: seconds }, (_, s) => {
      while (j < points.length - 1 && points[j][0] < s) j++;
      const [a, u] = points[j - 1];
      const [b, v] = points[j];
      return b > a
        ? u + (v - u) * Math.min(1, Math.max(0, (s - a) / (b - a)))
        : v;
    });
  };

  const speed = series('enhanced_speed') ?? series('speed');
  const heart = series('heart_rate');
  const power = series('power');
  let distance = series('distance');
  const measured = distance?.at(-1);
  const total = session.total_distance || measured;
  if (!total) throw new RunError('no-distance');
  distance =
    distance && measured
      ? distance.map((v) => (v * total) / measured)
      : Array.from({ length: seconds }, (_, s) => (total * s) / (seconds - 1));

  const moving: number[] = [];
  const beats: number[] = [];
  let m = 0;
  let h = 0;
  for (let s = 0; s < seconds; s++) {
    moving.push((m += !speed || speed[s] > MOVING ? 1 : 0));
    beats.push((h += heart?.[s] ?? 0));
  }
  // Files count strides, which are two steps. With no count, use a common easy rate: 160 steps a minute.
  const strides = session.total_strides ?? session.total_cycles;
  const steps = strides ? 2 * strides : Math.round((160 / 60) * (m || seconds));

  const N = 300;
  const track = Array.from({ length: N + 1 }, (_, i): TrackPoint => {
    const s = Math.round((i / N) * (seconds - 1));
    return [distance[s] / 1000, moving[s], heart ? beats[s] / (s + 1) : null];
  });
  const date = new Date(session.start_time ?? rows[0].timestamp)
    .toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
    .toLowerCase();
  return {
    seconds,
    steps,
    // With no power in the file, every second gets the same middle value.
    power: power?.map(Math.round) ?? Array<number>(seconds).fill(120),
    card: {
      date,
      track,
      route: route(series('position_lat'), series('position_long')),
    },
  };
}

/** The route in mm for the corner of the card. */
function route(lat: number[] | null, lon: number[] | null): RoutePoint[] {
  if (!lat || !lon) return [];
  const METRES = 111320; // for one degree
  const shrink = Math.cos((lat[0] * Math.PI) / 180);
  const x = smooth(
    lon.map((v) => (v - lon[0]) * METRES * shrink),
    6,
  );
  const y = smooth(
    lat.map((v) => (lat[0] - v) * METRES),
    6,
  );
  const n = x.length - 1;
  const keep = x.map(
    (_, i) =>
      Math.min(
        Math.hypot(x[i] - x[0], y[i] - y[0]),
        Math.hypot(x[i] - x[n], y[i] - y[n]),
      ) > HIDE,
  );
  const shown = x.map((_, i) => i).filter((i) => keep[i]);
  if (shown.length < 30) return [];

  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const i of shown) {
    left = Math.min(left, x[i]);
    right = Math.max(right, x[i]);
    top = Math.min(top, y[i]);
    bottom = Math.max(bottom, y[i]);
  }
  const scale = Math.min(
    15.5 / (right - left || 1),
    12.5 / (bottom - top || 1),
  );
  const gap = Math.max(1, Math.round(n / 900));
  const out: RoutePoint[] = [];
  let joined = 0;
  for (let i = 0; i <= n; i += gap) {
    if (keep[i]) {
      out.push([
        i / n,
        19.8 + (x[i] - right) * scale,
        6.6 + (y[i] - (top + bottom) / 2) * scale,
        joined,
      ]);
      joined = 1;
    } else joined = 0;
  }
  return out;
}
