import * as THREE from 'three';
import { groundHeight } from '../data/ground.js';

const BEST_TIME_KEY = 'cuet_uav_race_best_ms';
const RING_RADIUS = 3.2;
const RING_TUBE = 0.22;
const DEFAULT_ALT_AGL = 4.8;
const CHEVRON_SPACING = 7.5; // metres between road arrows
const LEG_END_MARGIN = 2.5; // skip arrows sitting right inside a ring

// Exact road-centerline paths ([x, z] scene metres, derived from src/data/campusLayout.js
// with [east, north] -> [east, -north]) so guide arrows always stay on the road.
const RACE_LEG_PATHS = [
  // Leg 0: Spawn -> #1 (mainRoadSouthbound)
  [[2.0, -22.0], [4.4, -30.0], [4.0, -60.0], [3.6, -95.0], [3.4, -130.0], [2.6, -165.0], [2.9, -174.9]],
  // Leg 1: #1 -> #2 (mainRoadSouthbound -> east of Goal Chattar -> academicRoad)
  [[2.9, -174.9], [3.0, -185.0], [5.5, -196.0], [7.8, -204.0], [9.0, -209.5], [11.0, -210.6], [26.0, -211.2], [45.5, -212.4]],
  // Leg 2: #2 -> #3 (academicRoad -> academicRoadEast)
  [[45.5, -212.4], [56.4, -213.2], [82.4, -215.0], [107.8, -216.6], [124.0, -216.8], [140.3, -216.2], [149.8, -212.8], [166.0, -207.1], [182.0, -205.4], [195.5, -205.2]],
  // Leg 3: #3 -> #5 (academicRoadEast -> academicRoadNorth)
  [[195.5, -205.2], [198.1, -205.8], [212.0, -212.6], [225.8, -221.3], [236.2, -230.1], [234.8, -260.0], [235.2, -262.7]],
  // Leg 4: #5 -> #6 (academicRoadNorth)
  [[235.2, -262.7], [233.4, -290.0], [232.0, -322.5], [229.4, -354.0], [226.0, -382.6], [224.3, -402.6]],
  // Leg 5: #6 -> #7 (academicRoadNorth -> emeRoadNorth -> emeRoadEast)
  [[224.3, -402.6], [223.1, -420.0], [220.6, -450.7], [250.0, -452.2], [276.0, -453.2], [284.0, -452.0], [289.0, -447.4], [291.0, -440.0], [292.5, -412.5]],
  // Leg 6: #7 -> #8 (emeRoadEast -> siteTrack -> canteen3Road)
  [[292.5, -412.5], [294.6, -389.6], [294.4, -386.0], [298.8, -371.4], [300.6, -355.8], [302.4, -340.0], [304.6, -323.0], [303.5, -306.5], [303.2, -292.0], [290.7, -292.0], [275.1, -289.6]],
  // Leg 7: #8 -> #9 (canteen3Road -> academicRoadNorth -> hallJunction -> sufiaKamalHallRoad)
  [[275.1, -289.6], [262.0, -290.6], [233.4, -289.6], [232.0, -322.5], [229.4, -354.0], [226.0, -382.6], [223.1, -420.0], [220.6, -450.7], [214.0, -477.7], [205.6, -498.0], [198.7, -514.2], [166.2, -501.0], [159.5, -499.2]],
  // Leg 8: #9 -> #16 (sufiaKamalHallRoad -> Hotasha Chottor)
  [[159.5, -499.2], [155.2, -497.5], [134.6, -488.6], [95.1, -470.5], [50.0, -448.2], [12.0, -429.3], [-2.0, -422.4], [-9.2, -424.4]],
  // Leg 9: #16 -> #10 (fieldRoadSouth)
  [[-9.2, -424.4], [-24.0, -422.4], [-30.6, -422.1]],
  // Leg 10: #10 -> #11 (fieldRoadSouth -> mosqueRoadWest)
  [[-30.6, -422.1], [-60.0, -420.8], [-106.9, -419.2], [-105.0, -395.0], [-104.0, -393.4]],
  // Leg 11: #11 -> #12 (mosqueRoadWest)
  [[-104.0, -393.4], [-102.0, -370.0], [-101.4, -352.0], [-108.0, -338.0], [-116.0, -322.0], [-115.5, -306.0], [-110.0, -292.0], [-103.4, -284.0], [-101.8, -277.0]],
  // Leg 12: #12 -> #13 (mosqueRoadWest -> southNorthRoad)
  [[-101.8, -277.0], [-98.6, -245.0], [-94.6, -213.3], [-72.5, -216.1]],
  // Leg 13: #13 -> #14 (southNorthRoad -> west of Goal Chattar -> mainRoadNorthbound)
  [[-72.5, -216.1], [-70.0, -216.0], [-45.0, -219.0], [-23.0, -220.4], [-16.0, -217.5], [-13.0, -211.0], [-12.0, -203.0], [-9.5, -196.0], [-6.2, -185.0], [-5.2, -172.2]],
  // Leg 14: #14 -> #15 (mainRoadNorthbound)
  [[-5.2, -172.2], [-4.4, -165.0], [-5.6, -145.0], [-5.2, -125.0], [-4.2, -95.0], [-3.8, -60.0], [-4.2, -30.0], [-4.7, -13.3]],
];

