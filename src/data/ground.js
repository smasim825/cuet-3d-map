import {
  academicBuildings, academicRoad, adminBuilding, buildings, constructionSite, coveredWalkway, cseTower, gymnasium, halls, hangout, incubator,
  mainGate, medicalCentre, northContext, tsc, water,
} from './campusLayout.js';
import { ELEVATION } from './elevation.js';
import { footprint, inside } from './geo.js';

/*
 * The one ground height of the scene, in metres above the Main Gate.
 *
 * Buildings, roads, trees, water, the walking eye height, the aircraft and the
 * runway all use groundHeight(x, z). Elevation samples are smoothed, set to zero
 * at the Main Gate, and made level under every building and pond. In between, the
 * ground eases from one level to the next.
 *
 * Heights live on a grid of triangles, so anything cut along the grid lines (see
 * components/drape.js) follows the ground exactly.
 */
export const CELL = 5;
const X0 = -465;
const Z0 = -960;
const COLS = 226;
const ROWS = 244;
const MARGIN = 0.8; // metres of level ground around a footprint
const MAX_BANK = 0.9; // steepest slope allowed between two levels one grid step apart
const SMOOTH = 55; // metres, a little over half a source cell
const FADE = 130; // metres beyond the samples over which the land returns to the gate's level
const FOLLOW = 0.03; // how firmly open ground follows the samples rather than its neighbours

export const GRID = { x0: X0, z0: Z0, cols: COLS, rows: ROWS };
const at = (i, j) => j * COLS + i;

const disc = ([e, n], r) => Array.from({ length: 24 }, (_, i) => [e + r * Math.cos((i / 24) * 2 * Math.PI), n + r * Math.sin((i / 24) * 2 * Math.PI)]);
const outlinesOf = (b) => (b.hall ? [b.hall, b.foyer, b.porch] : [b.round ? disc(b.round.centre, b.round.radius) : footprint(b)]);

/** Everything that needs level ground, as [id, outline]. */
export function levelAreas() {
  const { tower, plaza, gatehouse } = incubator;
  return [
    ['mainGate', [[-14, -8], [14, -8], [14, 2], [-14, 2]]],
    ...[...buildings, ...incubator.wings, ...hangout.huts, medicalCentre, adminBuilding, ...academicBuildings, ...halls, ...northContext, gymnasium, cseTower]
      .flatMap((b) => outlinesOf(b).map((o) => [b.id, o])),
    ['medicalCentre', medicalCentre.porch.outline], ['medicalCentre', medicalCentre.terrace.outline],
    ['incubationBuilding', disc(plaza.centre, plaza.radius)], ['incubationBuilding', disc(tower.centre, tower.radius)], ['incubationBuilding', incubator.landing],
    ['octagonalPond', disc(incubator.pond.centre, incubator.pond.width / 2)], ['gatehouse', disc(gatehouse.centre, gatehouse.width / 2)],
    ['tsc', tsc.west], ['tsc', tsc.east], ['tsc', tsc.pergola], ['tsc', disc(tsc.drum.centre, tsc.drum.radius)],
    ['site', constructionSite.frame], ['site', constructionSite.deck],
    ['walkwayShelter', coveredWalkway.shelter.outline], ['guardBooth', disc(academicRoad.booth.at, 2.4)],
    ...water.map((w) => [w.id, w.outline]),
  ];
}

/** Smoothed elevation above sea level at a plan position. */
export function sampledElevation(e, n) {
  const { east, north, step, rows } = ELEVATION;
  let [sum, total] = [0, 0];
  const [ci, cj] = [(e - east) / step, (n - north) / step];
  for (let j = Math.floor(cj) - 3; j <= Math.floor(cj) + 4; j++) {
    for (let i = Math.floor(ci) - 3; i <= Math.floor(ci) + 4; i++) {
      const h = rows[Math.max(0, Math.min(rows.length - 1, j))][Math.max(0, Math.min(rows[0].length - 1, i))];
      const d2 = ((i - ci) ** 2 + (j - cj) ** 2) * step * step;
      const w = Math.exp(-d2 / (2 * SMOOTH * SMOOTH));
      sum += h * w;
      total += w;
    }
  }
  return sum / total;
}

