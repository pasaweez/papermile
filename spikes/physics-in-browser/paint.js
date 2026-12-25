// Turns contacts into a picture. Pastel fills the high points of the paper first, so thin colour looks like dust.
import { random } from "./sim.js";
const WEAR = 10e-6; // how much wear fills most of the paper. Tuned by eye.

function blur(src, w, h, r) {
  const n = Math.ceil(3 * r), k = Float32Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-(((i - n) / r) ** 2) / 2));
  const sum = k.reduce((a, b) => a + b); k.forEach((v, i) => (k[i] = v / sum));
  const pass = (a, len, lines, step, next) => {
    const out = new Float32Array(a.length);
    for (let l = 0; l < lines; l++) for (let i = 0; i < len; i++) {
      let v = 0;
      for (let j = -n; j <= n; j++) { let q = i + j; if (q < 0) q = -q; else if (q >= len) q = 2 * len - 2 - q; v += k[j + n] * a[l * next + q * step]; }
      out[l * next + i * step] = v;
    }
    return out;
  };
  return pass(pass(src, w, h, 1, w), h, w, w, 1);
}

function rank(a) { // spreads the values evenly over 0 to 1
  let lo = Infinity, hi = -Infinity; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const B = 8192, bins = new Uint32Array(B + 1), at = (v) => Math.floor(((v - lo) / (hi - lo)) * (B - 1));
  for (const v of a) bins[at(v) + 1]++;
  for (let i = 1; i <= B; i++) bins[i] += bins[i - 1];
  return a.map((v) => bins[at(v)] / a.length);
}

export function paint(parts, { box, fraction, colours, ground, px = 14000, seed = 1 }) {
  const w = Math.round(box.x * px), h = Math.round(box.y * px), rnd = random(seed), N = 12;
  const noise = () => Float32Array.from({ length: w * h }, rnd);
  const layers = Array.from({ length: 5 }, () => new Float32Array(w * h));
  for (const e of parts) for (let i = 0; i < e.length; i += 4) for (let j = 0; j < N; j++) { // an edge rubs an area, not a point
    const x = Math.floor((e[i] + 0.0022 * rnd.normal()) * px), y = Math.floor((box.y - e[i + 1] + 0.0022 * rnd.normal()) * px);
    if (x >= 0 && x < w && y >= 0 && y < h) layers[e[i + 2]][y * w + x] += e[i + 3] / N / fraction;
  }
  const soft = layers.map((l) => blur(l, w, h, 2));
  const fine = blur(noise(), w, h, 0.75), coarse = blur(noise(), w, h, 3);
  const tooth = rank(fine.map((v, i) => v + 0.5 * coarse[i])), pick = rank(blur(noise(), w, h, 0.8));
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    let d = 0; for (const l of soft) d += l[i];
    const ink = Math.min(1, Math.max(0, (1 - Math.exp(-d / WEAR) - tooth[i]) * 6));
    let j = 0, sum = soft[0][i]; while (j < 4 && sum < pick[i] * d) sum += soft[++j][i]; // shades sit side by side, as grains
    for (let c = 0; c < 3; c++) rgba[i * 4 + c] = ground[c] * (1 - ink) + colours[j][c] * ink;
    rgba[i * 4 + 3] = 255;
  }
  return new ImageData(rgba, w, h);
}
