// Works out, once for each run, when every grain of the paper takes colour. Runs in a worker.
// Pastel fills the high points of the paper first, so thin colour looks like dust.
// The result is 4 bytes for each grain: when it starts (255 is never), how full it gets, which pastel, and how high it is.
import { BOX, random } from "./sim.js";
import { PX } from "./paper.js";
import { PARTS } from "./shake.js";
const WEAR = 10e-6, GAIN = 6.85, JITTER = 0.0022; // tuned by eye
function blur(src, w, r) { // rows, then columns. The edges mirror.
  const n = Math.ceil(3 * r), k = []; let sum = 0;
  for (let i = -n; i <= n; i++) { k.push(Math.exp(-((i / r) ** 2) / 2)); sum += k[i + n]; }
  for (let i = 0; i <= 2 * n; i++) k[i] /= sum;
  const pass = (a, step, next) => {
    const o = new Float32Array(a.length), line = new Float64Array(w + 2 * n);
    for (let l = 0; l < w; l++) {
      const from = l * next;
      for (let i = 0; i < w; i++) line[i + n] = a[from + i * step];
      for (let i = 1; i <= n; i++) { line[n - i] = line[n + i]; line[n + w - 1 + i] = line[n + w - 1 - i]; }
      for (let i = 0; i < w; i++) { let v = 0; for (let j = 0; j <= 2 * n; j++) v += k[j] * line[i + j]; o[from + i * step] = v; }
    }
    return o;
  };
  return pass(pass(src, 1, w), w, 1);
}
function rank(a){let lo=1/0,hi=-1/0;for(const v of a){if(v<lo)lo=v;if(v>hi)hi=v}const n=new Uint32Array(8193),at=(v)=>Math.floor((v-lo)/(hi-lo)*8191);for(const v of a)n[at(v)+1]++;for(let i=1;i<8193;i++)n[i]+=n[i-1];return a.map((v)=>n[at(v)]/a.length)}
const R=random(7),noise=()=>{const a=new Float32Array(PX*PX);for(let i=0;i<a.length;i++)a[i]=R();return a},coarse=blur(noise(),PX,3);
const tooth=rank(blur(noise(),PX,.75).map((v,i)=>v+.5*coarse[i])),pick=rank(blur(noise(),PX,.8));
const KN=5,KER=[];{let s=0;for(let y=-KN;y<=KN;y++)for(let x=-KN;x<=KN;x++){const v=Math.exp(-(x*x+y*y)/8);KER.push(v);s+=v}KER.forEach((v,i)=>KER[i]=v/s)}



const N = PX * PX, layers = [0, 1, 2, 3, 4].map(() => new Float32Array(N)), total = new Float32Array(N), start = new Uint8Array(N).fill(255);
const need = tooth.map((v) => -Math.log(1 - v) * WEAR); // the rubbing that reaches the top of this grain
let art = { id: 0, fraction: 1, strength: 1 }, parts = [], k = 0, rnd = random(1), waiting = false, early = false;

function rub(e) {
  for (let i = 0; i < e.length; i += 4) {
    const L = layers[e[i + 2]], w = (e[i + 3] * GAIN * art.strength) / 12 / art.fraction, now = Math.round(((k + i / e.length) / PARTS) * 254);
    for (let j = 0; j < 12; j++) { // an edge rubs an area, not a point
      const x = Math.floor(((e[i] + JITTER * rnd.normal()) / BOX.x) * PX), y = Math.floor((1 - (e[i + 1] + JITTER * rnd.normal()) / BOX.y) * PX);
      if (x < KN || y < KN || x >= PX - KN || y >= PX - KN) continue;
      for (let b = -KN, q = 0; b <= KN; b++) for (let a = -KN, o = (y + b) * PX + x - KN; a <= KN; a++, o++, q++) {
        const v = w * KER[q];
        L[o] += v;
        if ((total[o] += v) > need[o] && start[o] === 255) start[o] = now;
      }
    }
  }
}
function send() {
  waiting = false;
  const d = new Uint8Array(N * 4), [l0, l1, l2, l3] = layers;
  for (let i = 0, o = 0; i < N; i++, o += 4) {
    let j = 0;
    d[o] = start[i]; d[o + 3] = tooth[i] * 255;
    if (start[i] === 255) continue;
    d[o + 1] = 255 * Math.min(1, Math.max(0, (1 - Math.exp(-total[i] / WEAR) - tooth[i]) * 6));
    const v = pick[i] * total[i]; let s = l0[i]; // shades sit side by side, as grains
    if (s < v) { s += l1[i]; j = 1; if (s < v) { s += l2[i]; j = 2; if (s < v) { s += l3[i]; j = 3; if (s < v) j = 4; } } }
    d[o + 2] = j;
  }
  postMessage({ id: art.id, done: k, grains: d }, [d.buffer]);
}
onmessage = ({ data: m }) => {
  if (m.start) { art = m.start; parts = []; k = 0; early = false; rnd = random(1); for (const l of [...layers, total]) l.fill(0); start.fill(255); return; }
  parts[m.index] = m.part;
  const before = k;
  for (; parts[k]; k++) { rub(parts[k]); parts[k] = null; } // in the order of the run
  if (k >= 3 && !early) { early = true; send(); } // enough to start the film
  else if (k > before && !waiting) { waiting = true; setTimeout(send); }
};
send(); // the bare paper
