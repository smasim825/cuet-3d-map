import { medicalCentre as site } from '../../data/campusLayout.js';
import { Part, box, slab } from '../gateGeometry.js';
import { grow, outlineOf, plan, ringSlab, run, sidesOf, walk } from './kit.js';

/*
 * CUET Medical Centre: the glass-fronted brick building of tour folder 05.
 * East and north sides follow the frames. The west side is never seen, so it
 * stays blank brick with floor bands.
 */
const PARAPET = 0.9;
const storey = (site.height - PARAPET) / site.levels;

/** Tall opening: two panes above, grey louvres below. */
function opening(put, s, floor, w = 1.5) {
  const y = floor * storey + 0.75;
  const h = w / 2;
  put(s, 'white', box(-h - 0.08, h + 0.08, y - 0.08, y + 2.18, 0, 0.06));
  put(s, 'greyRender', box(-h, h, y, y + 0.62, 0, 0.08));
  put(s, 'mullion', ...[0.15, 0.3, 0.45].map((d) => box(-h, h, y + d, y + d + 0.03, 0, 0.1)));
  for (const [a, b] of [[-h, -0.03], [0.03, h]]) put(s, 'darkGlass', box(a, b, y + 0.7, y + 1.55, 0, 0.09), box(a, b, y + 1.61, y + 2.1, 0, 0.09));
}

/** Glass wall two storeys high inside a projecting white frame. */
function curtainBay(put, s0, s1, depth, sill) {
  const mid = (s0 + s1) / 2;
  const half = (s1 - s0) / 2;
  const top = storey * 2 - 0.1;
  put(mid, 'white',
    box(-half - 0.35, -half, 0.45, top + 0.4, 0, depth),
    box(half, half + 0.35, 0.45, top + 0.4, 0, depth),
    box(-half - 0.35, half + 0.35, top, top + 0.4, 0, depth));
  put(mid, 'plinth', box(-half - 0.37, -half, 0, 0.5, 0, depth + 0.02), box(half, half + 0.37, 0, 0.5, 0, depth + 0.02));
  const z = 0.22;
  put(mid, 'curtain', box(-half, half, sill, top, 0, z));
  put(mid, 'coping', box(-half, half, sill - 0.3, sill, 0, z + 0.12));
  // the first floor shows through the glass as a pale band
  put(mid, 'greyRender', box(-half, half, storey - 0.25, storey + 0.2, 0, z + 0.01));
  const cols = Math.round((half * 2) / 0.95);
  for (let i = 0; i <= cols; i++) {
    const x = -half + (i / cols) * half * 2;
    put(mid, 'mullion', box(x - 0.03, x + 0.03, sill, top, z, z + 0.06));
  }
  const rows = Math.round((top - sill) / 0.95);
  for (let i = 1; i < rows; i++) {
    const y = sill + (i / rows) * (top - sill);
    put(mid, 'mullion', box(-half, half, y - 0.025, y + 0.025, z, z + 0.05));
  }
}

function ambulance(p, [e, n, heading]) {
  const m = walk([[e, n], [e + Math.cos((heading * Math.PI) / 180), n + Math.sin((heading * Math.PI) / 180)]]).at(0);
  const put = (mat, ...gs) => p.add(mat, ...gs.map((g) => g.applyMatrix4(m)));
  put('white', box(-2.4, 2.4, 0.4, 1.25, -0.88, 0.88), box(-2.4, 1.5, 1.25, 2.15, -0.8, 0.8));
  put('darkGlass', box(-2.1, 1.3, 1.35, 1.9, -0.82, 0.82), box(1.5, 1.56, 1.3, 2.0, -0.7, 0.7), box(-2.44, -2.4, 1.35, 1.95, -0.65, 0.65));
  put('blueBin', box(-2.41, 2.41, 0.85, 1.0, -0.89, 0.89));
  put('teal', box(-2.41, 2.41, 1.05, 1.14, -0.89, 0.89));
  put('barrier', box(0.7, 1.0, 2.15, 2.28, -0.55, 0.55));
  put('darkMetal', ...[-1.5, 1.5].flatMap((x) => [-0.9, 0.72].map((z) => box(x - 0.33, x + 0.33, 0.04, 0.68, z, z + 0.18))));
}

