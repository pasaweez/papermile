import sampleUrl from "./sample.json?url";
import { PARTS, shake, share, strength, warm } from "./shake.js";
import { SETS, sheet } from "./paper.js";
import { at, draw, CH, CW, END, T1, VH, VW, X, Y } from "./film.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage"), g = stage.getContext("2d"), paper = sheet(), look = { set: "sea", paper: "white", map: true };
const still = matchMedia("(prefers-reduced-motion: reduce)");
let art = null, mine = false, T = 0, last = 0, held = false, toEnd = false, stop = null, picture = null, timer = 0, load = 0;

const ready = () => { let n = 0; while (n < PARTS && art.parts[n]) n++; return n; }; // parts that are there, without a gap
function say(text, bad = false) { if ($("state").textContent !== text) $("state").textContent = text; $("state").classList.toggle("bad", bad); }
function show() {
  if (!art) return;
  draw(g, stage.width, T, paper, art, look, !held);
  const done = T >= T1;
  $("keep").hidden = !(done && mine); $("again").hidden = !done; $("hold").hidden = $("skip").hidden = done;
}
function size() {
  const w = Math.round(stage.clientWidth * Math.min(2, devicePixelRatio || 1));
  stage.width = w; stage.height = Math.round((w * VH) / VW); show();
}
function finish() { // builds the picture file before the tap, because phones allow sharing only right after a tap
  picture = null; clearTimeout(timer);
  if (mine && T >= END) timer = setTimeout(async () => { const now = art, file = await save(); if (now === art) picture = file; }, 200);
}
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (art && !held && T < END) {
    const have = ready();
    const next = toEnd ? (have === PARTS ? END : T) : Math.min(END, T + dt);
    if (next > T && at(next) * PARTS <= have) { // never ahead of the physics
      T = next; show();
      if (mine) say("");
      if (T >= END) finish();
    } else if (mine) say(`Shaking the pastels: ${art.parts.filter(Boolean).length} of ${PARTS}`);
  }
  requestAnimationFrame(tick);
}
function play(from = 0) { T = from; held = false; $("hold").textContent = "hold"; toEnd = still.matches; picture = null; show(); }

function save() {
  const k = 20, c = document.createElement("canvas"), o = document.createElement("canvas");
  c.width = VW * k; c.height = VH * k; o.width = CW * k; o.height = CH * k;
  draw(c.getContext("2d"), c.width, END, paper, art, look);
  o.getContext("2d").drawImage(c, -X * k, -Y * k);
  return new Promise((done) => o.toBlob((b) => done(new File([b], "jostle.png", { type: "image/png" })), "image/png"));
}
async function keep() {
  const file = picture ?? (await save());
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a"), url = URL.createObjectURL(file);
  a.href = url; a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function open(file) {
  if (!file) return;
  const id = ++load;
  say("Reading the file");
  try {
    const { readRun } = await import("./fit.js");
    const run = await readRun(await file.arrayBuffer());
    if (id !== load) return; // a newer file came in
    stop?.();
    const next = { parts: [], fraction: share(run.seconds), strength: strength(run), card: run.card };
    stop = shake(run, (i, part) => { next.parts[i] = part; }, (e) => { console.error(e); if (art === next) { held = true; say("The physics did not start in this browser. Try a newer one.", true); } });
    art = next; mine = true;
    $("sample").hidden = true; $("choose").textContent = "another run"; $("map").hidden = !run.card.route.length;
    play();
  } catch (e) {
    if (id !== load) return;
    if (!e.isRun) console.error(e);
    say(e.isRun ? e.message : "The file could not be read.", true);
  }
}

async function sample() {
  const id = load, d = await (await fetch(sampleUrl)).json();
  const bytes = Uint8Array.from(atob(d.marks), (c) => c.charCodeAt(0));
  const m = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const parts = d.ends.slice(1).map((end, k) => {
    const from = d.ends[k], e = new Float32Array((end - from) * 4);
    for (let i = from, o = 0; i < end; i++) { e[o++] = (m[i * 3] / 255) * 0.07; e[o++] = (m[i * 3 + 1] / 255) * 0.07; e[o++] = m[i * 3 + 2] >> 5; e[o++] = 10 ** ((m[i * 3 + 2] & 31) / 5 - 9); }
    return e;
  });
  if (id === load && !art) { art = { parts, fraction: 0.3, strength: 1, card: d.card }; play(); }
}

for (const n in SETS) {
  const b = document.createElement("button");
  b.setAttribute("aria-label", n); b.setAttribute("aria-pressed", n === look.set);
  SETS[n].forEach((c, i) => { const e = document.createElement("i"); e.style.cssText = `background:${c};height:${[28, 23, 19, 16, 14][i]}px`; b.append(e); });
  b.onclick = () => pick("sets", b, "set", n);
  $("sets").append(b);
}
function pick(group, button, key, value) {
  look[key] = value;
  for (const x of $(group).children) x.setAttribute("aria-pressed", x === button);
  show(); finish();
}
for (const b of $("papers").children) b.onclick = () => pick("papers", b, "paper", b.dataset.paper);
$("map").onclick = () => { look.map = !look.map; $("map").setAttribute("aria-pressed", look.map); show(); finish(); };
$("choose").onclick = () => { warm(); $("file").click(); };
$("file").onchange = (e) => { open(e.target.files[0]); e.target.value = ""; };
$("again").onclick = () => play();
$("hold").onclick = () => { held = !held; $("hold").textContent = held ? "go on" : "hold"; show(); };
$("skip").onclick = () => { held = false; toEnd = true; $("hold").textContent = "hold"; };
$("keep").onclick = keep;
let inside = 0;
const files = (e) => e.dataTransfer?.types.includes("Files");
addEventListener("dragenter", (e) => { if (files(e)) { inside++; warm(); document.body.classList.add("over"); } });
addEventListener("dragleave", (e) => { if (files(e) && --inside <= 0) { inside = 0; document.body.classList.remove("over"); } });
addEventListener("dragover", (e) => { if (files(e)) e.preventDefault(); });
addEventListener("drop", (e) => { if (!files(e)) return; e.preventDefault(); inside = 0; document.body.classList.remove("over"); open(e.dataTransfer.files[0]); });
addEventListener("resize", size);

await document.fonts.load("500 20px Hand");
size();
requestAnimationFrame((now) => { last = now; tick(now); });
sample().catch((e) => { console.error(e); if (!art) say("The sample did not load, but you can still choose a run file.", true); });
