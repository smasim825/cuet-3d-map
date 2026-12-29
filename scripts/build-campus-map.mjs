// Draws docs/campus-map.svg from src/data/campusLayout.js.  Run: npm run map
import { writeFileSync } from 'node:fs';
import * as L from '../src/data/campusLayout.js';
import { footprint, ORIGIN } from '../src/data/geo.js';

const [W, S, E, N] = [-240, -80, 425, 712];
const K = 2.6; // pixels per metre
const PAD = { top: 64, right: 20, bottom: 150, left: 20 };
const width = (E - W) * K + PAD.left + PAD.right;
const height = (N - S) * K + PAD.top + PAD.bottom;
const X = (e) => +((e - W) * K + PAD.left).toFixed(1);
const Y = (n) => +((N - n) * K + PAD.top).toFixed(1);
const out = [];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const pts = (p) => p.map(([e, n]) => `${X(e)},${Y(n)}`).join(' ');
const poly = (p, attrs, title) => out.push(`<polygon points="${pts(p)}" ${attrs}>${title ? `<title>${esc(title)}</title>` : ''}</polygon>`);
const line = (p, attrs) => out.push(`<polyline points="${pts(p)}" fill="none" ${attrs}/>`);
const text = (e, n, s, attrs = '') => out.push(`<text x="${X(e)}" y="${Y(n)}" ${attrs}>${esc(s)}</text>`);
const rect = ([e, n], w, d, deg) => {
  const [c, s] = [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [e + (i * w * c - j * d * s) / 2, n + (i * w * s + j * d * c) / 2]);
};
const ring = ([e, n], r, k, off = 0) => Array.from({ length: k }, (_, i) => [e + r * Math.cos(off + (i / k) * 2 * Math.PI), n + r * Math.sin(off + (i / k) * 2 * Math.PI)]);
const where = ([e, n]) => `${Math.abs(e).toFixed(0)} m ${e < 0 ? 'W' : 'E'}, ${Math.abs(n).toFixed(0)} m ${n < 0 ? 'S' : 'N'}`;

const SURFACE = { asphalt: '#8b8f96', concrete: '#c3bdb0', brick: '#c98f79', pavers: '#dcb8ab', earth: '#cdb897', lawn: '#b5da94', court: '#d08a7c' };
const I = L.incubator;

for (const c of [...L.canopy, ...L.northCanopy]) poly(c.outline, 'fill="#c3d9b4"');
for (const w of L.water) poly(w.outline, 'fill="#9cc7de"', w.name);
for (const g of I.gardens) poly(g.outline, 'fill="#d5e5c6"');
for (const p of L.paving) poly(p.outline, `fill="${SURFACE[p.surface]}"`);
for (const r of L.roads) {
  for (let i = 0; i < r.path.length - 1; i++) {
    const w = (r.path[i][2] + r.path[i + 1][2]) / 2;
    line([r.path[i], r.path[i + 1]], `stroke="${SURFACE[r.surface]}" stroke-width="${(w * K).toFixed(1)}" stroke-linecap="round"`);
  }
}
poly(ring(I.plaza.centre, I.plaza.radius, 72), 'fill="#d2a595"', 'Raised brick plaza');
poly(I.landing, 'fill="#d2a595"');
for (const p of I.planters) poly(p.outline, 'fill="#a9cc92" stroke="#a5553f"');
poly(rect(I.steps.centre, I.steps.width, I.steps.depth, I.steps.yaw), 'fill="#eee7da" stroke="#8d8576"', 'Steps');