export function createMedicalCentre(materials) {
  const p = new Part(site.id, materials);
  const outline = outlineOf(site);
  p.add('redBrick', slab(plan(outline), 0, site.height - 0.1));
  p.add('roof', slab(plan(grow(outline, -0.2)), site.height - 0.1, site.height - 0.06));
  p.add('plinth', slab(plan(grow(outline, 0.05)), 0, 0.5));
  for (let f = 1; f <= site.levels; f++) p.add('white', slab(plan(grow(outline, 0.07)), f * storey - 0.3, f * storey + 0.12));
  p.add('coping', ringSlab(grow(outline, 0.1), grow(outline, -0.25), site.height - 0.14, site.height));

  const [south, east, north] = sidesOf(site).map((side) => walk(side.pts));
  const on = (w) => (s, mat, ...gs) => p.add(mat, ...gs.map((g) => g.applyMatrix4(w.at(s))));
  for (const [e, n] of outline) p.add('white', box(e - 0.32, e + 0.32, 0.5, site.height - 0.14, -n - 0.32, -n + 0.32));

  // east front, towards the road; s runs north
  const E = on(east);
  const bay = [4.6, 14.2];
  curtainBay(E, ...bay, 0.95, 0.95);
  for (let f = 0; f < 3; f++) { opening(E, 3.0, f); opening(E, 15.8, f); }
  for (const s of [6.1, 7.9, 10.9, 12.7]) opening(E, s, 2);

  // north end; s runs west
  const N = on(north);
  curtainBay(N, 5.2, 10.4, 2.2, 0.6);
  for (let f = 0; f < 3; f++) opening(N, 1.4, f);
  for (const s of [6.4, 9.2]) opening(N, s, 2);

  // south end and its flat-roofed porch over the drive
  const S = on(south);
  for (let f = 0; f < 3; f++) for (const s of f ? [2.6, 7.6, 12.6] : [2.6]) opening(S, s, f);
  S(8, 'shutter', box(-1, 1, 0.1, 2.3, 0, 0.1));
  const { porch, terrace, ditch, planter } = site;
  const [[w0, s0], , [e1, n1]] = porch.outline;
  p.add('white', slab(plan(porch.outline), porch.height - 0.45, porch.height));
  for (const e of [w0, e1 - 0.45]) p.add('white', box(e, e + 0.45, 0, porch.height - 0.45, -s0 - 0.45, -s0));
  p.add('concrete', box(w0, e1, 0, 0.12, -n1, -s0));

  // raised terrace on the north side: concrete base, brick edge, ditch below
  p.add('concrete', slab(plan(terrace.outline), 0, terrace.height));
  const [a, b, c, d] = terrace.outline;
  const edge = [[-17.6, b[1] + 0.02], b, c, d];
  p.add('redBrick', ...run(edge, terrace.height - 0.2, terrace.height + 0.22, -0.3, 0.02));
  p.add('coping', ...run(edge, terrace.height + 0.22, terrace.height + 0.3, -0.34, 0.06));
  p.add('ditch', slab(plan(ditch.outline), 0.02, 0.03));
  p.add('earth', ...run([a, d], 0, 0.02, -0.5, 0.5));

  // brick edging between the forecourt and the footpath, small planter
  p.add('coping', ...run([[-11.2, 68.4], [-11.1, 88.7]], 0, 0.24, -0.16, 0.16));
  const [pe, pn] = planter.at;
  const sq = (k) => [[pe - k, pn - k], [pe + k, pn - k], [pe + k, pn + k], [pe - k, pn + k]];
  p.add('redBrick', ringSlab(sq(0.8), sq(0.55), 0, 0.45));
  p.add('earth', slab(plan(sq(0.56)), 0, 0.36));

  for (const at of site.ambulances.at) ambulance(p, at);
  return p.build();
}
