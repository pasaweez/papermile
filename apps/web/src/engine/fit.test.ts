import { gzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { readRun } from './fit.ts';
import { strength } from './shake.ts';
import { fitFile } from './testing/fit-file.ts';

const read = (bytes: Uint8Array) => readRun(new Blob([new Uint8Array(bytes)]));
const lastOf = <T>(list: T[]) => list[list.length - 1];

test('reads distance, time, heart rate, steps and power', async () => {
  const run = await read(fitFile({ seconds: 1000 })),
    [km, sec, bpm] = lastOf(run.card.track);
  expect(km).toBeCloseTo(3, 1);
  expect(Math.abs(sec - 1000)).toBeLessThanOrEqual(1);
  expect(Math.round(bpm!)).toBe(150);
  expect(run.steps).toBe(2800);
  expect(run.power[500]).toBe(200);
});
test('the map leaves out 200 m at both ends', async () => {
  const { route } = (await read(fitFile({ seconds: 1000 }))).card; // 3000 m, so 1/15 at each end is hidden
  expect(route[0][0]).toBeGreaterThan(0.066);
  expect(lastOf(route)[0]).toBeLessThan(0.934);
});
test('a pause does not count', async () => {
  const run = await read(fitFile({ seconds: 1000, pause: 600 }));
  expect(Math.abs(run.seconds - 1000)).toBeLessThan(3);
});
test('a treadmill file with no power, map or heart rate still works', async () => {
  const run = await read(
    fitFile({ seconds: 600, power: false, gps: false, hr: false }),
  );
  expect(run.card.route).toEqual([]);
  expect(lastOf(run.card.track)[2]).toBeNull();
  expect(new Set(run.power).size).toBe(1);
});
test('reads .fit.gz', async () => {
  expect((await read(gzipSync(fitFile({ seconds: 600 })))).steps).toBe(1680);
});
test('stops at a small file that unpacks to a huge one', async () => {
  await expect(read(gzipSync(Buffer.alloc(60e6)))).rejects.toMatchObject({
    problem: 'not-fit',
  });
});
test('explains files it cannot use', async () => {
  await expect(
    read(Buffer.from('<?xml version="1.0"?><gpx version="1.1"></gpx>')),
  ).rejects.toMatchObject({ problem: 'gpx-or-tcx' });
  await expect(
    read(Buffer.from('hello, this is not a run')),
  ).rejects.toMatchObject({ problem: 'not-fit' });
  await expect(
    read(gzipSync(fitFile({ seconds: 600 })).subarray(0, 400)),
  ).rejects.toMatchObject({ problem: 'damaged' });
  await expect(read(fitFile({ seconds: 20 }))).rejects.toMatchObject({
    problem: 'too-short',
  });
});
test('the colour stays between an empty sheet and a solid block', () => {
  const amount = (watts: 60 | 120 | 200, hours: number) => {
    // the raw amount times the strength, for even runs
    const run = {
        seconds: hours * 3600,
        steps: hours * 7500,
        power: Array<number>(hours * 3600).fill(watts),
      },
      raw = { 60: 0.2, 120: 8.4, 200: 23.5 }[watts] * hours;
    return raw * strength(run);
  };
  expect(amount(60, 1)).toBeGreaterThan(2);
  expect(amount(200, 4)).toBeLessThan(22);
  expect(amount(120, 2)).toBeGreaterThan(amount(120, 1));
  expect(amount(200, 1)).toBeGreaterThan(amount(120, 1));
});
