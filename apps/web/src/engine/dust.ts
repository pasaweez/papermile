// The dust on the page. A worker says when each grain takes colour, and the graphics chip shows it,
// so a frame costs almost nothing.
import { PX } from './constants.ts';
import { PAPERS, SETS, type PaperName } from './palette.ts';
import type { Look } from './types.ts';

export interface PaintStart {
  id: number;
  fraction: number;
  strength: number;
}
export type PaintJob =
  { start: PaintStart } | { index: number; part: Float32Array<ArrayBuffer> };
export interface PaintAnswer {
  id: number;
  /** How many of the 24 parts are in. */
  done: number;
  grains: Uint8Array<ArrayBuffer>;
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const FADE = 0.025; // share of the run in which one grain appears
const BAND = PX / 4; // rows to upload in one frame
const VERTEX =
  'attribute vec2 v; void main() { gl_Position = vec4(v, 0.0, 1.0); }';
const FRAGMENT = `precision highp float;
uniform sampler2D grains; uniform float p; uniform vec3 ground, ink[5];
void main() {
  vec4 g = texture2D(grains, vec2(gl_FragCoord.x, ${PX}.0 - gl_FragCoord.y) / ${PX}.0);
  float born = g.r * 255.0 / 254.0, full = born > 1.002 ? 0.0 : g.g * clamp((p * (1.0 + ${FADE}) - born) / ${FADE}, 0.0, 1.0);
  int n = int(g.b * 255.0 + 0.5);
  vec3 c = n == 0 ? ink[0] : n == 1 ? ink[1] : n == 2 ? ink[2] : n == 3 ? ink[3] : ink[4];
  gl_FragColor = vec4(mix(ground + (g.a - 0.5) * 7.0 / 255.0, c, full), 1.0);
}`;

export type Dust = ReturnType<typeof createDust>;

export function createDust(
  canvas: HTMLCanvasElement,
  on: {
    /** The paint worker failed. */
    onError: () => void;
    /** The browser took the WebGL context away, or gave it back. */
    onContext: () => void;
  },
) {
  canvas.width = canvas.height = PX;
  const context = canvas.getContext('webgl', {
    alpha: false,
    antialias: false,
    depth: false,
  });
  if (!context) throw new Error('no WebGL');
  const gl = context;
  const worker = new Worker(new URL('./paint.worker.ts', import.meta.url), {
    type: 'module',
  });
  let grains: Uint8Array<ArrayBuffer> | null = null;
  let id = 0;
  let ready = 0;
  let coming = 0; // the parts in the grains that are on their way to the chip
  let row = PX; // the next row to upload
  let shown = '';
  let uniform: Record<'p' | 'ground' | 'ink', WebGLUniformLocation | null>;
  let release = () => {}; // gives the memory of the chip back
  const life = new AbortController();
  const { signal } = life;

  function setup() {
    if (gl.isContextLost()) return; // it runs again when the context is back
    const program = gl.createProgram();
    const buffer = gl.createBuffer();
    const texture = gl.createTexture();
    release = () => {
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
      gl.deleteTexture(texture);
    };
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader); // the program keeps it
    }
    gl.bindAttribLocation(program, 0, 'v');
    gl.linkProgram(program);
    gl.useProgram(program);
    // One triangle that covers the canvas.
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      PX,
      PX,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      grains,
    );
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.NEAREST],
      [gl.TEXTURE_MAG_FILTER, gl.NEAREST],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ])
      gl.texParameteri(gl.TEXTURE_2D, name, value);
    uniform = {
      p: gl.getUniformLocation(program, 'p'),
      ground: gl.getUniformLocation(program, 'ground'),
      ink: gl.getUniformLocation(program, 'ink'),
    };
    shown = '';
  }
  setup();
  // Phones take the context away from a page in the background.
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault(); // asks to get it back
      on.onContext();
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      setup();
      on.onContext();
    },
    { signal },
  );

  worker.onerror = on.onError;
  worker.onmessage = ({ data }: MessageEvent<PaintAnswer>) => {
    if (data.id !== id && grains) return; // from an older run
    grains = data.grains;
    coming = data.id === id ? data.done : 0;
    row = 0;
  };
  const send = (job: PaintJob, transfer: Transferable[] = []) =>
    worker.postMessage(job, transfer);

  return {
    canvas,
    get isLost() {
      return gl.isContextLost();
    },
    /** How many of the 24 parts can be shown. */
    get ready() {
      return ready;
    },
    /** True when the grain of the paper is there. */
    get hasPaper() {
      return grains !== null;
    },
    start(fraction: number, strength: number) {
      ready = coming = 0;
      send({ start: { id: ++id, fraction, strength } });
    },
    part(index: number, part: Float32Array<ArrayBuffer>) {
      send({ index, part }, [part.buffer]);
    },
    /** Shows the first p of the run. now: do not spread new grains over 4 frames. */
    show(p: number, { set, paper }: Look, now = false) {
      while (grains && row < PX) {
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          0,
          row,
          PX,
          BAND,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          grains.subarray(row * PX * 4, (row + BAND) * PX * 4),
        );
        shown = '';
        if ((row += BAND) === PX) ready = coming;
        if (!now) break;
      }
      const key = [p, set, paper].join();
      if ((key === shown && !now) || gl.isContextLost()) return;
      shown = key;
      gl.uniform1f(uniform.p, p);
      gl.uniform3fv(
        uniform.ground,
        PAPERS[paper].ground.map((v) => v / 255),
      );
      gl.uniform3fv(
        uniform.ink,
        SETS[set].flatMap(rgb).map((v) => v / 255),
      );
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.style.visibility = 'visible';
    },
    /** Paper with no colour on it, for the border of the card. */
    blank(paper: PaperName) {
      const sheet = document.createElement('canvas');
      sheet.width = sheet.height = PX;
      const image = new ImageData(PX, PX);
      const { ground } = PAPERS[paper];
      for (let o = 0; o < image.data.length; o += 4) {
        const height = grains ? (grains[o + 3] / 255 - 0.5) * 7 : 0;
        for (let m = 0; m < 3; m++) image.data[o + m] = ground[m] + height;
        image.data[o + 3] = 255;
      }
      sheet.getContext('2d')!.putImageData(image, 0, 0);
      return sheet;
    },
    /** The context stays alive, because a second start on the same canvas gets the same one. */
    stop() {
      life.abort();
      worker.terminate();
      release();
      canvas.style.visibility = 'hidden';
    },
  };
}
