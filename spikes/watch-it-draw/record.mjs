// Runs the real simulation once and writes index.html: template.html with the marks and the font inside.
// Run: node record.mjs <caveat.woff2> [run.json] [out.html]   (install ../physics-in-browser first)
// A real run holds a route and a heart rate. Write it to scratch/, never to git.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { simulate } from "../physics-in-browser/sim.js";
const spike = new URL("../physics-in-browser/", import.meta.url), here = (f) => new URL(f, import.meta.url);
const load = (await import(pathToFileURL(createRequire(spike).resolve("@mujoco/mujoco")))).default;
const run = JSON.parse(readFileSync(process.argv[3] ?? new URL("run.json", spike)));
const box = { x: 0.07, y: 0.07, z: 0.034 }, WINDOWS = 24, FRACTION = 0.3, SIZE = 0.6, GAIN = 6.85;

// What the card shows over the run: track is [km, moving seconds, average bpm or null] at equal time steps,
// and route is [share of the run, x, y, 1 if joined to the point before] in mm.
function madeUp() {
  const track = Array.from({ length: 101 }, (_, i) => { const p = i / 100, km = 7.5 * p; return [km, km * (360 + 24 * (1 - p) ** 2), 148 - 34 * (1 - p) ** 2.2]; });
  const c = [[2, 11], [1.5, 7.5], [4, 5.5], [3.6, 2.4], [7.2, 1.2], [10, 2.8], [13.4, 1.4], [17.5, 2.2], [18.4, 5.4], [15.8, 7.2], [16.6, 10.2], [12.6, 11.9], [9.6, 9.6], [6, 11.8]];
  const line = c.flatMap((_, i) => Array.from({ length: 24 }, (_, j) => { // a smooth closed line through the points
    const t = j / 24, [a, b, d, e] = [-1, 0, 1, 2].map((q) => c.at((i + q) % c.length));
    return [0, 1].map((k) => 0.5 * (2 * b[k] + (d[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * d[k] + e[k]) * t ** 3));
  }));
  line.push(c[0]);
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const n = (v) => Number(v.toFixed(3));
  return { date: "25 dec 2026", track: track.map((v) => v.map(n)), route: line.map(([x, y], i) => [Number((far[i] / far.at(-1)).toFixed(4)), n(x), n(y), i ? 1 : 0]) };
}

const mj = await load(), marks = [], ends = [0];
let wear = 0;
for (let k = 0; k < WINDOWS; k++) {
  const part = simulate(mj, run, (k * run.seconds) / WINDOWS, (run.seconds * FRACTION) / WINDOWS, 1000 + k, { box, size: SIZE });
  // 3 bytes for each contact: x, y (0.27 mm steps), then stick (3 bits) and wear (5 bits, log scale)
  for (let i = 0; i < part.length; i += 4) {
    const b = (v) => Math.min(255, Math.max(0, Math.round((v / 0.07) * 255)));
    const w = Math.min(31, Math.max(0, Math.round((Math.log10(part[i + 3] + 1e-12) + 9) * 5)));
    wear += part[i + 3];
    marks.push(b(part[i]), b(part[i + 1]), (part[i + 2] << 5) | w);
  }
  ends.push(marks.length / 3);
}
const b64 = (b) => Buffer.from(b).toString("base64");
// Smaller sticks are lighter and rub less. GAIN brings the made-up run back to the colour of the full-size sticks.
// It is the same for every run, so a longer or harder run gives a fuller sheet.
const data = JSON.stringify({ card: run.card ?? madeUp(), gain: GAIN, ends, marks: b64(gzipSync(Uint8Array.from(marks), { level: 9 })) });
const html = readFileSync(here("template.html"), "utf8").replace("/*DATA*/null", () => data).replace("FONT64", () => b64(readFileSync(process.argv[2])));
writeFileSync(process.argv[4] ?? here("index.html"), html);
console.log({ contacts: ends.at(-1), wear: Number((wear * GAIN).toFixed(2)), kb: Math.round(html.length / 1024) });