const round = (b) => (b.round ? ring(b.round.centre, b.round.radius, 48) : null);
const FILL = { true: '#d9d5cc', false: '#b8543c' };
for (const b of [...I.wings, ...L.buildings]) {
  poly(footprint(b), `fill="${FILL[!!b.context]}" stroke="#40312b"`, `${b.name}: ${b.levels} storey(s), about ${b.height} m`);
}
poly(ring(I.tower.centre, I.tower.podiumRadius, 60), 'fill="#fff" stroke="#23506e" stroke-width="2"', `${I.tower.name}, about ${I.tower.height} m`);
poly(ring(I.tower.centre, 8, 48), 'fill="#5fa3d0"');
poly(rect(I.portico.centre, I.portico.width, I.portico.depth, I.portico.yaw), 'fill="#dfeaf2" stroke="#23506e"', 'Portico');
poly(ring(I.pond.centre, I.pond.width / 2 / Math.cos(Math.PI / 8), 8, Math.PI / 8), 'fill="#6c9a57" stroke="#a5553f" stroke-width="2"', I.pond.name);
poly(rect(I.gatehouse.centre, I.gatehouse.width, 5, I.gatehouse.yaw), 'fill="#fff" stroke="#138f95" stroke-width="2"', I.gatehouse.name);
const { west, east, northEast, northWest } = I.fence;
for (const f of [west, east, northEast, northWest]) line(f, 'stroke="#c2417a" stroke-width="2" stroke-dasharray="5 3"');

// ---- north and east campus
const block = (o, name, b, context) => poly(o, `fill="${FILL[!!context]}" stroke="#40312b"`, b.levels ? `${name}: ${b.levels} storey(s), about ${b.height} m` : name);
for (const b of [...L.academicBuildings, ...L.halls]) {
  for (const o of b.hall ? [b.hall, b.foyer, b.porch] : [round(b) ?? b.outline]) block(o, b.name, b);
  if (b.court) poly(b.court, 'fill="#dfe8d2" stroke="#40312b"');
}
for (const b of L.northContext) block(round(b) ?? b.outline, b.name, b, true);
for (const o of [L.tsc.west, L.tsc.east, ring(L.tsc.drum.centre, L.tsc.drum.radius, 48)]) block(o, L.tsc.name, L.tsc);
block(L.cseTower.outline, L.cseTower.name, {});
block(L.gymnasium.outline, L.gymnasium.name, {});
for (const o of [L.constructionSite.frame, L.constructionSite.deck]) poly(o, 'fill="#c3bdb0" stroke="#40312b" stroke-dasharray="4 3"', L.constructionSite.name);
line(L.coveredWalkway.path, `stroke="#fff" stroke-width="${L.coveredWalkway.width * K}"`);
line(L.coveredWalkway.branch, `stroke="#fff" stroke-width="${L.coveredWalkway.branchWidth * K}"`);
for (const h of [L.hallFrontage.sufiaKamal, L.hallFrontage.shamshenNahar]) for (const k of ['wall', 'wallEast', 'laneWall', 'guardhouse']) if (h[k]) line(h[k], 'stroke="#7d2f1c" stroke-width="2"');
for (const w of L.playground.walls) line(w.path, 'stroke="#777" stroke-width="1.2"');
for (const [e, n, w] of L.playground.goals) line([[e - w / 2, n], [e + w / 2, n]], 'stroke="#fff" stroke-width="3"');

for (const h of L.hangout.huts) poly(h.outline, `fill="${FILL[!!h.context]}" stroke="#40312b"`, h.name);
const M = L.medicalCentre;
poly(M.ditch.outline, 'fill="#9cc7de"', 'Ditch');
poly(M.terrace.outline, 'fill="#eee7da" stroke="#8d8576"', 'Terrace');
poly(M.porch.outline, 'fill="#eee7da" stroke="#8d8576"', 'Porch');
for (const b of [M, L.adminBuilding]) poly(footprint(b), `fill="${FILL.false}" stroke="#40312b"`, `${b.name}: ${b.levels} storeys, about ${b.height} m`);
line(L.adminBuilding.gardenWall.path, 'stroke="#7d2f1c" stroke-width="2"');
for (const w of L.field.textWalls.paths) line(w, 'stroke="#333" stroke-width="2"');
const F = L.field;
poly(ring(F.roundabout.centre, F.roundabout.radius, 40), 'fill="#a9cc92" stroke="#a5553f" stroke-width="2"', F.roundabout.name);
poly(ring(F.roundabout.centre, 1.9, 24), 'fill="#e08a4e" stroke="#7a4a2a"', F.roundabout.sculpture.name);
for (const b of L.hangout.beds) poly(b, 'fill="#a9cc92" stroke="#a5553f"');
for (const b of L.hangout.benches) line(b, 'stroke="#555" stroke-width="2"');
const dot = ([e, n], r, attrs, t) => out.push(`<circle cx="${X(e)}" cy="${Y(n)}" r="${r}" ${attrs}><title>${esc(t)}</title></circle>`);
for (const t of L.largeTrees) dot(t.crown, t.radius * K, 'fill="#7fae63" fill-opacity=".35"', 'Large tree');
for (const p of L.hangout.palms) dot(p.at, 3, 'fill="#2f7a2f"', 'Fan palm');
dot(L.hangout.kiosk.at, 3, 'fill="#fff" stroke="#222"', 'Painted kiosk');
for (const p of F.lamps.at) dot(p, 1.6, 'fill="#222"', 'Lamp post');

