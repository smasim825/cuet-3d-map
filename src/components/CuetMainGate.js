import * as THREE from 'three';
import { Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { createGateMaterials } from './gateMaterials.js';
import { CUET_GLYPHS } from './cuetGlyphs.js';
import { Part, box, curve, outline, profile, quad, rod, slab } from './gateGeometry.js';

/*
 * CUET Main Gate, built only from procedural geometry.
 *
 * Axes: +x runs right along the gate as seen from the road, +y up, +z towards
 * the road. Units are metres; the front face of the main canopy is z = 0 and
 * x = 0 is the left tip of the canopy.
 *
 * The outlines were traced from the photographs in public/references/main-gate
 * after solving all five camera positions together. Absolute scale is an
 * estimate (from a standing adult), proportions are measured.
 */
export const GATE = {
  groundOffset: -0.15, // survey datum -> ground
  depth: 2.72, // front face to rear face of canopy and tower
  roofBase: 2.9, // height of the roof line at the outer tip...
  roofSlope: 0.3675, // ...and its rise per metre
  ribHeight: 0.26,
  leafTop: 2.55,
  leafBottom: 0.46,
  rightBooth: { x: 21.68, z: 0.52, yaw: -0.066 },
  monument: { x: 24.548, z: 4.548, yaw: -1.048 },
};

const D = -GATE.depth;
const roof = (u) => GATE.roofBase + GATE.roofSlope * u;
const soffit = (u) => roof(u) - GATE.ribHeight;

// ---------------------------------------------------------------- canopy bits

/** Sloping rib between two stations, following the roof line. */
const rib = (u0, u1, zFront, zBack, top = 0, bottom = GATE.ribHeight) =>
  profile(outline([u0, roof(u0) - top], [u1, roof(u1) - top], [u1, roof(u1) - bottom], [u0, roof(u0) - bottom]), zFront, zBack);

/** Glass pane with crossed rods beneath it, between stations and z planes. */
function glazedCell(part, y, u0, u1, z0, z1, detail) {
  part.add('canopyGlass', quad([u0, y(u0), z0], [u1, y(u1), z0], [u1, y(u1), z1], [u0, y(u0), z1]));
  if (!detail) return;
  const e = -0.03;
  part.add('rod',
    rod([u0, y(u0) + e, z0], [u1, y(u1) + e, z1]),
    rod([u0, y(u0) + e, z1], [u1, y(u1) + e, z0]));
}

// ---------------------------------------------------------------- guard booth

/**
 * Side booth + curved leg. The left and right booths are mirror images, so this
 * is written in `u`, the distance inwards from the outer tip of the roof.
 */
function createBooth(name, materials, detail) {
  const p = new Part(name, materials);
  const end = 2.95;

  // curved leg, outer lip and solid roof over the room
  const top = [[0, roof(0)], [end, roof(end)], [end, soffit(end)]];
  const inner = curve([2.2, soffit(2.2)], [1.8, 3.27], [1.5, 3.09], [1.27, 2.87], [1.12, 2.66], [1.05, 2.43], [1.03, 2.1]);
  const outer = curve([0.77, 2.1], [0.76, 2.27], [0.7, 2.41], [0.54, 2.51], [0.37, 2.54], [0.18, 2.5]);
  p.add('concrete',
    // front 0.4 m has the flared foot; behind it the wall drops straight down
    profile(outline(...top, inner,
      curve([1.03, 1.5], [1.06, 1.2], [1.16, 0.9], [1.32, 0.65], [1.5, 0.4]), [1.24, 0.4],
      curve([1.06, 0.58], [0.91, 0.81], [0.81, 1.14], [0.77, 1.52]), outer), 0, -0.4),
    profile(outline(...top, inner, [1.03, 0], [0.77, 0], outer), -0.4, D));

  // brick room, set back from the leg
  const [a, b, zf, zb] = [1.0, 2.6, -0.4, -2.3];
  const gable = outline([a, 2.2], [b, 2.2], [b, 3.68], [1.8, 3.37], [1.5, 3.2], [1.2, 2.92], [a, 2.55]);
  p.add('brick',
    profile(gable, zf, zf - 0.14), profile(gable, zb + 0.14, zb),
    box(b - 0.14, b, 2.2, 3.68, zf - 0.14, zb + 0.14),
    box(a, b, 0.3, 1.06, zf, zf - 0.14), box(a, b, 0.3, 1.06, zb + 0.14, zb),
    box(b - 0.14, b, 0.3, 1.06, zf - 0.14, zb + 0.14));
  // white sill, lintel and corner posts
  p.add('concrete',
    box(a, b + 0.03, 1.06, 1.18, zf + 0.03, zb - 0.03),
    box(a, b + 0.06, 2.12, 2.2, zf + 0.06, zb - 0.06),
    box(b - 0.11, b, 1.18, 2.12, zf, zf - 0.11), box(b - 0.11, b, 1.18, 2.12, zb + 0.11, zb));
  p.add('glass',
    box(a, b - 0.11, 1.18, 2.12, zf - 0.05, zf - 0.06), box(a, b - 0.11, 1.18, 2.12, zb + 0.06, zb + 0.05),
    box(b - 0.06, b - 0.05, 1.18, 2.12, zf - 0.11, zb + 0.11));
  if (detail) {
    const m = 1.9;
    p.add('whiteMetal',
      box(m - 0.025, m + 0.025, 1.18, 2.12, zf - 0.03, zf - 0.08),
      box(a, b - 0.11, 1.18, 1.215, zf - 0.03, zf - 0.08), box(a, b - 0.11, 2.085, 2.12, zf - 0.03, zf - 0.08));
  }

  // pedestrian gate: wide white rails with dark rails in the gaps behind
  const [g0, g1, gz] = [2.72, 4.36, -0.55];
  p.add('whiteMetal', box(g0, g0 + 0.06, 0.4, 2.47, gz, gz - 0.06), box(g0 + 0.09, g0 + 0.13, 0.4, 2.44, gz, gz - 0.05));
  for (let i = 0; i < 10; i++) {
    const y = 2.39 - i * 0.185;
    p.add('whiteMetal', box(g0 + 0.13, g1, y, y + 0.06, gz, gz - 0.03));
    if (i < 9) p.add('blackMetal', box(g0 + 0.13, g1, y - 0.105, y - 0.02, gz - 0.05, gz - 0.07));
  }

  // white gate pier: hanging slab beside a lower wall with a curved foot
  p.add('concrete',
    box(4.33, 4.55, 1.17, 3.05, -0.4, -1.15),
    profile(outline([4.52, 2.72], [4.86, 2.72], [4.86, 1.35],
      curve([4.86, 1.35], [4.84, 1.1], [4.77, 0.88], [4.66, 0.68], [4.5, 0.5]), [4.24, 0.5],
      curve([4.36, 0.62], [4.45, 0.78], [4.51, 1.0], [4.52, 1.25])), -0.4, -0.75),
    box(4.52, 4.86, 0.1, 2.72, -0.75, -1.6));
  if (detail) p.add('plinth', box(4.86, 4.866, 2.46, 2.485, -0.82, -1.35));
  return p;
}

// ---------------------------------------------------------------- main canopy

function createMainCanopy(materials, detail) {
  const p = new Part('mainCanopy', materials);
  const [u0, u1] = [2.9, 8.36];
  const w = 0.2;
  const zs = [[0, -w], [D / 2 + w / 2, D / 2 - w / 2], [D + w, D]];
  for (const [f, b] of zs) p.add('concrete', rib(u0, u1, f, b));
  const cross = [[2.9, 3.12], [4.45, 4.6], [5.75, 5.9], [7.0, 7.15]];
  for (const [a, b] of cross) p.add('concrete', rib(a, b, -w, D + w, 0.08));
  const y = (u) => roof(u) - 0.06;
  const ends = [...cross, [u1, u1]];
  for (let i = 0; i < 4; i++) {
    glazedCell(p, y, ends[i][1], ends[i + 1][0], zs[0][1], zs[1][0], detail);
    glazedCell(p, y, ends[i][1], ends[i + 1][0], zs[1][1], zs[2][0], detail);
  }
  return p.build();
}

/** Short canopy that cantilevers from the right booth towards the gates. */
function addShortCanopy(p, detail) {
  const [u0, u1, tip] = [2.9, 3.72, 4.06];
  p.add('concrete', rib(u0, tip, 0, -0.3), rib(u0, tip, D + 0.3, D), rib(u1, tip, -0.3, D + 0.3));
  glazedCell(p, (u) => roof(u) - 0.1, u0, u1, -0.3, D + 0.3, detail);
}

// ---------------------------------------------------------------- main tower

function createTower(materials, detail) {
  const p = new Part('mainTower', materials);
  const headTop = [[8.22, 6.03], [9.55, 6.55], [10.55, 6.9]];
  const outerArch = curve([9.52, 5.2], [9.49, 5.53], [9.39, 5.76], [9.22, 5.91], [9.0, 5.97], [8.67, 5.92], [8.33, 5.81]);
  const innerArch = curve([10.55, 6.33], [10.44, 6.2], [10.22, 5.81], [10.11, 5.47], [10.07, 5.17]);

  // front rib runs from the arch down to its curved foot
  p.add('concrete', profile(outline(...headTop, innerArch,
    curve([10.05, 1.75], [10.08, 1.55], [10.17, 1.36], [10.33, 1.15], [10.62, 0.85], [10.95, 0.5]), [10.45, 0.4],
    curve([10.08, 0.85], [9.82, 1.12], [9.67, 1.31], [9.56, 1.55], [9.52, 1.87]), outerArch), 0, -0.4));
  // behind it: same arch over a straight wall with one deep opening
  p.add('concrete', profile(outline(...headTop, innerArch, [10.05, 3.11], [9.52, 3.11], outerArch), -0.4, D));
  const [o0, o1] = [-0.84, -2.12];
  p.add('concrete',
    box(9.52, 10.05, 0, 1.2, -0.4, D), box(9.52, 10.05, 1.2, 3.11, -0.4, o0), box(9.52, 10.05, 1.2, 3.11, o1, D));
  p.add('glass', box(9.86, 9.87, 1.2, 3.11, o0, o1));
  if (detail) {
    p.add('whiteMetal', box(9.84, 9.89, 1.2, 3.11, o1 + 0.5, o1 + 0.55),
      box(9.84, 9.89, 1.2, 3.11, o0, o0 - 0.04), box(9.84, 9.89, 1.2, 3.11, o1, o1 + 0.04));
  }

  // booth beside the leg: white frame, brick panel, window, brick panel
  const [x0, x1, xr] = [10.05, 11.99, 12.24];
  p.add('concrete',
    box(x1, xr, 0.1, 5.2, 0, D), box(x0, x1, 4.76, 5.2, 0, D),
    box(x0, x1, 3.11, 3.17, 0, D), box(x0, x1, 1.7, 1.87, 0, D));
  for (const [zf, zb] of [[-0.07, -0.2], [D + 0.2, D + 0.07]]) {
    p.add('brick', box(x0, x1, 3.17, 4.76, zf, zb), box(x0, x1, 0.3, 1.7, zf, zb));
  }
  p.add('glass', box(x0, x1, 1.87, 3.11, -0.1, -0.11), box(x0, x1, 1.87, 3.11, D + 0.12, D + 0.11));
  if (detail) {
    const [zf, zb] = [D + 0.15, D + 0.08];
    p.add('rod', box(x0, x1, 2.55, 2.6, zf, zb), box(x0, x0 + 0.05, 1.87, 3.11, zf, zb), box(x1 - 0.05, x1, 1.87, 3.11, zf, zb),
      box(10.62, 10.67, 1.87, 3.11, zf, zb), box(11.24, 11.31, 1.87, 3.11, zf, zb), box(x0, x1, 3.05, 3.11, zf, zb));
    p.group.add(createBanglaSign(materials));
  }
  return p.build();
}

/** The open wing that continues past the tower. */
function createWing(materials, detail) {
  const p = new Part('wing', materials);
  const under = curve([13.05, 7.53], [12.44, 7.3], [11.55, 6.95], [11.0, 6.7], [10.72, 6.5], [10.5, 6.27]);
  const shape = outline([10.4, 6.85], [13.39, 7.88], [13.47, 7.69], under);
  p.add('concrete', profile(shape, 0, -0.24), profile(shape, D + 0.24, D),
    profile(outline([13.05, 7.76], [13.39, 7.88], [13.47, 7.69], [13.05, 7.53]), -0.24, D + 0.24));
  if (detail) {
    const y = (x) => 6.78 + (x - 10.55) * 0.344;
    p.add('rod', rod([10.55, y(10.55) - 0.2, -0.24], [13.05, y(13.05), D + 0.24], 0.013),
      rod([10.55, y(10.55) - 0.2, D + 0.24], [13.05, y(13.05), -0.24], 0.013));
  }
  return p.build();
}

/** Raised gilt Bangla name with dark drop shadow and bronze extrusion for legibility. */
function createBanglaSign(materials) {
  const W = 2048;
  const H = 1024;
  const scale = 1280; // 1.6m x 0.8m -> 2048 x 1024 px

  const drawText = (ctx, { fill, stroke, blur = 0, ox = 0, oy = 0 }) => {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = blur ? 'rgba(18, 8, 3, 0.75)' : 'transparent';
    ctx.shadowBlur = blur;
    const font = (px) =>
      `700 ${px}px "Kohinoor Bangla","Bangla MN","Noto Sans Bengali","Noto Serif Bengali","Nirmala UI",Vrinda,sans-serif`;
    // [text, centre x, centre y, width] in metres on the panel (1.6 x 0.8 m)
    for (const [t, x, y, w] of [
      ['চট্টগ্রাম প্রকৌশল', 0.8, 0.17, 1.14],
      ['ও', 0.8, 0.4, 0.085],
      ['প্রযুক্তি বিশ্ববিদ্যালয়', 0.8, 0.61, 1.4],
    ]) {
      ctx.font = font(100);
      ctx.font = font((100 * w * scale) / ctx.measureText(t).width);
      const px = x * scale + ox;
      const py = y * scale + oy;
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        ctx.strokeText(t, px, py);
      }
      ctx.fillStyle = fill;
      ctx.fillText(t, px, py);
    }
    ctx.restore();
  };

  // 1. Alpha mask for the raised 3D letters
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  drawText(c.getContext('2d'), { fill: '#fff', stroke: '#fff' });
  const alphaMap = new THREE.CanvasTexture(c);
  alphaMap.anisotropy = 16;

  // 2. Drop-shadow texture on the brick behind the letters (matches photo sun angle)
  const sc = document.createElement('canvas');
  sc.width = W;
  sc.height = H;
  drawText(sc.getContext('2d'), {
    fill: 'rgba(18, 8, 3, 0.68)',
    stroke: 'rgba(18, 8, 3, 0.5)',
    blur: 10,
    ox: -18,
    oy: 22,
  });
  const shadowMap = new THREE.CanvasTexture(sc);
  shadowMap.anisotropy = 16;

  const group = new THREE.Group();
  group.name = 'banglaName';
  const plane = new THREE.PlaneGeometry(1.6, 0.8);

  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const shadowMesh = new THREE.Mesh(plane, shadowMat);
  shadowMesh.position.set(11.03, 3.79, -0.067);
  group.add(shadowMesh);

  // Dark bronze/gold extruded sides for depth contrast
  const sideMat = materials.gold.clone();
  Object.assign(sideMat, {
    color: new THREE.Color(0x7a5310),
    alphaMap,
    alphaTest: 0.42,
    roughness: 0.42,
    metalness: 0.72,
  });
  const sides = new THREE.InstancedMesh(plane, sideMat, 8);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 8; i++) {
    sides.setMatrixAt(i, m.makeTranslation(11.03, 3.79, -0.063 + i * 0.0045));
  }
  group.add(sides);

  // Crisp bright-gold front face
  const frontMat = materials.gold.clone();
  Object.assign(frontMat, {
    color: new THREE.Color(0xffe168),
    alphaMap,
    alphaTest: 0.35,
    roughness: 0.2,
    metalness: 0.82,
  });
  const frontMesh = new THREE.Mesh(plane, frontMat);
  frontMesh.position.set(11.03, 3.79, -0.026);
  group.add(frontMesh);

  return group;
}

