// Runs the real simulation once and writes index.html: template.html with the marks and the font inside.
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
// Smaller sticks are lighter and rub less. gain brings the total back to 6, the level of the full-size sticks.
const data = JSON.stringify({ cadence: run.steps / run.seconds, seconds: run.seconds, gain: 6 / wear, ends, marks: b64(gzipSync(Uint8Array.from(marks), { level: 9 })) });
const html = readFileSync(here("template.html"), "utf8").replace("/*DATA*/null", () => data).replace("FONT64", () => b64(readFileSync(process.argv[2])));
writeFileSync(here("index.html"), html);
console.log({ contacts: ends.at(-1), kb: Math.round(html.length / 1024) });
