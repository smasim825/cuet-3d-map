import * as THREE from 'three';
import { groundHeight } from '../data/ground.js';

/**
 * Modular fixed-wing UAV landing system.
 * Implements the 5-state landing sequence:
 *   APPROACH -> FLARE -> TOUCHDOWN -> ROLLOUT -> LANDED (or CRASHED)
 * Uses actual Full_Aircraft.glb landing-gear contact points with a spring-damper
 * suspension model (F = -k * compression - c * compressionVelocity), progressive
 * braking, rudder runway alignment, and multi-condition touchdown safety checks.
 */
export function createLandingSystem(config) {
  const L = config.landing;
  const gp = L.gearPoints;

  const localPoints = {
    mainLeft: new THREE.Vector3(...gp.mainLeft),
    mainRight: new THREE.Vector3(...gp.mainRight),
    tailGear: new THREE.Vector3(...gp.tailGear),
    noseGuard: new THREE.Vector3(...gp.noseGuard),
  };

  const prevCompression = {
    mainLeft: 0,
    mainRight: 0,
    tailGear: 0,
  };

  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const quat = new THREE.Quaternion();
  const worldPt = new THREE.Vector3();

  let touchdownHoldTimer = 0;

  function reset() {
    prevCompression.mainLeft = 0;
    prevCompression.mainRight = 0;
    prevCompression.tailGear = 0;
    touchdownHoldTimer = 0;
  }

  /** Height of the surface the wheels stand on: the ground, plus the asphalt on top of it. */
  function getRunwayHeight(x, z) {
    const base = config.spawn.groundY;
    if (!L.surfaceRippleAmp) return groundHeight(x, z) + base;
    const ripple =
      L.surfaceRippleAmp *
      (Math.sin(x * 0.45) * 0.5 + Math.cos(z * 0.28) * 0.5);
    return groundHeight(x, z) + base + ripple;
  }

  /** Evaluates world-space contact & spring-damper forces across all landing gear points. */
  function solveGearSuspension(state, dt) {
    euler.set(state.pitch, state.heading, state.roll, 'YXZ');
    quat.setFromEuler(euler);

    const calcPoint = (key, k, c) => {
      worldPt.copy(localPoints[key]).applyQuaternion(quat).add(state.position);
      const groundY = getRunwayHeight(worldPt.x, worldPt.z);
      const penetration = groundY - worldPt.y;
      const comp = THREE.MathUtils.clamp(penetration, 0, L.maxCompression);
      const compVel = dt > 1e-5 ? (comp - prevCompression[key]) / dt : 0;
      prevCompression[key] = comp;

      // F = k * compression + c * compressionVelocity (upward normal reaction only, >= 0)
      const force = comp > 0 ? Math.max(0, k * comp + c * compVel) : 0;
      return { contact: penetration > 0, comp, force, worldY: worldPt.y, groundY };
    };

    const mainL = calcPoint('mainLeft', L.mainSpringK, L.mainDampingC);
    const mainR = calcPoint('mainRight', L.mainSpringK, L.mainDampingC);
    const tail = calcPoint('tailGear', L.tailSpringK, L.tailDampingC);

    // Nose/prop guard check for severe nose-down strike
    worldPt.copy(localPoints.noseGuard).applyQuaternion(quat).add(state.position);
    const noseGroundY = getRunwayHeight(worldPt.x, worldPt.z);
    const noseStrike = worldPt.y <= noseGroundY + 0.01 && state.pitch < -L.hardMaxPitchDown;

    const mainContact = mainL.contact || mainR.contact;
    const tailContact = tail.contact;
    const anyContact = mainContact || tailContact || noseStrike;
    const totalVerticalForce = mainL.force + mainR.force + tail.force;
    const maxComp = Math.max(mainL.comp, mainR.comp, tail.comp * 0.6);

    return {
      anyContact,
      mainContact,
      tailContact,
      noseStrike,
      totalVerticalForce,
      maxComp,
      gearCompressionOffset: -maxComp,
      groundY: getRunwayHeight(state.position.x, state.position.z),
    };
  }

  /** Forgiving touchdown evaluation: always rolls out cleanly (SUCCESSFUL or HARD LANDING). */
  function evaluateTouchdown(state, contact) {
    const downVs = Math.max(0, -state.verticalSpeed);
    const absRoll = Math.abs(state.roll);
    const pitch = state.pitch;
    const speed = state.airspeed;

    const hardReasons = [];
    if (contact.noseStrike || pitch < -L.hardMaxPitchDown) hardReasons.push('Nose-down touchdown');
    if (downVs > L.normalMaxVs) hardReasons.push(`Hard sink (${downVs.toFixed(1)} m/s)`);
    if (absRoll > L.hardMaxRoll) hardReasons.push(`Banked (${THREE.MathUtils.radToDeg(absRoll).toFixed(0)}°)`);
    if (pitch > L.hardMaxPitchUp) hardReasons.push('High flare / tail scrape');
    if (speed > L.hardMaxSpeed) hardReasons.push(`Fast (${speed.toFixed(1)} m/s)`);

    if (hardReasons.length > 0) {
      return {
        result: 'HARD LANDING',
        reason: hardReasons[0],
        touchdownVs: state.verticalSpeed,
        touchdownSpeed: speed,
      };
    }

    return {
      result: 'SUCCESSFUL LANDING',
      reason: `Smooth touchdown (${downVs.toFixed(2)} m/s)`,
      touchdownVs: state.verticalSpeed,
      touchdownSpeed: speed,
    };
  }

  /**
   * Updates progressive brake input (Space or S on ground).
   * Ramps smoothly 0 -> 1 so braking never stops the aircraft instantaneously.
   */
  function updateBrakeInput(state, controls, dt) {
    const onGround =
      state.flightState === 'GROUND' ||
      state.flightState === 'TOUCHDOWN' ||
      state.flightState === 'ROLLOUT' ||
      state.flightState === 'LANDED';
    const wantBrake = controls.airbrake > 0.1 || (onGround && controls.brake);
    if (wantBrake) {
      state.brakeInput = Math.min(1, state.brakeInput + L.brakeRampRate * dt);
    } else {
      state.brakeInput = Math.max(0, state.brakeInput - L.brakeRampRate * 2.4 * dt);
    }
  }

  /** Smoothly assists flare attitude and clamps excessive bank right above the runway. */
  function applyApproachFlareAssist(state, controls, dt) {
    // Prevent accidental extreme banking close to the runway unless player fights it hard
    if (state.altitude < 4.0 && Math.abs(state.roll) > L.lowAltMaxBank) {
      const clampedTarget = Math.sign(state.roll) * L.lowAltMaxBank;
      state.roll += (clampedTarget - state.roll) * (1 - Math.exp(-3.5 * dt));
    }

    // Gentle flare cushion assist only when player isn't actively commanding pitch down
    if (state.flightState === 'FLARE' && controls.pitch >= 0) {
      const target = Math.max(state.pitch, L.flareTargetPitch);
      const blend = 1 - Math.exp(-L.flarePitchRate * dt);
      state.pitch += (target - state.pitch) * blend * 0.45;
    }
  }

  /** Checks whether a descending airborne aircraft should enter APPROACH or FLARE. */
  function updateAirborneLandingState(state, controls) {
    const descending = state.verticalSpeed < -0.15;
    if (state.flightState === 'FLIGHT') {
      if (state.altitude <= L.flareAltitude && descending && state.throttle < 0.6) {
        state.flightState = 'FLARE';
      } else if (state.altitude <= L.approachAltitude && descending && state.throttle < 0.55) {
        state.flightState = 'APPROACH';
      }
    } else if (state.flightState === 'APPROACH') {
      if (state.altitude <= L.flareAltitude) {
        state.flightState = 'FLARE';
      } else if (state.throttle > 0.68 && state.altitude > L.approachAltitude + 1.5) {
        state.flightState = 'FLIGHT'; // go-around
      }
    } else if (state.flightState === 'FLARE') {
      if (state.throttle > 0.7 && state.altitude > L.flareAltitude + 2.0) {
        state.flightState = 'FLIGHT'; // go-around
      }
    }
  }

  /** Triggers initial touchdown evaluation & transitions to TOUCHDOWN or CRASHED. */
  function onTouchdown(state, contact) {
    const evalRes = evaluateTouchdown(state, contact);
    state.touchdownVs = evalRes.touchdownVs;
    state.landingResult = evalRes.result;
    state.landingReason = evalRes.reason;
    state.notificationTimer = evalRes.result === 'CRASHED' ? 999 : 4.5;

    if (evalRes.result === 'CRASHED') {
      state.flightState = 'CRASHED';
      state.verticalSpeed = 0;
      state.pitchVel = 0;
      state.rollVel = 0;
      state.throttle = 0;
      state.targetThrottle = 0;
      state.gearVel = -1.6;
      return;
    }

    // Enter TOUCHDOWN with spring-damper impact absorption
    touchdownHoldTimer = 0.25;
    state.flightState = 'TOUCHDOWN';
    state.gearVel = THREE.MathUtils.clamp(state.verticalSpeed * 0.35, -1.4, 0);
    state.verticalSpeed = Math.max(-0.4, state.verticalSpeed * 0.15);
    state.pitchVel = 0;
    state.rollVel = 0;
  }

  /** Updates TOUCHDOWN -> ROLLOUT -> LANDED progression. */
  function stepGroundRollout(state, controls, contact, dt) {
    if (state.notificationTimer > 0 && state.flightState !== 'CRASHED') {
      state.notificationTimer = Math.max(0, state.notificationTimer - dt);
    }

    // Keep aircraft cleanly supported on the runway (prevent passing through ground)
    const groundY = contact.groundY;
    if (state.position.y < groundY) {
      state.position.y = groundY;
    }

    // Spring-damper suspension smoothly settles onto gear
    state.gearCompression = THREE.MathUtils.lerp(
      state.gearCompression,
      contact.gearCompressionOffset,
      1 - Math.exp(-16 * dt)
    );

    // Smoothly lower nose/tail to resting stance without bouncing
    const settleRate = 1 - Math.exp(-5.0 * dt);
    state.pitch += (0 - state.pitch) * settleRate;
    state.roll += (0 - state.roll) * settleRate;
    state.verticalSpeed = 0;
    state.position.y = groundY;
    state.altitude = 0;

    if (state.flightState === 'TOUCHDOWN') {
      touchdownHoldTimer -= dt;
      if (touchdownHoldTimer <= 0) {
        state.flightState = 'ROLLOUT';
      }
    } else if (state.flightState === 'ROLLOUT') {
      if (state.airspeed <= L.landedSpeedThreshold && state.throttle < 0.15) {
        state.airspeed = 0;
        state.flightState = 'LANDED';
      } else if (state.airspeed >= config.takeoffSpeed && state.throttle > 0.35) {
        // Touch-and-go repeated takeoff!
        state.flightState = 'TAKEOFF';
        state.landingResult = '';
        state.landingReason = '';
      }
    } else if (state.flightState === 'LANDED') {
      if (state.throttle > 0.12 && !controls.brake && controls.airbrake < 0.1) {
        // Ready for repeated takeoff cycle
        state.flightState = 'GROUND';
        state.landingResult = '';
        state.landingReason = '';
      }
    }
  }

  return {
    reset,
    getRunwayHeight,
    solveGearSuspension,
    evaluateTouchdown,
    updateBrakeInput,
    applyApproachFlareAssist,
    updateAirborneLandingState,
    onTouchdown,
    stepGroundRollout,
  };
}
