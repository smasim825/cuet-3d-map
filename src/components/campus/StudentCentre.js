import * as THREE from 'three';
import { tsc as site } from '../../data/campusLayout.js';
import { Part, box, slab } from '../gateGeometry.js';
import { circle, createBlockRing, painter, wallsOf } from './Blocks.js';
import { place, plan, run } from './kit.js';

/*
 * TSC: two wings joined by a round hall with a small dome. Known only from the
 * satellite image, so the brick-and-glass drum follows its outline and visible
 * ribs, and the wings stay simple.
 */
export function createStudentCentre(materials) {
  const g = new THREE.Group();
  g.name = 'studentCentre';
  const { levels, height, drum } = site;
  for (const wing of ['west', 'east']) {
    g.add(createBlockRing({ id: `tsc-${wing}`, outline: site[wing], levels, height }, materials, { paint: 'hall' }).part.build());
  }

  const p = new Part('tsc-drum', materials);
  const outline = circle(drum.centre, drum.radius, 40);
  const top = height + 0.6;
  p.add('redBrick', slab(plan(outline), 0, top));
  p.add('roof', slab(plan(circle(drum.centre, drum.radius - 0.4, 40)), top, top + 0.05));
  const storey = height / levels;
  wallsOf({ outline }).forEach((w, i) => {
    const put = painter(p, w);
    const half = w.length / 2 + 0.05;
    for (let f = 0; f < levels; f++) {
      put(half, 'curtain', box(-half, half, f * storey + 0.9, f * storey + 2.5, 0, 0.08));
      put(half, 'white', box(-half, half, (f + 1) * storey - 0.22, (f + 1) * storey + 0.12, 0, 0.18));
    }
    if (i % 2 === 0) put(0.02, 'white', box(-0.2, 0.2, 0, top + 0.2, 0, 0.42));
  });
  const { x, z } = { x: drum.centre[0], z: -drum.centre[1] };
  p.add('white', new THREE.CylinderGeometry(drum.dome + 0.4, drum.dome + 0.4, 0.9, 32).translate(x, top + 0.45, z));
  p.add('curtain', new THREE.SphereGeometry(drum.dome, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(x, top + 0.9, z));

  // open roof beams between the drum and the east wing
  const [a, b, c, d] = site.pergola;
  const lerp = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
  for (let i = 0; i <= 5; i++) p.add('white', ...run([lerp(a, d, i / 5), lerp(b, c, i / 5)], height - 0.9, height - 0.3, -0.15, 0.15));
  for (const q of [a, d, lerp(a, d, 0.5)]) p.add('white', box(q[0] - 0.2, q[0] + 0.2, 0, height - 0.3, -q[1] - 0.2, -q[1] + 0.2));
  g.add(p.build());

  const steps = new Part('tsc-steps', materials);
  for (let i = 0; i < 4; i++) steps.add('paleRender', box(-site.steps.width / 2, site.steps.width / 2, i * 0.14, (i + 1) * 0.14, -4, 2 - i * 0.4));
  g.add(place(steps.build(), site.steps.centre, site.steps.yaw));
  return g;
}
