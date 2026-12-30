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

export function createCollisionSystem({ config, colliders, getSurfaceHeight }) {
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const quat = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const offsets = AIRFRAME.map((p) => p.clone());
  const normal = new THREE.Vector3();
  const slope = new THREE.Vector3();
  const { min, max } = Math;

  function pose(state) {
    euler.set(state.pitch, state.heading, state.roll);
    quat.setFromEuler(euler);
    AIRFRAME.forEach((p, i) => offsets[i].copy(p).applyQuaternion(quat));
  }

  /** First collider touched with the aircraft at `p`, with the way out in `normal`. */
  function touching(p) {
    for (const o of offsets) {
      const found = colliders.hit(p.x + o.x, p.y + o.y, p.z + o.z, normal);
      if (found) return { what: found.what, soft: found.kind === 'ellipsoid', side: o.x };
    }
    return null;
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
        // stay at the last free spot, so the aircraft never ends up inside a wall
        impact(state, hit, at.lerpVectors(from, state.position, (i - 1) / pieces));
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

  return { check, stepWreck };
}
