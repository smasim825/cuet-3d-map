import * as THREE from 'three';
import { incubator, street } from '../../data/campusLayout.js';
import { Part, box, outline, rod, slab } from '../gateGeometry.js';
import { createFoliageMaterial, flat, grow, instances, move, place, plan, ringSlab, rng, run, sign, walk } from './kit.js';
import { createPondWater } from './PondWater.js';

// ---------------------------------------------------------------- octagonal pond

function createPond(materials) {
  const { centre, width } = incubator.pond;
  const octagon = (across) => Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI / 8 + (i * Math.PI) / 4;
    const r = across / 2 / Math.cos(Math.PI / 8);
    return [r * Math.cos(a), r * Math.sin(a)];
  });
  const p = new Part('octagonalPond', materials);
  const outer = octagon(width);
  const inner = octagon(width - 0.9);
  p.add('tile', ringSlab(outer, inner, 0, 0.6));
  p.add('redBrick', ringSlab(octagon(width + 0.12), octagon(width - 1), 0.6, 0.72));
  // steel handrail set into the coping, in eight straight lengths
  const rail = octagon(width - 0.5);
  for (let i = 0; i < 8; i++) {
    const [a, b] = [rail[i], rail[(i + 1) % 8]];
    const at = (t, y) => [a[0] + (b[0] - a[0]) * t, y, -(a[1] + (b[1] - a[1]) * t)];
    p.add('steel', rod(at(0.06, 1.12), at(0.94, 1.12), 0.032), rod(at(0.06, 0.95), at(0.94, 0.95), 0.02));
    for (const t of [0.1, 0.5, 0.9]) p.add('steel', rod(at(t, 0.7), at(t, 1.12), 0.024));
  }
  const pond = p.build();
  pond.add(createPondWater('octagonalPond', octagon(width - 0.8), 0.3, { reach: 2.4, foam: 0.14, ripple: 0.2 }));
  return place(pond, centre);
}

// ---------------------------------------------------------------- gatehouse

function createGatehouse(materials) {
  const { centre, width, yaw } = incubator.gatehouse;
  const p = new Part('incubatorGatehouse', materials);
  const W = width / 2;

  for (const s of [-1, 1]) {
    const x = (a, b, ...r) => box(s * a, s * b, ...r);
    p.add('white', x(2.75, 3.3, 0, 4.9, -0.9, 0.9)); // main columns
    p.add('white', x(4.5, 4.95, 0, 3, -0.6, 0.6), x(W - 0.4, W, 0, 3, -0.6, 0.6));
    p.add('redBrick', x(4.95, W - 0.4, 0, 3, -0.4, 0.3));
    // side roof: white slab, teal line, brick parapet
    p.add('white', x(3.3, W + 0.5, 2.95, 3.15, -1.5, 1.5));
    p.add('teal', x(3.3, W + 0.55, 3.15, 3.3, -1.55, 1.55));
    p.add('redBrick', x(3.3, W + 0.6, 3.3, 4.05, -1.6, 1.6));
  }
  // beams over the drive and the sign band
  p.add('white', box(-3.3, 3.3, 4.2, 4.9, -0.9, 0.9));
  for (let i = 0; i < 9; i++) p.add('white', box(-2.6 + i * 0.65 - 0.07, -2.6 + i * 0.65 + 0.07, 3.85, 4.2, -0.9, 0.9));
  p.add('teal', box(-3.6, 3.6, 4.35, 5.05, 0.9, 1.0));

  // flared canopy: chamfered plan, wider at the top
  const ring = (hx, hz, cut) => [[hx, hz - cut], [hx - cut, hz], [-hx + cut, hz], [-hx, hz - cut], [-hx, -hz + cut], [-hx + cut, -hz], [hx - cut, -hz], [hx, -hz + cut]];
  const [low, high] = [ring(3.7, 1.7, 0.8), ring(5.9, 3.2, 1.7)];
  const pos = [];
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const v = ([x, z], y) => [x, y, z];
    pos.push(...v(low[i], 5.0), ...v(high[i], 6.1), ...v(high[j], 6.1), ...v(low[i], 5.0), ...v(high[j], 6.1), ...v(low[j], 5.0));
  }
  const flare = new THREE.BufferGeometry();
  flare.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  flare.computeVertexNormals();
  const plate = (hx, hz, cut, y0, y1) => slab(outline(...ring(hx, hz, cut)), y0, y1);
  p.add('paleRender', flare);
  p.add('white', plate(5.9, 3.2, 1.7, 6.1, 6.75));
  p.add('teal', plate(5.97, 3.27, 1.7, 6.75, 6.95));
  p.add('redBrick', plate(6.02, 3.32, 1.7, 6.95, 7.12));

  // arched steel double gate, and the closed side gate on the right
  const bars = (x0, x1, top) => {
    const n = Math.round((x1 - x0) / 0.16);
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      p.add('steel', rod([x, 0.12, 0], [x, top(x), 0], 0.018));
    }
    for (const y of [0.2, 1.0]) p.add('steel', rod([x0, y, 0], [x1, y, 0], 0.03));
  };
  const arch = (x) => 1.9 + 1.1 * Math.sqrt(Math.max(0, 1 - (x / 2.75) ** 2));
  bars(-2.7, -0.05, arch);
  bars(0.05, 2.7, arch);
  for (let i = 0; i < 14; i++) {
    const [a, b] = [-2.7 + (i * 5.4) / 14, -2.7 + ((i + 1) * 5.4) / 14];
    p.add('steel', rod([a, arch(a) - 0.12, 0], [b, arch(b) - 0.12, 0], 0.03));
  }
  p.add('darkMetal', box(-1.35, -0.08, 1.35, 2.7, -0.02, 0.02), box(0.08, 1.35, 1.35, 2.7, -0.02, 0.02));
  bars(3.35, 4.45, () => 2.4);

  const g = p.build();
  // The first words on the real sign are painted over, so only the legible part is shown.
  const s = sign(7.1, 0.68, '#25a5a8', [{ text: 'আইটি বিজনেস ইনকিউবেটর, চুয়েট', size: 0.62, y: 0.54, x: 0.6 }]);
  s.position.set(0, 4.7, 1.01);
  g.add(s);
  return place(g, centre, yaw);
}

