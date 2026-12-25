import type { MainModule } from '@mujoco/mujoco';
import { random } from './random.ts';
import type { Effort } from './types.ts';

// Five pastel sticks in a shaken box. One wall is paper.
// x runs along the box, y is up, z is depth, and the paper is the wall at z = 0. Metres, seconds, kilograms.
export const BOX = { x: 0.07, y: 0.07, z: 0.034 };
const SIZE = 0.6; // stick size against the first experiment
const LENGTHS = [1.8, 1.3, 0.9, 0.6, 0.4];
const DT = 0.002,
  G = 9.81,
  HALF = 0.0045;
const PULSE = 14; // foot strike in g, as the loose box feels it. Tuned by eye.

function boxXml(b = BOX, size = SIZE) {
  const t = 0.01,
    X = b.x / 2,
    Y = b.y / 2,
    Z = b.z / 2;
  const wall = (n: string, p: number[], s: number[]) =>
    `<geom name="${n}" type="box" pos="${p.join(' ')}" size="${s.join(' ')}"/>`;
  const walls = [
    wall('paper', [X, Y, -t], [X + t, Y + t, t]),
    wall('back', [X, Y, b.z + t], [X + t, Y + t, t]),
    wall('left', [-t, Y, Z], [t, Y + t, Z + t]),
    wall('right', [b.x + t, Y, Z], [t, Y + t, Z + t]),
    wall('down', [X, -t, Z], [X + t, t, Z + t]),
    wall('up', [X, b.y + t, Z], [X + t, t, Z + t]),
  ];
  const sticks = LENGTHS.map(
    (l, i) =>
      `<body pos="${(b.x * (i + 0.5)) / 5} ${Y} ${Z}" euler="0 0 90"><freejoint/><geom type="box" size="${(size * (0.01 * l + 0.006)) / 2} ${size * HALF} ${size * HALF}" density="1500"/></body>`,
  );
  return `<mujoco><option timestep="${DT}" integrator="implicitfast" cone="elliptic"/>
    <default><geom friction=".45 .001 .0001" solref=".006 .35" condim="4"/></default>
    <worldbody>${walls.join('')}${sticks.join('')}</worldbody></mujoco>`;
}

/** Simulates one stretch of the run. Returns a flat array: x, y, stick, wear, x, y, ... Wear is force x slide. */
export function simulate(
  mj: MainModule,
  run: Effort,
  start: number,
  duration: number,
  seed: number,
) {
  const model = mj.MjModel.from_xml_string(boxXml());
  const data = new mj.MjData(model);
  const rnd = random(seed);
  const out: number[] = [];
  const vel = new Float64Array(30);
  const f = run.steps / run.seconds;
  // MuJoCo types its arrays as any. They are views on the memory of the engine.
  const gravity = model.opt.gravity as Float64Array;
  const FIRST = 6; // geoms 0 to 5 are walls, and 0 is the paper
  let phase = 0,
    last = -1,
    side = 1,
    k0 = 1,
    k1 = 1,
    k2 = 1;
  const steps = Math.floor((duration + 1) / DT);
  for (let n = 0; n < steps; n++) {
    const t = n * DT,
      i = Math.min(Math.floor(start + t), run.power.length - 1);
    phase += f * DT;
    if (Math.floor(phase) !== last) {
      // every step lands a little differently
      last = Math.floor(phase);
      side = last % 2 ? 1 : -1;
      k0 = 1 + 0.25 * rnd.normal();
      k1 = 1 + 0.25 * rnd.normal();
      k2 = 1 + 0.25 * rnd.normal();
    }
    const p = phase % 1,
      w = Math.min(1.6, Math.max(0.4, run.power[i] / 120)),
      a = 2 * Math.PI * p;
    // The body bounces about 4.5 cm. The foot strike adds a short pulse, shifted so its mean is zero.
    const up =
      0.045 * (2 * Math.PI * f) ** 2 * Math.cos(a) * w +
      PULSE * G * w * k0 * (Math.exp(-(((p - 0.12) / 0.035) ** 2)) - 0.062);
    const fore =
      0.5 * G * w * k1 * Math.sin(a) +
      1.2 * G * w * (k1 - 1) * Math.exp(-(((p - 0.15) / 0.05) ** 2));
    gravity[0] = -side * 0.35 * G * w * k2 * Math.sin(Math.PI * p);
    gravity[1] = -G - up;
    gravity[2] = -fore;
    vel.set(data.qvel as Float64Array); // contacts and forces belong to the state before the step, so the velocity must too
    mj.mj_step(model, data);
    if (t < 1 || !data.ncon) continue; // the first second lets the sticks settle in
    const contacts = data.contact;
    let force: Float64Array | undefined;
    let xpos: Float64Array | undefined;
    let xmat: Float64Array | undefined;
    for (let c = 0; c < contacts.size(); c++) {
      const k = contacts.get(c)!,
        other = k.geom1 === 0 ? k.geom2 : k.geom2 === 0 ? k.geom1 : -1;
      if (other >= FIRST && k.efc_address >= 0) {
        force ??= data.efc_force as Float64Array;
        xpos ??= data.xpos as Float64Array;
        const m9 = (xmat ??= data.xmat as Float64Array);
        const s = other - FIRST,
          q = s * 6,
          b = (s + 1) * 3,
          r = (s + 1) * 9,
          pos = k.pos as Float64Array;
        const [ox, oy, oz] = [0, 3, 6].map(
          (m) =>
            m9[r + m] * vel[q + 3] +
            m9[r + m + 1] * vel[q + 4] +
            m9[r + m + 2] * vel[q + 5],
        );
        const dx = pos[0] - xpos[b],
          dy = pos[1] - xpos[b + 1],
          dz = pos[2] - xpos[b + 2];
        const vx = vel[q] + oy * dz - oz * dy,
          vy = vel[q + 1] + oz * dx - ox * dz;
        out.push(
          pos[0],
          pos[1],
          s,
          force[k.efc_address] * Math.hypot(vx, vy) * DT,
        );
      }
      k.delete();
    }
    contacts.delete();
  }
  data.delete();
  model.delete();
  return Float32Array.from(out);
}
