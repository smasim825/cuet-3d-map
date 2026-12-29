import * as THREE from 'three';
import { constructionSite as site, cseTower as tower } from '../../data/campusLayout.js';
import { Part, box, rod, slab } from '../gateGeometry.js';
import { painter, wallsOf } from './Blocks.js';
import { grow, outlineOf, place, plan, ringSlab, rng, run } from './kit.js';

/* CSE tower and the building site south of it (tour folders 11, 13 and 15). */

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function createTower(materials) {
  const p = new Part('cseTower', materials);
  const [sw, se, ne, nw] = tower.outline;
  const { levels, storey, frameLevels, frameFrom } = tower;
  const H = levels * storey;
  const outline = outlineOf(tower);
  // the block stands on columns, with a recessed ground floor
  p.add('paleRender', slab(plan(grow(outline, -2.2)), 0, storey));
  for (const w of wallsOf({ outline: grow(outline, -0.4) })) for (let s = 0.3; s < w.length; s += 5.2) painter(p, w)(s, 'white', box(-0.32, 0.32, 0, storey, -0.32, 0.32));
  p.add('white', slab(plan(outline), storey, H));
  p.add('white', ringSlab(grow(outline, 0.1), grow(outline, -0.2), H, H + 1));
  p.add('roof', slab(plan(grow(outline, -0.2)), H, H + 0.05));

  wallsOf(tower).forEach((w) => {
    const put = painter(p, w);
    const short = w.length < 30;
    const mid = w.length / 2;
    for (let f = 1; f < levels; f++) {
      const y = f * storey;
      if (short) {
        // balconies wrap the ends; the stair is an open dark slot
        put(mid, 'paleBlue', box(-mid, mid, y - 0.15, y + 1.05, 0, 1.3));
        put(mid, 'recess', box(-mid + 0.4, mid - 0.4, y + 1.05, y + storey - 0.2, 0, 0.05));
        put(mid - 1.5, 'darkGlass', box(-1.4, 1.4, y + 1.05, y + storey - 0.2, 0, 1.0));
        for (let s = 2; s < w.length - 1; s += 4.2) put(s, 'shutter', box(-0.7, 0.7, y + 1.1, y + 2.6, 0, 0.1));
      } else {
        for (let s = 2.6; s < w.length - 1.5; s += 4.9) {
          put(s, 'white', box(-1.75, 1.75, y + 2.65, y + 2.8, 0, 0.6));
          put(s, 'darkGlass', box(-1.6, -0.04, y + 1.05, y + 2.55, 0, 0.08), box(0.04, 1.6, y + 1.05, y + 2.55, 0, 0.08));
        }
        put(mid, 'paleBlue', box(-mid, mid, y - 0.12, y + 0.12, 0, 0.14));
      }
    }
    if (!short) for (let s = 0.2; s < w.length; s += 4.9) put(s, 'paleBlue', box(-0.22, 0.22, storey, H + 1, 0, 0.4));
  });

  // unfinished floors: slabs, columns, beams, and starter bars on top
  const plate = [lerp(sw, nw, frameFrom), lerp(se, ne, frameFrom), ne, nw];
  const inner = outlineOf({ outline: plate });
  const posts = [];
  for (const u of [0.03, 0.34, 0.66, 0.97]) for (const v of [0.04, 0.5, 0.96]) posts.push(lerp(lerp(plate[0], plate[1], u), lerp(plate[3], plate[2], u), v));
  for (let f = 0; f < frameLevels; f++) {
    const y = H + f * storey;
    for (const [e, n] of posts) p.add('rawConcrete', box(e - 0.28, e + 0.28, y, y + storey, -n - 0.28, -n + 0.28));
    p.add('rawConcrete', slab(plan(grow(inner, 0.5)), y + storey - 0.2, y + storey), ringSlab(grow(inner, 0.2), grow(inner, -0.25), y + storey - 0.7, y + storey - 0.2));
  }
  const top = H + frameLevels * storey;
  for (const [e, n] of posts) for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [0.18, 0.18], [-0.18, 0.18]]) p.add('rebar', rod([e + x, top, -n + z], [e + x, top + 1.7, -n + z], 0.025));

  // entrance porch on the lane
  const porch = outlineOf({ outline: tower.porch });
  p.add('cream', slab(plan(grow(porch, 0.4)), storey - 0.35, storey));
  p.add('concrete', slab(plan(porch), 0, 0.3));
  for (const [e, n] of porch) p.add('cream', new THREE.CylinderGeometry(0.22, 0.22, storey - 0.3, 14).translate(e, storey / 2, -n));
  return p.build();
}

