import * as THREE from 'three';
import { adminBuilding as site } from '../../data/campusLayout.js';
import { Part, rod } from '../gateGeometry.js';
import { createBlock } from './Facades.js';
import { instances, rng, run, sidesOf, sign, walk } from './kit.js';

/*
 * Administrative Building 2, seen at the end of tour folder 07. Only the curved
 * front is visible in the frames; the straight sides are plain brick and bands.
 */
export function createAdminBuilding(materials) {
  const g = createBlock(site, materials);

  const front = walk(sidesOf(site).find((s) => s.face === 'drum').pts);
  // lettering follows the curve, one word per plate
  [['ADMINISTRATIVE', 0.3, 3.2], ['BUILDING-2', 0.46, 2.3]].forEach(([text, t, width]) => {
    const word = sign(width, 0.5, null, [{ text, size: 0.72, y: 0.52, color: '#e9e4da' }]);
    word.applyMatrix4(front.at(t * front.length).multiply(new THREE.Matrix4().makeTranslation(0, 4.55, 0.32)));
    g.add(word);
  });

  // garden wall with rail and hedge along Academic Road
  const { path } = site.gardenWall;
  const p = new Part('gardenWall', materials);
  p.add('redBrick', ...run(path, 0, 0.75, -0.14, 0.14));
  const line = walk(path);
  const posts = [];
  for (let s = 0; s <= line.length; s += 2.2) posts.push(new THREE.Vector3().setFromMatrixPosition(line.at(s)));
  posts.forEach((a, i) => {
    p.add('steel', rod([a.x, 0.75, a.z], [a.x, 1.1, a.z], 0.02));
    if (i) p.add('steel', rod([posts[i - 1].x, 1.1, posts[i - 1].z], [a.x, 1.1, a.z], 0.025));
  });
  const r = rng(9);
  const hedge = [];
  for (let s = 0.4; s < line.length; s += 0.85) {
    hedge.push(line.at(s).multiply(new THREE.Matrix4().makeTranslation(0, 0.65, -0.95)).multiply(new THREE.Matrix4().makeScale(0.7, 0.55 + r() * 0.15, 0.6)));
  }
  g.add(p.build(), instances('wallHedge', new THREE.IcosahedronGeometry(1, 1), materials.hedge, hedge));
  return g;
}
