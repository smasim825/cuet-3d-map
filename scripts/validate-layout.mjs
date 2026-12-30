// Checks the scene's measurements against reference data: `npm run validate`.
// Writes docs/measurements.md. Reads only local files.
import { readFileSync, writeFileSync } from 'node:fs';
import * as layout from '../src/data/campusLayout.js';
import { ORIGIN, footprint, fromLatLon, inside, toLatLon } from '../src/data/geo.js';
import { campusHeight, levelAreas, sampledElevation } from '../src/data/ground.js';
import { FLIGHT_CONFIG, WINGSPAN } from '../src/uav/flightConfig.js';

const root = new URL('..', import.meta.url);
const rad = Math.PI / 180;
const f = (x, d = 1) => (Object.is(+x.toFixed(d), -0) ? 0 : x).toFixed(d);

// ---- UTM zone 46N (EPSG:32646), Krueger series
const [A, F, K0] = [6378137, 1 / 298.257223563, 0.9996];
const nn = F / (2 - F);
const AA = (A / (1 + nn)) * (1 + nn ** 2 / 4 + nn ** 4 / 64);
const alpha = [nn / 2 - (2 / 3) * nn ** 2 + (5 / 16) * nn ** 3, (13 / 48) * nn ** 2 - (3 / 5) * nn ** 3, (61 / 240) * nn ** 3];
function utm([lat, lon]) {
  const [p, l] = [lat * rad, (lon - 93) * rad];
  const k = (2 * Math.sqrt(nn)) / (1 + nn);
  const t = Math.sinh(Math.atanh(Math.sin(p)) - k * Math.atanh(k * Math.sin(p)));
  const [xi, eta] = [Math.atan2(t, Math.cos(l)), Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t))];
  let [N, E] = [xi, eta];
  alpha.forEach((a, i) => { const j = 2 * (i + 1); N += a * Math.sin(j * xi) * Math.cosh(j * eta); E += a * Math.cos(j * xi) * Math.sinh(j * eta); });
  return [500000 + K0 * AA * E, K0 * AA * N];
}
/** Point scale of the projection, so that grid metres can be turned into ground metres. */
const utmScale = ([lat, lon]) => {
  const p = lat * rad;
  const e2 = F * (2 - F);
  const c = ((e2 / (1 - e2)) * Math.cos(p) ** 2);
  return K0 * (1 + ((1 + c) * ((lon - 93) * rad * Math.cos(p)) ** 2) / 2);
};
const o = [ORIGIN.lat, ORIGIN.lon];
const scale0 = utmScale(o);
/** Ground metres in the projected system. */
const projected = (ll) => utm(ll).map((v) => v / scale0);
const plan2ll = (p) => { const q = toLatLon(p); return [q.lat, q.lon]; };

// ---- how far the scene's local plane is from the projected system
let worst = 0;
const O = projected(o);
const turn = Math.atan2(Math.sin((ORIGIN.lon - 93) * rad) * Math.sin(ORIGIN.lat * rad), 1); // grid convergence
for (const p of [[-330, -120], [525, -120], [525, 825], [-330, 825], [0, 700], [450, 0]]) {
  const q = projected(plan2ll(p));
  const [x, y] = [q[0] - O[0], q[1] - O[1]];
  worst = Math.max(worst, Math.hypot(x * Math.cos(turn) + y * Math.sin(turn) - p[0], -x * Math.sin(turn) + y * Math.cos(turn) - p[1]));
}

// ---- polygons
const area = (r) => Math.abs(r.reduce((s, [a, b], i) => { const [c, d] = r[(i + 1) % r.length]; return s + a * d - c * b; }, 0)) / 2;
const middle = (r) => { let [x, y, w] = [0, 0, 0]; const [ox, oy] = r[0]; r.forEach(([a, b], i) => { const [c, d] = r[(i + 1) % r.length]; const k = (a - ox) * (d - oy) - (c - ox) * (b - oy); x += (a + c - 2 * ox) * k; y += (b + d - 2 * oy) * k; w += k; }); return [ox + x / (3 * w), oy + y / (3 * w)]; };
/** Length and width of the smallest rectangle around a polygon. */
function sides(r) {
  let best = null;
  r.forEach(([a, b], i) => {
    const [c, d] = r[(i + 1) % r.length];
    const l = Math.hypot(c - a, d - b);
    if (l < 0.5) return;
    const [u, v] = [(c - a) / l, (d - b) / l];
    const [s, t] = [r.map(([x, y]) => x * u + y * v), r.map(([x, y]) => y * u - x * v)];
    const [w, h] = [Math.max(...s) - Math.min(...s), Math.max(...t) - Math.min(...t)];
    if (!best || w * h < best[0] * best[1]) best = [Math.max(w, h), Math.min(w, h)];
  });
  return best;
}
function overlap(a, b) {
  const all = [...a, ...b];
  const [x0, x1, y0, y1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))];
  let [both, either] = [0, 0];
  for (let i = 0; i < 90; i++) for (let j = 0; j < 90; j++) {
    const p = [x0 + ((i + 0.5) / 90) * (x1 - x0), y0 + ((j + 0.5) / 90) * (y1 - y0)];
    const [s, t] = [inside(p, a), inside(p, b)];
    if (s && t) both++;
    if (s || t) either++;
  }
  return both / either;
}
const disc = ([e, n], r) => Array.from({ length: 32 }, (_, i) => [e + r * Math.cos((i / 16) * Math.PI), n + r * Math.sin((i / 16) * Math.PI)]);

