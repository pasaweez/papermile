// Five pastel sticks in a shaken box. One wall is paper.
// x runs along the box, y is up, z is depth, and the paper is the wall at z = 0. Metres, seconds, kilograms.
export const BOX = { x: 0.098, y: 0.07, z: 0.034 };
export const LENGTHS = [1.8, 1.3, 0.9, 0.6, 0.4];
const DT = 0.002, G = 9.81, HALF = 0.0045;
const PULSE = 14; // foot strike in g, as the loose box feels it. Tuned by eye.

export function boxXml(b = BOX, size = 1) {
  const t = 0.01, X = b.x / 2, Y = b.y / 2, Z = b.z / 2;
  const wall = (n, p, s) => `<geom name="${n}" type="box" pos="${p.join(" ")}" size="${s.join(" ")}"/>`;
  const walls = [
    wall("paper", [X, Y, -t], [X + t, Y + t, t]), wall("back", [X, Y, b.z + t], [X + t, Y + t, t]),
    wall("left", [-t, Y, Z], [t, Y + t, Z + t]), wall("right", [b.x + t, Y, Z], [t, Y + t, Z + t]),
    wall("down", [X, -t, Z], [X + t, t, Z + t]), wall("up", [X, b.y + t, Z], [X + t, t, Z + t])];
  const sticks = LENGTHS.map((l, i) =>
    `<body pos="${(b.x * (i + 0.5)) / 5} ${Y} ${Z}" euler="0 0 90"><freejoint/><geom type="box" size="${(size * (0.01 * l + 0.006)) / 2} ${size * HALF} ${size * HALF}" density="1500"/></body>`);
  return `<mujoco><option timestep="${DT}" integrator="implicitfast" cone="elliptic"/>
    <default><geom friction=".45 .001 .0001" solref=".006 .35" condim="4"/></default>
    <worldbody>${walls.join("")}${sticks.join("")}</worldbody></mujoco>`;
}

export function random(seed) { // mulberry32
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.normal = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
  return next;
}

/** Simulates one stretch of the run. Returns a flat array: x, y, stick, wear, x, y, ... Wear is force x slide.
 * watch(t, data, phase, contacts) is called after each step, to record how the sticks move.
 * size scales the sticks. rest adds seconds with no shaking at the end, so the sticks fall and lie still. */
export function simulate(mj, run, start, duration, seed, { box = BOX, size = 1, watch, rest = 0 } = {}) {
  const model = mj.MjModel.from_xml_string(boxXml(box, size)), data = new mj.MjData(model);
  const rnd = random(seed), out = [], vel = new Float64Array(30);
  const f = run.steps / run.seconds, gravity = model.opt.gravity;
  const FIRST = 6; // geoms 0 to 5 are walls, and 0 is the paper
  let phase = 0, last = -1, side = 1, k0 = 1, k1 = 1, k2 = 1;
  const steps = Math.floor((duration + 1 + rest) / DT);
  for (let n = 0; n < steps; n++) {
    const t = n * DT, i = Math.min(Math.floor(start + t), run.power.length - 1);
    phase += f * DT;
    if (Math.floor(phase) !== last) { // every step lands a little differently
      last = Math.floor(phase); side = last % 2 ? 1 : -1;
      k0 = 1 + 0.25 * rnd.normal(); k1 = 1 + 0.25 * rnd.normal(); k2 = 1 + 0.25 * rnd.normal();
    }
    const p = phase % 1, w = Math.min(1.6, Math.max(0.4, run.power[i] / 120)), a = 2 * Math.PI * p;
    // The body bounces about 4.5 cm. The foot strike adds a short pulse, shifted so its mean is zero.
    const up = 0.045 * (2 * Math.PI * f) ** 2 * Math.cos(a) * w + PULSE * G * w * k0 * (Math.exp(-(((p - 0.12) / 0.035) ** 2)) - 0.062);
    const fore = 0.5 * G * w * k1 * Math.sin(a) + 1.2 * G * w * (k1 - 1) * Math.exp(-(((p - 0.15) / 0.05) ** 2));
    gravity[0] = -side * 0.35 * G * w * k2 * Math.sin(Math.PI * p);
    gravity[1] = -G - up;
    gravity[2] = -fore;
    if (t >= duration + 1) { gravity[0] = gravity[2] = 0; gravity[1] = -G; }
    vel.set(data.qvel); // contacts and forces belong to the state before the step, so the velocity must too
    mj.mj_step(model, data);
    watch?.(t, data, phase, out.length / 4);
    if (t < 1 || !data.ncon) continue; // the first second lets the sticks settle in
    const contacts = data.contact;
    let force, xpos, xmat;
    for (let c = 0; c < contacts.size(); c++) {
      const k = contacts.get(c), other = k.geom1 === 0 ? k.geom2 : k.geom2 === 0 ? k.geom1 : -1;
      if (other >= FIRST && k.efc_address >= 0) {
        force ??= data.efc_force; xpos ??= data.xpos; xmat ??= data.xmat;
        const s = other - FIRST, q = s * 6, b = (s + 1) * 3, r = (s + 1) * 9, pos = k.pos;
        const [ox, oy, oz] = [0, 3, 6].map((m) => xmat[r + m] * vel[q + 3] + xmat[r + m + 1] * vel[q + 4] + xmat[r + m + 2] * vel[q + 5]);
        const dx = pos[0] - xpos[b], dy = pos[1] - xpos[b + 1], dz = pos[2] - xpos[b + 2];
        const vx = vel[q] + oy * dz - oz * dy, vy = vel[q + 1] + oz * dx - ox * dz;
        out.push(pos[0], pos[1], s, force[k.efc_address] * Math.hypot(vx, vy) * DT);
      }
      k.delete();
    }
    contacts.delete();
  }
  data.delete(); model.delete();
  return Float32Array.from(out);
}