// ---------------------------------------------------------------- slatted gates

/**
 * One leaf, hinged at its local origin and extending along +x.
 * Rotate the returned group about y to open it.
 */
function createGateLeaf(name, materials, width) {
  const p = new Part(name, materials);
  const { leafTop: t, leafBottom: b } = GATE;
  const f = 0.055;
  p.add('whiteMetal', box(0, f, b, t, 0.03, -0.03), box(width - f, width, b, t, 0.03, -0.03),
    box(f, width - f, t - f, t, 0.03, -0.03), box(f, width - f, b, b + f, 0.03, -0.03));
  // white / dark / white / dark from the hinge
  const inner = width - 2 * f;
  const n = 21;
  const pitch = (t - b - 2 * f) / n;
  let x = f;
  for (const [share, white] of [[0.345, true], [0.155, false], [0.345, true], [0.155, false]]) {
    const x1 = x + inner * share;
    for (let i = 0; i < n; i++) {
      const y = b + f + (i + 0.25) * pitch;
      if (white) {
        p.add('whiteMetal', box(x, x1, y, y + pitch * 0.55, 0.015, -0.005));
        p.add('blackMetal', box(x, x1, y + pitch * 0.5, y + pitch * 1.05, -0.012, -0.024));
      } else p.add('blackMetal', box(x, x1, y, y + pitch * 0.8, 0.012, -0.012));
    }
    x = x1;
  }
  return p.build();
}

