// Builds small FIT files by hand, so no real run is needed.
const EPOCH = 631065600,
  START = Date.UTC(2026, 0, 2, 3) / 1000 - EPOCH,
  SEMI = 2 ** 31 / 180;
function crc(bytes: number[]) {
  const t = [
    0, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00,
    0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400,
  ];
  let c = 0;
  for (const b of bytes)
    for (const n of [b & 15, b >> 4]) c = ((c >> 4) & 0xfff) ^ t[c & 15] ^ t[n];
  return c;
}
const le = (v: number, n: number) =>
  Array.from({ length: n }, (_, i) =>
    Number((BigInt.asUintN(64, BigInt(Math.round(v))) >> BigInt(8 * i)) & 255n),
  );
/** fields: [number, size, base type] */
const define = (local: number, global: number, fields: number[][]) => [
  0x40 | local,
  0,
  0,
  ...le(global, 2),
  fields.length,
  ...fields.flat(),
];
export function fitFile({
  seconds,
  power = true,
  gps = true,
  hr = true,
  pause = 0,
  // 3 m/s straight to the north, with an even effort
  place = (s) => [0, s * 3],
  beats = () => 150,
  watts = () => 200,
}: {
  seconds: number;
  power?: boolean;
  gps?: boolean;
  hr?: boolean;
  pause?: number;
  /** Metres to the east and to the north of the start, at a second of the run. */
  place?: (s: number) => [east: number, north: number];
  beats?: (s: number) => number;
  watts?: (s: number) => number;
}) {
  const f = [
    [253, 4, 0x86],
    [5, 4, 0x86],
    [6, 2, 0x84],
  ];
  if (hr) f.push([3, 1, 0x02]);
  if (power) f.push([7, 2, 0x84]);
  if (gps) f.push([0, 4, 0x85], [1, 4, 0x85]);
  const body = [...define(0, 20, f)];
  for (let s = 0; s <= seconds; s++) {
    const t = START + s + (s > seconds / 2 ? pause : 0);
    body.push(0, ...le(t, 4), ...le(s * 300, 4), ...le(3000, 2));
    if (hr) body.push(Math.round(beats(s)));
    if (power) body.push(...le(watts(s), 2));
    if (gps) {
      const [east, north] = place(s);
      const lon = 20 + east / (111320 * Math.cos((10 * Math.PI) / 180));
      body.push(...le((10 + north / 111320) * SEMI, 4), ...le(lon * SEMI, 4));
    }
  }
  const g = [
    [253, 4, 0x86],
    [2, 4, 0x86],
    [7, 4, 0x86],
    [8, 4, 0x86],
    [9, 4, 0x86],
    [10, 4, 0x86],
    [5, 1, 0],
  ];
  body.push(
    ...define(1, 18, g),
    1,
    ...le(START + seconds + pause, 4),
    ...le(START, 4),
    ...le((seconds + pause) * 1000, 4),
    ...le(seconds * 1000, 4),
    ...le(seconds * 300, 4),
    ...le(seconds * 1.4, 4),
    1,
  );
  const head = [
    14,
    0x10,
    ...le(2132, 2),
    ...le(body.length, 4),
    ...new TextEncoder().encode('.FIT'),
  ];
  const all = [...head, ...le(crc(head), 2), ...body];
  return Uint8Array.from([...all, ...le(crc(all), 2)]);
}
