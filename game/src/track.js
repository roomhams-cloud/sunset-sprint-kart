// The Ember Coast Circuit: a closed Catmull-Rom centreline, sampled into a
// dense polyline so karts, laps and the minimap all share one notion of progress.
import { ROAD_HALF, TRACK_POINTS } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = TRACK_POINTS;
  const samples = [];
  const perSeg = 40;
  for (let i = 0; i < pts.length; i += 1) {
    const p0 = pts[(i - 1 + pts.length) % pts.length];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const p3 = pts[(i + 2) % pts.length];
    for (let s = 0; s < perSeg; s += 1) samples.push(catmullRom(p0, p1, p2, p3, s / perSeg));
  }
  const raw = samples.map((a) => [a[0], a[1]]);
  let length = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i], b = raw[(i + 1) % raw.length];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const seg = Math.hypot(dx, dy);
    samples[i] = { x: a[0], y: a[1], angle: Math.atan2(dy, dx), dist: length };
    length += seg;
  }
  // Item boxes: eight spots spread around the lap, just off the racing line.
  const boxes = [];
  for (let k = 0; k < 8; k += 1) {
    const s = samples[Math.floor((k + 0.5) * samples.length / 8)];
    const nx = Math.cos(s.angle + Math.PI / 2), ny = Math.sin(s.angle + Math.PI / 2);
    boxes.push({ x: s.x + nx * 26, y: s.y + ny * 26, active: true, timer: 0 });
    boxes.push({ x: s.x - nx * 26, y: s.y - ny * 26, active: true, timer: 0 });
  }
  return { samples, length, boxes, roadHalf: ROAD_HALF };
}

/** Nearest centreline sample to (x, y), searching near a previous index. */
export function nearestSample(track, x, y, hint) {
  const n = track.samples.length;
  let best = hint, bestD = Infinity;
  for (let off = -40; off <= 40; off += 1) {
    const i = (hint + off + n) % n;
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  // Fall back to a full scan if the kart is far from its hint (after a spin).
  if (bestD > 120 * 120) {
    for (let i = 0; i < n; i += 1) {
      const s = track.samples[i];
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}
