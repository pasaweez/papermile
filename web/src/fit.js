// Reads a run file and keeps only what the sheet needs. Nothing leaves the device.
import Parser from "fit-file-parser";
const HIDE = 200; // metres around the start and the end that the map leaves out
const MOVING = 0.7; // m/s. Slower seconds do not count in the pace. Matches Strava on the one run we compared.
const MIN = 60;

/** An error with a message for the visitor. */
export class RunError extends Error { isRun = true; }

export async function readRun(buffer) {
  let b = new Uint8Array(buffer);
  if (b[0] === 0x1f && b[1] === 0x8b) { // Strava's bulk export gives .fit.gz
    b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  }
  if (String.fromCharCode(...b.slice(8, 12)) !== ".FIT") {
    const text = new TextDecoder().decode(b.slice(0, 600));
    throw new RunError(/<gpx|<TrainingCenter/i.test(text) ? "That is a GPX or TCX file. It has no steps in it. On Strava, choose Export Original." : "That is not a FIT file.");
  }
  const Fit = Parser.default ?? Parser;
  const data = await new Promise((resolve, reject) => new Fit({ force: true, mode: "list", speedUnit: "m/s", lengthUnit: "m" })
    .parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), (e, d) => (e ? reject(new RunError("The file is damaged, so it could not be read.")) : resolve(d))));
  return toRun(data);
}

function smooth(a, r) {
  const k = Array.from({ length: 6 * r + 1 }, (_, i) => Math.exp(-(((i - 3 * r) / r) ** 2) / 2)), sum = k.reduce((x, y) => x + y);
  return a.map((_, i) => k.reduce((s, w, j) => s + w * a[Math.min(a.length - 1, Math.max(0, i + j - 3 * r))], 0) / sum);
}

export function toRun({ sessions = [], records = [] }) {
  const ses = sessions[0] ?? {}, rows = records.filter((r) => r.timestamp).sort((a, b) => a.timestamp - b.timestamp);
  // Time on the run: a gap of more than 15 s is a pause and does not count
  let t = 0;
  const time = rows.map((r, i) => { const d = i ? (r.timestamp - rows[i - 1].timestamp) / 1000 : 0; return (t += d > 15 ? 0 : d); });
  const seconds = Math.floor(t) + 1;
  if (rows.length < 2 || seconds < MIN) throw new RunError("This run is too short. It needs at least one minute.");
  const series = (key) => { // one value for each second
    const p = rows.flatMap((r, i) => (Number.isFinite(r[key]) ? [[time[i], r[key]]] : []));
    if (p.length < 2) return null;
    let j = 1;
    return Array.from({ length: seconds }, (_, s) => {
      while (j < p.length - 1 && p[j][0] < s) j++;
      const [[a, u], [b, v]] = [p[j - 1], p[j]];
      return b > a ? u + (v - u) * Math.min(1, Math.max(0, (s - a) / (b - a))) : v;
    });
  };
  const speed = series("enhanced_speed") ?? series("speed"), hr = series("heart_rate"), power = series("power");
  let dist = series("distance");
  const total = ses.total_distance || dist?.at(-1);
  if (!total) throw new RunError("This file has no distance in it.");
  dist = dist?.at(-1) ? dist.map((v) => (v * total) / dist.at(-1)) : Array.from({ length: seconds }, (_, s) => (total * s) / (seconds - 1));
  const moving = [], beats = [];
  let m = 0, h = 0;
  for (let s = 0; s < seconds; s++) { moving.push((m += !speed || speed[s] > MOVING ? 1 : 0)); beats.push((h += hr?.[s] ?? 0)); }
  // Files count strides, which are two steps. With no count, use a common easy rate: 160 steps a minute.
  const strides = ses.total_strides ?? ses.total_cycles, steps = strides ? 2 * strides : Math.round((160 / 60) * (m || seconds));
  const N = 300, track = Array.from({ length: N + 1 }, (_, i) => { const s = Math.round((i / N) * (seconds - 1)); return [dist[s] / 1000, moving[s], hr ? beats[s] / (s + 1) : null]; });
  const date = new Date(ses.start_time ?? rows[0].timestamp).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).toLowerCase();
  // With no power in the file, every second gets the same middle value
  return { seconds, steps, power: power?.map(Math.round) ?? Array(seconds).fill(120), card: { date, track, route: route(series("position_lat"), series("position_long")) } };
}

/** The route in mm for the corner of the card: [share of the run, x, y, 1 if joined to the point before]. */
export function route(lat, lon) {
  if (!lat || !lon) return [];
  const k = 111320, x = smooth(lon.map((v) => (v - lon[0]) * k * Math.cos((lat[0] * Math.PI) / 180)), 6), y = smooth(lat.map((v) => (lat[0] - v) * k), 6), n = x.length - 1;
  const keep = x.map((_, i) => Math.min(Math.hypot(x[i] - x[0], y[i] - y[0]), Math.hypot(x[i] - x[n], y[i] - y[n])) > HIDE);
  const shown = x.map((_, i) => i).filter((i) => keep[i]);
  if (shown.length < 30) return [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const i of shown) { x0 = Math.min(x0, x[i]); x1 = Math.max(x1, x[i]); y0 = Math.min(y0, y[i]); y1 = Math.max(y1, y[i]); }
  const s = Math.min(15.5 / (x1 - x0 || 1), 12.5 / (y1 - y0 || 1)), gap = Math.max(1, Math.round(n / 900)), out = [];
  let joined = 0;
  for (let i = 0; i <= n; i += gap) {
    if (keep[i]) { out.push([i / n, 19.8 + (x[i] - x1) * s, 6.6 + (y[i] - (y0 + y1) / 2) * s, joined]); joined = 1; } else joined = 0;
  }
  return out;
}
