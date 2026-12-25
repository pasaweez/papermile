# The same simulation in Python, to check the browser version against. Needs: numpy, mujoco.
# Usage: python reference.py [seed]   Reads run.json. Prints one line of JSON.
import json, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import mujoco
import numpy as np

HERE = Path(__file__).parent
BX, BY, BZ, HALF, DT, G, PULSE = .098, .070, .034, .0045, .002, 9.81, 14
LENGTHS = [1.8, 1.3, .9, .6, .4]
WINDOWS, FRACTION = 24, .3


def model():
    t, X, Y, Z = .01, BX/2, BY/2, BZ/2
    wall = lambda n, p, s: f'<geom name="{n}" type="box" pos="{p}" size="{s}"/>'
    walls = [wall("paper", f"{X} {Y} {-t}", f"{X+t} {Y+t} {t}"), wall("back", f"{X} {Y} {BZ+t}", f"{X+t} {Y+t} {t}"),
             wall("l", f"{-t} {Y} {Z}", f"{t} {Y+t} {Z+t}"), wall("r", f"{BX+t} {Y} {Z}", f"{t} {Y+t} {Z+t}"),
             wall("d", f"{X} {-t} {Z}", f"{X+t} {t} {Z+t}"), wall("u", f"{X} {BY+t} {Z}", f"{X+t} {t} {Z+t}")]
    sticks = [f'<body pos="{BX*(i+.5)/5} {Y} {Z}" euler="0 0 90"><freejoint/><geom type="box" size="{(.01*l+.006)/2} {HALF} {HALF}" density="1500"/></body>'
              for i, l in enumerate(LENGTHS)]
    return mujoco.MjModel.from_xml_string(f'''<mujoco><option timestep="{DT}" integrator="implicitfast" cone="elliptic"/>
      <default><geom friction=".45 .001 .0001" solref=".006 .35" condim="4"/></default>
      <worldbody>{"".join(walls + sticks)}</worldbody></mujoco>''')


def window(a):
    run, t0, dur, seed = a
    rng = np.random.default_rng(seed); m = model(); s = mujoco.MjData(m)
    f = run["steps"] / run["seconds"]; out = []; force = np.zeros(6); vel = np.zeros(6); phase = 0.; last = -1
    for n in range(int((dur + 1) / DT)):
        t = n * DT; i = min(int(t0 + t), len(run["power"]) - 1); phase += f * DT
        if int(phase) != last: last = int(phase); kick = rng.normal(1, .25, 3); side = 1 if last % 2 else -1
        p = phase % 1; w = np.clip(run["power"][i] / 120, .4, 1.6)
        up = .045 * (2*np.pi*f)**2 * np.cos(2*np.pi*p) * w + PULSE * G * w * kick[0] * (np.exp(-((p - .12) / .035)**2) - .062)
        fore = .5 * G * w * kick[1] * np.sin(2*np.pi*p) + 1.2 * G * w * (kick[1] - 1) * np.exp(-((p - .15) / .05)**2)
        m.opt.gravity[:] = (-side * .35 * G * w * kick[2] * np.sin(np.pi*p), -G - up, -fore)
        mujoco.mj_step(m, s)
        if t < 1: continue
        for c in range(s.ncon):
            k = s.contact[c]
            if k.geom1 and k.geom2: continue
            g = k.geom2 or k.geom1
            if g < 6: continue
            mujoco.mj_contactForce(m, s, c, force); b = m.geom_bodyid[g]
            mujoco.mj_objectVelocity(m, s, mujoco.mjtObj.mjOBJ_BODY, b, vel, 0)
            v = vel[3:] + np.cross(vel[:3], k.pos - s.xpos[b])
            out.append((k.pos[0], k.pos[1], g - 6, force[0] * np.hypot(v[0], v[1]) * DT))
    return np.array(out).reshape(-1, 4)


if __name__ == "__main__":
    run = json.loads((HERE / "run.json").read_text()); seed = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    jobs = [(run, k * run["seconds"] / WINDOWS, run["seconds"] * FRACTION / WINDOWS, [seed, k]) for k in range(WINDOWS)]
    with ProcessPoolExecutor(3) as ex: e = np.concatenate(list(ex.map(window, jobs)))
    total = e[:, 3].sum()
    print(json.dumps(dict(contacts=len(e), wear=round(total / FRACTION, 2),
        sticks=[round(e[e[:, 2] == j, 3].sum() / total, 3) for j in range(5)],
        height=(np.histogram(e[:, 1], 7, (0, BY), weights=e[:, 3])[0] / total).round(3).tolist())))