const osm = JSON.parse(readFileSync(new URL('docs/reference/osm-buildings.json', root)));
const osmPlan = osm.buildings.map((b) => ({ ...b, plan: b.ring.map(([lat, lon]) => fromLatLon(lat, lon)), size: sides(b.ring.map(projected)) }));

const { academicBuildings, adminBuilding, buildings, cseTower, gymnasium, halls, hangout, incubator, medicalCentre, northContext, tsc } = layout;
const list = [...buildings, ...incubator.wings, { ...incubator.tower, id: 'incubatorTower', round: incubator.tower }, medicalCentre, ...hangout.huts, adminBuilding, { ...tsc, outline: tsc.west, id: 'tscWest' }, { ...tsc, outline: tsc.east, id: 'tscEast' },
  ...academicBuildings.map((b) => (b.hall ? { ...b, outline: [b.porch[0], b.porch[3], b.foyer[3], b.hall[3], b.hall[2], b.hall[1], b.foyer[0], b.porch[1]] } : b)), cseTower, ...halls, ...northContext, gymnasium];
const rows = list.map((b) => {
  const ring = b.round ? disc(b.round.centre, b.round.radius) : footprint(b);
  const size = sides(ring.map((p) => projected(plan2ll(p))));
  let match = null;
  for (const c of osmPlan) { const v = overlap(ring, c.plan); if (v > 0.25 && v > (match?.iou ?? 0)) match = { ...c, iou: v }; }
  const [m, q] = [middle(ring), match && middle(match.plan)];
  const off = match && Math.hypot(m[0] - q[0], m[1] - q[1]);
  const diff = match && Math.max(Math.abs(size[0] / match.size[0] - 1), Math.abs(size[1] / match.size[1] - 1));
  const own = b.source === 'satellite';
  const level = !match || match.iou < 0.5 ? 'low' : own && match.iou >= 0.7 && diff <= 0.12 ? 'high' : 'medium';
  const status = !match ? 'estimated: one source, no OSM outline to check against'
    : own ? (level === 'high' ? 'verified: satellite tracing and OSM agree' : 'estimated: satellite tracing and OSM differ')
      : match.iou >= 0.85 ? 'OSM only: same as its source, not checked independently' : 'estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it';
  return { b, size, match, off, diff, level, status, h: campusHeight(ring[0][0], -ring[0][1]), dem: sampledElevation(...m) - sampledElevation(...layout.mainGate.front) };
});

