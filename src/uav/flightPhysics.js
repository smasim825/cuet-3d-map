import * as THREE from 'three';
import { PAYLOAD_PRESETS } from './flightConfig.js';
import { createLandingSystem } from './landingSystem.js';
import { createCollisionSystem } from './collision.js';

/**
 * Fixed-timestep realistic arcade fixed-wing UAV physics engine.
 * Calibrated for a 2.8 kg UAV (stall 10 m/s, takeoff 12 m/s, max cruise ~25 m/s).
 * Includes dynamic prop thrust falloff, parasitic + induced drag, climb/dive
 * energy exchange, angular inertia, release-delayed stabilization, bank nose-drop,
 * ground-effect cushioning, damped landing-gear suspension, and clean 5-state transitions.
 */
export function createFlightPhysics(config) {
  let accumulator = 0;
  const landing = createLandingSystem(config);
  let collisions = null; // see setColliders
  const spawnY = landing.getRunwayHeight(config.spawn.x, config.spawn.z);

  const state = {
    position: new THREE.Vector3(config.spawn.x, spawnY, config.spawn.z),
    velocity: new THREE.Vector3(0, 0, 0),
    heading: config.spawn.heading, // radians around +Y (0 faces -Z)
    pitch: 0,
    roll: 0,
    pitchVel: 0,
    rollVel: 0,
    pitchReleaseTimer: 0,
    rollReleaseTimer: 0,
    airspeed: 0,
    groundSpeed: 0,
    throttle: 0, // smoothed throttle [0, 1]
    targetThrottle: 0,
    brakeInput: 0, // progressive 0..1 brake input
    lift: 0, // aerodynamic lift (N)
    weight: config.mass * config.gravity, // N
    altitude: 0, // m above runway surface
    verticalSpeed: 0,
    flightState: 'GROUND',
    rolloutTimer: 0,
    gearCompression: 0, // negative offset (m) when landing gear compresses
    gearVel: 0,
    touchdownVs: null, // vertical speed recorded at last touchdown
    landingResult: '', // 'SUCCESSFUL LANDING' | 'HARD LANDING' | 'CRASHED' | 'COLLISION'
    landingReason: '',
    notificationTimer: 0,
    collision: null, // the wreck's motion after hitting something
    graze: null, // active minor/moderate grazing event (trees, poles)
    prevPosition: new THREE.Vector3(config.spawn.x, spawnY, config.spawn.z),
    prevHeading: config.spawn.heading,
    prevPitch: 0,
    prevRoll: 0,
    prevGearCompression: 0,
    interpAlpha: 1,
    paused: false,
  };

  function reset() {
    accumulator = 0;
    landing.reset();
    collisions?.reset();
    state.position.set(config.spawn.x, spawnY, config.spawn.z);
    state.prevPosition.copy(state.position);
    state.velocity.set(0, 0, 0);
    state.heading = config.spawn.heading;
    state.prevHeading = config.spawn.heading;
    state.pitch = 0;
    state.prevPitch = 0;
    state.roll = 0;
    state.prevRoll = 0;
    state.pitchVel = 0;
    state.rollVel = 0;
    state.pitchReleaseTimer = 0;
    state.rollReleaseTimer = 0;
    state.airspeed = 0;
    state.groundSpeed = 0;
    state.throttle = 0;
    state.targetThrottle = 0;
    state.brakeInput = 0;
    state.lift = 0;
    state.altitude = 0;
    state.verticalSpeed = 0;
    state.flightState = 'GROUND';
    state.rolloutTimer = 0;
    state.gearCompression = 0;
    state.prevGearCompression = 0;
    state.gearVel = 0;
    state.touchdownVs = null;
    state.landingResult = '';
    state.landingReason = '';
    state.notificationTimer = 0;
    state.collision = null;
    state.graze = null;
    state.interpAlpha = 1;
  }

  /** Turns collision checks on, with what createColliders() returned. */
  function setColliders(colliders) {
    collisions = createCollisionSystem({ config, colliders, getSurfaceHeight: landing.getRunwayHeight });
  }

  function setPayload(hasPayload) {
    const preset = hasPayload ? PAYLOAD_PRESETS.withPayload : PAYLOAD_PRESETS.noPayload;
    config.mass = preset.mass;
    config.stallSpeed = preset.stallSpeed;
    config.takeoffSpeed = preset.takeoffSpeed;
    state.weight = config.mass * config.gravity;
  }

  function setRacingAltitude(enabled) {
    config.racingAltitudeEnabled = Boolean(enabled);
    config.maxAltitude = config.racingAltitudeEnabled ? config.racingAltitudeLimit : Infinity;
  }

  function setFullSpeed(enabled) {
    config.fullSpeedEnabled = Boolean(enabled);
    config.maxFlightSpeed = config.fullSpeedEnabled ? config.fullMaxSpeed : config.standardMaxSpeed;
    config.maxThrust = config.fullSpeedEnabled ? config.fullMaxThrust : config.standardMaxThrust;
    config.propPitchSpeed = config.fullSpeedEnabled ? config.fullPropPitchSpeed : config.standardPropPitchSpeed;
  }

  function setHarderCollisions(enabled) {
    config.harderCollisions = Boolean(enabled);
  }

  function togglePause() {
    state.paused = !state.paused;
    return state.paused;
  }

  function computeCl(pitch, airspeed) {
    const rawCl = THREE.MathUtils.clamp(
      config.baseCl + pitch * config.clPerRad,
      -0.6,
      config.maxCl
    );
    // Smooth stall lift decay below stallSpeed (10 m/s)
    if (airspeed < config.stallSpeed) {
      const ratio = THREE.MathUtils.clamp(airspeed / config.stallSpeed, 0.15, 1.0);
      return rawCl * Math.pow(ratio, 2.2);
    }
    return rawCl;
  }

  function computeLift(airspeed, pitch, altitude = 0, airborne = false) {
    const cl = computeCl(pitch, airspeed);
    let lift = 0.5 * config.airDensity * airspeed * airspeed * config.wingArea * cl;
    if (airborne && altitude < config.groundEffectAltitude) {
      const ge = 1 - Math.max(0, altitude) / config.groundEffectAltitude;
      lift *= 1 + config.groundEffectBoost * ge;
    }
    return Math.max(0, lift);
  }

  function updateSuspension(dt) {
    // Damped harmonic spring for tactile landing-gear compression & rebound
    const springForce = -config.gearSpringK * state.gearCompression - config.gearDamping * state.gearVel;
    state.gearVel += springForce * dt;
    state.gearCompression = THREE.MathUtils.clamp(state.gearCompression + state.gearVel * dt, -0.09, 0.02);
    if (Math.abs(state.gearCompression) < 0.0008 && Math.abs(state.gearVel) < 0.01) {
      state.gearCompression = 0;
      state.gearVel = 0;
    }
  }

  function applyAirborneAttitude(controls, dt, airAuthority) {
    const assist = THREE.MathUtils.clamp(config.flightAssist, 0, 1);

    // Decaying wing-rock wobble & mild control disturbance after grazing foliage or a post
    let controlScale = 1;
    let effAssist = assist;
    let wobbleRollVel = 0;
    let wobblePitchVel = 0;
    let wobbleYawRate = 0;
    const graze = state.graze;
    if (graze && graze.age < (graze.wobbleDuration ?? 0)) {
      const t = graze.age;
      const u = 1 - t / graze.wobbleDuration;
      const env = u * u;
      controlScale = 1 - (graze.controlDip ?? 0.25) * env;
      effAssist = assist * (1 - 0.65 * env);
      const sgn = graze.side || 1;
      const w = (graze.wobbleStrength ?? 0.55) * env;
      wobbleRollVel = sgn * (Math.sin(t * 17.0) * 1.45 + Math.sin(t * 29.0 + 0.7) * 0.45) * w;
      wobblePitchVel = (Math.sin(t * 12.5 + 1.1) * 0.55 + Math.cos(t * 23.0) * 0.2) * w;
      wobbleYawRate = sgn * Math.sin(t * 14.0 + 0.4) * 0.14 * w;
    }
    const effAuth = airAuthority * controlScale;

    // Track release timers so auto-leveling doesn't fight active turns or holds
    if (Math.abs(controls.pitch) > 0.02) {
      state.pitchReleaseTimer = 0;
    } else {
      state.pitchReleaseTimer += dt;
    }

    if (Math.abs(controls.roll) > 0.02) {
      state.rollReleaseTimer = 0;
    } else {
      state.rollReleaseTimer += dt;
    }

    // Weighty angular velocity targets for pitch
    let targetPitchVel = 0;
    if (Math.abs(controls.pitch) > 0.02) {
      targetPitchVel = controls.pitch * config.pitchRate * effAuth;
    } else if (effAssist > 0 && state.pitchReleaseTimer >= config.stabilizeDelay) {
      const bankDrop = -config.bankNoseDrop * (1 - Math.cos(state.roll));
      const stallDrop = state.airspeed < config.stallSpeed ? -0.18 : 0;
      const targetPitch = config.cruisePitch + bankDrop + stallDrop;
      targetPitchVel = (targetPitch - state.pitch) * config.pitchAutoLevelRate * effAssist;
    } else if (state.airspeed < config.stallSpeed) {
      // Natural stall nose-drop even before release delay expires
      targetPitchVel = -0.35;
    } else if (Math.abs(state.roll) > 0.2) {
      // Subtle nose-drop in steep banks makes sweeping turns feel weighty & earned
      targetPitchVel = -config.bankNoseDrop * (1 - Math.cos(state.roll)) * 1.4;
    }

    // Weighty angular velocity targets for roll
    let targetRollVel = 0;
    if (Math.abs(controls.roll) > 0.02) {
      targetRollVel = controls.roll * config.rollRate * effAuth;
    } else if (effAssist > 0 && state.rollReleaseTimer >= config.stabilizeDelay) {
      targetRollVel = -state.roll * config.rollAutoLevelRate * effAssist;
    }

    targetRollVel += wobbleRollVel;
    targetPitchVel += wobblePitchVel;

    const pInertia = 1 - Math.exp(-config.pitchInertia * dt);
    const rInertia = 1 - Math.exp(-config.rollInertia * dt);
    state.pitchVel += (targetPitchVel - state.pitchVel) * pInertia;
    state.rollVel += (targetRollVel - state.rollVel) * rInertia;

    state.pitch = THREE.MathUtils.clamp(state.pitch + state.pitchVel * dt, -config.maxPitch, config.maxPitch);
    state.roll = THREE.MathUtils.clamp(state.roll + state.rollVel * dt, -config.maxRoll, config.maxRoll);

    // Yaw (A/D) + coordinated banking turns (+roll left -> +heading left turn)
    const bankTurn = Math.sin(state.roll) * config.bankTurnRate;
    const rudderTurn = controls.yaw * config.yawRate;
    state.heading += (rudderTurn + bankTurn) * effAuth * dt + wobbleYawRate * dt;
  }

  function handleGroundContact() {
    state.position.y = landing.getRunwayHeight(state.position.x, state.position.z);
    state.altitude = 0;

    const hardImpact =
      state.verticalSpeed < -config.crashVerticalSpeed ||
      state.pitch < -config.crashMaxPitch ||
      (Math.abs(state.roll) > config.crashMaxRoll && state.airspeed > 5.0);

    if (hardImpact) {
      state.flightState = 'CRASHED';
      state.verticalSpeed = 0;
      state.pitchVel = 0;
      state.rollVel = 0;
      state.throttle = 0;
      state.targetThrottle = 0;
      state.gearVel = -1.6;
      return;
    }

    // Safe touchdown -> suspension "thud", rollout friction, ready for braking or repeat takeoff
    state.gearVel = THREE.MathUtils.clamp(state.verticalSpeed * 0.28, -1.6, 0);
    state.verticalSpeed = 0;
    state.pitchVel = 0;
    state.rollVel = 0;
    state.flightState = 'GROUND';
    state.rolloutTimer = 1.8;
  }

  function stepSimulation(controls, dt) {
    updateSuspension(dt);
    landing.updateBrakeInput(state, controls, dt);
    collisions?.tick(state, dt);

    if (state.collision) {
      collisions.stepWreck(state, dt);
      return;
    }

    // CRASHED state: cut motor and slide to a stop on the ground (R to reset)
    if (state.flightState === 'CRASHED') {
      state.throttle = 0;
      state.targetThrottle = 0;
      state.airspeed = Math.max(0, state.airspeed - config.crashSlideDecel * dt);
      state.groundSpeed = state.airspeed;
      state.verticalSpeed = 0;
      state.position.y = landing.getRunwayHeight(state.position.x, state.position.z);
      state.altitude = 0;
      const fwdX = -Math.sin(state.heading);
      const fwdZ = -Math.cos(state.heading);
      state.velocity.set(fwdX * state.airspeed, 0, fwdZ * state.airspeed);
      state.position.x += state.velocity.x * dt;
      state.position.z += state.velocity.z * dt;
      state.lift = 0;
      return;
    }

    if (state.rolloutTimer > 0) {
      state.rolloutTimer = Math.max(0, state.rolloutTimer - dt);
    }

    if (state.notificationTimer > 0) {
      state.notificationTimer = Math.max(0, state.notificationTimer - dt);
    }

    // Smooth throttle response
    state.targetThrottle = controls.throttle;
    const thrBlend = 1 - Math.exp(-config.throttleResponse * dt);
    state.throttle += (controls.throttle - state.throttle) * thrBlend;

    const isGroundRollState =
      state.flightState === 'GROUND' ||
      state.flightState === 'TOUCHDOWN' ||
      state.flightState === 'ROLLOUT' ||
      state.flightState === 'LANDED';

    // Ground contact factor smoothly blends out rolling friction & ground steering during liftoff
    const groundContact = isGroundRollState
      ? 1
      : Math.max(0, 1 - state.altitude / 0.5);

    // Ground steering uses Arrow Left/Right (roll input) so all turns use only arrow keys
    const groundSteerAuth = Math.min(1, state.airspeed / 3.5) * groundContact;
    const groundSteerInput = controls.roll || controls.yaw;
    if (groundSteerInput !== 0 && groundSteerAuth > 0.02) {
      state.heading += groundSteerInput * config.groundSteerRate * groundSteerAuth * dt;
    }

    // Dynamic ESC/propeller thrust curve (tapers with speed; 38% ≈ 15 m/s cruise, 100% ≈ 37 m/s top)
    const thrustCurve = Math.pow(state.throttle, config.throttlePower);
    const thrustFactor = THREE.MathUtils.clamp(
      1 - state.airspeed / config.propPitchSpeed,
      0.2,
      1.0
    );
    const thrust = thrustCurve * config.maxThrust * thrustFactor;

    // Parasitic + induced aerodynamic drag + Space airbrake
    const cl = computeCl(state.pitch, state.airspeed);
    const inducedCd = (cl * cl) / (Math.PI * config.aspectRatio * config.oswaldE);
    const totalCd = config.cd0 + inducedCd + controls.airbrake * config.airbrakeDragCoeff;
    const aeroDrag =
      0.5 * config.airDensity * state.airspeed * state.airspeed * config.wingArea * totalCd;

    const rolloutActive =
      state.flightState === 'TOUCHDOWN' || state.flightState === 'ROLLOUT' || state.rolloutTimer > 0;
    const frictionCoeff =
      config.groundRollingFriction + (rolloutActive ? config.landing.rolloutResistance : 0);
    const rollingDrag =
      state.airspeed > 0.02 ? frictionCoeff * state.weight * groundContact : 0;

    let fwdAccel = (thrust - aeroDrag - rollingDrag) / config.mass;

    // Real gravity energy exchange: climbing bleeds speed, diving builds speed
    if (!isGroundRollState) {
      fwdAccel -= config.gravity * Math.sin(state.pitch) * config.pitchEnergyFactor;
    }

    // Progressive wheel braking on ground (Space or S)
    if (state.brakeInput > 0.01 && state.airspeed > 0 && groundContact > 0.05) {
      fwdAccel -= state.brakeInput * config.landing.brakeMaxDecel * groundContact;
    }

    const maxSpeed = isGroundRollState ? config.maxGroundSpeed : config.maxFlightSpeed;
    let nextSpeed = state.airspeed + fwdAccel * dt;

    if (
      isGroundRollState &&
      nextSpeed < 0.05 &&
      state.throttle < 0.05 &&
      (state.brakeInput > 0.05 || state.airspeed < 0.12)
    ) {
      nextSpeed = 0;
    } else if (nextSpeed < 0) {
      nextSpeed = 0;
    } else if (nextSpeed > maxSpeed) {
      nextSpeed = maxSpeed;
    }
    state.airspeed = nextSpeed;
    state.groundSpeed = nextSpeed;

    const airAuthority = THREE.MathUtils.clamp(state.airspeed / config.takeoffSpeed, 0.28, 1.15);

    // State machine: GROUND -> TAKEOFF -> FLIGHT -> APPROACH -> FLARE -> TOUCHDOWN -> ROLLOUT -> LANDED (or CRASHED)
    if (state.flightState === 'GROUND') {
      const pBlend = 1 - Math.exp(-config.takeoffPitchRate * 1.6 * dt);
      state.pitch += (0 - state.pitch) * pBlend;
      state.roll += (0 - state.roll) * pBlend;
      state.pitchVel = 0;
      state.rollVel = 0;
      state.verticalSpeed = 0;
      state.position.y = landing.getRunwayHeight(state.position.x, state.position.z);
      state.altitude = 0;

      if (state.airspeed >= config.takeoffSpeed && state.throttle > 0.35) {
        state.rolloutTimer = 0;
        state.flightState = 'TAKEOFF';
      }
    } else if (
      state.flightState === 'TOUCHDOWN' ||
      state.flightState === 'ROLLOUT' ||
      state.flightState === 'LANDED'
    ) {
      const contact = landing.solveGearSuspension(state, dt);
      landing.stepGroundRollout(state, controls, contact, dt);
    } else if (state.flightState === 'TAKEOFF') {
      if (state.altitude > 0.8) {
        applyAirborneAttitude(controls, dt, airAuthority);
      } else {
        const speedFactor = THREE.MathUtils.clamp(
          (state.airspeed - (config.takeoffSpeed - 1.5)) / 5.5,
          0,
          1
        );
        const targetPitch = config.takeoffPitch * speedFactor;
        const pBlend = 1 - Math.exp(-config.takeoffPitchRate * dt);
        state.pitch += (targetPitch - state.pitch) * pBlend;
        state.roll += (0 - state.roll) * pBlend;
      }

      state.lift = computeLift(state.airspeed, state.pitch, state.altitude, true);
      const bankFactor = 0.35 + 0.65 * Math.cos(state.roll);
      const vertAccel =
        (state.lift * bankFactor - state.weight - config.verticalDamping * state.verticalSpeed) /
        config.mass;
      state.verticalSpeed = THREE.MathUtils.clamp(
        state.verticalSpeed + vertAccel * dt,
        -8.0,
        config.maxClimbRate
      );
      state.position.y += state.verticalSpeed * dt;

      const groundY = landing.getRunwayHeight(state.position.x, state.position.z);
      if (state.position.y <= groundY) {
        state.position.y = groundY;
        state.verticalSpeed = Math.max(0, state.verticalSpeed);
        if (state.airspeed < config.takeoffSpeed - config.takeoffHysteresis) {
          state.verticalSpeed = 0;
          state.flightState = 'GROUND';
        }
      }

      state.altitude = Math.max(0, state.position.y - groundY);
      if (state.altitude >= config.flightAltitudeThreshold) {
        state.flightState = 'FLIGHT';
      }
    } else {
      // FLIGHT, APPROACH, and FLARE share full aerodynamic simulation + gear contact checks
      applyAirborneAttitude(controls, dt, airAuthority);
      landing.applyApproachFlareAssist(state, controls, dt);

      state.lift = computeLift(state.airspeed, state.pitch, state.altitude, true);
      const bankFactor = 0.35 + 0.65 * Math.cos(state.roll);
      const liftVertAccel =
        (state.lift * bankFactor - state.weight - config.verticalDamping * state.verticalSpeed) /
        config.mass;

      const targetPathVy = Math.sin(state.pitch) * state.airspeed * 0.68;
      const liftVy = state.verticalSpeed + liftVertAccel * dt;
      const pathBlend = 1 - Math.exp(-2.6 * dt);
      const blendedVy = THREE.MathUtils.lerp(
        liftVy,
        targetPathVy + (liftVy - state.verticalSpeed) * 0.35,
        pathBlend * 0.42
      );
      state.verticalSpeed = THREE.MathUtils.clamp(blendedVy, -14.0, config.maxClimbRate * 1.25);

      // Soft ceiling cap when Racing Altitude is enabled (Infinity = unlimited exploring)
      if (Number.isFinite(config.maxAltitude)) {
        const ceilGroundY = landing.getRunwayHeight(state.position.x, state.position.z);
        const maxY = ceilGroundY + config.maxAltitude;
        const curAlt = state.position.y - ceilGroundY;
        if (curAlt > config.maxAltitude - 2.0 && state.verticalSpeed > 0) {
          const ceilFactor = THREE.MathUtils.clamp((config.maxAltitude - curAlt) / 2.0, 0, 1);
          state.verticalSpeed *= ceilFactor;
        }
        state.position.y = Math.min(maxY, state.position.y + state.verticalSpeed * dt);
        if (state.position.y >= maxY && state.verticalSpeed > 0) {
          state.verticalSpeed = 0;
        }
      } else {
        state.position.y += state.verticalSpeed * dt;
      }

      const contact = landing.solveGearSuspension(state, dt);
      if (contact.anyContact) {
        // Apply gear spring-damper reaction force & evaluate touchdown safety
        state.position.y = Math.max(state.position.y, contact.groundY);
        landing.onTouchdown(state, contact);
      } else {
        state.altitude = Math.max(0, state.position.y - contact.groundY);
        landing.updateAirborneLandingState(state, controls);
      }
    }

    state.lift = computeLift(
      state.airspeed,
      state.pitch,
      state.altitude,
      !isGroundRollState
    );

    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);
    state.velocity.set(fwdX * state.airspeed, state.verticalSpeed, fwdZ * state.airspeed);
    state.position.x += state.velocity.x * dt;
    state.position.z += state.velocity.z * dt;
  }

  function update(controls, frameDt) {
    if (state.paused) return state;

    const clampedDt = Math.min(frameDt, 0.1);
    accumulator += clampedDt;
    const fixedDt = config.fixedDt;
    let steps = 0;

    while (accumulator >= fixedDt && steps < config.maxSubSteps) {
      state.prevPosition.copy(state.position);
      state.prevHeading = state.heading;
      state.prevPitch = state.pitch;
      state.prevRoll = state.roll;
      state.prevGearCompression = state.gearCompression;
      stepSimulation(controls, fixedDt);
      collisions?.check(state, state.prevPosition);
      accumulator -= fixedDt;
      steps++;
    }
    state.interpAlpha = THREE.MathUtils.clamp(accumulator / fixedDt, 0, 1);

    return state;
  }

  return {
    state,
    config,
    reset,
    setPayload,
    setColliders,
    setRacingAltitude,
    setFullSpeed,
    setHarderCollisions,
    togglePause,
    update,
  };
}