function build() {
  const target = new Float32Array(COLS * ROWS);
  const { east, north, step, rows } = ELEVATION;
  const [e1, n1] = [east + step * (rows[0].length - 1), north + step * (rows.length - 1)];
  const zero = sampledElevation(mainGate.front[0], mainGate.front[1]);
  const open = new Uint8Array(COLS * ROWS);
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const [e, n] = [X0 + i * CELL, -(Z0 + j * CELL)];
      const away = Math.hypot(Math.max(east - e, 0, e - e1), Math.max(north - n, 0, n - n1));
      const t = Math.max(0, 1 - away / FADE);
      const rim = i === 0 || j === 0 || i === COLS - 1 || j === ROWS - 1;
      if (t > 0 && !rim) {
        open[at(i, j)] = 1;
        target[at(i, j)] = (sampledElevation(e, n) - zero) * t * t * (3 - 2 * t);
      }
    }
  }

  // grid points under a footprint form one level; footprints that touch share it
  const owner = new Int32Array(COLS * ROWS).fill(-1);
  const parent = [];
  const find = (a) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  const ids = [];
  for (const [id, outline] of levelAreas()) {
    const k = parent.push(parent.length) - 1;
    ids.push(id);
    const claim = (i, j) => {
      const c = at(i, j);
      if (owner[c] >= 0) parent[find(k)] = find(owner[c]);
      else owner[c] = k;
    };
    // the corners of the grid triangle under a plan position
    const touch = (e, n) => {
      const [u, v] = [(e - X0) / CELL, (-n - Z0) / CELL];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      claim(i + 1, j);
      claim(i, j + 1);
      if (u - i + v - j <= 1) claim(i, j);
      else claim(i + 1, j + 1);
    };
    outline.forEach(([e, n], q) => {
      const [e2, n2] = outline[(q + 1) % outline.length];
      const steps = Math.ceil(Math.hypot(e2 - e, n2 - n));
      for (let t = 0; t < steps; t++) {
        const [pe, pn] = [e + ((e2 - e) * t) / steps, n + ((n2 - n) * t) / steps];
        for (const [de, dn] of [[0, 0], [MARGIN, 0], [-MARGIN, 0], [0, MARGIN], [0, -MARGIN]]) touch(pe + de, pn + dn);
      }
    });
    const [es, ns] = [outline.map((p) => p[0]), outline.map((p) => p[1])];
    for (let j = Math.ceil((-Math.max(...ns) - Z0) / CELL); j <= (-Math.min(...ns) - Z0) / CELL; j++) {
      for (let i = Math.ceil((Math.min(...es) - X0) / CELL); i <= (Math.max(...es) - X0) / CELL; i++) {
        if (inside([X0 + i * CELL, -(Z0 + j * CELL)], outline)) claim(i, j);
      }
    }
  }

  // each level is the mean of the samples under it; ponds lie at the lowest
  const ponds = new Set(water.map((w) => w.id));
  const gate = ids.indexOf('mainGate');
  const levels = () => {
    const groups = new Map();
    owner.forEach((k, c) => {
      if (k < 0) return;
      const g = groups.get(find(k)) ?? groups.set(find(k), { sum: 0, count: 0, low: Infinity, pond: true }).get(find(k));
      g.sum += target[c];
      g.count++;
      g.low = Math.min(g.low, target[c]);
      g.pond &&= ponds.has(ids[k]);
    });
    for (const [k, g] of groups) g.level = k === find(gate) ? 0 : g.pond ? g.low : g.sum / g.count;
    return groups;
  };
  // neighbours whose levels differ too much for the gap between them become one
  let groups = levels();
  for (let joined = true; joined;) {
    joined = false;
    for (let j = 0; j < ROWS - 1; j++) {
      for (let i = 0; i < COLS - 1; i++) {
        const c = at(i, j);
        for (const d of [c + 1, c + COLS]) {
          if (owner[c] < 0 || owner[d] < 0 || find(owner[c]) === find(owner[d])) continue;
          const [p, q] = [groups.get(find(owner[c])), groups.get(find(owner[d]))];
          if (!p || !q || Math.abs(p.level - q.level) <= MAX_BANK * CELL) continue;
          parent[find(owner[c])] = find(owner[d]);
          joined = true;
        }
      }
    }
    groups = levels();
  }
  const h = Float32Array.from(target);
  owner.forEach((k, c) => {
    if (k < 0) return;
    h[c] = groups.get(find(k)).level;
    open[c] = 0;
  });

  // open ground: relax between the levels while following the samples
  for (let round = 0; round < 220; round++) {
    for (let j = 1; j < ROWS - 1; j++) {
      for (let i = 1 + ((j + round) % 2); i < COLS - 1; i += 2) {
        const c = at(i, j);
        if (!open[c]) continue;
        const next = ((h[c - 1] + h[c + 1] + h[c - COLS] + h[c + COLS]) / 4 + FOLLOW * target[c]) / (1 + FOLLOW);
        h[c] += (next - h[c]) * 1.5;
      }
    }
  }
  return h;
}

const heights = build();
export const gridHeight = (i, j) => (i < 0 || j < 0 || i >= COLS || j >= ROWS ? 0 : heights[at(i, j)]);

/** Height of the campus ground at a scene position, without the outer hills. */
export function campusHeight(x, z) {
  const [u, v] = [(x - X0) / CELL, (z - Z0) / CELL];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [a, b] = [u - i, v - j];
  const [r, d] = [gridHeight(i + 1, j), gridHeight(i, j + 1)];
  if (a + b <= 1) { const o = gridHeight(i, j); return o + a * (r - o) + b * (d - o); }
  const o = gridHeight(i + 1, j + 1);
  return o + (1 - a) * (d - o) + (1 - b) * (r - o);
}

let hills = () => 0;
/** The outer hills stand on the campus ground; they register once loaded. */
export const setHills = (heightAt) => { hills = heightAt; };

/** Height of the ground at a scene position, hills included. */
export const groundHeight = (x, z) => campusHeight(x, z) + hills(x, z);