// ---------------------------------------------------------------- perimeter fence

function createFence(materials) {
  const p = new Part('perimeterFence', materials);
  const pickets = [];
  const { west, east, northEast, northWest } = incubator.fence;
  for (const path of [west, east, northEast, northWest]) {
    p.add('redBrick', ...run(path, 0, 1.15, -0.11, 0.11));
    p.add('white', ...run(path, 1.35, 1.41, -0.03, 0.03), ...run(path, 1.85, 1.91, -0.03, 0.03));
    const w = walk(path);
    const bays = Math.max(1, Math.round(w.length / 2.9));
    for (let i = 0; i <= bays; i++) {
      const m = w.at((i * w.length) / bays);
      p.add('pink', box(-0.17, 0.17, 0, 2.15, -0.17, 0.17).applyMatrix4(m), box(-0.22, 0.22, 2.15, 2.25, -0.22, 0.22).applyMatrix4(m));
    }
    for (let s = 0.2; s < w.length; s += 0.17) pickets.push(w.at(s).multiply(move(0, 1.62, 0)));
  }
  const g = p.build();
  g.add(instances('pickets', new THREE.BoxGeometry(0.06, 0.95, 0.025), materials.white, pickets));
  return g;
}

// ---------------------------------------------------------------- planters

function createPlanters(materials) {
  const p = new Part('planters', materials);
  const bushes = [];
  const r = rng(77);
  for (const b of incubator.planters) {
    p.add('redBrick', ringSlab(b.outline, grow(b.outline, -0.3), 0, b.height));
    p.add('grass', slab(plan(grow(b.outline, -0.28)), 0, b.height - 0.05));
    const w = walk([...grow(b.outline, -0.12), grow(b.outline, -0.12)[0]]);
    // low rail along the coping
    for (const l of w.legs) {
      const a = new THREE.Vector3().setFromMatrixPosition(w.at(l.from + 1e-4));
      const c = new THREE.Vector3().setFromMatrixPosition(w.at(l.from + l.length - 1e-4));
      p.add('steel', rod([a.x, b.height + 0.28, a.z], [c.x, b.height + 0.28, c.z], 0.02));
      p.add('steel', rod([a.x, b.height, a.z], [a.x, b.height + 0.28, a.z], 0.02));
    }
    if (!b.shrubs) continue;
    const c = b.outline.reduce((s, q) => [s[0] + q[0] / b.outline.length, s[1] + q[1] / b.outline.length], [0, 0]);
    for (let i = 0; i < 16; i++) {
      const [a, d] = [r() * 6.28, Math.sqrt(r())];
      const s = 0.55 + r() * 0.5;
      bushes.push(move(c[0] + Math.cos(a) * d * 3.4, b.height + s * 0.6, -(c[1] + Math.sin(a) * d * 3)).multiply(new THREE.Matrix4().makeScale(s * 1.25, s, s * 1.25)));
    }
  }
  const g = p.build();
  g.add(instances('shrubs', new THREE.IcosahedronGeometry(1, 2), createFoliageMaterial({ color: 0x7fae52 }), bushes));
  return g;
}

// ---------------------------------------------------------------- lights and bins

function createFurniture(materials) {
  const p = new Part('courtFurniture', materials);
  for (const [e, n] of street.streetLights.at) {
    p.add('greyRender', rod([e, 0, -n], [e, 7, -n], 0.07), rod([e, 6.9, -n], [e + 1.4, 7.3, -n], 0.04));
    p.add('darkMetal', box(e + 1.1, e + 1.9, 7.28, 7.38, -n - 0.13, -n + 0.13));
  }
  for (const [e, n] of street.bins.orange) {
    p.add('orangeBin', box(e - 0.27, e + 0.27, 0.1, 0.95, -n - 0.27, -n + 0.27), box(e - 0.31, e + 0.31, 0.95, 1.12, -n - 0.31, -n + 0.31));
  }
  return p.build();
}

export function createIncubatorCourt(materials) {
  const g = new THREE.Group();
  g.name = 'incubatorCourt';
  g.add(createPond(materials), createGatehouse(materials), createFence(materials), createPlanters(materials), createFurniture(materials));
  return g;
}
