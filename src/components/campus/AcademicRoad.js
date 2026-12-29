import * as THREE from 'three';
import { academicBuildings, academicRoad as site, roads } from '../../data/campusLayout.js';
import { smooth } from '../../data/geo.js';
import { Part, box, rod } from '../gateGeometry.js';
import { hang, picture, wallFacing } from './Blocks.js';
import { instances, move, place, rng, run, sign } from './kit.js';

/* Tour folder 09: calligraphy mural, wooded road with its brick footpath, and the guard booth. */

/** Simplified redraw: gold brush strokes in a ring on a black and crimson ground. */
function drawMural(g, W, H) {
  const ground = g.createLinearGradient(0, 0, W, H * 0.4);
  ground.addColorStop(0, '#5d1620');
  ground.addColorStop(0.3, '#17191d');
  ground.addColorStop(0.72, '#1c2024');
  ground.addColorStop(1, '#8d1f37');
  g.fillStyle = ground;
  g.fillRect(0, 0, W, H);
  const r = rng(909);
  g.lineCap = 'round';
  const [cx, cy, R] = [W * 0.44, H * 0.5, H * 0.33];
  g.strokeStyle = '#7d2230';
  g.lineWidth = H * 0.035;
  g.beginPath();
  g.arc(cx, cy, R * 1.22, 0.5, 5.6);
  g.stroke();
  g.strokeStyle = '#e8bd35';
  for (let row = 0; row < 5; row++) {
    const y = cy - R * 0.62 + row * R * 0.36;
    const half = Math.sqrt(Math.max(0.1, 1 - ((y - cy) / R) ** 2)) * R;
    for (let x = cx - half; x < cx + half - 4; x += H * 0.075) {
      g.lineWidth = H * (0.014 + r() * 0.014);
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + H * 0.03, y + H * (0.05 + r() * 0.03), x + H * 0.08, y - H * 0.01 * r());
      g.stroke();
      if (r() > 0.55) {
        g.beginPath();
        g.moveTo(x + H * 0.03, y);
        g.lineTo(x + H * 0.036, y - H * (0.08 + r() * 0.12));
        g.stroke();
      }
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      for (let k = 0; k < 2; k++) {
        const x = cx + side * (R * 1.42 + k * H * 0.08);
        const y = cy - R * 0.7 + i * R * 0.24;
        g.lineWidth = H * 0.02;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + side * H * 0.025, y + H * 0.055);
        g.stroke();
      }
    }
  }
  g.strokeStyle = '#a5432e';
  for (let i = 0; i < 6; i++) {
    g.lineWidth = H * 0.018;
    g.beginPath();
    g.arc(W * (0.84 + 0.02 * i), H * (0.86 - i * 0.07), H * 0.05, i, i + 3.6);
    g.stroke();
  }
}

/** Six-sided booth with a tiled roof on a concrete plinth. */
function createBooth(materials) {
  const { booth } = site;
  const p = new Part('guardBooth', materials);
  const r = booth.width / 2;
  const hex = (radius0, radius1, y0, y1) => new THREE.CylinderGeometry(radius1, radius0, y1 - y0, 6).translate(0, (y0 + y1) / 2, 0);
  p.add('concrete', hex(r + 0.9, r + 0.9, 0, 0.35));
  p.add('plinthDark', hex(r + 0.03, r + 0.03, 0.35, 0.6));
  p.add('white', hex(r, r, 0.35, 2.85));
  p.add('redTile', hex(r + 0.75, 0.12, 2.85, 3.75));
  p.add('white', hex(r + 0.7, r + 0.7, 2.78, 2.86));
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Matrix4().makeRotationY((i * Math.PI) / 3 + Math.PI / 6);
    const face = r * Math.cos(Math.PI / 6);
    if (i === 3) p.add('shutter', box(-0.4, 0.4, 0.4, 2.4, face, face + 0.05).applyMatrix4(m));
    else p.add('white', box(-0.55, 0.55, 1.4, 2.5, face, face + 0.05).applyMatrix4(m)), p.add('darkGlass', box(-0.48, -0.03, 1.47, 2.43, face, face + 0.08).applyMatrix4(m), box(0.03, 0.48, 1.47, 2.43, face, face + 0.08).applyMatrix4(m));
  }
  return place(p.build(), booth.at, booth.yaw);
}