const G = L.mainGate;
for (const b of [...L.boundary.map((x) => x.path), G.wallLeft, G.wallRight]) line(b, 'stroke="#7d2f1c" stroke-width="2.5"');
poly(rect([G.front[0], G.front[1] + 1.77], 28.3, 3.55, G.yaw), 'fill="#e4572e" stroke="#40140a" stroke-width="1.5"', G.name);

// 50 m grid
for (let e = Math.ceil(W / 50) * 50; e <= E; e += 50) {
  line([[e, S], [e, N]], 'stroke="#000" stroke-opacity=".12"');
  text(e, S - 5, `${e}`, 'class="t" text-anchor="middle"');
}
for (let n = Math.ceil(S / 50) * 50; n <= N; n += 50) {
  line([[W, n], [E, n]], 'stroke="#000" stroke-opacity=".12"');
  text(E - 1, n + 1.5, `${n}`, 'class="t" text-anchor="end"');
}

const call = (e, n, s, at) => {
  if (at) line([at, [e, n - 1]], 'stroke="#222" stroke-width="1"');
  text(e, n, s, 'class="l" text-anchor="middle"');
};
call(-52, 12, 'CUET Main Gate (0, 0)', [-14, -3]);
call(-110, -56, 'Chittagong–Kaptai Road (R163)');
call(24, 124, 'CUET Main Road', [5, 116]);
call(100, 33, 'PME Road (brick)', [100, 45]);
call(132, 14, 'PME Road (concrete)', [159, 14]);
call(49, 4, 'Sonali Bank', [48, 16]);
call(80, 11, 'Post Office', [66, 20]);
call(-62, 82, 'Medical Centre', [-33, 80]);
call(-70, 128, 'Canteens', [-42, 145]);
call(26, 148, 'Hangout yard', [-17, 153]);
call(-84, 196, 'Basketball court', [-46, 197]);
call(40, 194, 'Central lawn', [-24, 198]);
call(32, 228, 'Goal Chattar', [2, 208]);
call(100, 224, 'Academic Road');
call(118, 262, 'Administrative Building 2', [84, 262]);
call(-116, 262, 'TSC Building', [-84, 256]);
call(112, 208, 'Covered walkway', [102, 224]);
call(142, 224, 'Lecture galleries');
call(143, 268, 'Pre-Engineering Building');
call(186, 219, 'Old Administration Building');
call(213, 262, 'Library Annex');
call(272, 264, 'Civil (Academic Building 1)');
call(322, 218, 'Auditorium');
call(358, 266, 'Academic Building 5');
call(265, 305, 'Central Library');
call(332, 336, 'Construction site', [332, 354]);
call(258, 414, 'EEE and ME (Building 2)');
call(186, 400, 'ME Workshop');
call(346, 414, 'CSE tower', [322, 414]);
call(78, 390, 'Curved building (under construction)');
call(110, 520, 'Sufia Kamal Hall');
call(174, 546, 'Shamshen Nahar Khan Hall');
call(182, 602, 'Taposhi Rabeya Hall');
call(104, 580, 'Hall under construction');
call(112, 462, 'Sufia Kamal Hall Road');
call(-58, 379, 'Muktijoddha Hall');
call(-149, 387, 'Shahid Abu Sayed Hall');
call(-132, 444, 'Gymnasium');
call(-86, 540, 'Central Field');
call(34, 414, 'Hotasha Chottor', [2, 424]);
call(-114, 676, 'Dormitory tower');
call(200, 146, 'IT Business Incubator tower', [199, 106]);
call(122, 88, 'BDSET wing (6 storeys)', [152, 80]);
call(120, 126, 'West gallery blocks', [157, 110]);
call(292, 112, 'East gallery blocks', [250, 92]);
call(248, 57, 'Octagonal pond', [195.4, 53.4]);
call(143, 32, 'Fence', [160.6, 33]);
call(205, -20, 'Gatehouse', [196, 16]);
call(330, 68, 'PME Building', [290, 52]);
call(60, 110, 'Shah Hall Extension');
call(-95, -74, 'Shops opposite the gate', [-29.6, -40]);
call(245, -40, 'Imam Gazzali University College');