function createGates(materials) {
  const g = new THREE.Group();
  g.name = 'gates';
  // [name, width, hinge x, hinge z, yaw]
  const leaves = [
    ['leafA-left', 2.15, 4.95, -1.25, 1.37],
    ['leafA-right', 2.2, 9.4, -2.2, Math.PI + 0.37],
    ['leafB-left', 2.24, 12.5, -0.28, 0],
    ['leafB-right', 2.24, 17.0, -0.28, Math.PI],
  ];
  for (const [name, w, x, z, yaw] of leaves) {
    const leaf = createGateLeaf(name, materials, w);
    leaf.position.set(x, 0, z);
    leaf.rotation.y = yaw;
    g.add(leaf);
  }
  // narrow dark infill between the tower and the second gate
  const p = new Part('infill', materials);
  p.add('blackMetal', box(12.24, 12.44, 1.1, 2.55, -0.3, -0.33));
  p.add('concrete', box(12.24, 12.46, 0.1, 1.1, -0.2, -0.45));
  p.add('whiteMetal', box(12.43, 12.49, 0.2, 2.6, -0.25, -0.31));
  g.add(p.build());
  return g;
}

// ---------------------------------------------------------------- boundary wall

// `path` is [x, z] points from left to right, so the detailed face looks at the road.
function createBoundaryWall(name, materials, path, detail, height = 1.9) {
  const p = new Part(name, materials);
  const dentils = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [x0, z0] = path[i];
    const [x1, z1] = path[i + 1];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const m = new THREE.Matrix4().makeRotationY(-Math.atan2(z1 - z0, x1 - x0)).setPosition(x0, 0, z0);
    const put = (mat, ...gs) => p.add(mat, ...gs.map((g) => g.applyMatrix4(m)));
    put('wallBrick', box(0, len, 0, height - 0.06, -0.1, 0.02), box(0, len, height - 0.06, height, -0.16, 0.13));
    const bays = Math.max(1, Math.round(len / 2.6));
    for (let k = 0; k <= bays; k++) {
      const c = (k * len) / bays;
      put('wallBrick', box(c - 0.12, c + 0.12, 0, height - 0.06, -0.12, 0.1));
    }
    if (!detail) continue;
    // two soldier-course bands, each over a shadow groove; dentils under the cap
    for (const y of [0.98, 1.42]) put('wallSoldier', box(0, len, y, y + 0.16, 0, 0.05));
    for (let d = 0.1; d < len; d += 0.17) dentils.push(m.clone().multiply(new THREE.Matrix4().makeTranslation(d, height - 0.13, 0.06)));
  }
  const g = p.build();
  if (dentils.length) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.14, 0.09), new THREE.MeshStandardMaterial({ color: 0xb4603d, roughness: 0.9 }), dentils.length);
    dentils.forEach((mm, i) => mesh.setMatrixAt(i, mm));
    mesh.name = 'dentils';
    mesh.castShadow = true;
    g.add(mesh);
  }
  return g;
}

