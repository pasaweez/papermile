// Shakes a run in workers. The parts arrive in the order of the run, or nearly.
export const PARTS = 24;
let pool = null;
// Two cores stay free: one for the page and one for the paint
const size = () => Math.min(4, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));
const make = () => Array.from({ length: size() }, () => new Worker(new URL("./worker.js", import.meta.url), { type: "module" }));
/** Starts to download the engine before the file is there. */
export function warm() { pool ??= make(); }
/** Share of the run that is simulated. A long run gets a smaller share, so the work stays about the same. */
export const share = (seconds) => Math.min(0.3, 1050 / seconds);

// Colour from one hour at 125 steps a minute, measured with the simulation: [watts, amount]
const HOUR = [[0, 0.1], [60, 0.2], [90, 3.1], [120, 8.4], [160, 17], [200, 23.5]], GOOD = 10;
/** How much to strengthen the colour. Raw amounts go from 0.2 to over 100, which means an empty sheet or a solid block.
 * This pulls them towards GOOD, so a longer or harder run is still fuller. */
export function strength(run) {
  let sum = 0;
  for (const p of run.power) {
    let i = 1; while (i < HOUR.length - 1 && HOUR[i][0] < p) i++;
    const [[a, u], [b, v]] = [HOUR[i - 1], HOUR[i]];
    sum += u + (v - u) * Math.min(1, Math.max(0, (p - a) / (b - a)));
  }
  const amount = (sum / 3600) * ((run.steps / run.seconds) * 60 / 125);
  return (GOOD / amount) ** 0.7;
}

/** Calls onPart(index, contacts) 24 times. Returns a function that stops the work. */
export function shake(run, onPart, onError) {
  warm();
  const workers = pool, length = run.seconds / PARTS;
  let next = 0, done = 0;
  const stop = () => { workers.forEach((w) => w.terminate()); if (pool === workers) pool = null; };
  const give = (w) => { if (next < PARTS) { const id = next++; w.postMessage({ id, run: { seconds: run.seconds, steps: run.steps, power: run.power }, seed: 1000 + id, start: id * length, duration: length * share(run.seconds) }); } };
  const fail = (e) => { stop(); onError(e); };
  for (const w of workers) {
    w.onerror = (e) => fail(new Error(e.message));
    w.onmessage = ({ data }) => {
      if (data.error) return fail(new Error(data.error));
      if (data.ready) return;
      onPart(data.id, data.part);
      if (++done === PARTS) stop(); else give(w);
    };
    give(w);
  }
  return stop;
}
