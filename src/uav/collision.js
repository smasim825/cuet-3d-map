import * as THREE from 'three';
import { campusHeight, groundHeight } from '../data/ground.js';

/*
 * Checks the aircraft against the colliders on every physics step, and moves the
 * wreck after an impact. While nothing is hit it only reads the flight state.
 */
// Points on the airframe in the model's own metres (nose towards -z), from the
// measured parts of Full_Aircraft.glb: [x, height above the wheels, z].
const SPAN = 0.705;
const AIRFRAME = [
  [0, 0.19, -0.05], // propeller
  [0, 0.17, 0.25], [0, 0.17, 0.55], // body
  [0, 0.2, 0.85], // tail boom
  [0, 0.39, 1.08], // top of the fin
  [-0.25, 0.2, 1.08], [0.25, 0.2, 1.08], // tailplane tips
  ...[-1, -0.75, -0.5, -0.25, 0.25, 0.5, 0.75, 1].flatMap((s) => [[s * SPAN, 0.25, 0.26], [s * SPAN, 0.25, 0.47]]), // wing, front and rear edge
].map((p) => new THREE.Vector3(...p));
const STEP = 0.12; // metres between checks along the path, less than any trunk is thick
const STEEP = 4; // m/s towards rising ground that counts as flying into it
const ON_HILL = 0.5; // metres of hill below which the usual landing rules apply
const GRAVITY = 9.81;
const GRAZE_COOLDOWN = 0.45; // seconds before another graze triggers on the same object
const MINOR_MAX_DEFLECT = THREE.MathUtils.degToRad(7);
const MODERATE_MAX_DEFLECT = THREE.MathUtils.degToRad(40);
const FOLIAGE_DRAG_DECEL = 2.4; // m/s² gentle continuous drag while passing through leaves
const FOLIAGE_EXIT_GRACE = 0.14; // seconds before leaving leaves resets pass-through state