// ---------------------------------------------------------------- CUET monument

function createMonument(materials, detail) {
  const p = new Part('cuetMonument', materials);
  // slotted white slab with a flared foot
  p.add('concrete', profile(outline(
    [-0.08, 0.4], [-0.08, 3.49], [0.83, 3.49], [0.83, 3.0], [0.96, 3.0], [0.96, 3.49], [1.3, 3.49], [1.28, 0.95],
    curve([1.28, 0.95], [1.3, 0.78], [1.36, 0.64], [1.47, 0.52]), [1.47, 0.4]), 0, -0.3));
  // interlocking horizontal beams
  p.add('concrete', profile(outline(
    [-2.41, 1.82], [2.17, 1.82], [2.17, 2.35], [-0.6, 2.35], [-0.6, 2.15], [-0.16, 2.15], [-0.16, 2.08], [-2.41, 2.08]), 0.14, -0.2));
  p.add('concrete', box(0.61, 2.17, 1.24, 1.48, 0.05, -0.2));
  p.add('brick', box(-1.62, -0.76, 0.3, 3.78, -0.06, -0.42));

  // open gilt gear, teeth every 24.5 degrees
  const [cx, cy, rIn, rRoot, rTip] = [-0.1, 2.19, 1.03, 1.2, 1.46];
  const deg = Math.PI / 180;
  const at = (r, a) => new THREE.Vector2(cx + r * Math.cos(a * deg), cy + r * Math.sin(a * deg));
  const pts = [];
  for (let k = 0; k < 9; k++) {
    const a = 82 + k * 24.5;
    if (k) pts.push(at(rRoot, a - 12.25));
    pts.push(at(rRoot, a - 7.5), at(rTip, a - 5), at(rTip, a + 5), at(rRoot, a + 7.5));
  }
  for (let a = 286; a >= 74; a -= 5.3) pts.push(at(rIn, a));
  p.add('gold', profile(pts, 0.42, 0.2));
  if (detail) p.add('gold', ...cuetLetters());

  const g = p.build();
  const { x, z, yaw } = GATE.monument;
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  return g;
}

