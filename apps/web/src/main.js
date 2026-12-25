import {
  drawCard,
  drawSheet,
  END,
  FULL,
  PICTURE,
  shareAt,
  SHEET,
  VIEW,
} from './engine/card.ts';
import { PARTS } from './engine/constants.ts';
import { createDust } from './engine/dust.ts';
import { SETS } from './engine/palette.ts';
import { loadSample } from './engine/sample.ts';
import { createShaker, share, strength } from './engine/shake.ts';

const PROBLEMS = {
  'gpx-or-tcx':
    'That is a GPX or TCX file. It has no steps in it. On Strava, choose Export Original.',
  'not-fit': 'That is not a FIT file.',
  damaged: 'The file is damaged, so it could not be read.',
  'too-short': 'This run is too short. It needs at least one minute.',
  'no-distance': 'This file has no distance in it.',
};
const shaker = createShaker();
const $ = (id) => document.getElementById(id);
const stage = $('stage'),
  g = stage.getContext('2d'),
  look = { set: 'sea', paper: 'white', map: true };
const still = matchMedia('(prefers-reduced-motion: reduce)');
let art = null,
  mine = false,
  T = 0,
  last = 0,
  held = false,
  toEnd = false,
  picture = null,
  timer = 0,
  load = 0,
  flowing = false,
  back = null,
  backKey = '',
  dust,
  lettering = false,
  grained = false;
const blanks = {};
try {
  dust = createDust($('dust'));
} catch (e) {
  $('state').textContent =
    'This browser cannot draw the dust, because WebGL is off.';
  throw e;
}

// Starts the film only when the physics will stay ahead of it, so the film does not stop in the middle
function enough(have, now) {
  if (have === PARTS) return true;
  const n = art.got.filter(Boolean),
    left = PARTS - n.length;
  if (have < 3 || n.length < 6) return false;
  return (left * (now - Math.min(...n))) / (n.length - 1) < 8000;
}
function say(text, bad = false) {
  if ($('state').textContent !== text) $('state').textContent = text;
  $('state').classList.toggle('bad', bad);
}
function show() {
  const key = [look.paper, stage.width, dust.hasPaper].join();
  if (backKey !== key) {
    backKey = key;
    back = drawSheet(
      stage.width,
      dust.hasPaper ? (blanks[look.paper] ??= dust.blank(look.paper)) : null,
      look.paper,
    );
  }
  drawCard(g, T, back, lettering ? art?.card : null, look);
  if (dust.hasPaper) dust.show(shareAt(T), look);
  if (!art) return;
  const done = T >= FULL;
  $('keep').hidden = !(done && mine);
  $('again').hidden = !done;
  $('hold').hidden = $('skip').hidden = done;
}
function size() {
  const w = Math.round(stage.clientWidth * Math.min(2, devicePixelRatio || 1));
  stage.width = w;
  stage.height = Math.round((w * VIEW.height) / VIEW.width);
  show();
}
function finish() {
  // builds the picture file before the tap, because phones allow sharing only right after a tap
  picture = null;
  clearTimeout(timer);
  if (mine && T >= END)
    timer = setTimeout(async () => {
      const now = art,
        file = await save();
      if (now === art) picture = file;
    }, 200);
}
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (art && !held && T < END) {
    const have = dust.ready;
    flowing ||= enough(have, now);
    const next = !flowing
      ? T
      : toEnd
        ? have === PARTS
          ? END
          : T
        : Math.min(END, T + dt);
    if (next > T && shareAt(next) * PARTS <= have) {
      // never ahead of the physics
      T = next;
      show();
      if (mine) say('');
      if (T >= END) finish();
    } else if (mine)
      say(`Shaking the pastels: ${art.got.filter(Boolean).length} of ${PARTS}`);
  }
  if (dust.hasPaper && !grained) {
    grained = true;
    show();
  } // the sheet gets its grain
  else if (dust.hasPaper) dust.show(shareAt(T), look); // new grains can arrive while the film waits or after it ends
  requestAnimationFrame(tick);
}
function play(from = 0) {
  T = from;
  held = false;
  $('hold').textContent = 'hold';
  toEnd = still.matches;
  picture = null;
  show();
}

