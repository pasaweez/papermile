// Runs the real simulation once and writes index.html: template.html with the recording and the font inside.
// Run: node record.mjs <caveat.woff2>   (install ../physics-in-browser first)
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { simulate } from "../physics-in-browser/sim.js";
const spike = new URL("../physics-in-browser/", import.meta.url), here = (f) => new URL(f, import.meta.url);
const load = (await import(pathToFileURL(createRequire(spike).resolve("@mujoco/mujoco")))).default;
const run = JSON.parse(readFileSync(new URL("run.json", spike)));
const box = { x: 0.07, y: 0.07, z: 0.034 }, WINDOWS = 24, FRACTION = 0.3, SIZE = 0.6;
const D = (run.seconds * FRACTION) / WINDOWS, TOTAL = D * WINDOWS;

// The clock of the film: 2 s at true speed, then time-lapse. 24 poses for each second on screen.
const FPS = 24, REAL = 2, LAPSE = 5, RAMP = 2, REST = 1;
const eased = (u) => (u < RAMP ? RAMP * ((u / RAMP) ** 3 - (u / RAMP) ** 4 / 2) : u - RAMP / 2); // integral of smoothstep
const V = (TOTAL - REAL - LAPSE) / eased(LAPSE);
const at = (T) => (T < REAL ? T : REAL + (T - REAL) + V * eased(T - REAL));
const times = Array.from({ length: (REAL + LAPSE) * FPS + 1 }, (_, i) => Math.min(TOTAL - 0.01, at(i / FPS)));

for (let i = 1; i <= REST * FPS; i++) times.push(TOTAL + i / FPS - 0.01); // true speed again: the sticks fall and lie still

const mj = await load(), marks = [], frames = [], poses = [];
let base = 0, f = 0, wear = 0;
for (let k = 0; k < WINDOWS; k++) {
  const part = simulate(mj, run, (k * run.seconds) / WINDOWS, D, 1000 + k, { box, size: SIZE, rest: k === WINDOWS - 1 ? REST : 0, watch(t, data, phase, contacts) {
    if (t < 1 || f >= times.length || k * D + t - 1 < times[f]) return;
    const q = data.qpos;
    for (let i = 0; i < 35; i++) poses.push(Math.round(q[i] * (i % 7 < 3 ? 2e5 : 32767)));
    frames.push([base + contacts, Number((phase % 2).toFixed(2)), Math.floor(((k * run.seconds) / WINDOWS + t) / 60)]);
    f++;
  } });
  // 3 bytes for each contact: x, y (0.27 mm steps), then stick (3 bits) and wear (5 bits, log scale)
  for (let i = 0; i < part.length; i += 4) {
    const b = (v) => Math.min(255, Math.max(0, Math.round((v / 0.07) * 255)));
    const w = Math.min(31, Math.max(0, Math.round((Math.log10(part[i + 3] + 1e-12) + 9) * 5)));
    wear += part[i + 3];
    marks.push(b(part[i]), b(part[i + 1]), (part[i + 2] << 5) | w);
  }
  base += part.length / 4;
}
frames.at(-1)[0] = base;
if (frames.length !== times.length || frames.some((v, i) => i && v[0] < frames[i - 1][0])) throw new Error("bad recording");
const b64 = (b) => Buffer.from(b).toString("base64");
// Smaller sticks are lighter and rub less. gain brings the total back to 6, the level of the full-size sticks.
const data = JSON.stringify({ fps: FPS, rest: REST, size: SIZE, gain: 6 / wear, frames, poses: b64(new Uint8Array(Int16Array.from(poses).buffer)), marks: b64(gzipSync(Uint8Array.from(marks), { level: 9 })) });
const html = readFileSync(here("template.html"), "utf8").replace("/*DATA*/null", () => data).replace("FONT64", () => b64(readFileSync(process.argv[2])));
writeFileSync(here("index.html"), html);
console.log({ contacts: base, wear, frames: frames.length, topSpeed: Math.round(V + 1), kb: Math.round(html.length / 1024) });