function cuetLetters() {
  const font = new Font(CUET_GLYPHS);
  // measured left / right edges of each letter on the beam
  return [['C', 0, 0.42], ['U', 0.5, 0.9], ['E', 0.98, 1.42], ['T', 1.45, 1.9]].map(([ch, a, b]) => {
    const g = new THREE.ExtrudeGeometry(font.generateShapes(ch, 1), { depth: 0.06, bevelEnabled: false, curveSegments: 5 });
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    g.translate(-min.x, -min.y, 0);
    g.scale((b - a) / (max.x - min.x), 0.4 / (max.y - min.y), 1);
    g.translate(a, 1.88, 0.14);
    return g;
  });
}

// ---------------------------------------------------------------- planters

const grow = (pts, d) => {
  const c = pts.reduce((s, q) => s.add(q), new THREE.Vector2()).divideScalar(pts.length);
  return pts.map((q) => q.clone().add(q.clone().sub(c).setLength(d)));
};

function createPlanter(name, materials, pts, top = 0.6) {
  const p = new Part(name, materials);
  p.add('plinth', slab(pts, 0, top - 0.24));
  p.add('planterBrick', slab(grow(pts, 0.03), top - 0.24, top));
  p.add('soil', slab(grow(pts, -0.14), top, top + 0.02));
  return p.build();
}

