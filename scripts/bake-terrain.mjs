// Bakes the hills around the campus: `npm run terrain`.
// Domain-warped ridged noise, then water-droplet erosion, then a mask that keeps
// the campus and the highway corridor at exactly zero.
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import * as layout from '../src/data/campusLayout.js';
import { distanceToPath, inside } from '../src/data/geo.js';
import { TERRAIN, packHeights, unpackHeights } from '../src/data/terrain.js';

const { centre, size, cells } = TERRAIN;
const N = cells + 1;
const M = size / cells;
const MARGIN = 45; // metres of flat ground kept outside the outermost campus feature
const RISE = 250; // metres over which the hills reach full height
const PEAK = 92;

const clamp01 = (t) => Math.max(0, Math.min(1, t));
const ease = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * t * (t * (6 * t - 15) + 10); };
let seed = 4349;
const random = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---- gradient noise
const perm = Array.from({ length: 256 }, (_, i) => i);
for (let i = 255; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
const corner = (ix, iy, x, y) => { const a = (perm[(perm[ix & 255] + iy) & 255] / 256) * Math.PI * 2; return Math.cos(a) * x + Math.sin(a) * y; };
function noise(x, y) {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - ix, y - iy];
  const f = (t) => t * t * t * (t * (6 * t - 15) + 10);
  const [u, v] = [f(fx), f(fy)];
  const a = corner(ix, iy, fx, fy) * (1 - u) + corner(ix + 1, iy, fx - 1, fy) * u;
  const b = corner(ix, iy + 1, fx, fy - 1) * (1 - u) + corner(ix + 1, iy + 1, fx - 1, fy - 1) * u;
  return (a * (1 - v) + b * v) * 1.5;
}
const fbm = (x, y, oct) => { let [s, a, f] = [0, 0.5, 1]; for (let i = 0; i < oct; i++) { s += a * noise(x * f + i * 17.3, y * f - i * 9.1); a *= 0.5; f *= 2.03; } return s; };
function ridged(x, y, oct) {
  let [s, a, f, w, total] = [0, 0.5, 1, 1, 0];
  for (let i = 0; i < oct; i++) {
    let r = 1 - Math.abs(noise(x * f + i * 31.7, y * f + i * 11.9));
    r *= r;
    s += r * a * w;
    total += a;
    w = clamp01(r * 1.6); // detail gathers on the ridges, valleys stay smooth
    a *= 0.4;
    f *= 2.07;
  }
  return s / total;
}

// ---- flat area: hull of every campus feature, and the highway beyond it
const points = [];
const collect = (o) => {
  if (Array.isArray(o) && typeof o[0] === 'number') { if (o.length === 2 || o.length === 3) points.push([o[0], o[1]]); } else if (o && typeof o === 'object') Object.values(o).forEach(collect);
};
const { roads, paving, water, buildings, northContext, halls, academicBuildings, cseTower, constructionSite, gymnasium, incubator, canopy, northCanopy, playground, boundary } = layout;
const highway = roads.find((r) => r.id === 'highway');
const outlines = (l) => l.map((b) => b.outline ?? b.sides?.map((s) => s.pts) ?? []);
collect([roads.map((r) => r.path), ...[paving, water, buildings, northContext, halls, academicBuildings, canopy, northCanopy].map(outlines), cseTower.outline, constructionSite.deck, gymnasium.outline, incubator.wings.map((w) => outlines([w])), playground.walls.map((w) => w.path), Object.values(boundary)]);
points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const half = (pts) => { const h = []; for (const p of pts) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } return h.slice(0, -1); };
const hull = [...half(points), ...half([...points].reverse())];
const ring = [...hull, hull[0]];
const beyond = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [b[0] + ((b[0] - a[0]) / l) * 2400, b[1] + ((b[1] - a[1]) / l) * 2400]; };
const hp = highway.path.map(([e, n]) => [e, n]);
const corridor = [beyond(hp[1], hp[0]), ...hp, beyond(hp.at(-2), hp.at(-1))];

const at = (i) => [centre[0] - size / 2 + (i % N) * M, centre[1] + size / 2 - Math.floor(i / N) * M];
const mask = new Float32Array(N * N);
const flat = new Uint8Array(N * N);
let h = new Float32Array(N * N);
for (let i = 0; i < h.length; i++) {
  const p = at(i);
  const [e, n] = p;
  const d = inside(p, hull) ? 0 : distanceToPath(p, ring);
  const road = distanceToPath(p, corridor);
  // the foot of the hills wanders, but only ever outwards
  const wander = 45 * clamp01(0.5 + fbm(e / 170, n / 170, 3));
  mask[i] = ease(MARGIN + wander, MARGIN + wander + RISE, d) * ease(24 + wander * 0.4, 210 + wander, road);
  flat[i] = d < MARGIN || road < 24 ? 1 : 0;
  const edge = Math.min(e - centre[0] + size / 2, centre[0] + size / 2 - e, n - centre[1] + size / 2, centre[1] + size / 2 - n);
  mask[i] *= ease(0, 330, edge);

  // two rounds of domain warping bend the ridge lines
  const [x, y] = [e / 460, n / 460];
  const [ax, ay] = [fbm(x + 3.1, y + 7.7, 4), fbm(x - 5.2, y + 1.3, 4)];
  const [bx, by] = [fbm(x + 0.9 * ax + 8.3, y + 0.9 * ay + 2.8, 4), fbm(x + 0.9 * ax - 3.4, y + 0.9 * ay + 6.1, 4)];
  const ridge = ridged(x + 0.34 * bx, y + 0.34 * by, 5);
  const broad = 0.62 + 0.75 * clamp01(0.5 + fbm(e / 900 + 4, n / 900 - 2, 2));
  h[i] = PEAK * broad * (0.1 + 1.0 * ridge ** 1.4) * mask[i];
}

