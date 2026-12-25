// The sheet. Pastel fills the high points of the paper first, so thin colour looks like dust.
import { BOX, random } from "./sim.js";
import { PARTS } from "./shake.js";
export const PX = 980;
export const SETS = {
  sea: ["#2f7fa8", "#1f5a8a", "#58aeb8", "#9fd0d2", "#173b63"], forest: ["#2f8f66", "#1c6b50", "#6fb48a", "#a9c97f", "#12453a"],
  lavender: ["#8a72b8", "#66509a", "#b295cf", "#d8b4d6", "#41336e"], sunset: ["#e2734f", "#c94f58", "#f0a35e", "#f6c98a", "#8f3550"],
  earth: ["#a9674a", "#7d4836", "#c98f63", "#dfbd8c", "#4d2f29"], mist: ["#6f8296", "#4e6076", "#98a8b4", "#c3cbd0", "#2c3a4c"] };
export const PAPERS = { white: { ground: [250, 250, 248], ink: "#34373b" }, black: { ground: [38, 39, 42], ink: "#e3e2dd" } };
const WEAR = 10e-6, GAIN = 6.85, JITTER = 0.0022; // tuned by eye
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function blur(src,w,r){const n=Math.ceil(3*r),k=[];let s=0;for(let i=-n;i<=n;i++){k.push(Math.exp(-((i/r)**2)/2));s+=k[i+n]}
 const pass=(a,st,nx)=>{const o=new Float32Array(a.length);for(let l=0;l<w;l++)for(let i=0;i<w;i++){let v=0;for(let j=-n;j<=n;j++){let q=i+j;if(q<0)q=-q;else if(q>=w)q=2*w-2-q;v+=k[j+n]/s*a[l*nx+q*st]}o[l*nx+i*st]=v}return o};return pass(pass(src,1,w),w,1)}
function rank(a){let lo=1/0,hi=-1/0;for(const v of a){if(v<lo)lo=v;if(v>hi)hi=v}const n=new Uint32Array(8193),at=(v)=>Math.floor((v-lo)/(hi-lo)*8191);for(const v of a)n[at(v)+1]++;for(let i=1;i<8193;i++)n[i]+=n[i-1];return a.map((v)=>n[at(v)]/a.length)}
const R=random(7),noise=()=>Float32Array.from({length:PX*PX},R),coarse=blur(noise(),PX,3);
const tooth=rank(blur(noise(),PX,.75).map((v,i)=>v+.5*coarse[i])),pick=rank(blur(noise(),PX,.8));
const KN=5,KER=[];{let s=0;for(let y=-KN;y<=KN;y++)for(let x=-KN;x<=KN;x++){const v=Math.exp(-(x*x+y*y)/8);KER.push(v);s+=v}KER.forEach((v,i)=>KER[i]=v/s)}

/** A sheet that grows. parts is a list of 24 contact lists; fraction is the share of the run they cover. */
export function sheet() {
  const c = document.createElement("canvas"); c.width = c.height = PX;
  const g = c.getContext("2d"), img = g.createImageData(PX, PX), lay = [0, 1, 2, 3, 4].map(() => new Float32Array(PX * PX));
  let source = null, k = 0, n = 0, rnd, look = "", row = 0, clean = 0;
  return {
    canvas: c,
    /** Shows the first p of the run. live: new colour shows in 4 bands, one for each frame, so a frame stays short. */
    to(p, art, set, paper, live) {
      const z = Math.min(PARTS - 1, Math.floor(p * PARTS)), end = Math.round((p * PARTS - z) * ((art.parts[z]?.length ?? 0) / 4));
      const again = source !== art.parts || z < k || (z === k && end < n), same = look === set + paper;
      if (!again && same && z === k && end === n && clean >= 4) return c;
      if (again) { lay.forEach((l) => l.fill(0)); source = art.parts; k = n = 0; rnd = random(1); }
      const before = [k, n].join();
      for (; k <= z; k++, n = 0) {
        const e = art.parts[k] ?? [], stop = k === z ? end : e.length / 4;
        for (; n < stop; n++) {
          const i = n * 4, L = lay[e[i + 2]], w = (e[i + 3] * GAIN * art.strength) / 12 / art.fraction;
          for (let j = 0; j < 12; j++) { // an edge rubs an area, not a point
            const x = Math.floor(((e[i] + JITTER * rnd.normal()) / BOX.x) * PX), y = Math.floor((1 - (e[i + 1] + JITTER * rnd.normal()) / BOX.y) * PX);
            if (x < KN || y < KN || x >= PX - KN || y >= PX - KN) continue;
            for (let b = -KN, q = 0; b <= KN; b++) for (let a = -KN, o = (y + b) * PX + x - KN; a <= KN; a++) L[o++] += w * KER[q++];
          }
        }
        if (k === z) break;
      }
      const all = !live || again || !same, y0 = all ? 0 : row, y1 = all ? PX : row + PX / 4;
      clean = all ? 4 : [k, n].join() === before ? clean + 1 : 1; row = (row + PX / 4) % PX; look = set + paper;
      const col = SETS[set].map(rgb), ground = PAPERS[paper].ground, d = img.data, [l0, l1, l2, l3, l4] = lay;
      for (let i = y0 * PX, o = i * 4; i < y1 * PX; i++, o += 4) {
        const sum = l0[i] + l1[i] + l2[i] + l3[i] + l4[i], grain = (tooth[i] - 0.5) * 7;
        let ink = 0, j = 0;
        if (sum > 0) ink = Math.min(1, Math.max(0, (1 - Math.exp(-sum / WEAR) - tooth[i]) * 6));
        if (ink) { const v = pick[i] * sum; let s = l0[i]; if (s < v) { s += l1[i]; j = 1; if (s < v) { s += l2[i]; j = 2; if (s < v) { s += l3[i]; j = 3; if (s < v) j = 4; } } } }
        for (let m = 0; m < 3; m++) d[o + m] = (ground[m] + grain) * (1 - ink) + col[j][m] * ink;
        d[o + 3] = 255;
      }
      g.putImageData(img, 0, 0, 0, y0, PX, y1 - y0);
      return c;
    },
  };
}
const EMPTY = { parts: [], fraction: 1, strength: 1 }, bare = {};
/** Paper with no colour on it, for the border of the card. */
export const blank = (paper) => (bare[paper] ??= sheet().to(0, EMPTY, "sea", paper));
