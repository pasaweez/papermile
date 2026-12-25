// Builds small FIT files by hand, so no real run is needed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { readRun } from "../src/fit.js";
import { strength } from "../src/shake.js";

const EPOCH = 631065600, START = Date.UTC(2026, 0, 2, 3) / 1000 - EPOCH, SEMI = 2 ** 31 / 180;
function crc(bytes) {
  const t = [0, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400];
  let c = 0;
  for (const b of bytes) for (const n of [b & 15, b >> 4]) c = ((c >> 4) & 0xfff) ^ t[c & 15] ^ t[n];
  return c;
}
const le = (v, n) => Array.from({ length: n }, (_, i) => Number((BigInt.asUintN(64, BigInt(Math.round(v))) >> BigInt(8 * i)) & 255n));
/** fields: [number, size, base type] */
const define = (local, global, fields) => [0x40 | local, 0, 0, ...le(global, 2), fields.length, ...fields.flat()];
function fit({ seconds, power = true, gps = true, hr = true, pause = 0 }) {
  const f = [[253, 4, 0x86], [5, 4, 0x86], [6, 2, 0x84]];
  if (hr) f.push([3, 1, 0x02]);
  if (power) f.push([7, 2, 0x84]);
  if (gps) f.push([0, 4, 0x85], [1, 4, 0x85]);
  const body = [...define(0, 20, f)];
  for (let s = 0; s <= seconds; s++) { // 3 m/s straight to the north
    const t = START + s + (s > seconds / 2 ? pause : 0);
    body.push(0, ...le(t, 4), ...le(s * 300, 4), ...le(3000, 2));
    if (hr) body.push(150);
    if (power) body.push(...le(200, 2));
    if (gps) body.push(...le((10 + (s * 3) / 111320) * SEMI, 4), ...le(20 * SEMI, 4));
  }
  const g = [[253, 4, 0x86], [2, 4, 0x86], [7, 4, 0x86], [8, 4, 0x86], [9, 4, 0x86], [10, 4, 0x86], [5, 1, 0]];
  body.push(...define(1, 18, g), 1, ...le(START + seconds + pause, 4), ...le(START, 4), ...le((seconds + pause) * 1000, 4), ...le(seconds * 1000, 4), ...le(seconds * 300, 4), ...le(seconds * 1.4, 4), 1);
  const head = [14, 0x10, ...le(2132, 2), ...le(body.length, 4), ...Buffer.from(".FIT")];
  const all = [...head, ...le(crc(head), 2), ...body];
  return Uint8Array.from([...all, ...le(crc(all), 2)]);
}
const read = (b) => readRun(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));

test("reads distance, time, heart rate, steps and power", async () => {
  const run = await read(fit({ seconds: 1000 })), [km, sec, bpm] = run.card.track.at(-1);
  assert.ok(Math.abs(km - 3) < 0.01, `km ${km}`);
  assert.ok(Math.abs(sec - 1000) <= 1, `sec ${sec}`);
  assert.equal(Math.round(bpm), 150);
  assert.equal(run.steps, 2800);
  assert.equal(run.power[500], 200);
});
test("the map leaves out 200 m at both ends", async () => {
  const { route } = (await read(fit({ seconds: 1000 }))).card; // 3000 m, so 1/15 at each end is hidden
  assert.ok(route[0][0] > 0.066 && route.at(-1)[0] < 0.934, `${route[0][0]} to ${route.at(-1)[0]}`);
});
test("a pause does not count", async () => {
  const run = await read(fit({ seconds: 1000, pause: 600 }));
  assert.ok(Math.abs(run.seconds - 1000) < 3, `seconds ${run.seconds}`);
});
test("a treadmill file with no power, map or heart rate still works", async () => {
  const run = await read(fit({ seconds: 600, power: false, gps: false, hr: false }));
  assert.deepEqual(run.card.route, []);
  assert.equal(run.card.track.at(-1)[2], null);
  assert.equal(new Set(run.power).size, 1);
});
test("reads .fit.gz", async () => { assert.equal((await read(gzipSync(fit({ seconds: 600 })))).steps, 1680); });
test("explains files it cannot use", async () => {
  await assert.rejects(read(Buffer.from('<?xml version="1.0"?><gpx version="1.1"></gpx>')), /GPX/);
  await assert.rejects(read(Buffer.from("hello, this is not a run")), /not a FIT/);
  await assert.rejects(read(fit({ seconds: 20 })), /too short/);
});
test("the colour stays between an empty sheet and a solid block", () => {
  const amount = (watts, hours) => { // the raw amount times the strength, for even runs
    const run = { seconds: hours * 3600, steps: hours * 7500, power: Array(hours * 3600).fill(watts) }, raw = { 60: 0.2, 120: 8.4, 200: 23.5 }[watts] * hours;
    return raw * strength(run);
  };
  assert.ok(amount(60, 1) > 2 && amount(200, 4) < 22, amount(60, 1) + " to " + amount(200, 4));
  assert.ok(amount(120, 2) > amount(120, 1) && amount(200, 1) > amount(120, 1));
});
