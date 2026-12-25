// A made-up run, simulated before the build, so the first visit shows a film at once.
import sampleUrl from './sample.json?url';
import { BOX } from './sim.ts';
import type { CardData } from './types.ts';

interface SampleFile {
  card: CardData;
  /** Where each part starts and ends, in marks. */
  ends: number[];
  /** gzip, then base64. 3 bytes for each mark: x, y, and the stick with the wear. */
  marks: string;
}

export async function loadSample(signal?: AbortSignal) {
  const response = await fetch(sampleUrl, { signal });
  if (!response.ok) throw new Error(`sample: ${response.status}`);
  const { card, ends, marks } = (await response.json()) as SampleFile;
  const packed = Uint8Array.from(atob(marks), (c) => c.charCodeAt(0));
  const bytes = new Uint8Array(
    await new Response(
      new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer(),
  );
  const parts = ends.slice(1).map((end, k) => {
    const contacts = new Float32Array((end - ends[k]) * 4);
    for (let i = ends[k], o = 0; i < end; i++) {
      const [x, y, rest] = bytes.subarray(i * 3, i * 3 + 3);
      contacts[o++] = (x / 255) * BOX.x;
      contacts[o++] = (y / 255) * BOX.y;
      contacts[o++] = rest >> 5;
      contacts[o++] = 10 ** ((rest & 31) / 5 - 9);
    }
    return contacts;
  });
  return { card, parts };
}
