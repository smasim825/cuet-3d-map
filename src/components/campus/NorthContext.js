import * as THREE from 'three';
import { northContext } from '../../data/campusLayout.js';
import { Part, box, slab } from '../gateGeometry.js';
import { painter, wallsOf } from './Blocks.js';
import { grow, outlineOf, plan } from './kit.js';

/** Buildings known from above only: massing, and floor lines on the tall ones. */
export function createNorthContext(materials) {
  const g = new THREE.Group();
  g.name = 'northContext';
  for (const b of northContext) {
    const p = new Part(b.id, materials);
    if (b.round) {
      const { centre: [e, n], radius } = b.round;
      const cyl = (r0, r1, y0, y1) => new THREE.CylinderGeometry(r1, r0, y1 - y0, 28).translate(e, (y0 + y1) / 2, -n);
      p.add('rawConcrete', cyl(radius * 0.42, radius * 0.42, 0, b.height - 7), cyl(radius * 0.42, radius, b.height - 7, b.height - 5), cyl(radius, radius, b.height - 5, b.height), cyl(radius, 0.6, b.height, b.height + 1));
    } else {
      const o = outlineOf(b);
      p.add('context', slab(plan(o), 0, b.height));
      p.add(b.roof ?? 'contextRoof', slab(plan(grow(o, 0.2)), b.height, b.height + 0.15));
      if (b.levels > 1) {
        const storey = b.height / b.levels;
        for (const w of wallsOf(b)) for (let f = 1; f < b.levels; f++) painter(p, w)(w.length / 2, 'contextRoof', box(-w.length / 2, w.length / 2, f * storey - 0.12, f * storey + 0.12, 0, 0.1));
      }
    }
    g.add(p.build());
  }
  return g;
}