/** Leafy shrubs: dark cores plus one instanced leaf mesh for all of them. */
function createShrubs(materials, bushes) {
  const g = new THREE.Group();
  g.name = 'shrubs';
  let seed = 42;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const core = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), materials.leafCore, bushes.length);
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.4, 0.5, 0.1, 0, 1, 0, 0, 0, 0, 0, 1, 0, -0.4, 0.5, 0.1], 3));
  leafGeo.computeVertexNormals();
  const total = bushes.reduce((s, b) => s + b.n, 0);
  const leaves = new THREE.InstancedMesh(leafGeo, materials.leaf, total);
  const o = new THREE.Object3D();
  const col = new THREE.Color();
  let i = 0;
  bushes.forEach((b, k) => {
    o.position.set(b.x, b.y, b.z);
    o.rotation.set(0, 0, 0);
    o.scale.set(b.rx * 0.88, b.ry * 0.88, b.rz * 0.88);
    o.updateMatrix();
    core.setMatrixAt(k, o.matrix);
    for (let j = 0; j < b.n; j++, i++) {
      const a = r() * Math.PI * 2;
      const h = r() * 1.15 - 0.15;
      const q = Math.sqrt(Math.max(0, 1 - h * h));
      const s = 0.86 + r() * 0.18;
      o.position.set(b.x + Math.cos(a) * q * b.rx * s, b.y + h * b.ry * s, b.z + Math.sin(a) * q * b.rz * s);
      o.rotation.set((r() - 0.3) * 1.6, r() * 6.28, (r() - 0.5) * 1.6);
      const flower = b.flowers && h > 0.1 && r() < 0.05;
      o.scale.setScalar(flower ? 0.035 : 0.06 + r() * 0.05);
      o.updateMatrix();
      leaves.setMatrixAt(i, o.matrix);
      if (flower) col.setRGB(0.95, 0.95, 0.9);
      else col.setHSL(0.27 + r() * 0.05, 0.62, (0.13 + r() * 0.15) * (0.7 + 0.5 * Math.max(0, h)));
      leaves.setColorAt(i, col);
    }
  });
  leaves.castShadow = core.castShadow = true;
  leaves.receiveShadow = true;
  g.add(core, leaves);
  return g;
}

