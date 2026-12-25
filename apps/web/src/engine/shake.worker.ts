import load from '@mujoco/mujoco';
import type { ShakeAnswer, ShakeJob } from './shake.ts';
import { simulate } from './sim.js';
const engine = load();
const answer = (message: ShakeAnswer, transfer: Transferable[] = []) =>
  postMessage(message, { transfer });
engine.catch((error: unknown) => answer({ error: String(error) }));
onmessage = async ({
  data: { run, start, duration, seed, id },
}: MessageEvent<ShakeJob>) => {
  try {
    const part = simulate(await engine, run, start, duration, seed);
    answer({ id, part }, [part.buffer]);
  } catch (error) {
    answer({ error: String(error) });
  }
};
