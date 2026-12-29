import * as THREE from 'three';
import { hallFrontage as front, halls } from '../../data/campusLayout.js';
import { Part, box, rod, slab } from '../gateGeometry.js';
import { createBlockRing, faceted, hang, painter, picture, wallFacing } from './Blocks.js';
import { instances, place, plan, rng, run, sign, walk } from './kit.js';

/* Student halls, and the walls, gates and murals along Sufia Kamal Hall Road (folders 16 and 17). */

const LOOK = {
  brickHall: { body: 'hallBrick', paint: 'hall', cap: 'hallBrick', skirt: 'plinthDark' },
  whiteHall: { body: 'paleBlue', paint: 'hall', cap: 'white', skirt: 'plinthDark' },
  plain: { body: 'paleRender', cap: 'white' },
};

function createHall(b, materials) {
  const { part, storey } = createBlockRing(b, materials, LOOK[b.style]);
  const g = new THREE.Group();
  g.name = b.id;
  if (b.style === 'brickHall') {
    // concrete balcony frame over the entrance, south side
    const south = wallFacing(b, [0, -1]);
    const put = painter(part, south);
    const s = south.length * 0.66;
    for (const x of [-4, 0, 4]) put(s + x, 'rawConcrete', box(-0.25, 0.25, 0, storey * 3, 0, 2));
    for (let f = 1; f <= 3; f++) put(s, 'rawConcrete', box(-4.3, 4.3, f * storey - 0.35, f * storey, 0, 2.1));
    for (let f = 0; f < 3; f++) put(s, 'darkGlass', box(-3.7, 3.7, f * storey + 0.9, f * storey + 2.7, 0, 0.4));
  }
  if (b.portal) {
    // red entrance portal of Muktijoddha Hall
    const [sw, se, ne, nw] = b.portal;
    part.add('coping', ...run([sw, nw], 0, 6, -0.3, 0.3), ...run([se, ne], 0, 6, -0.3, 0.3), slab(plan(b.portal), 5.4, 6.1));
    part.add('concrete', slab(plan(b.portal), 0, 0.3));
    part.add('darkGlass', ...run([[sw[0] + 2, sw[1] + 0.1], [se[0] - 2, se[1] + 0.1]], 0.3, 3, -0.05, 0.05));
  }
  if (b.pilotis) {
    // open ground floor on white columns at the north-east corner, with the railing on the road
    const north = wallFacing(b, [0, 1]);
    const put = painter(part, north); // runs east to west
    put(11, 'recess', box(-10.5, 10.5, 0.4, storey * 1.35, 0, 0.05));
    put(11, 'white', box(-11, 11, storey * 1.35, storey * 1.35 + 0.8, 0, 3.4));
    for (let s = 0.6; s <= 21.6; s += 5.2) put(s, 'white', box(-0.45, 0.45, 0, storey * 1.35, 2.3, 3.2));
    put(11, 'white', box(-11, 11, 0, 0.25, 3.7, 3.95));
    for (let s = 0; s <= 22; s += 0.3) put(s, 'darkMetal', box(-0.025, 0.025, 0.25, 1.6, 3.8, 3.85));
  }
  g.add(part.build());
  if (b.roofSign) {
    const south = wallFacing(b, [0, -1]);
    const box3 = new Part(`${b.id}-stair`, materials);
    painter(box3, south)(south.length / 2, 'paleBlue', box(-2, 2, b.height - 0.7, b.height + 2.2, -4, 0.2));
    g.add(box3.build(), hang(sign(3.8, 0.75, '#25459a', [{ text: b.roofSign, size: 0.62, y: 0.54 }]), south, south.length / 2, b.height + 1.75, 0.26));
  }
  return g;
}