/** Row of bushes between two points. */
const hedge = (x0, z0, x1, z1, count, size, extra = {}) =>
  Array.from({ length: count }, (_, i) => {
    const t = count > 1 ? i / (count - 1) : 0.5;
    return { x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, y: 0.62, rx: size * 1.15, ry: size, rz: size, n: 420, ...extra };
  });

function createLamp(x, z, base) {
  const black = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5, metalness: 0.4 });
  const g = new THREE.Group();
  g.name = 'lampPost';
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 1.25, 8), black);
  post.position.y = 0.625;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.05, 0.17, 6), new THREE.MeshStandardMaterial({ color: 0xe9e4d2, roughness: 0.4 }));
  head.position.y = 1.35;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.09, 6), black);
  cap.position.y = 1.48;
  g.add(post, head, cap);
  g.children.forEach((m) => { m.castShadow = true; });
  g.position.set(x, base, z);
  return g;
}

function createLandscape(materials, detail, site) {
  const g = new THREE.Group();
  g.name = 'planters';
  const plan = (...i) => outline(...i);
  const { monument: M } = GATE;
  const toWorld = ([a, c]) => [M.x + a * Math.cos(M.yaw) + c * Math.sin(M.yaw), M.z - a * Math.sin(M.yaw) + c * Math.cos(M.yaw)];

  g.add(createPlanter('planterTower', materials, plan(
    [9.75, 0.02], curve([9.4, 0.15], [9.35, 0.55], [9.6, 0.92], [10.2, 1.08], [11.0, 1.12], [11.7, 1.05], [12.2, 0.85]), [12.32, 0.1])));
  g.add(createPlanter('planterLeft', materials, plan([4.6, -0.42], [4.85, -0.42], [3.25, 1.6], [2.8, 1.85], [-0.5, 1.9], [-0.55, 0.9], [0.6, -0.45])));
  g.add(createPlanter('planterRight', materials, plan([16.85, 0.0], [17.1, 0.0], [21.0, 0.1], [21.25, 0.7], [21.25, 1.75], [18.75, 1.95], [18.3, 1.7])));
  g.add(createPlanter('planterMonument', materials, plan(...[[-3.2, -0.7], [-3.0, 0.4]].map(toWorld),
    curve(...[[-2.6, 1.0], [-1.4, 1.4], [0, 1.2], [1.0, 0.8], [1.65, 0.35]].map(toWorld)), toWorld([1.65, -0.8]))));
  // raised garden bed between the left seat wall and the boundary wall
  const bed = new Part('gardenBed', materials);
  bed.add('soil', slab(plan(...site.bedLeft), 0, 0.52));
  g.add(bed.build());
  const seats = new Part('lowSeatWalls', materials);
  const seat = (a, b) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const m = new THREE.Matrix4().makeRotationY(-Math.atan2(b[1] - a[1], b[0] - a[0])).setPosition(a[0], 0, a[1]);
    seats.add('planterBrick', box(0, len, 0.1, 0.6, -0.18, 0.18).applyMatrix4(m));
  };
  for (let i = 1; i < site.seatLeft.length; i++) seat(site.seatLeft[i - 1], site.seatLeft[i]);
  seat([21.25, 0.9], [23.0, 1.9]);
  g.add(seats.build());

  if (!detail) return g;
  g.add(createShrubs(materials, [
    ...hedge(9.75, 0.55, 11.95, 0.55, 5, 0.36, { rz: 0.42, n: 620 }),
    ...hedge(1.6, 1.0, 3.75, 0.2, 6, 0.27, { flowers: true }),
    ...hedge(18.1, 0.8, 19.5, 1.35, 6, 0.27, { flowers: true }),
    { x: 20.3, y: 0.68, z: 1.3, rx: 0.48, ry: 0.5, rz: 0.45, n: 800 },
    ...hedge(-1.9, 0.75, -2.6, 0.85, 2, 0.32),
    { x: 22.7, y: 0.6, z: 0.3, rx: 0.4, ry: 0.5, rz: 0.35, n: 500 },
  ]));
  // cycad behind the tower hedge
  const fronds = new Part('cycad', { frond: new THREE.MeshStandardMaterial({ color: 0x2c5a24, roughness: 0.8, side: THREE.DoubleSide }) });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a) * 0.35];
    const tip = [11.0 + c * 0.62, 1.12 + 0.16 * Math.abs(Math.sin(a * 2.5)), 0.5 + s * 0.6];
    fronds.add('frond', quad([11, 0.85, 0.5], [11 + c * 0.3 - s * 0.1, 1.16, 0.5 + s * 0.3 + 0.05], tip, [11 + c * 0.3 + s * 0.1, 1.1, 0.5 + s * 0.3 - 0.05]));
  }
  g.add(fronds.build());
  g.add(createLamp(-0.9, 0.75, 0.5), createLamp(...site.lampLeft, 0.5), createLamp(24.9, 0.1, 0.15));
  return g;
}