/** Rounds sharp polyline corners (> 20°) with a short quadratic Bezier bevel so arrows curve smoothly without leaving the road. */
function filletPolyline(points, radius = 4.5, segments = 4) {
  if (points.length < 3) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p0 = points[i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const v1x = p0[0] - p1[0];
    const v1z = p0[1] - p1[1];
    const v2x = p2[0] - p1[0];
    const v2z = p2[1] - p1[1];
    const len1 = Math.hypot(v1x, v1z);
    const len2 = Math.hypot(v2x, v2z);
    if (len1 < 0.5 || len2 < 0.5) {
      out.push(p1);
      continue;
    }
    const u1x = v1x / len1;
    const u1z = v1z / len1;
    const u2x = v2x / len2;
    const u2z = v2z / len2;
    const dot = Math.max(-1, Math.min(1, u1x * u2x + u1z * u2z));
    const turnAngle = Math.PI - Math.acos(dot);
    if (turnAngle < THREE.MathUtils.degToRad(20)) {
      out.push(p1);
      continue;
    }
    const dist = Math.min(radius, 0.35 * len1, 0.35 * len2);
    const ax = p1[0] + u1x * dist;
    const az = p1[1] + u1z * dist;
    const bx = p1[0] + u2x * dist;
    const bz = p1[1] + u2z * dist;
    for (let s = 0; s <= segments; s++) {
      const t = s / segments;
      const omt = 1 - t;
      const x = omt * omt * ax + 2 * omt * t * p1[0] + t * t * bx;
      const z = omt * omt * az + 2 * omt * t * p1[1] + t * t * bz;
      out.push([x, z]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/** Samples evenly spaced points + tangents along a 2D [x, z] polyline. */
function samplePolyline(points, spacing, margin) {
  const cum = [0];
  for (let i = 1; i < points.length; i++) {
    const dx = points[i][0] - points[i - 1][0];
    const dz = points[i][1] - points[i - 1][1];
    cum.push(cum[i - 1] + Math.hypot(dx, dz));
  }
  const total = cum[cum.length - 1];
  const samples = [];
  if (total < 1) return samples;
  const startD = total > margin * 2 + 2 ? margin : total * 0.25;
  const endD = total > margin * 2 + 2 ? total - margin : total * 0.75;
  let seg = 0;
  for (let d = startD; d <= endD; d += spacing) {
    while (seg < points.length - 2 && cum[seg + 1] < d) seg++;
    const segLen = cum[seg + 1] - cum[seg] || 1;
    const t = Math.max(0, Math.min(1, (d - cum[seg]) / segLen));
    const p0 = points[seg];
    const p1 = points[seg + 1];
    const x = p0[0] + (p1[0] - p0[0]) * t;
    const z = p0[1] + (p1[1] - p0[1]) * t;
    const dx = p1[0] - p0[0];
    const dz = p1[1] - p0[1];
    const dLen = Math.hypot(dx, dz) || 1;
    samples.push({ x, z, tx: dx / dLen, tz: dz / dLen });
  }
  return samples;
}

// Exact 15 checkpoint waypoints in race order (#16 inserted between #9 and #10).
export const RACE_RINGS = [
  { x: 2.9, z: -174.9, hdg: 0, alt: DEFAULT_ALT_AGL }, // #1
  { x: 45.5, z: -212.4, hdg: 273, alt: DEFAULT_ALT_AGL }, // #2
  { x: 195.5, z: -205.2, hdg: 279, alt: DEFAULT_ALT_AGL }, // #3
  { x: 235.2, z: -262.7, hdg: 3, alt: DEFAULT_ALT_AGL }, // #5
  { x: 224.3, z: -402.6, hdg: 354, alt: DEFAULT_ALT_AGL }, // #6
  { x: 292.5, z: -412.5, hdg: 184, alt: DEFAULT_ALT_AGL }, // #7
  { x: 275.1, z: -289.6, hdg: 92, alt: DEFAULT_ALT_AGL }, // #8
  { x: 159.5, z: -499.2, hdg: 111, alt: DEFAULT_ALT_AGL }, // #9
  { x: -9.2, z: -424.4, hdg: 94, alt: DEFAULT_ALT_AGL }, // #16
  { x: -30.6, z: -422.1, hdg: 89, alt: DEFAULT_ALT_AGL }, // #10
  { x: -104.0, z: -393.4, hdg: 189, alt: DEFAULT_ALT_AGL }, // #11
  { x: -101.8, z: -277.0, hdg: 187, alt: DEFAULT_ALT_AGL }, // #12
  { x: -72.5, z: -216.1, hdg: 273, alt: DEFAULT_ALT_AGL }, // #13
  { x: -5.2, z: -172.2, hdg: 179, alt: DEFAULT_ALT_AGL }, // #14
  { x: -4.7, z: -13.3, hdg: 180, alt: DEFAULT_ALT_AGL }, // #15
];

/** Formats elapsed seconds as MM:SS.mmm (e.g. 00:35.702). */
export function formatRaceTime(seconds) {
  const totalMs = Math.max(0, Math.floor((seconds || 0) * 1000));
  const mins = Math.floor(totalMs / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function readBestTime() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(BEST_TIME_KEY);
    if (!raw) return null;
    const ms = Number(raw);
    return Number.isFinite(ms) && ms > 0 ? ms / 1000 : null;
  } catch {
    return null;
  }
}

function saveBestTime(seconds) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(BEST_TIME_KEY, String(Math.round(seconds * 1000)));
  } catch {
    // ignore storage errors
  }
}

let audioCtx = null;
function playBeep(freq = 660, duration = 0.09, gainPeak = 0.08) {
  try {
    if (typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // ignore audio errors
  }
}

/** Builds a flat V-chevron geometry pointing along -Z (matches cyan racing guide arrows). */
function createChevronGeometry() {
  const halfW = 1.15;
  const tipY = 0.78;
  const backY = -0.32;
  const innerTipY = 0.22;
  const innerBackY = -0.78;

  const shape = new THREE.Shape();
  shape.moveTo(0, tipY);
  shape.lineTo(halfW, backY);
  shape.lineTo(halfW, innerBackY);
  shape.lineTo(0, innerTipY);
  shape.lineTo(-halfW, innerBackY);
  shape.lineTo(-halfW, backY);
  shape.closePath();

  const geom = new THREE.ShapeGeometry(shape);
  geom.rotateX(-Math.PI / 2); // +Y becomes -Z (forward)
  return geom;
}

/**
 * 15-ring UAV checkpoint race mode with glowing cyan road chevron guide arrows,
 * millisecond timer triggered by first W press, swept plane-crossing detection,
 * and best-time persistence in localStorage.
 */
export function createRaceMode({ scene, spawn = { x: 2.0, z: -22.0 } } = {}) {
  const group = new THREE.Group();
  group.name = 'uav-race-course';
  group.visible = false;
  scene.add(group);

  // ---- Build 3D checkpoint rings ----
  const outerGeom = new THREE.TorusGeometry(RING_RADIUS, RING_TUBE, 14, 36);
  const innerGeom = new THREE.TorusGeometry(RING_RADIUS - 0.28, 0.05, 8, 36);
  const ringData = [];

  for (let i = 0; i < RACE_RINGS.length; i++) {
    const r = RACE_RINGS[i];
    const hdgRad = THREE.MathUtils.degToRad(r.hdg);
    const y = groundHeight(r.x, r.z) + r.alt;

    const holder = new THREE.Group();
    holder.position.set(r.x, y, r.z);
    holder.rotation.y = hdgRad;

    const outerMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.3,
      toneMapped: false,
    });
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.25,
      toneMapped: false,
    });

    const outerMesh = new THREE.Mesh(outerGeom, outerMat);
    const innerMesh = new THREE.Mesh(innerGeom, innerMat);
    holder.add(outerMesh, innerMesh);
    group.add(holder);

    ringData.push({
      index: i,
      center: new THREE.Vector3(r.x, y, r.z),
      normal: new THREE.Vector3(-Math.sin(hdgRad), 0, -Math.cos(hdgRad)),
      radius: RING_RADIUS,
      holder,
      outerMat,
      innerMat,
      isFinal: i === RACE_RINGS.length - 1,
    });
  }

  // ---- Build glowing cyan road chevron guide arrows strictly along campus road centerlines ----
  const chevronSamples = [];
  const dummy = new THREE.Object3D();

  for (let legIndex = 0; legIndex < RACE_LEG_PATHS.length; legIndex++) {
    const raw = RACE_LEG_PATHS[legIndex];
    const pts = legIndex === 0 ? [[spawn.x, spawn.z], ...raw.slice(1)] : raw;
    const smooth = filletPolyline(pts, 4.5, 4);
    const sampled = samplePolyline(smooth, CHEVRON_SPACING, LEG_END_MARGIN);

    for (let j = 0; j < sampled.length; j++) {
      const { x, z, tx, tz } = sampled[j];
      const gy = groundHeight(x, z);
      const hBack = groundHeight(x - tx * 0.8, z - tz * 0.8);
      const hFwd = groundHeight(x + tx * 0.8, z + tz * 0.8);
      const slopePitch = Math.atan2(hFwd - hBack, 1.6);
      const yaw = Math.atan2(-tx, -tz);

      dummy.position.set(x, gy + 0.16, z);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(slopePitch, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();

      chevronSamples.push({
        x,
        z,
        matrix: dummy.matrix.clone(),
        legIndex,
        orderInLeg: j,
      });
    }
  }

  const chevronGeom = createChevronGeometry();
  const chevronMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    toneMapped: false,
  });
  const chevronMesh = new THREE.InstancedMesh(chevronGeom, chevronMat, chevronSamples.length);
  chevronMesh.name = 'uav-race-arrows';
  chevronMesh.frustumCulled = false;

  const hiddenMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  const colActiveA = new THREE.Color('#00f5ff');
  const colActiveB = new THREE.Color('#9effff');
  const colNext = new THREE.Color('#0891b2');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < chevronSamples.length; i++) {
    chevronMesh.setMatrixAt(i, hiddenMatrix);
    chevronMesh.setColorAt(i, colNext);
  }
  chevronMesh.instanceMatrix.needsUpdate = true;
  if (chevronMesh.instanceColor) chevronMesh.instanceColor.needsUpdate = true;
  group.add(chevronMesh);

  // ---- Race state ----
  let status = 'IDLE'; // 'IDLE' | 'READY' | 'RACING' | 'FINISHED'
  let currentRing = 0;
  let elapsed = 0;
  let bestTime = readBestTime();
  let animTime = 0;
  let toastText = '';
  let toastTimer = 0;
  const crossPt = new THREE.Vector3();

  function refreshRingStyles() {
    for (const r of ringData) {
      if (r.index < currentRing) {
        r.outerMat.color.setHex(0x34d399);
        r.outerMat.opacity = 0.16;
        r.innerMat.color.setHex(0x6ee7b7);
        r.innerMat.opacity = 0.12;
        r.holder.scale.setScalar(1);
      } else if (r.index === currentRing && status !== 'FINISHED') {
        const hex = r.isFinal ? 0xfacc15 : 0x22d3ee;
        const innerHex = r.isFinal ? 0xfef08a : 0xa5f3fc;
        r.outerMat.color.setHex(hex);
        r.outerMat.opacity = 0.96;
        r.innerMat.color.setHex(innerHex);
        r.innerMat.opacity = 0.72;
      } else {
        r.outerMat.color.setHex(r.isFinal ? 0xfacc15 : 0x38bdf8);
        r.outerMat.opacity = 0.30;
        r.innerMat.color.setHex(0x67e8f9);
        r.innerMat.opacity = 0.22;
        r.holder.scale.setScalar(1);
      }
    }
  }

  function refreshChevronMatrices() {
    for (let i = 0; i < chevronSamples.length; i++) {
      const s = chevronSamples[i];
      const show = status !== 'FINISHED' && (s.legIndex === currentRing || s.legIndex === currentRing + 1);
      chevronMesh.setMatrixAt(i, show ? s.matrix : hiddenMatrix);
    }
    chevronMesh.instanceMatrix.needsUpdate = true;
  }

  function refreshChevronColors() {
    for (let i = 0; i < chevronSamples.length; i++) {
      const s = chevronSamples[i];
      if (status === 'FINISHED') continue;
      if (s.legIndex === currentRing) {
        const wave = 0.5 + 0.5 * Math.sin(animTime * 8.0 - s.orderInLeg * 0.75);
        tmpColor.copy(colActiveA).lerp(colActiveB, wave * wave);
        chevronMesh.setColorAt(i, tmpColor);
      } else if (s.legIndex === currentRing + 1) {
        chevronMesh.setColorAt(i, colNext);
      }
    }
    if (chevronMesh.instanceColor) chevronMesh.instanceColor.needsUpdate = true;
  }

  function start() {
    status = 'READY';
    currentRing = 0;
    elapsed = 0;
    toastText = 'PRESS W TO START';
    toastTimer = 0;
    group.visible = true;
    refreshRingStyles();
    refreshChevronMatrices();
    refreshChevronColors();
  }

  function stop() {
    status = 'IDLE';
    currentRing = 0;
    elapsed = 0;
    toastText = '';
    toastTimer = 0;
    group.visible = false;
  }

  function resetRun() {
    if (status === 'IDLE') return;
    status = 'READY';
    currentRing = 0;
    elapsed = 0;
    toastText = 'PRESS W TO START';
    toastTimer = 0;
    refreshRingStyles();
    refreshChevronMatrices();
    refreshChevronColors();
  }

  function update(physicsState, controls, dt) {
    if (status === 'IDLE' || physicsState?.paused) return;

    animTime += dt;
    if (toastTimer > 0) {
      toastTimer = Math.max(0, toastTimer - dt);
      if (toastTimer === 0) toastText = '';
    }

    // Pulse active target ring & animate road arrow glow wave
    if (status !== 'FINISHED' && currentRing < ringData.length) {
      const pulse = 1 + 0.035 * Math.sin(animTime * 5.0);
      ringData[currentRing].holder.scale.setScalar(pulse);
    }
    refreshChevronColors();

    // Start clock on first W press / throttle / movement
    if (status === 'READY') {
      const started =
        (controls?.throttle ?? 0) > 0.01 ||
        (physicsState?.throttle ?? 0) > 0.01 ||
        (physicsState?.airspeed ?? 0) > 0.5;
      if (started) {
        status = 'RACING';
        toastText = 'GO!';
        toastTimer = 1.1;
        playBeep(880, 0.14, 0.09);
      }
      return;
    }

    if (status !== 'RACING') return;

    elapsed += dt;

    // Swept plane-crossing check against active ring
    const ring = ringData[currentRing];
    if (!ring || !physicsState) return;
    const prev = physicsState.prevPosition;
    const curr = physicsState.position;
    const c = ring.center;
    const n = ring.normal;

    const d0 = (prev.x - c.x) * n.x + (prev.y - c.y) * n.y + (prev.z - c.z) * n.z;
    const d1 = (curr.x - c.x) * n.x + (curr.y - c.y) * n.y + (curr.z - c.z) * n.z;

    let passed = false;
    if (d0 * d1 <= 0 && Math.abs(d0 - d1) > 1e-5) {
      const t = d0 / (d0 - d1);
      crossPt.lerpVectors(prev, curr, t);
      if (crossPt.distanceTo(c) <= ring.radius + 0.7) {
        passed = true;
      }
    }
    if (!passed && curr.distanceTo(c) <= ring.radius + 0.55 && Math.abs(d1) <= 1.2) {
      passed = true;
    }

    if (!passed) return;

    currentRing++;
    if (currentRing >= RACE_RINGS.length) {
      status = 'FINISHED';
      if (bestTime === null || elapsed < bestTime) {
        bestTime = elapsed;
        saveBestTime(elapsed);
      }
      toastText = `RACE COMPLETE! ${formatRaceTime(elapsed)}`;
      toastTimer = 5.0;
      playBeep(1046, 0.25, 0.1);
    } else {
      toastText = `RING ${currentRing} / ${RACE_RINGS.length}`;
      toastTimer = 1.4;
      playBeep(740 + currentRing * 18, 0.11, 0.08);
    }
    refreshRingStyles();
    refreshChevronMatrices();
    refreshChevronColors();
  }

  function getState() {
    return {
      status,
      active: status !== 'IDLE',
      currentRing,
      totalRings: RACE_RINGS.length,
      progressPct: Math.round((currentRing / RACE_RINGS.length) * 100),
      elapsed,
      formattedTime: formatRaceTime(elapsed),
      bestTime,
      formattedBest: bestTime !== null ? formatRaceTime(bestTime) : null,
      toastText,
      toastTimer,
    };
  }

  function dispose() {
    outerGeom.dispose();
    innerGeom.dispose();
    chevronGeom.dispose();
    chevronMat.dispose();
    for (const r of ringData) {
      r.outerMat.dispose();
      r.innerMat.dispose();
    }
    scene.remove(group);
  }

  return {
    group,
    start,
    stop,
    resetRun,
    update,
    getState,
    getChevronPoints: () => chevronSamples.map(({ x, z, legIndex }) => ({ x, z, legIndex })),
    isActive: () => status !== 'IDLE',
    dispose,
  };
}
