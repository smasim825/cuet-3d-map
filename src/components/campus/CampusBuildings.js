import * as THREE from 'three';
import { buildings, incubator, street } from '../../data/campusLayout.js';
import { Part, box, profile, slab } from '../gateGeometry.js';
import { createBlock } from './Facades.js';
import { grow, outlineOf, plan, sidesOf, sign, walk } from './kit.js';

/** Longest side whose outward face looks towards `bearing` (plan vector). */
function sideFacing(b, [e, n]) {
  let best;
  for (const s of sidesOf(b)) {
    const w = walk(s.pts);
    const [u, v] = w.legs[0].dir;
    const score = (v * e - u * n) * w.length;
    if (!best || score > best.score) best = { score, w };
  }
  return best.w;
}

const attach = (mesh, w, s, y, out = 0.06) => {
  mesh.applyMatrix4(w.at(s).multiply(new THREE.Matrix4().makeTranslation(0, y, out)));
  return mesh;
};

/** Low gabled sheet roof over a rectangular building, ridge along `w`. */
function gable(w, depth, eaves, rise, over = 0.6) {
  const mid = -depth / 2;
  const g = profile([[-over - 0.0, eaves], [-mid, eaves + rise], [depth + over, eaves], [depth + over, eaves + 0.08], [-mid, eaves + rise + 0.08], [-over, eaves + 0.08]]
    .map(([u, y]) => new THREE.Vector2(u, y)), w.length + over, -over);
  g.rotateY(Math.PI / 2); // section now runs along -z, length along +x
  return g.applyMatrix4(w.at(1e-4));
}

const depthOf = (b, w) => {
  const o = outlineOf(b);
  const inv = w.at(1e-4).invert();
  return Math.max(...o.map(([e, n]) => -new THREE.Vector3(e, 0, -n).applyMatrix4(inv).z));
};

function shed(b, materials, wall, roof) {
  const p = new Part(b.id, materials);
  p.add(wall, slab(plan(outlineOf(b)), 0, b.height - 0.4));
  const front = sideFacing(b, [0, 1]);
  p.add(roof, gable(front, depthOf(b, front), b.height - 0.45, 1.1));
  return { p, front };
}

function drawSunburst(g, cx, cy, r) {
  g.save();
  g.fillStyle = '#d4af4a';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.lineTo(cx + Math.cos(a + 0.24) * (r * 0.56), cy + Math.sin(a + 0.24) * (r * 0.56));
    g.lineTo(cx + Math.cos(a - 0.24) * (r * 0.56), cy + Math.sin(a - 0.24) * (r * 0.56));
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#252158';
  g.beginPath();
  g.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#d4af4a';
  g.beginPath();
  g.arc(cx, cy, r * 0.18, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function canvasPanel(width, height, drawFn, extraMat = {}) {
  const c = document.createElement('canvas');
  c.width = Math.round(width * 220);
  c.height = Math.round(height * 220);
  drawFn(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, ...extraMat })
  );
  mesh.name = 'sign';
  return mesh;
}