// ---------------------------------------------------------------- assembly

// Walls and left garden as fitted to the photographs. The photos cannot fix how
// far back the walls run, so a surveyed layout may replace these [x, z] paths.
const PHOTO_SITE = {
  wallLeft: [[-11, 1.9], [-6, 0.7], [0.85, -0.25]],
  wallRight: [[20.8, -0.1], [23.3, -0.3], [27, -0.8], [32, 0.8], [37, 4.6]],
  seatLeft: [[-0.5, 1.2], [-10.5, 2.7]],
  bedLeft: [[-0.5, 0], [-0.5, 1.2], [-10.5, 2.7], [-10.9, 1.95], [-6, 0.75]],
  lampLeft: [-7.5, 1.4],
};

/**
 * @param {object} [options]
 * @param {'full'|'blockout'} [options.detail] blockout = massing only
 * @param {Partial<typeof PHOTO_SITE>} [options.site] wall and garden paths, in model units
 * @returns {THREE.Group} group with a named child per component
 */
export function createCuetMainGate({ detail = 'full', site: siteOptions = {} } = {}) {
  const site = { ...PHOTO_SITE, ...siteOptions };
  const full = detail === 'full';
  const materials = createGateMaterials(!full);
  const gate = new THREE.Group();
  gate.name = 'CuetMainGate';

  const left = createBooth('boothLeft', materials, full).build();
  const rightPart = createBooth('boothRight', materials, full);
  addShortCanopy(rightPart, full);
  const right = rightPart.build();
  const { x, z, yaw } = GATE.rightBooth;
  right.position.set(x, 0, z);
  right.rotation.y = yaw;
  right.scale.x = -1;

  gate.add(
    left,
    createMainCanopy(materials, full),
    createTower(materials, full),
    createWing(materials, full),
    right,
    createGates(materials),
    createBoundaryWall('wallLeft', materials, site.wallLeft, full),
    createBoundaryWall('wallRight', materials, site.wallRight, full),
    createMonument(materials, full),
    createLandscape(materials, full, site),
  );
  gate.position.y = GATE.groundOffset;
  return gate;
}
