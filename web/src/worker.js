import load from "@mujoco/mujoco";
import { simulate } from "./sim.js";
const engine = load();
engine.then(() => postMessage({ ready: true }), (e) => postMessage({ error: String(e) }));
onmessage = async ({ data: { run, start, duration, seed, id } }) => {
  try {
    const part = simulate(await engine, run, start, duration, seed);
    postMessage({ id, part }, [part.buffer]);
  } catch (e) { postMessage({ error: String(e) }); }
};