// north arrow, scale bar, legend
const ly = height - 72;
out.push(`<g transform="translate(${width - 60} 118)"><path d="M0 -34 L11 8 L0 0 L-11 8 Z" fill="#222"/><text x="0" y="-40" class="h" text-anchor="middle">N</text></g>`);
out.push(`<g transform="translate(30 ${ly})"><path d="M0 0 h${50 * K}" stroke="#222" stroke-width="4"/><text x="0" y="-9" class="l">0</text><text x="${50 * K}" y="-9" class="l" text-anchor="end">50 m</text></g>`);
[['#b8543c', 'Building modelled from the frames or satellite'], ['#d9d5cc', 'Neighbour known only from above'], ['#8b8f96', 'Asphalt'], ['#c3bdb0', 'Concrete'], ['#c98f79', 'Brick'], ['#c3d9b4', 'Tree cover']].forEach(([c, s], i) => {
  const [x, y] = [230 + (i % 3) * 330, ly - 14 + Math.floor(i / 3) * 24];
  out.push(`<rect x="${x}" y="${y}" width="18" height="13" fill="${c}" stroke="#555" stroke-width=".6"/><text x="${x + 26}" y="${y + 11}" class="l">${s}</text>`);
});
out.push(`<text x="30" y="${height - 14}" class="t">Origin ${ORIGIN.lat}° N, ${ORIGIN.lon}° E. Grid in metres east and north of the gate. Contains OpenStreetMap data © OpenStreetMap contributors (ODbL).</text>`);

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="Helvetica, Arial, sans-serif">
<title>CUET campus: Main Gate to Central Field</title>
<style>.l{font-size:12px;fill:#1b1b1b;paint-order:stroke;stroke:#fff;stroke-width:3.5px;stroke-linejoin:round}.t{font-size:12px;fill:#444}.h{font-size:22px;font-weight:700;fill:#1b1b1b}</style>
<rect width="100%" height="100%" fill="#fff"/>
<text x="20" y="38" class="h">CUET campus: Main Gate to Central Field</text>
<clipPath id="c"><rect x="${PAD.left}" y="${PAD.top}" width="${(E - W) * K}" height="${(N - S) * K}"/></clipPath>
<rect x="${PAD.left}" y="${PAD.top}" width="${(E - W) * K}" height="${(N - S) * K}" fill="#edf2e4"/>
<g>
${out.join('\n')}
</g>
</svg>
`;
writeFileSync(new URL('../docs/campus-map.svg', import.meta.url), svg);

console.log('place'.padEnd(46), 'from gate');
const mid = (p) => p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length], [0, 0]);
for (const b of [I.tower, I.pond, I.gatehouse]) console.log(b.name.padEnd(46), where(b.centre));
for (const b of [...I.wings, ...L.buildings, M, ...L.hangout.huts, L.adminBuilding, ...L.halls, L.gymnasium, L.cseTower, ...L.academicBuildings.filter((x) => x.outline), ...L.northContext.filter((x) => x.outline)]) console.log(b.name.padEnd(46), where(mid(footprint(b))));
