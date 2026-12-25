// The dust on the page. A worker says when each grain takes colour, and the graphics chip shows it, so a frame costs almost nothing.
export const PX = 980;
export const SETS = {
  sea: ["#2f7fa8", "#1f5a8a", "#58aeb8", "#9fd0d2", "#173b63"], forest: ["#2f8f66", "#1c6b50", "#6fb48a", "#a9c97f", "#12453a"],
  lavender: ["#8a72b8", "#66509a", "#b295cf", "#d8b4d6", "#41336e"], sunset: ["#e2734f", "#c94f58", "#f0a35e", "#f6c98a", "#8f3550"],
  earth: ["#a9674a", "#7d4836", "#c98f63", "#dfbd8c", "#4d2f29"], mist: ["#6f8296", "#4e6076", "#98a8b4", "#c3cbd0", "#2c3a4c"] };
export const PAPERS = { white: { ground: [250, 250, 248], ink: "#34373b" }, black: { ground: [38, 39, 42], ink: "#e3e2dd" } };

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const FADE = 0.025; // share of the run in which one grain appears
const SHADER = `precision highp float;
uniform sampler2D grains; uniform float p; uniform vec3 ground, ink[5];
void main() {
  vec4 g = texture2D(grains, vec2(gl_FragCoord.x, ${PX}.0 - gl_FragCoord.y) / ${PX}.0);
  float born = g.r * 255.0 / 254.0, full = born > 1.002 ? 0.0 : g.g * clamp((p * (1.0 + ${FADE}) - born) / ${FADE}, 0.0, 1.0);
  int n = int(g.b * 255.0 + 0.5);
  vec3 c = n == 0 ? ink[0] : n == 1 ? ink[1] : n == 2 ? ink[2] : n == 3 ? ink[3] : ink[4];
  gl_FragColor = vec4(mix(ground + (g.a - 0.5) * 7.0 / 255.0, c, full), 1.0);
}`;

export function dust(canvas) {
  canvas.width = canvas.height = PX;
  const worker = new Worker(new URL("./paint.js", import.meta.url), { type: "module" });
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false });
  if (!gl) throw new Error("no WebGL");
  let at, grains = null, id = 0, coming = 0, row = PX, shown = "";
  const BAND = PX / 4;
  function setup() {
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, "attribute vec2 v; void main() { gl_Position = vec4(v, 0.0, 1.0); }"], [gl.FRAGMENT_SHADER, SHADER]]) {
      const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s);
    }
    gl.linkProgram(program); gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(program, 0, "v"); gl.linkProgram(program); gl.useProgram(program); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, PX, PX, 0, gl.RGBA, gl.UNSIGNED_BYTE, grains);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    at = (n) => gl.getUniformLocation(program, n); shown = "";
  }
  setup();
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault()); // phones do this to a page in the background
  canvas.addEventListener("webglcontextrestored", setup);
  worker.onmessage = ({ data: m }) => { if (m.id === id || !grains) { grains = m.grains; coming = m.id === id ? m.done : 0; row = 0; } };
  const self = {
    /** How many of the 24 parts can be shown. */
    ready: 0,
    get paper() { return grains !== null; },
    start(fraction, strength) { self.ready = coming = 0; worker.postMessage({ start: { id: ++id, fraction, strength } }); },
    part(index, part) { worker.postMessage({ index, part }, [part.buffer]); },
    /** Shows the first p of the run. now: do not spread new grains over 4 frames. */
    show(p, { set, paper }, now = false) {
      while (grains && row < PX) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, row, PX, BAND, gl.RGBA, gl.UNSIGNED_BYTE, grains.subarray(row * PX * 4, (row + BAND) * PX * 4));
        shown = ""; if ((row += BAND) === PX) self.ready = coming;
        if (!now) break;
      }
      const key = [p, set, paper].join();
      if (key === shown && !now) return;
      shown = key;
      gl.uniform1f(at("p"), p); gl.uniform3fv(at("ground"), PAPERS[paper].ground.map((v) => v / 255)); gl.uniform3fv(at("ink"), SETS[set].flatMap(rgb).map((v) => v / 255));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      canvas.style.visibility = "visible";
    },
    /** Paper with no colour on it, for the border of the card. */
    blank(paper) {
      const c = document.createElement("canvas"), g = c.getContext("2d"), d = new ImageData(PX, PX), { ground } = PAPERS[paper]; c.width = c.height = PX;
      for (let o = 0; o < d.data.length; o += 4) { const v = (grains[o + 3] / 255 - 0.5) * 7; for (let m = 0; m < 3; m++) d.data[o + m] = ground[m] + v; d.data[o + 3] = 255; }
      g.putImageData(d, 0, 0);
      return c;
    },
  };
  return self;
}