// ---- the aircraft, vertex by vertex
const glb = readFileSync(new URL('Full_Aircraft.glb', root));
const jsonLength = glb.readUInt32LE(12);
const doc = JSON.parse(glb.subarray(20, 20 + jsonLength));
const bin = glb.subarray(28 + jsonLength);
const times = (a, c) => Array.from({ length: 16 }, (_, k) => [0, 1, 2, 3].reduce((s, i) => s + a[i * 4 + (k % 4)] * c[Math.floor(k / 4) * 4 + i], 0));
const local = ({ matrix, rotation: [x, y, z, w] = [0, 0, 0, 1], scale: [a, b, c] = [1, 1, 1], translation: t = [0, 0, 0] }) => matrix ?? [
  (1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b, (1 - 2 * (x * x + z * z)) * b, 2 * (y * z + x * w) * b, 0,
  2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1];
const [lo, hi] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
(function walk(nodes, m) {
  for (const i of nodes) {
    const node = doc.nodes[i];
    const w = times(m, local(node));
    for (const { attributes } of doc.meshes[node.mesh]?.primitives ?? []) {
      const a = doc.accessors[attributes.POSITION];
      const v = doc.bufferViews[a.bufferView];
      for (let k = 0; k < a.count; k++) {
        const at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0) + k * (v.byteStride ?? 12);
        const p = [0, 4, 8].map((d) => bin.readFloatLE(at + d));
        for (let r = 0; r < 3; r++) { const q = w[r] * p[0] + w[4 + r] * p[1] + w[8 + r] * p[2] + w[12 + r]; lo[r] = Math.min(lo[r], q); hi[r] = Math.max(hi[r], q); }
      }
    }
    walk(node.children ?? [], w);
  }
})(doc.scenes[doc.scene ?? 0].nodes, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const span = hi[0] - lo[0];
const { modelScale, wheelOffsetY } = FLIGHT_CONFIG;

// ---- failures stop the script
const fail = [];
const check = (ok, text) => { console.log(ok ? 'ok  ' : 'FAIL', text); if (!ok) fail.push(text); };
check(worst < 0.5, `local plane against UTM 46N: largest error ${f(worst, 2)} m over the campus`);
check(Math.abs(span * modelScale - WINGSPAN) < 1e-4, `wingspan ${f(span, 5)} m x ${f(modelScale, 5)} = ${f(span * modelScale, 4)} m`);
check(Math.abs(lo[1] * modelScale + wheelOffsetY) < 1e-4, `lowest point ${f(lo[1], 5)} m, wheel offset ${f(wheelOffsetY, 5)} m`);
const tilted = levelAreas().filter(([, r]) => { const h = r.map(([e, n]) => campusHeight(e, -n)); return Math.max(...h) - Math.min(...h) > 1e-3; });
check(!tilted.length, `level ground under ${levelAreas().length} footprints${tilted.length ? `, except ${tilted.map(([id]) => id)}` : ''}`);
check(Math.abs(campusHeight(layout.mainGate.front[0], -layout.mainGate.front[1])) < 1e-6, 'Main Gate is the zero level');
const count = (l) => rows.filter((r) => r.level === l).length;
console.log(`buildings: ${count('high')} high, ${count('medium')} medium, ${count('low')} low confidence`);

writeFileSync(new URL('docs/measurements.md', root), `# Measurements and how far to trust them

Made by \`npm run validate\`. Do not edit by hand.

## Coordinates

| | |
|---|---|
| Reference point | ${ORIGIN.lat} N, ${ORIGIN.lon} E (WGS84), centre of the CUET Main Gate |
| World origin | the same point: x = 0, z = 0, y = 0 at the gate's ground level |
| Orientation | +x east, +y up, -z true north |
| Scale | 1 unit = 1 metre |
| Conversion | \`fromLatLon\` / \`toLatLon\` in \`src/data/geo.js\`: metres per degree of the WGS84 ellipsoid at the reference point |
| Check | against UTM zone 46N (EPSG:32646, corrected for its scale and grid north): at most ${f(worst, 2)} m apart anywhere on campus |

The position of the reference point itself comes from satellite imagery. Image providers differ there by 1 to 4 m, so absolute positions are no better than that.

## Building footprints

Length and width are those of the smallest rectangle around the outline, in ground metres computed through UTM 46N. "Overlap" is shared area divided by joint area.
OSM outlines are themselves traced from imagery, so agreement means two tracings agree, not that anybody measured the building. Nothing here was surveyed.

- **high**: traced from satellite imagery, and OSM independently agrees (overlap at least 0.7, sides within 12%)
- **medium**: taken from OSM only, or satellite tracing and OSM differ somewhat
- **low**: nothing to compare it with, or an overlap below 0.5 (OSM often draws several blocks as one)

All building **heights** are estimates from storey counts in the photographs and typical storey heights.

| Building | Source | Layout (m) | OSM (m) | Centre apart (m) | Overlap | Confidence | Status |
|---|---|---|---|---|---|---|---|
${rows.map(({ b, size, match, off, level, status }) => `| ${b.name} (${b.id}) | ${b.source} | ${f(size[0])} x ${f(size[1])} | ${match ? `${f(match.size[0])} x ${f(match.size[1])}` : '-'} | ${match ? f(off) : '-'} | ${match ? f(match.iou, 2) : '-'} | ${level} | ${status} |`).join('\n')}

## Ground heights

Relative to the Main Gate. "Sampled" is the smoothed elevation model at the middle of the building; "scene" is the level ground it stands on.
The source (Copernicus GLO-90 through open-meteo.com) has 90 m cells, whole metres, about 4 m accuracy, and includes tree tops and roofs. Differences between neighbouring buildings are therefore indicative only.

| Building | Sampled (m) | Scene (m) |
|---|---|---|
${rows.map(({ b, h, dem }) => `| ${b.name} (${b.id}) | ${f(dem)} | ${f(h)} |`).join('\n')}

## Aircraft

Measured from every vertex of \`Full_Aircraft.glb\` with all node transforms applied.

| | Model file | In the scene |
|---|---|---|
| Wingspan (x, winglet to winglet) | ${f(span, 4)} m | ${f(span * modelScale, 4)} m |
| Height (y) | ${f(hi[1] - lo[1], 4)} m | ${f((hi[1] - lo[1]) * modelScale, 4)} m |
| Length (z) | ${f(hi[2] - lo[2], 4)} m | ${f((hi[2] - lo[2]) * modelScale, 4)} m |

Scale: ${WINGSPAN} / ${f(span, 5)} = ${f(modelScale, 5)} on all axes. Wheel offset: ${f(-lo[1], 4)} x ${f(modelScale, 5)} = ${f(wheelOffsetY, 5)} m.

Building outlines contain information from OpenStreetMap, (c) OpenStreetMap contributors, ODbL. ${osm.source}.
`);
if (fail.length) process.exit(1);