// ---- hydraulic erosion: droplets cut gullies and drop their silt on the slopes below
const brush = [];
for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const w = 2.4 - Math.hypot(x, y); if (w > 0) brush.push([y * N + x, w]); }
const sum = brush.reduce((s, [, w]) => s + w, 0);
const DROPS = 150000;
const DEPTH = 7; // metres: the water may not cut or fill much more than this
const uneroded = h.slice();
for (let k = 0; k < DROPS; k++) {
  let [x, y] = [3 + random() * (N - 7), 3 + random() * (N - 7)];
  if (mask[Math.floor(y) * N + Math.floor(x)] < 0.02) continue;
  let [dx, dy, speed, wet, silt] = [0, 0, 1, 1, 0];
  for (let life = 0; life < 64; life++) {
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    const [u, v, c] = [x - ix, y - iy, iy * N + ix];
    const [a, b, d, e] = [h[c], h[c + 1], h[c + N], h[c + N + 1]];
    const gx = (b - a) * (1 - v) + (e - d) * v;
    const gy = (d - a) * (1 - u) + (e - b) * u;
    const here = a * (1 - u) * (1 - v) + b * u * (1 - v) + d * (1 - u) * v + e * u * v;
    dx = dx * 0.08 - gx * 0.92;
    dy = dy * 0.08 - gy * 0.92;
    const l = Math.hypot(dx, dy);
    if (l < 1e-5) break;
    dx /= l; dy /= l;
    const [nx, ny] = [x + dx, y + dy];
    if (nx < 3 || ny < 3 || nx >= N - 4 || ny >= N - 4) break;
    const [jx, jy] = [Math.floor(nx), Math.floor(ny)];
    const [p, q, j] = [nx - jx, ny - jy, jy * N + jx];
    const there = h[j] * (1 - p) * (1 - q) + h[j + 1] * p * (1 - q) + h[j + N] * (1 - p) * q + h[j + N + 1] * p * q;
    const fall = here - there;
    const capacity = Math.max(fall, 0.02) * speed * wet * 1.7;
    if (silt > capacity || fall < 0) {
      const drop = fall < 0 ? Math.min(-fall, silt) : (silt - capacity) * 0.25;
      silt -= drop;
      h[c] += drop * (1 - u) * (1 - v); h[c + 1] += drop * u * (1 - v); h[c + N] += drop * (1 - u) * v; h[c + N + 1] += drop * u * v;
    } else {
      const cut = Math.min((capacity - silt) * 0.14, fall);
      for (const [o, w] of brush) h[c + o] -= (cut * w) / sum;
      silt += cut;
    }
    speed = Math.min(6, Math.sqrt(Math.max(0, speed * speed + fall * 1.2)));
    wet *= 0.975;
    [x, y] = [nx, ny];
  }
}

// keep the gullies subtle, and let them fade out towards the flat ground
for (let i = 0; i < h.length; i++) h[i] = uneroded[i] + DEPTH * Math.tanh((h[i] - uneroded[i]) / DEPTH) * ease(0.02, 0.45, mask[i]);

// ---- loose soil slumps where a face is steeper than it could stand
const TALUS = Math.tan((43 * Math.PI) / 180) * M;
for (let pass = 0; pass < 60; pass++) {
  for (let i = N + 1; i < h.length - N - 1; i++) {
    for (const o of [1, N, -1, -N]) {
      const over = h[i] - h[i + o] - TALUS;
      if (over > 0 && !flat[i + o]) { h[i] -= over * 0.24; h[i + o] += over * 0.24; }
    }
  }
}

// ---- the campus stays exactly flat, whatever the water did
let [peak, cutMax, steep, hilly, slopeMax] = [0, 0, 0, 0, 0];
for (let i = 0; i < h.length; i++) {
  h[i] = flat[i] ? 0 : Math.max(0, h[i]) * ease(0, 0.004, mask[i]);
  peak = Math.max(peak, h[i]);
  cutMax = Math.max(cutMax, uneroded[i] - h[i]);
}
for (let i = N + 1; i < h.length - N - 1; i++) {
  if (h[i] < 2 || i % N === 0 || i % N === N - 1) continue;
  const s = Math.hypot(h[i + 1] - h[i - 1], h[i + N] - h[i - N]) / (2 * M);
  hilly++;
  if (s > 0.7) steep++;
  slopeMax = Math.max(slopeMax, s);
}
const file = gzipSync(packHeights(h), { level: 9 });
const back = unpackHeights(packHeights(h));
const worst = back.reduce((m, v, i) => Math.max(m, Math.abs(v - h[i])), 0);
const off = points.filter(([e, n]) => { const i = Math.round((centre[1] + size / 2 - n) / M) * N + Math.round((e - centre[0] + size / 2) / M); return h[i] !== 0; });
if (off.length || worst > TERRAIN.step) throw new Error(`campus not flat at ${off.length} points, rounding error ${worst}`);
writeFileSync(new URL('../src/assets/outer-hills.bin', import.meta.url), file);
console.log(`outer-hills.bin ${(file.length / 1024).toFixed(0)} KB; peak ${peak.toFixed(1)} m; deepest gully ${cutMax.toFixed(1)} m; steepest ${((Math.atan(slopeMax) * 180) / Math.PI).toFixed(0)} deg; ${((100 * steep) / hilly).toFixed(0)}% of hill area steeper than 35 deg`);
console.log(`flat at all ${points.length} campus layout points`);
