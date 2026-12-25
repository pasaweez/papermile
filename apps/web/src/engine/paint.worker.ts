// Works out, once for each run, when every grain of the paper takes colour. Runs in a worker.
// Pastel fills the high points of the paper first, so thin colour looks like dust.
// The result is 4 bytes for each grain: when it starts (255 is never), how full it gets, which
// pastel, and how high it is.
import { PARTS, PX } from './constants.ts';
import type { PaintAnswer, PaintJob, PaintStart } from './dust.ts';
import { random } from './random.ts';
import { BOX } from './sim.ts';

// Tuned by eye.
const WEAR = 10e-6;
const GAIN = 6.85;
const JITTER = 0.0022;
const NEVER = 255;
const N = PX * PX;

/** A Gaussian blur: rows, then columns. The edges mirror. */
function blur(source: Float32Array, r: number) {
  const n = Math.ceil(3 * r);
  const kernel: number[] = [];
  let sum = 0;
  for (let i = -n; i <= n; i++) {
    kernel.push(Math.exp(-((i / r) ** 2) / 2));
    sum += kernel[i + n];
  }
  for (let i = 0; i <= 2 * n; i++) kernel[i] /= sum;
  const pass = (a: Float32Array, step: number, next: number) => {
    const out = new Float32Array(N);
    const line = new Float64Array(PX + 2 * n);
    for (let l = 0; l < PX; l++) {
      const from = l * next;
      for (let i = 0; i < PX; i++) line[i + n] = a[from + i * step];
      for (let i = 1; i <= n; i++) {
        line[n - i] = line[n + i];
        line[n + PX - 1 + i] = line[n + PX - 1 - i];
      }
      for (let i = 0; i < PX; i++) {
        let v = 0;
        for (let j = 0; j <= 2 * n; j++) v += kernel[j] * line[i + j];
        out[from + i * step] = v;
      }
    }
    return out;
  };
  return pass(pass(source, 1, PX), PX, 1);
}

/** Replaces each value with its rank, 0 to 1, so every height is as common as the others. */
function rank(a: Float32Array) {
  const BINS = 8192;
  let low = Infinity;
  let high = -Infinity;
  for (const v of a) {
    if (v < low) low = v;
    if (v > high) high = v;
  }
  const below = new Uint32Array(BINS + 1);
  const bin = (v: number) =>
    Math.floor(((v - low) / (high - low)) * (BINS - 1));
  for (const v of a) below[bin(v) + 1]++;
  for (let i = 1; i <= BINS; i++) below[i] += below[i - 1];
  return a.map((v) => below[bin(v)] / a.length);
}

const grain = random(7);
function noise() {
  const a = new Float32Array(N);
  for (let i = 0; i < N; i++) a[i] = grain();
  return a;
}
// The order of these three lines decides every grain, because they share one source of noise.
const coarse = blur(noise(), 3);
const tooth = rank(blur(noise(), 0.75).map((v, i) => v + 0.5 * coarse[i]));
const pick = rank(blur(noise(), 0.8));
/** The rubbing that reaches the top of each grain. */
const need = tooth.map((v) => -Math.log(1 - v) * WEAR);

// An edge rubs a small round area.
const REACH = 5;
const area: number[] = [];
{
  let sum = 0;
  for (let y = -REACH; y <= REACH; y++)
    for (let x = -REACH; x <= REACH; x++) {
      const v = Math.exp(-(x * x + y * y) / 8);
      area.push(v);
      sum += v;
    }
  area.forEach((v, i) => (area[i] = v / sum));
}

const layers = [0, 1, 2, 3, 4].map(() => new Float32Array(N));
const total = new Float32Array(N);
const start = new Uint8Array(N).fill(NEVER);
let job: PaintStart = { id: 0, fraction: 1, strength: 1 };
let parts: (Float32Array | null)[] = [];
let done = 0;
let jitter = random(1);
let waiting = false;
let early = false;

function begin(next: PaintStart) {
  job = next;
  parts = [];
  done = 0;
  early = false;
  jitter = random(1);
  for (const layer of layers) layer.fill(0);
  total.fill(0);
  start.fill(NEVER);
}

/** contacts: x, y, stick, wear, x, y, ... */
function rub(contacts: Float32Array) {
  for (let i = 0; i < contacts.length; i += 4) {
    const layer = layers[contacts[i + 2]];
    const wear = (contacts[i + 3] * GAIN * job.strength) / 12 / job.fraction;
    const now = Math.round(((done + i / contacts.length) / PARTS) * 254);
    for (let j = 0; j < 12; j++) {
      const x = Math.floor(
        ((contacts[i] + JITTER * jitter.normal()) / BOX.x) * PX,
      );
      const y = Math.floor(
        (1 - (contacts[i + 1] + JITTER * jitter.normal()) / BOX.y) * PX,
      );
      if (x < REACH || y < REACH || x >= PX - REACH || y >= PX - REACH)
        continue;
      for (let b = -REACH, q = 0; b <= REACH; b++) {
        let o = (y + b) * PX + x - REACH;
        for (let a = -REACH; a <= REACH; a++, o++, q++) {
          const v = wear * area[q];
          layer[o] += v;
          if ((total[o] += v) > need[o] && start[o] === NEVER) start[o] = now;
        }
      }
    }
  }
}

function send() {
  waiting = false;
  const grains = new Uint8Array(N * 4);
  const [l0, l1, l2, l3] = layers;
  for (let i = 0, o = 0; i < N; i++, o += 4) {
    grains[o] = start[i];
    grains[o + 3] = tooth[i] * 255;
    if (start[i] === NEVER) continue;
    const full = (1 - Math.exp(-total[i] / WEAR) - tooth[i]) * 6;
    grains[o + 1] = 255 * Math.min(1, Math.max(0, full));
    // Shades sit side by side, as grains.
    const want = pick[i] * total[i];
    let sum = l0[i];
    let shade = 0;
    if (sum < want) {
      sum += l1[i];
      shade = 1;
      if (sum < want) {
        sum += l2[i];
        shade = 2;
        if (sum < want) {
          sum += l3[i];
          shade = 3;
          if (sum < want) shade = 4;
        }
      }
    }
    grains[o + 2] = shade;
  }
  postMessage({ id: job.id, done, grains } satisfies PaintAnswer, {
    transfer: [grains.buffer],
  });
}

onmessage = ({ data }: MessageEvent<PaintJob>) => {
  if ('start' in data) return begin(data.start);
  parts[data.index] = data.part;
  const before = done;
  // In the order of the run.
  for (let part = parts[done]; part; part = parts[done]) {
    rub(part);
    parts[done++] = null;
  }
  if (done >= 3 && !early) {
    early = true; // enough to start the film
    send();
  } else if (done > before && !waiting) {
    waiting = true;
    setTimeout(send);
  }
};
send(); // the bare paper