export function createCollisionSystem({ config, colliders, getSurfaceHeight }) {
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const quat = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const offsets = AIRFRAME.map((p) => p.clone());
  const normal = new THREE.Vector3();
  const slope = new THREE.Vector3();
  const { min, max } = Math;
  let grazeCooldown = 0;
  let lastGrazeWhat = '';
  let lastGrazeSeverity = '';
  let inFoliage = false;
  let foliageGrace = 0;

  function reset() {
    grazeCooldown = 0;
    lastGrazeWhat = '';
    lastGrazeSeverity = '';
    inFoliage = false;
    foliageGrace = 0;
  }

  function pose(state) {
    euler.set(state.pitch, state.heading, state.roll);
    quat.setFromEuler(euler);
    AIRFRAME.forEach((p, i) => offsets[i].copy(p).applyQuaternion(quat));
  }

  /** First collider touched with the aircraft at `p`, with the way out in `normal`. */
  function touching(p) {
    for (const o of offsets) {
      const found = colliders.hit(p.x + o.x, p.y + o.y, p.z + o.z, normal);
      if (found) return { what: found.what, kind: found.kind, soft: found.kind === 'ellipsoid', side: o.x };
    }
    return null;
  }

  /**
   * Classifies obstacle contact as a grazing severity or null (fatal CRASHED).
   * - Light touch on tree canopy -> MINOR graze
   * - Deep/fast crash into tree canopy or trunk -> MODERATE graze
   * - Any tall electrical / lamp / floodlight pole -> MODERATE graze
   * - Buildings, Main Gate, walls, monuments, hillsides -> fatal crash (null)
   */
  function classifyGraze(hit, state) {
    if (config.harderCollisions) return null;
    if (hit.what === 'Pole') return 'MODERATE';
    if (hit.what === 'Tree') {
      if (hit.kind === 'cylinder') return 'MODERATE';
      if (hit.kind === 'ellipsoid') {
        const v = state.velocity;
        const into = -(v.x * normal.x + v.y * normal.y + v.z * normal.z);
        const speed = max(state.airspeed, v.length(), 1e-4);
        const cosAngle = into / speed;
        const edgeTouch = Math.abs(hit.side) > 0.30 * SPAN;
        return cosAngle >= 0.68 && into >= 12.5 && !edgeTouch ? 'MODERATE' : 'MINOR';
      }
    }
    return null;
  }

  /** Advances graze cooldown & camera-shake timer on the fixed simulation clock. */
  function tick(state, dt) {
    if (grazeCooldown > 0) grazeCooldown = max(0, grazeCooldown - dt);
    if (foliageGrace > 0) {
      foliageGrace = max(0, foliageGrace - dt);
      if (foliageGrace === 0) inFoliage = false;
    }
    if (state.graze) {
      state.graze.age += dt;
      if (state.graze.age >= max(state.graze.duration, state.graze.wobbleDuration ?? 1.0)) {
        state.graze = null;
      }
    }
  }

  /**
   * Applies a grazing reaction:
   * - Minor tree-canopy brushes pass smoothly through the outer foliage with mild
   *   drag, small heading deflection, and a decaying wing-rock wobble.
   * - Solid hits (trunks, poles, deep fast canopy core) push clear and deflect firmly.
   */
  function applyGraze(state, hit, severity, safePos) {
    // Allow a solid MODERATE hit (e.g. trunk inside canopy) to escalate over a MINOR foliage cooldown
    const blockedByCooldown =
      grazeCooldown > 0 &&
      lastGrazeWhat === hit.what &&
      !(severity === 'MODERATE' && lastGrazeSeverity === 'MINOR');
    if (blockedByCooldown) return;

    const moderate = severity === 'MODERATE';
    const passThrough = severity === 'MINOR' && hit.what === 'Tree' && hit.kind === 'ellipsoid';
    const v = state.velocity;
    const speed = max(state.airspeed, Math.hypot(v.x, v.z));

    // Horizontal outward reaction normal from obstacle
    let rx = normal.x;
    let rz = normal.z;
    const rLen = Math.hypot(rx, rz);
    if (rLen > 1e-4) {
      rx /= rLen;
      rz /= rLen;
    } else {
      rx = -Math.sin(state.heading);
      rz = -Math.cos(state.heading);
    }

    // Aircraft local right vector (+X when heading = 0)
    const rightX = Math.cos(state.heading);
    const rightZ = -Math.sin(state.heading);

    if (passThrough) {
      // Fall back to lateral wing-away direction if normal is purely vertical/along heading
      if (rLen <= 1e-4) {
        const awaySide = hit.side >= 0 ? -1 : 1;
        rx = rightX * awaySide;
        rz = rightZ * awaySide;
      }

      // Subtle heading deflection toward reaction vector, scaled down for realistic leaf brush
      const restitution = 0.08;
      const speedRetain = 0.94;
      let rvx = v.x;
      let rvz = v.z;
      const intoXZ = rvx * rx + rvz * rz;
      if (intoXZ < 0) {
        const pushV = -intoXZ * (1 + restitution);
        rvx += pushV * rx;
        rvz += pushV * rz;
      } else {
        rvx += 0.7 * rx;
        rvz += 0.7 * rz;
      }

      let dH = 0;
      if (Math.hypot(rvx, rvz) > 0.5) {
        const targetHeading = Math.atan2(-rvx, -rvz);
        dH = targetHeading - state.heading;
        while (dH > Math.PI) dH -= Math.PI * 2;
        while (dH < -Math.PI) dH += Math.PI * 2;
        dH = THREE.MathUtils.clamp(dH * 0.32, -MINOR_MAX_DEFLECT, MINOR_MAX_DEFLECT);
        state.heading += dH;
      }

      const newSpeed = THREE.MathUtils.clamp(speed * speedRetain, min(speed, 6.5), config.maxFlightSpeed);
      const fwdX = -Math.sin(state.heading);
      const fwdZ = -Math.cos(state.heading);
      state.airspeed = newSpeed;
      state.groundSpeed = newSpeed;
      state.verticalSpeed = THREE.MathUtils.clamp(
        state.verticalSpeed * 0.92 + normal.y * 0.45,
        -8.0,
        config.maxClimbRate
      );
      state.velocity.set(fwdX * newSpeed, state.verticalSpeed, fwdZ * newSpeed);

      // Light initial angular bump; ongoing wobble plays out in applyAirborneAttitude
      const sideSign = Math.sign(hit.side || (rx * rightX + rz * rightZ) || 1);
      state.rollVel = THREE.MathUtils.clamp(
        state.rollVel + sideSign * min(1.6, speed * 0.08),
        -3.2,
        3.2
      );
      state.pitchVel = THREE.MathUtils.clamp(
        state.pitchVel + (normal.y * 0.5 - 0.12) * 0.9,
        -1.8,
        1.8
      );
      state.pitchReleaseTimer = 0;
      state.rollReleaseTimer = 0;

      // Stay on current path so the aircraft passes smoothly through the foliage
      inFoliage = true;
      foliageGrace = FOLIAGE_EXIT_GRACE;

      const deflectionDeg = Math.abs(THREE.MathUtils.radToDeg(dH));
      grazeCooldown = GRAZE_COOLDOWN;
      lastGrazeWhat = hit.what;
      lastGrazeSeverity = 'MINOR';

      state.graze = {
        severity: 'MINOR',
        what: hit.what,
        kind: hit.kind,
        speed,
        deflectionDeg,
        age: 0,
        duration: 0.26,
        wobbleDuration: 1.25,
        wobbleStrength: 0.58,
        controlDip: 0.28,
        side: sideSign,
      };
      state.landingResult = 'MINOR GRAZE';
      state.landingReason = `Tree canopy (${deflectionDeg.toFixed(0)}° deflection · wobble)`;
      state.notificationTimer = 2.2;
      return;
    }

    // If hit nearly head-on against a pole/trunk, bias laterally away from the struck wing
    // so the aircraft swerves cleanly past instead of reversing 180°.
    const lateralDot = rx * rightX + rz * rightZ;
    if (Math.abs(lateralDot) < 0.35) {
      const awaySide = hit.side >= 0 ? -1 : 1;
      rx = rx * 0.45 + rightX * awaySide * 0.9;
      rz = rz * 0.45 + rightZ * awaySide * 0.9;
      const nLen = Math.hypot(rx, rz) || 1;
      rx /= nLen;
      rz /= nLen;
    }

    // Compute reaction velocity along the outward normal
    const restitution = 0.36;
    const speedRetain = 0.72;
    let rvx = v.x;
    let rvz = v.z;
    const intoXZ = rvx * rx + rvz * rz;
    if (intoXZ < 0) {
      const pushV = -intoXZ * (1 + restitution);
      rvx += pushV * rx;
      rvz += pushV * rz;
    } else {
      rvx += 3.2 * rx;
      rvz += 3.2 * rz;
    }

    // Turn heading toward the reaction direction, capped realistically
    let dH = 0;
    if (Math.hypot(rvx, rvz) > 0.5) {
      const targetHeading = Math.atan2(-rvx, -rvz);
      dH = targetHeading - state.heading;
      while (dH > Math.PI) dH -= Math.PI * 2;
      while (dH < -Math.PI) dH += Math.PI * 2;
      dH = THREE.MathUtils.clamp(dH, -MODERATE_MAX_DEFLECT, MODERATE_MAX_DEFLECT);
      state.heading += dH;
    }

    // Update airspeed & velocity along the new deflected heading
    const newSpeed = THREE.MathUtils.clamp(speed * speedRetain, min(speed, 5.0), config.maxFlightSpeed);
    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);
    state.airspeed = newSpeed;
    state.groundSpeed = newSpeed;
    state.verticalSpeed = THREE.MathUtils.clamp(
      state.verticalSpeed * 0.7 + normal.y * 1.8,
      -8.0,
      config.maxClimbRate
    );
    state.velocity.set(fwdX * newSpeed, state.verticalSpeed, fwdZ * newSpeed);

    // Stronger angular disturbance so moderate hits visibly unsettle before recovering
    const rollSign = Math.sign(rx * rightX + rz * rightZ) || (hit.side >= 0 ? -1 : 1);
    state.rollVel = THREE.MathUtils.clamp(
      state.rollVel + rollSign * min(2.4, speed * 0.14),
      -3.8,
      3.8
    );
    state.pitchVel = THREE.MathUtils.clamp(
      state.pitchVel + (normal.y * 0.9 - 0.2) * 1.4,
      -2.2,
      2.2
    );
    state.pitchReleaseTimer = 0;
    state.rollReleaseTimer = 0;

    // Separate smoothly away from solid obstacle along reaction normal
    const pushOut = hit.kind === 'ellipsoid' ? 0.18 : 0.36;
    state.position.copy(safePos);
    state.position.x += rx * pushOut;
    state.position.z += rz * pushOut;
    const floor = getSurfaceHeight(state.position.x, state.position.z);
    if (state.position.y < floor + 0.15) state.position.y = floor + 0.15;
    state.position.y += max(0, normal.y) * pushOut * 0.5;
    state.prevPosition.copy(state.position);
    state.altitude = max(0, state.position.y - floor);

    const deflectionDeg = Math.abs(THREE.MathUtils.radToDeg(dH));
    grazeCooldown = GRAZE_COOLDOWN;
    lastGrazeWhat = hit.what;
    lastGrazeSeverity = 'MODERATE';

    state.graze = {
      severity: 'MODERATE',
      what: hit.what,
      kind: hit.kind,
      speed,
      deflectionDeg,
      age: 0,
      duration: 0.42,
      wobbleDuration: 1.55,
      wobbleStrength: 0.92,
      controlDip: 0.40,
      side: rollSign,
    };
    state.landingResult = moderate ? 'MODERATE GRAZE' : 'MINOR GRAZE';
    const label = hit.what === 'Pole' ? 'Electrical post' : hit.kind === 'cylinder' ? 'Tree trunk' : 'Tree canopy';
    state.landingReason = `${label} (${deflectionDeg.toFixed(0)}° deflection)`;
    state.notificationTimer = 2.4;
  }

  /** Flying into a hillside or a steep bank; gentle ground is left to the landing system. */
  function terrain(state) {
    const { x, y, z } = state.position;
    const d = 1.5;
    slope.set((groundHeight(x + d, z) - groundHeight(x - d, z)) / (2 * d), 0, (groundHeight(x, z + d) - groundHeight(x, z - d)) / (2 * d));
    const surface = getSurfaceHeight(x, z);
    const closing = state.velocity.x * slope.x + state.velocity.z * slope.z;
    let side = 0;
    let struck = y <= surface + 0.02 && closing > STEEP;
    if (!struck && groundHeight(x, z) - campusHeight(x, z) > ON_HILL && state.airspeed > 3) {
      // on a hillside a wing or the nose can touch before the wheels do
      const o = offsets.find((q) => y + q.y < groundHeight(x + q.x, z + q.z) - 0.05);
      if (o) { struck = true; side = o.x; }
    }
    if (!struck) return null;
    normal.set(-slope.x, 1, -slope.z).normalize();
    return { what: 'Hillside', soft: false, side };
  }

  function impact(state, hit, position) {
    const v = state.velocity;
    if (normal.lengthSq() < 0.5) normal.copy(v).negate().normalize();
    const into = v.dot(normal);
    const speed = v.length();
    const wreck = state.collision ?? (state.collision = { velocity: new THREE.Vector3(), what: hit.what, speed, age: 0, yaw: 0, resting: false });
    // leaves swallow most of the speed, walls throw a little of it back
    wreck.velocity.copy(v);
    if (into < 0) wreck.velocity.addScaledVector(normal, -into * (hit.soft ? 1.05 : 1.28));
    wreck.velocity.multiplyScalar(hit.soft ? 0.3 : 0.45);
    // a wing that catches swings the aircraft round
    const swing = THREE.MathUtils.clamp(hit.side / SPAN, -1, 1);
    wreck.yaw = -swing * min(6, speed * 0.3);
    state.pitchVel = -min(2.5, speed * 0.12);
    state.rollVel = -swing * min(5, speed * 0.25);

    state.position.copy(position);
    state.flightState = 'CRASHED';
    state.landingResult = 'COLLISION';
    state.landingReason = `${hit.what} at ${speed.toFixed(0)} m/s`;
    state.notificationTimer = Infinity;
    state.throttle = 0;
    state.targetThrottle = 0;
    state.lift = 0;
  }

  /** Call after each flight step. `from` is the position before it. */
  function check(state, from) {
    if (state.flightState === 'CRASHED' || state.airspeed < 0.3) return;
    pose(state);
    const pieces = max(1, Math.ceil(from.distanceTo(state.position) / STEP));
    for (let i = 1; i <= pieces; i++) {
      at.lerpVectors(from, state.position, i / pieces);
      const hit = touching(at);
      if (hit) {
        if (!config.harderCollisions && inFoliage && hit.what === 'Tree' && hit.kind === 'ellipsoid') {
          foliageGrace = FOLIAGE_EXIT_GRACE;
          const nextSpd = max(min(state.airspeed, 6.5), state.airspeed - FOLIAGE_DRAG_DECEL * config.fixedDt);
          state.airspeed = nextSpd;
          state.groundSpeed = nextSpd;
          state.velocity.set(-Math.sin(state.heading) * nextSpd, state.verticalSpeed, -Math.cos(state.heading) * nextSpd);
          if (state.graze && state.graze.severity === 'MINOR') {
            state.graze.age = min(state.graze.age, 0.28);
          }
          return;
        }
        const safePos = at.lerpVectors(from, state.position, (i - 1) / pieces);
        const grazeSeverity = classifyGraze(hit, state);
        if (grazeSeverity) {
          applyGraze(state, hit, grazeSeverity, safePos);
          return;
        }
        // stay at the last free spot, so the aircraft never ends up inside a wall
        impact(state, hit, safePos);
        return;
      }
    }
    const hill = terrain(state);
    if (!hill) return;
    at.copy(state.position);
    at.y = max(at.y, getSurfaceHeight(at.x, at.z));
    impact(state, hill, at);
  }

  /** One step of falling, bouncing and sliding to rest. */
  function stepWreck(state, dt) {
    const w = state.collision;
    w.age += dt;
    state.throttle = 0;
    state.targetThrottle = 0;
    state.lift = 0;
    if (w.resting) return;

    w.velocity.y -= GRAVITY * dt;
    w.velocity.multiplyScalar(1 - 0.25 * dt);
    pose(state);
    // three axes on their own, so it slides down a wall instead of sticking to it
    for (const axis of ['x', 'y', 'z']) {
      const before = state.position[axis];
      state.position[axis] += w.velocity[axis] * dt;
      const held = touching(state.position);
      if (!held) continue;
      state.position[axis] = before;
      // already wedged where it stands: let it drop out of the leaves or off the edge
      if (touching(state.position)) {
        state.position[axis] = before + w.velocity[axis] * dt * (axis === 'y' ? 0.6 : 0);
        if (held.soft || axis === 'y') continue;
      }
      w.velocity[axis] *= held.soft ? 0.2 : -0.25;
    }

    const floor = getSurfaceHeight(state.position.x, state.position.z);
    const down = state.position.y <= floor;
    if (down) {
      state.position.y = floor;
      if (w.velocity.y < 0) {
        const bounce = -w.velocity.y * 0.28;
        w.velocity.y = bounce > 0.6 ? bounce : 0;
        state.gearVel = -min(1.4, bounce * 2);
      }
      const slide = Math.hypot(w.velocity.x, w.velocity.z);
      const slower = slide > 0 ? max(0, slide - config.crashSlideDecel * 0.55 * dt) / slide : 0;
      w.velocity.x *= slower;
      w.velocity.z *= slower;
    }
    // tumbles a little in the air, settles nose-low with one wing down
    const settle = 1 - Math.exp(-(down ? 9 : 0.8) * dt);
    const lean = Math.sign(state.roll || 1) * 0.12;
    state.pitch = THREE.MathUtils.clamp(state.pitch + state.pitchVel * dt, -0.9, 0.6);
    state.roll = THREE.MathUtils.clamp(state.roll + state.rollVel * dt, -1.2, 1.2);
    if (down) {
      state.pitch += (-0.05 - state.pitch) * settle;
      state.roll += (lean - state.roll) * settle;
    }
    state.heading += w.yaw * dt;
    for (const spin of ['pitchVel', 'rollVel']) state[spin] *= 1 - settle;
    w.yaw *= 1 - settle;

    state.velocity.copy(w.velocity);
    state.airspeed = Math.hypot(w.velocity.x, w.velocity.z);
    state.groundSpeed = state.airspeed;
    state.verticalSpeed = w.velocity.y;
    state.altitude = max(0, state.position.y - floor);
    if ((down && w.velocity.lengthSq() < 0.01 && Math.abs(state.roll - lean) < 0.02) || w.age > 12) {
      w.resting = true;
      state.airspeed = state.groundSpeed = state.verticalSpeed = 0;
      state.velocity.set(0, 0, 0);
    }
  }

  return { check, stepWreck, tick, reset };
}