/** Mosaic portrait of the poet Sufia Kamal, as flat shapes broken into small tiles. */
function drawPortrait(g, W, H) {
  g.fillStyle = '#274d9b';
  g.fillRect(0, 0, W, H);
  const oval = (x, y, a, b, c) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x * W, y * H, a * W, b * H, 0, 0, Math.PI * 2);
    g.fill();
  };
  oval(0.5, 1.0, 0.52, 0.42, '#ece9dd');
  oval(0.5, 0.42, 0.31, 0.32, '#f2efe4'); // sari over the head
  oval(0.5, 0.36, 0.235, 0.2, '#8f8a86');
  oval(0.5, 0.44, 0.205, 0.225, '#b98260');
  oval(0.5, 0.72, 0.1, 0.09, '#a87252');
  g.strokeStyle = '#26211f';
  g.lineWidth = W * 0.022;
  for (const x of [0.405, 0.595]) {
    g.beginPath();
    g.ellipse(x * W, H * 0.42, W * 0.078, H * 0.045, 0, 0, Math.PI * 2);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(W * 0.48, H * 0.42);
  g.lineTo(W * 0.52, H * 0.42);
  g.moveTo(W * 0.44, H * 0.565);
  g.quadraticCurveTo(W * 0.5, H * 0.58, W * 0.56, H * 0.565);
  g.stroke();
  const r = rng(1456);
  const t = W / 34;
  for (let y = 0; y < H; y += t) {
    for (let x = 0; x < W; x += t) {
      g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${r() * 0.16})` : `rgba(10,14,30,${r() * 0.2})`;
      g.fillRect(x, y, t - 1, t - 1);
    }
  }
}

/** Hand lettering painted straight on a wall. */
const lettering = (width, height, color, lines) => picture(width, height, (g, W, H) => {
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((t, i) => {
    g.font = `700 ${(H / lines.length) * 0.66}px "Marker Felt", "Comic Sans MS", "Segoe Print", cursive`;
    g.fillText(t, W / 2, ((i + 0.5) * H) / lines.length, W * 0.96);
  });
}, { transparent: true });

const FENCE = 2.7;

/** Slatted steel gate between two piers. */
function gate(p, path, bar, pier) {
  const w = walk(path);
  const put = painter(p, w);
  for (const s of [0, w.length - 0.01]) {
    put(s, pier, box(-0.35, 0.35, 0, 2.9, -0.35, 0.35));
    put(s, 'coping', box(-0.45, 0.45, 2.9, 3.05, -0.45, 0.45));
  }
  put(w.length / 2, bar, box(-w.length / 2 + 0.4, w.length / 2 - 0.4, 0.15, 0.3, -0.04, 0.04), box(-w.length / 2 + 0.4, w.length / 2 - 0.4, 2.1, 2.2, -0.04, 0.04));
  for (let s = 0.5; s < w.length - 0.4; s += 0.17) put(s, bar, box(-0.03, 0.03, 0.2, 2.2, -0.025, 0.025));
}

/** Brick-edged planting strip with conifers, on the road side of a wall. */
function strip(p, shrubs, path, r, gap = 1.25, size = 1) {
  const w = walk(path);
  painter(p, w)(w.length / 2, 'redBrick', box(-w.length / 2, w.length / 2, 0, 0.35, 1.2, 1.4));
  for (let s = 0.8; s < w.length - 0.4; s += gap) {
    const k = (0.75 + r() * 0.45) * size;
    shrubs.push(w.at(s).multiply(new THREE.Matrix4().makeTranslation(0, k * 0.85, 0.65)).multiply(new THREE.Matrix4().makeScale(0.42 * k, 0.95 * k, 0.42 * k)));
  }
}

function createFrontage(materials) {
  const g = new THREE.Group();
  g.name = 'hallFrontage';
  const p = new Part('hallWalls', materials);
  const r = rng(1616);
  const shrubs = [];

  // ---- Sufia Kamal Hall: white panels, red brick piers, pale upper band with railings
  const k = front.sufiaKamal;
  const whiteWall = (path) => {
    p.add('white', ...run(path, 0, 2.05, -0.1, 0.1));
    p.add('greyRender', ...run(path, 2.05, 2.15, -0.2, 0.2));
    p.add('paleBlue', ...run(path, 2.15, FENCE + 0.2, -0.14, 0.14));
    const w = walk(path);
    const put = painter(p, w);
    for (let s = 0.3; s < w.length; s += 3.4) put(s, 'paintedBrick', box(-0.22, 0.22, 0, 2.05, -0.16, 0.18));
    for (let s = 0.2; s < w.length; s += 0.4) put(s, 'darkMetal', box(-0.012, 0.012, FENCE + 0.2, FENCE + 0.75, -0.012, 0.012));
    put(w.length / 2, 'darkMetal', box(-w.length / 2, w.length / 2, FENCE + 0.5, FENCE + 0.53, -0.015, 0.015));
  };
  whiteWall(k.wall);
  whiteWall(k.wallEast);
  p.add('rawConcrete', ...run(k.laneWall, 0, 2.3, -0.1, 0.1));
  gate(p, k.gate, 'shutter', 'paintedBrick');
  const west = walk(k.wall);
  // position on this wall from an easting
  const along = (e) => ((e - k.wall[0][0]) / (k.wall[1][0] - k.wall[0][0])) * west.length;
  strip(p, shrubs, [k.wall[0], [105.4, 481.2]], r);
  strip(p, shrubs, k.wallEast, r);
  strip(p, shrubs, k.guardhouse, r);
  painter(p, west)(along(k.sign), 'paintedBrick', box(-2.5, 2.5, 0, 2.25, 0, 0.34));
  g.add(
    hang(picture(1.75, 2.0, drawPortrait), west, along(k.portrait), 1.08, 0.2),
    hang(sign(4.4, 1.5, null, [{ text: 'SUFIA KAMAL', size: 0.4, y: 0.28, color: '#cfd2bd' }, { text: 'HALL', size: 0.4, y: 0.74, color: '#cfd2bd' }]), west, along(k.sign), 1.4, 0.36),
    hang(lettering(4.6, 0.55, '#1d1d1f', ['REVOLT, RESIST, REFORM']), west, along(99), 1.65, 0.2),
  );
  // guardhouse: brick panels between white piers under a stepped cornice
  const house = walk(k.guardhouse);
  const h = painter(p, house);
  const HL = house.length;
  h(HL / 2, 'white', box(-HL / 2, HL / 2, 0, 2.9, -4, 0));
  h(HL / 2, 'paleBlue', box(-HL / 2 - 0.3, HL / 2 + 0.3, 2.9, 3.1, -4.3, 0.35), box(-HL / 2 - 0.5, HL / 2 + 0.5, 3.1, 3.4, -4.5, 0.6));
  for (let i = 0; i < 6; i++) h(((i + 0.5) * HL) / 6, 'paintedBrick', box(-0.75, 0.75, 0, 2.7, 0, 0.08));
  h(0.02, 'paintedBrick', box(-0.05, 0.05, 0, 2.7, -3.9, -2.4));

  // ---- Shamshen Nahar Khan Hall: exposed brick with painted messages
  const n = front.shamshenNahar;
  const brickWall = (path) => {
    p.add('roseBrick', ...run(path, 0, 2.6, -0.12, 0.12));
    p.add('coping', ...run(path, 2.6, 2.75, -0.2, 0.2));
    const w = walk(path);
    for (let s = 5.4; s < w.length - 1; s += 5.4) {
      painter(p, w)(s, 'paleBlue', box(-0.25, 0.25, 0.75, 2.6, 0, 0.17));
      painter(p, w)(s, 'plinthDark', box(-0.33, 0.33, 0.1, 0.75, 0, 0.42));
    }
    strip(p, shrubs, path, r, 1.35, 0.6);
  };
  brickWall(n.wall);
  brickWall(n.wallEast);
  gate(p, n.gate, 'frameGrey', 'paleBlue');
  const lodge = walk(n.guardhouse);
  painter(p, lodge)(lodge.length / 2, 'paleBlue', box(-lodge.length / 2, lodge.length / 2, 0, 2.5, -2.6, 0));
  painter(p, lodge)(lodge.length / 2, 'roseBrick', box(-lodge.length / 2 - 0.2, lodge.length / 2 + 0.2, 2.5, 2.8, -2.8, 0.25));
  painter(p, lodge)(lodge.length / 2, 'darkGlass', box(-0.5, 0.5, 1.1, 2, 0, 0.05));
  // rounded booth at the corner of the lane
  const [be, bn] = n.booth.at;
  const drum = (r0, y0, y1) => faceted(new THREE.CylinderGeometry(r0, r0, y1 - y0, 28)).translate(be, (y0 + y1) / 2, -bn);
  p.add('plinthDark', drum(n.booth.radius + 0.05, 0, 0.7));
  p.add('roseBrick', drum(n.booth.radius, 0.7, 2.7));
  p.add('paleBlue', drum(n.booth.radius + 0.22, 2.7, 2.95));
  p.add('coping', drum(n.booth.radius + 0.1, 2.95, 3.1));
  const brick = walk(n.wall);
  const q = (t) => t * brick.length;
  g.add(
    hang(lettering(4.2, 1.1, '#ece7df', ['REMEMBERING OUR', 'HEROES']), brick, q(0.27) - 2.6, 1.95, 0.15),
    hang(lettering(3.4, 0.6, '#ece7df', ['JULY MASSACRE']), brick, q(0.27) + 2.4, 2.0, 0.15),
    hang(lettering(3.9, 1.2, '#262322', ['One day you', 'So live a life']), brick, q(0.68), 1.95, 0.15),
    hang(lettering(4.1, 1.2, '#262322', ['leave this world behind', 'you will REMEMBER']), brick, q(0.9), 1.95, 0.15),
  );

  // paired concrete service poles with wires along the road
  const poles = [...front.poles].sort((a, b) => a[0] - b[0]);
  poles.forEach(([e, nn], i) => {
    p.add('greyRender', new THREE.CylinderGeometry(0.11, 0.17, 9.2, 10).translate(e, 4.6, -nn));
    p.add('white', new THREE.CylinderGeometry(0.175, 0.18, 1.7, 10).translate(e, 0.85, -nn));
    p.add('barrier', new THREE.CylinderGeometry(0.172, 0.172, 0.12, 10).translate(e, 1.76, -nn));
    p.add('darkMetal', box(e - 0.9, e + 0.9, 8.4, 8.5, -nn - 0.05, -nn + 0.05));
    if (!i) return;
    const [a, b] = [poles[i - 1], poles[i]];
    for (const x of [-0.8, 0, 0.8]) {
      const mid = [(a[0] + b[0]) / 2 + x, 7.9, -(a[1] + b[1]) / 2];
      p.add('darkMetal', rod([a[0] + x, 8.5, -a[1]], mid, 0.012), rod(mid, [b[0] + x, 8.5, -b[1]], 0.012));
    }
  });
  g.add(p.build(), instances('hallConifers', new THREE.IcosahedronGeometry(1, 1), materials.hedge, shrubs));

  // green direction board at the main road
  const b = front.sign;
  const post = new Part('hallSign', materials);
  for (const x of [-0.75, 0.75]) post.add('greenBin', rod([x, 0, -0.04], [x, 1.75, -0.04], 0.035));
  const board = new THREE.Group();
  const face = sign(1.8, 0.75, '#12694c', [{ text: b.text, size: 0.5, y: 0.42 }, { text: '→', size: 0.3, y: 0.82 }]);
  face.position.y = 1.6;
  board.add(post.build(), face);
  g.add(place(board, b.at, b.yaw - 90));
  return g;
}

export function createStudentHalls(materials) {
  const g = new THREE.Group();
  g.name = 'studentHalls';
  for (const b of halls) g.add(createHall(b, materials));
  g.add(createFrontage(materials));
  return g;
}
