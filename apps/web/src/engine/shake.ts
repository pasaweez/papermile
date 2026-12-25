// Shakes a run in workers. The parts arrive in the order of the run, or nearly.
import { PARTS } from './constants.ts';
import type { Effort } from './types.ts';

export interface ShakeJob {
  id: number;
  run: Effort;
  seed: number;
  start: number;
  duration: number;
}
export type ShakeAnswer =
  { id: number; part: Float32Array<ArrayBuffer> } | { error: string };

/** Share of the run that is simulated. A long run gets a smaller share, so the work stays about the same. */
export const share = (seconds: number) => Math.min(0.3, 1050 / seconds);

// Colour from one hour at 125 steps a minute, measured with the simulation: [watts, amount]
const HOUR = [
  [0, 0.1],
  [60, 0.2],
  [90, 3.1],
  [120, 8.4],
  [160, 17],
  [200, 23.5],
];
const GOOD = 10;

/**
 * How much to strengthen the colour. Raw amounts go from 0.2 to over 100, which means an empty
 * sheet or a solid block. This pulls them towards GOOD, so a longer or harder run is still fuller.
 */
export function strength(run: Effort) {
  let sum = 0;
  for (const watts of run.power) {
    let i = 1;
    while (i < HOUR.length - 1 && HOUR[i][0] < watts) i++;
    const [a, u] = HOUR[i - 1];
    const [b, v] = HOUR[i];
    sum += u + (v - u) * Math.min(1, Math.max(0, (watts - a) / (b - a)));
  }
  const amount = (sum / 3600) * (((run.steps / run.seconds) * 60) / 125);
  return (GOOD / amount) ** 0.7;
}

// Two cores stay free: one for the page and one for the paint.
const size = () =>
  Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));

export function createShaker() {
  let pool: Worker[] | null = null;
  let busy = false;
  const self = {
    /** Starts to download the engine before the file is there. */
    warm() {
      pool ??= Array.from({ length: size() }, () => {
        const worker = new Worker(
          new URL('./shake.worker.ts', import.meta.url),
          { type: 'module' },
        );
        // Before a run, the only answer is a failure. The run then starts with new workers.
        worker.onerror = worker.onmessage = () => self.stop();
        return worker;
      });
      return pool;
    },
    stop() {
      for (const worker of pool ?? []) worker.terminate();
      pool = null;
      busy = false;
    },
    /** Calls onPart(index, contacts) 24 times. It ends an older run, and keeps workers that are warm. */
    start(
      { seconds, steps, power }: Effort,
      onPart: (index: number, part: Float32Array<ArrayBuffer>) => void,
      onError: (error: Error) => void,
    ) {
      if (busy) self.stop();
      const workers = self.warm();
      busy = true;
      const length = seconds / PARTS;
      let next = 0;
      let done = 0;
      const give = (worker: Worker) => {
        if (next === PARTS) return;
        const id = next++;
        worker.postMessage({
          id,
          run: { seconds, steps, power },
          seed: 1000 + id,
          start: id * length,
          duration: length * share(seconds),
        } satisfies ShakeJob);
      };
      const fail = (message: string) => {
        self.stop();
        onError(new Error(message));
      };
      for (const worker of workers) {
        worker.onerror = (event) => fail(event.message);
        worker.onmessage = ({ data }: MessageEvent<ShakeAnswer>) => {
          if ('error' in data) return fail(data.error);
          onPart(data.id, data.part);
          if (++done === PARTS) self.stop();
          else give(worker);
        };
        give(worker);
      }
    },
  };
  return self;
}