/** Sonali Bank: white single-storey range, detailed Bangla/ATM signs, grille gate, remittance boards, and ATM booth. */
function createBank(b, materials) {
  const { p, front } = shed(b, materials, 'white', 'tin');
  const L = front.length; // s runs west along the front that faces PME Road
  const put = (s, mat, ...gs) => p.add(mat, ...gs.map((g) => g.applyMatrix4(front.at(s))));

  // Anchor bank entrance, remittance boards, window, and ATM tightly together (no long empty gap)
  const atmS = L - 2.3;
  const winS = atmS - 3.1;
  const remS = atmS - 4.75;
  const doorS = atmS - 6.8;

  // Bank entrance concrete step & doormat
  put(doorS, 'greyRender', box(-1.35, 1.35, 0, 0.2, 0, 0.75));
  put(doorS, 'lawn', box(-0.75, 0.75, 0.2, 0.22, 0.15, 0.6));
  // Window frame right beside the ATM
  put(winS, 'shutter', box(-0.6, 0.6, 1.0, 2.15, 0, 0.08));
  put(winS, 'darkGlass', box(-0.52, 0.52, 1.08, 2.07, 0.04, 0.09));

  // ATM lobby: blue & orange vertical pillar blocks, 5 white steps, dark mat, and AC unit on west wall
  for (let i = 0; i < 4; i++) {
    const m = i % 2 ? 'orangeBin' : 'blueBin';
    put(atmS, m, box(-1.42, -1.02, 0.72 + i * 0.44, 1.16 + i * 0.44, 0, 0.48), box(1.02, 1.42, 0.72 + i * 0.44, 1.16 + i * 0.44, 0, 0.48));
  }
  // Slanted orange & navy-blue striped awning above ATM
  for (let i = 0; i < 6; i++) {
    const m = i % 2 ? 'orangeBin' : 'blueBin';
    put(atmS, m, box(-1.45 + i * 0.483, -0.97 + i * 0.483, 2.48, 2.98, 0, 0.65));
  }
  // 5 white steps + doormat
  for (let i = 0; i < 5; i++) {
    put(atmS, 'white', box(-1.6, 1.6, i * 0.145, (i + 1) * 0.145, 0, 1.65 - i * 0.25));
  }
  put(atmS, 'asphalt', box(-0.55, 0.55, 0.725, 0.745, 0.2, 0.55));
  // Small AC outdoor unit on the side wall near ATM
  put(L - 0.15, 'white', box(-0.3, 0.3, 1.9, 2.45, -0.45, -0.1));
  put(L - 0.15, 'shutter', box(-0.22, 0.05, 1.98, 2.38, -0.47, -0.45));

  const g = p.build();

  // 1. Main Sonali Bank PLC signboard (curved white right pill, text fits cleanly inside purple)
  const mainSign = canvasPanel(4.2, 0.86, (ctx, W, H) => {
    ctx.fillStyle = '#252158';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f3f5f8';
    ctx.beginPath();
    ctx.arc(W * 0.86, H * 0.5, H * 0.82, Math.PI * 0.5, Math.PI * 1.5);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    drawSunburst(ctx, W * 0.09, H * 0.46, H * 0.22);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${H * 0.3}px "Noto Sans Bengali","Bangla Sangam MN",sans-serif`;
    ctx.fillText('সোনালী ব্যাংক পিএলসি', W * 0.43, H * 0.4, W * 0.56);
    ctx.font = `500 ${H * 0.16}px "Noto Sans Bengali","Bangla Sangam MN",sans-serif`;
    ctx.fillText('বিশ্বস্থ ও সৎ', W * 0.43, H * 0.72, W * 0.4);
    ctx.fillStyle = '#252158';
    ctx.font = `700 ${H * 0.18}px "Noto Sans Bengali","Bangla Sangam MN",sans-serif`;
    ctx.fillText('চুয়েট শাখা,', W * 0.89, H * 0.38, W * 0.18);
    ctx.fillText('চট্টগ্রাম', W * 0.89, H * 0.64, W * 0.18);
  });

  // 2. Collapsible steel grille gate
  const grilleDoor = canvasPanel(2.1, 2.05, (ctx, W, H) => {
    ctx.fillStyle = '#3a2216';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#6f4b36';
    ctx.lineWidth = 4;
    for (let x = 0; x <= W; x += W / 10) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    ctx.strokeStyle = '#8b6248';
    ctx.lineWidth = 3;
    for (let y = 0; y <= H; y += H / 6) {
      for (let x = 0; x < W; x += W / 10) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + W / 10, y + H / 6);
        ctx.moveTo(x + W / 10, y);
        ctx.lineTo(x, y + H / 6);
        ctx.stroke();
      }
    }
  });

  // 3. Remittance signs: positioned cleanly below mainSign (no overlap)
  const xpressSign = canvasPanel(1.4, 0.72, (ctx, W, H) => {
    ctx.fillStyle = '#d93829';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${H * 0.25}px Arial,sans-serif`;
    ctx.fillText('XPRESS', W * 0.5, H * 0.28);
    ctx.fillText('MONEY', W * 0.5, H * 0.54);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
    ctx.fillStyle = '#252158';
    ctx.font = `700 ${H * 0.14}px "Noto Sans Bengali",Arial,sans-serif`;
    ctx.fillText('গ্লোবাল মানি ট্রান্সফার', W * 0.5, H * 0.86, W * 0.9);
  });

  const transfastSign = canvasPanel(1.4, 0.72, (ctx, W, H) => {
    ctx.fillStyle = '#1893d5';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${H * 0.26}px Arial,sans-serif`;
    ctx.fillText('TRANSFAST', W * 0.5, H * 0.38, W * 0.9);
    ctx.font = `500 ${H * 0.14}px Arial,sans-serif`;
    ctx.fillText('Worldwide Money Transfer', W * 0.5, H * 0.6, W * 0.9);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, H * 0.74, W, H * 0.26);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${H * 0.13}px "Noto Sans Bengali",sans-serif`;
    ctx.fillText('সোনালী ব্যাংক লিমিটেড', W * 0.5, H * 0.87, W * 0.9);
  });

  const riaSign = canvasPanel(1.0, 0.52, (ctx, W, H) => {
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${H * 0.42}px Arial,sans-serif`;
    ctx.fillText('Ria', W * 0.1, H * 0.38);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(W * 0.52, H * 0.14, W * 0.4, H * 0.36);
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${H * 0.24}px Arial,sans-serif`;
    ctx.fillText('IME', W * 0.58, H * 0.33);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, H * 0.65, W, H * 0.35);
  });

  // 4. ATM Top Signboard (text stays cleanly inside purple area)
  const atmSign = canvasPanel(3.6, 0.88, (ctx, W, H) => {
    ctx.fillStyle = '#252158';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(W * 0.74, 0, W * 0.26, H);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, H * 0.78, W * 0.74, H * 0.22);
    drawSunburst(ctx, W * 0.11, H * 0.38, H * 0.22);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${H * 0.22}px "Noto Sans Bengali",sans-serif`;
    ctx.fillText('সোনালী ব্যাংক পিএলসি', W * 0.2, H * 0.27, W * 0.5);
    ctx.font = `700 ${H * 0.2}px Arial,sans-serif`;
    ctx.fillText('Sonali Bank PLC', W * 0.2, H * 0.56, W * 0.5);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = `800 italic ${H * 0.16}px Arial,sans-serif`;
    ctx.fillText('VISA', W * 0.08, H * 0.89);
    ctx.fillStyle = '#252158';
    ctx.textAlign = 'center';
    ctx.font = `700 ${H * 0.34}px Georgia,serif`;
    ctx.fillText('ATM', W * 0.87, H * 0.5);
  });

  // 5. ATM Glass Door & Purple Graphics (no clipped text)
  const atmDoor = canvasPanel(2.02, 1.82, (ctx, W, H) => {
    ctx.fillStyle = '#2e2559';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(W * 0.48, 0, 8, H);
    drawSunburst(ctx, W * 0.24, H * 0.33, H * 0.13);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.font = `700 ${H * 0.052}px Arial,sans-serif`;
    ctx.fillText('Sonali Bank Limited', W * 0.245, H * 0.14, W * 0.4);
    ctx.fillStyle = '#dc2626';
    ctx.font = `900 ${H * 0.16}px Arial,sans-serif`;
    ctx.fillText('ATM', W * 0.245, H * 0.56);
    ctx.fillStyle = '#f8fafc';
    ctx.font = `700 ${H * 0.055}px Arial,sans-serif`;
    ctx.fillText('VISA', W * 0.62, H * 0.12);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 10; i++) ctx.fillRect(W * 0.54, H * (0.22 + i * 0.045), W * 0.38, 3);
    drawSunburst(ctx, W * 0.74, H * 0.82, H * 0.1);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(W * 0.51, H * 0.42, 6, H * 0.18);
  });

  g.add(
    attach(mainSign, front, doorS + 0.35, 2.7, 0.12),
    attach(grilleDoor, front, doorS, 1.24, 0.08),
    attach(xpressSign, front, remS, 1.62, 0.08),
    attach(transfastSign, front, remS, 0.86, 0.08),
    attach(riaSign, front, winS, 0.65, 0.08),
    attach(atmSign, front, atmS, 3.44, 0.68),
    attach(atmDoor, front, atmS, 1.62, 0.36)
  );
  return g;
}

function createPostOffice(b, materials) {
  const { p, front } = shed(b, materials, 'postBlue', 'tin');
  for (const t of [0.25, 0.75]) p.add('darkGlass', box(-0.55, 0.55, 1, 2.1, 0, 0.05).applyMatrix4(front.at(t * front.length)));
  p.add('shutter', box(-0.5, 0.5, 0, 2.1, 0, 0.05).applyMatrix4(front.at(0.5 * front.length)));
  // red pillar box by the road
  const [e, n] = street.postBox.at;
  p.add('barrier', box(e - 0.3, e + 0.3, 0.12, 1.5, -n - 0.25, -n + 0.25), box(e - 0.36, e + 0.36, 1.5, 1.62, -n - 0.31, -n + 0.31));
  p.add('greyRender', box(e - 0.6, e + 0.6, 0, 0.12, -n - 0.5, -n + 0.5));
  return p.build();
}

/** Roadside shops: one low range with a continuous red fascia towards the highway. */
function createShops(b, materials) {
  const p = new Part(b.id, materials);
  p.add('context', slab(plan(outlineOf(b)), 0, b.height));
  p.add('tin', slab(plan(grow(outlineOf(b), 0.35)), b.height, b.height + 0.12));
  const front = sideFacing(b, [0, 1]);
  const bays = Math.max(2, Math.round(front.length / 3.4));
  const w = front.length / bays;
  for (let i = 0; i < bays; i++) {
    const m = front.at((i + 0.5) * w);
    p.add('darkGlass', box(-w / 2 + 0.2, w / 2 - 0.2, 0.2, 2.4, 0, 0.04).applyMatrix4(m));
    p.add('barrier', box(-w / 2 + 0.05, w / 2 - 0.05, 2.5, 3.3, 0, 0.5).applyMatrix4(m));
  }
  return p.build();
}

/** Neighbours known only from above: plain massing with an honest lack of detail. */
function createContext(b, materials) {
  const p = new Part(b.id, materials);
  p.add('context', slab(plan(outlineOf(b)), 0, b.height));
  p.add(b.roof === 'redTile' ? 'redTile' : 'contextRoof', slab(plan(grow(outlineOf(b), 0.2)), b.height, b.height + 0.15));
  return p.build();
}

const MAKERS = {
  bank: createBank,
  postOffice: createPostOffice,
  shops: createShops,
  context: createContext,
  medical: (b, m) => createBlock(b, m, { bands: 'greyRender', faces: 'windows' }),
  pme: (b, m) => createBlock(b, m, { faces: 'windows' }),
};

export function createCampusBuildings(materials) {
  const g = new THREE.Group();
  g.name = 'campusBuildings';
  for (const b of buildings) {
    const made = MAKERS[b.kind](b, materials);
    made.name = b.id;
    g.add(made);
  }
  return g;
}

export function createIncubatorWings(materials) {
  const g = new THREE.Group();
  g.name = 'incubatorWings';
  for (const b of incubator.wings) g.add(createBlock(b, materials, b.context && b.style === 'plain' ? { body: 'context', bands: null } : {}));

  // name board on the west wing's south front
  const wing = incubator.wings.find((b) => b.id === 'westWing');
  const front = walk(sidesOf(wing)[0].pts);
  g.add(attach(sign(5.6, 1.0, '#e9eef2', [
    { text: 'BDSET TRAINING CENTER (CUET)', size: 0.34, y: 0.32, color: '#3a5f93' },
    { text: 'CHATTOGRAM', size: 0.34, y: 0.7, color: '#3a5f93' },
  ]), front, 0.71 * front.length, 3.62, 0.2));
  g.add(attach(sign(9, 0.8, null, [{ text: 'আইটি বিজনেস ইনকিউবেটর, চুয়েট', size: 0.8, y: 0.55 }]), front, 0.5 * front.length, 20.9, 0.18));
  return g;
}