function createSite(materials) {
  const p = new Part('constructionSite', materials);
  const r = rng(1111);
  const grid = ([a, b, c, d], nu, nv) => {
    const at = (u, v) => lerp(lerp(a, b, u), lerp(d, c, u), v);
    for (let i = 0; i <= nu; i++) p.add('rawConcrete', ...run([at(i / nu, 0), at(i / nu, 1)], 0, 0.55, -0.18, 0.18));
    for (let j = 0; j <= nv; j++) p.add('rawConcrete', ...run([at(0, j / nv), at(1, j / nv)], 0, 0.5, -0.18, 0.18));
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const [e, n] = at(i / nu, j / nv);
      const h = 0.9 + r() * 0.5;
      p.add('rawConcrete', box(e - 0.25, e + 0.25, 0, h, -n - 0.25, -n + 0.25));
      for (const [x, z] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) {
        const t = h + 1.7 + r() * 0.5;
        p.add('rebar', rod([e + x, h - 0.1, -n + z], [e + x + (r() - 0.5) * 0.1, t, -n + z + (r() - 0.5) * 0.1], 0.02));
      }
    }
  };
  grid(site.frame, 4, 3);
  p.add('rawConcrete', slab(plan(outlineOf({ outline: site.deck })), 0, 0.4));
  grid(site.deck, 12, 3);

  for (const { of, at: [e, n], size: [w, h] } of site.heaps) {
    const g = new THREE.SphereGeometry(1, 26, 9, 0, Math.PI * 2, 0, Math.PI / 2);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const d = Math.hypot(q.getX(i), q.getZ(i));
      const a = Math.atan2(q.getZ(i), q.getX(i));
      const k = 1 + 0.12 * Math.sin(3 * a) + 0.05 * Math.sin(7 * a + 1);
      q.setXYZ(i, q.getX(i) * w * k, h * Math.max(0, 1 - d) ** 0.85, q.getZ(i) * w * 0.72 * k);
    }
    g.computeVertexNormals();
    p.add(of, g.translate(e, 0.05, -n));
  }
  p.add('greyRender', new THREE.CylinderGeometry(0.13, 0.19, 9, 10).translate(site.pole[0], 4.5, -site.pole[1]));

  // woven bamboo store with a tin roof and a blue door
  const s = new Part('siteShed', materials);
  const [w, d] = site.shed.size;
  s.add('bamboo', box(-w / 2, w / 2, 0, 2.2, -d / 2, d / 2));
  s.add('tin', box(-w / 2 - 0.5, w / 2 + 0.4, 2.2, 2.28, -d / 2 - 0.4, d / 2 + 0.5));
  s.add('blueBin', box(w / 2 - 1.2, w / 2 - 0.2, 0.05, 2, d / 2, d / 2 + 0.06));
  // bundle of reinforcing bars on the ground
  const bars = new Part('barBundle', materials);
  for (let i = 0; i < 26; i++) {
    const z = (r() - 0.5) * 1.3;
    bars.add('rebar', rod([-4.5 + r(), 0.08 + r() * 0.14, z], [4 + r(), 0.08 + r() * 0.14, z * 1.8 + (r() - 0.5) * 0.5], 0.018));
  }
  const g = new THREE.Group();
  g.name = 'newAcademicSite';
  g.add(p.build(), place(s.build(), site.shed.at, site.shed.yaw), place(bars.build(), site.rebar.at, site.rebar.yaw));
  return g;
}

export function createNewAcademicBlocks(materials) {
  const g = new THREE.Group();
  g.name = 'newAcademicBlocks';
  g.add(createTower(materials), createSite(materials));
  return g;
}
