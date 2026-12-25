import run from "./run.json";
import { BOX } from "./sim.js";
import { paint } from "./paint.js";
import { summary } from "./summary.js";
const WINDOWS = 24, FRACTION = 0.3, $ = (id) => document.getElementById(id);
const SUNSET = [[226, 115, 79], [201, 79, 88], [240, 163, 94], [246, 201, 138], [143, 53, 80]];

async function draw(threads, seed = 1) {
  const t0 = performance.now(), parts = [], ready = [];
  const workers = Array.from({ length: threads }, () => new Worker(new URL("./worker.js", import.meta.url), { type: "module" }));
  try {
    await new Promise((resolve, reject) => {
      let next = 0, done = 0;
      const give = (w) => { if (next < WINDOWS) { const id = next++; w.postMessage({ id, run, seed: seed * 1000 + id, start: (id * run.seconds) / WINDOWS, duration: (run.seconds * FRACTION) / WINDOWS }); } };
      for (const w of workers) {
        w.onerror = (e) => reject(new Error(e.message));
        w.onmessage = ({ data }) => {
          if (data.error) return reject(new Error(data.error));
          if (data.ready) { ready.push(data.ready); return give(w); }
          parts[data.id] = data.part; $("state").textContent = `Shaking: ${++done} of ${WINDOWS}`;
          done === WINDOWS ? resolve() : give(w);
        };
      }
    });
  } finally { workers.forEach((w) => w.terminate()); }
  const t1 = performance.now(), image = paint(parts, { box: BOX, fraction: FRACTION, colours: SUNSET, ground: [250, 249, 245] });
  const c = $("art"); c.width = image.width; c.height = image.height; c.getContext("2d").putImageData(image, 0, 0);
  const t2 = performance.now(), s = (v) => Number((v / 1000).toFixed(2));
  return { threads, load: s(Math.max(...ready)), shake: s(t1 - t0), paint: s(t2 - t1), total: s(t2 - t0), ...summary(parts, FRACTION, BOX) };
}

const threads = Math.min(4, navigator.hardwareConcurrency || 2);
$("go").onclick = async () => {
  $("go").disabled = true;
  try { const r = await draw(threads); $("state").textContent = `Done in ${r.total} s (${r.threads} threads: shake ${r.shake} s, paint ${r.paint} s)`; $("numbers").textContent = JSON.stringify(r, null, 1); }
  catch (e) { $("state").textContent = `It did not work: ${e.message}`; }
  $("go").disabled = false;
};
window.draw = draw; // for the timing check
