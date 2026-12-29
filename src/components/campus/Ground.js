import * as THREE from 'three';
import { boundary, incubator, paving, roads, water } from '../../data/campusLayout.js';
import { smooth } from '../../data/geo.js';
import { Part, box } from '../gateGeometry.js';
import { flat, ribbon, run, walk } from './kit.js';

const MATERIAL = { asphalt: 'asphalt', concrete: 'concrete', brick: 'brickRoad', pavers: 'pavers' };
// Overlapping surfaces sit a few centimetres apart so they never flicker.
const LEVEL = { pavers: 0.03, concrete: 0.05, brick: 0.07, asphalt: 0.09 };

/** Roads, paved areas, lawns and water. */
export function createGround(materials) {
  const p = new Part('ground', materials);
  for (const a of paving) p.add(MATERIAL[a.surface], flat(a.outline, LEVEL[a.surface]));
  for (const r of roads) p.add(MATERIAL[r.surface], ribbon(smooth(r.path, 6), LEVEL[r.surface]));
  for (const g of incubator.gardens) p.add('grass', flat(g.outline, 0.04));
  for (const w of water) p.add('lake', flat(w.outline, 0.03));

  // earth verges beside the highway
  const highway = roads.find((r) => r.id === 'highway');
  p.add('earth', ribbon(smooth(highway.path.map(([e, n, w]) => [e, n, w + 6]), 6), 0.02));

  // kerbs along the main road, painted red near the gate as in the photographs
  for (const id of ['mainRoadNorthbound', 'mainRoadSouthbound']) {
    const path = smooth(roads.find((r) => r.id === id).path.filter(([, n]) => n >= 8), 6);
    for (const side of [-1, 1]) {
      // the southbound kerb opens where PME Road joins
      const edge = path.map(([e, n, w]) => [e + (side * w) / 2, n]);
      for (let i = 0; i < edge.length - 1; i++) {
        const n = edge[i][1];
        if (id === 'mainRoadSouthbound' && side === 1 && n < 19) continue;
        if (id === 'mainRoadNorthbound' && side === -1 && ((n > 58 && n < 67) || (n > 107 && n < 117))) continue;
        p.add(n < 40 ? 'redPaint' : 'greyRender', ...run([edge[i], edge[i + 1]], 0, 0.22, -0.1, 0.1));
      }
    }
  }
  const g = p.build();
  g.children.forEach((m) => { m.castShadow = false; });

  // lane dashes on the highway
  const w = walk(smooth(highway.path.map(([e, n]) => [e, n]), 6));
  const count = Math.floor(w.length / 6);
  const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.01, 0.15), materials.white, count);
  for (let i = 0; i < count; i++) dashes.setMatrixAt(i, w.at(i * 6 + 3).multiply(new THREE.Matrix4().makeTranslation(0, 0.1, 0)));
  dashes.receiveShadow = true;
  dashes.name = 'laneDashes';
  g.add(dashes);
  return g;
}

/** Boundary wall along the highway, beyond the gate's own brick walls. */
export function createBoundaryWalls(materials) {
  const p = new Part('boundaryWalls', materials);
  for (const { path } of boundary) {
    p.add('paleRender', ...run(path, 0, 2.1, -0.1, 0.1));
    p.add('greyRender', ...run(path, 2.1, 2.2, -0.16, 0.16));
    const w = walk(path);
    for (let s = 0; s <= w.length; s += 3) p.add('paleRender', box(-0.16, 0.16, 0, 2.1, -0.16, 0.16).applyMatrix4(w.at(s)));
  }
  return p.build();
}