async function save() {
  const k = 20,
    c = document.createElement('canvas'),
    o = document.createElement('canvas');
  c.width = VIEW.width * k;
  c.height = VIEW.height * k;
  o.width = SHEET.width * k;
  o.height = SHEET.height * k;
  drawCard(
    c.getContext('2d'),
    END,
    drawSheet(c.width, blanks[look.paper], look.paper),
    art.card,
    look,
  );
  dust.show(1, look, true);
  c.getContext('2d').drawImage(
    $('dust'),
    (SHEET.x + PICTURE.margin) * k,
    (SHEET.y + PICTURE.margin) * k,
    PICTURE.size * k,
    PICTURE.size * k,
  );
  o.getContext('2d').drawImage(c, -SHEET.x * k, -SHEET.y * k);
  return new Promise((done) =>
    o.toBlob(
      (b) => done(new File([b], 'papermile.png', { type: 'image/png' })),
      'image/png',
    ),
  );
}
async function keep() {
  const file = picture ?? (await save());
  if (
    matchMedia('(pointer: coarse)').matches &&
    navigator.canShare?.({ files: [file] })
  ) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const a = document.createElement('a'),
    url = URL.createObjectURL(file);
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function open(file) {
  if (!file) return;
  const id = ++load;
  say('Reading the file');
  try {
    const { readRun } = await import('./engine/fit.ts');
    const run = await readRun(await file.arrayBuffer());
    if (id !== load) return; // a newer file came in
    shaker.stop();
    const next = { got: [], card: run.card };
    dust.start(share(run.seconds), strength(run));
    shaker.start(
      run,
      (i, part) => {
        next.got[i] = performance.now();
        dust.part(i, part);
      },
      (e) => {
        console.error(e);
        if (art === next) {
          held = true;
          say(
            'The physics did not start in this browser. Try a newer one.',
            true,
          );
        }
      },
    );
    art = next;
    mine = true;
    flowing = false;
    $('sample').hidden = true;
    $('choose').textContent = 'another run';
    $('map').hidden = !run.card.route.length;
    play();
  } catch (e) {
    if (id !== load) return;
    if (!e.problem) console.error(e);
    say(e.problem ? PROBLEMS[e.problem] : 'The file could not be read.', true);
  }
}

async function sample() {
  const id = load,
    { card, parts } = await loadSample();
  if (id === load && !art) {
    dust.start(0.3, 1);
    parts.forEach((e, i) => dust.part(i, e));
    art = { got: parts.map(() => 1), card };
    play(1.8);
  } // skips the empty start
}

for (const n in SETS) {
  const b = document.createElement('button');
  b.setAttribute('aria-label', n);
  b.setAttribute('aria-pressed', n === look.set);
  SETS[n].forEach((c, i) => {
    const e = document.createElement('i');
    e.style.cssText = `background:${c};height:${[28, 23, 19, 16, 14][i]}px`;
    b.append(e);
  });
  b.onclick = () => pick('sets', b, 'set', n);
  $('sets').append(b);
}
function pick(group, button, key, value) {
  look[key] = value;
  for (const x of $(group).children)
    x.setAttribute('aria-pressed', x === button);
  show();
  finish();
}
for (const b of $('papers').children)
  b.onclick = () => pick('papers', b, 'paper', b.dataset.paper);
$('map').onclick = () => {
  look.map = !look.map;
  $('map').setAttribute('aria-pressed', look.map);
  show();
  finish();
};
$('choose').onclick = () => {
  shaker.warm();
  $('file').click();
};
$('file').onchange = (e) => {
  open(e.target.files[0]);
  e.target.value = '';
};
$('again').onclick = () => play();
$('hold').onclick = () => {
  held = !held;
  $('hold').textContent = held ? 'go on' : 'hold';
  show();
};
$('skip').onclick = () => {
  held = false;
  toEnd = true;
  $('hold').textContent = 'hold';
};
$('keep').onclick = keep;
let inside = 0;
const files = (e) => e.dataTransfer?.types.includes('Files');
addEventListener('dragenter', (e) => {
  if (files(e)) {
    inside++;
    shaker.warm();
    document.body.classList.add('over');
  }
});
addEventListener('dragleave', (e) => {
  if (files(e) && --inside <= 0) {
    inside = 0;
    document.body.classList.remove('over');
  }
});
addEventListener('dragover', (e) => {
  if (files(e)) e.preventDefault();
});
addEventListener('drop', (e) => {
  if (!files(e)) return;
  e.preventDefault();
  inside = 0;
  document.body.classList.remove('over');
  open(e.dataTransfer.files[0]);
});
addEventListener('resize', size);

size(); // the sheet is there before anything else
document.fonts.load('500 20px Hand').finally(() => {
  lettering = true;
  show();
});
requestAnimationFrame((now) => {
  last = now;
  tick(now);
});
sample().catch((e) => {
  console.error(e);
  if (!art)
    say('The sample did not load, but you can still choose a run file.', true);
});