export function createAcademicRoad(materials) {
  const g = new THREE.Group();
  g.name = 'academicRoad';

  const { mural } = site;
  const wall = wallFacing(academicBuildings.find((b) => b.id === mural.building), mural.bearing);
  g.add(hang(picture(mural.to - mural.from, mural.height, drawMural, { px: 110 }), wall, (mural.from + mural.to) / 2, 0.75 + mural.height / 2, 0.1));

  const p = new Part('academicRoadside', materials);
  p.add('stone', ...run(site.bankWall, 0, 0.5, -0.16, 0.16));
  p.add('moss', ...run(site.bankWall, 0.5, 0.55, -0.18, 0.18));
  p.add('redWall', ...run(site.redWall, 0, 1.15, -0.15, 0.15));
  // yellow and black edge blocks along the brick footpath
  const path = smooth(roads.find((r) => r.id === 'academicFootpath').path.map(([e, n]) => [e, n]), 10);
  for (let i = 0; i < path.length - 1; i++) {
    const [a, b] = [path[i], path[i + 1]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (const side of [-1, 1]) {
      const off = (q) => [q[0] + (side * (b[1] - a[1])) / l, q[1] - (side * (b[0] - a[0])) / l];
      p.add(i % 2 ? 'edgeBlock' : 'stone', ...run([off(a), off(b)], 0, 0.14, -0.1, 0.1));
    }
  }
  for (const [e, n, yaw] of site.benches) {
    const m = new THREE.Matrix4().makeRotationY((yaw * Math.PI) / 180).setPosition(e, 0, -n);
    p.add('stone', ...[box(-1, 1, 0.4, 0.5, -0.25, 0.25)].map((q) => q.applyMatrix4(m)));
    p.add('redBrick', ...[box(-0.95, -0.65, 0, 0.4, -0.22, 0.22), box(0.65, 0.95, 0, 0.4, -0.22, 0.22)].map((q) => q.applyMatrix4(m)));
  }
  for (const [e, n] of site.bins.green) {
    p.add('moss', box(e - 0.6, e + 0.6, 0, 0.14, -n - 0.45, -n + 0.45));
    p.add('greenBin', box(e - 0.36, e + 0.36, 0.25, 1.15, -n - 0.28, -n + 0.28), box(e - 0.4, e + 0.4, 1.15, 1.25, -n - 0.32, -n + 0.32), new THREE.TorusGeometry(0.34, 0.05, 6, 16, Math.PI).translate(e, 1.25, -n));
    for (const x of [-0.42, 0.42]) p.add('steel', rod([e + x, 0.1, -n + 0.3], [e + x, 0.95, -n + 0.3], 0.025));
  }
  for (const [e, n] of site.bins.red) p.add('coping', box(e - 0.35, e + 0.35, 0.1, 1.35, -n - 0.35, -n + 0.35)), p.add('white', box(e - 0.38, e + 0.38, 1.35, 1.6, -n - 0.38, -n + 0.38));
  g.add(p.build(), createBooth(materials));

  // lamp posts, the same pattern as those on the main road
  const lamp = new Part('lamp', materials);
  for (const [top, bottom, y0, y1] of [[0.1, 0.12, 0, 0.5], [0.05, 0.06, 0.5, 3.0], [0.12, 0.05, 3.0, 3.1], [0.03, 0.17, 3.48, 3.66]]) lamp.add('darkMetal', new THREE.CylinderGeometry(top, bottom, y1 - y0, 8).translate(0, (y0 + y1) / 2, 0));
  lamp.add('lampGlass', new THREE.CylinderGeometry(0.14, 0.1, 0.38, 6).translate(0, 3.29, 0));
  for (const m of lamp.build().children) g.add(instances(m.name, m.geometry, m.material, site.lamps.map(([e, n]) => move(e, 0, -n))));

  // direction board on the corner by the Civil Building
  const board = sign(1.9, 0.8, '#1f3f86', [{ text: 'BRTC OFFICE', size: 0.32, y: 0.28 }, { text: 'DEPT. OF CIVIL ENGINEERING', size: 0.14, y: 0.55 }, { text: '→', size: 0.3, y: 0.79, color: '#f2d21b' }]);
  const posts = new Part('civilSignPosts', materials);
  for (const x of [-0.8, 0.8]) posts.add('steel', rod([x, 0, -0.05], [x, 2.5, -0.05], 0.035));
  g.add(place(board, [240.4, 238.6], -50, 2.1), place(posts.build(), [240.4, 238.6], -50));
  return g;
}
