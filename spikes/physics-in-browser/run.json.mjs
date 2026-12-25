// Writes run.json: a made-up 45 minute run. No real person ran it.
import { writeFileSync } from "node:fs";
const seconds = 2700;
const power = Array.from({ length: seconds }, (_, t) =>
  Math.round(122 + 14 * Math.sin(t / 210) + 9 * Math.sin(t / 37) - 35 * Math.exp(-t / 60)));
writeFileSync(new URL("run.json", import.meta.url), JSON.stringify({ seconds, steps: 5490, power }));
