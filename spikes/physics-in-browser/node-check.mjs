// Runs the browser simulation in Node, one thread. Prints the same line as reference.py.
import { readFileSync } from "node:fs";
import load from "@mujoco/mujoco";
import { simulate, BOX } from "./sim.js";
import { summary } from "./summary.js";
const run = JSON.parse(readFileSync(new URL("run.json", import.meta.url)));
const seed = Number(process.argv[2] ?? 1), WINDOWS = 24, FRACTION = 0.3, mj = await load();
const t = performance.now(), parts = [];
for (let k = 0; k < WINDOWS; k++) parts.push(simulate(mj, run, (k * run.seconds) / WINDOWS, (run.seconds * FRACTION) / WINDOWS, seed * 1000 + k));
console.log(JSON.stringify({ ...summary(parts, FRACTION, BOX), ms: Math.round(performance.now() - t) }));
