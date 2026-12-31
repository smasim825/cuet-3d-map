import * as THREE from 'three';
import { FLIGHT_CONFIG } from './flightConfig.js';
import { createControlInput } from './controlInput.js';
import { loadAircraftModel } from './aircraftModel.js';
import { createFlightPhysics } from './flightPhysics.js';
import { createFlightHud } from './flightHud.js';
import { createRaceMode } from './raceMode.js';
import { createSoundEngine } from './soundEngine.js';
import { groundHeight } from '../data/ground.js';

const SHAKE_TIME = 0.7; // seconds
const SHAKE_SIZE = 0.22; // metres at full speed
const CAMERA_MODES = ['CHASE', 'FPV', 'CINEMATIC'];

/**
 * Orchestrates the UAV model, unified control input, fixed-timestep physics,
 * Chase / FPV / Cinematic cameras (C toggle), and full Flight HUD.
 */
export function createUavController({ scene, camera, controls, fpp, config = FLIGHT_CONFIG }) {
  let active = false;
  let cameraMode = 'CHASE'; // 'CHASE' | 'FPV' | 'CINEMATIC'
  const baseFov = camera.fov || 50;
  let currentFov = baseFov;

  const model = loadAircraftModel({
    modelScale: config.modelScale,
    wheelOffsetY: config.wheelOffsetY,
  });
  scene.add(model.root);

  const physics = createFlightPhysics(config);
  const sound = createSoundEngine();
  const race = createRaceMode({ scene, spawn: config.spawn, sound });
  const hud = createFlightHud({
    initialRacingAltitude: config.racingAltitudeEnabled,
    initialFullSpeed: config.fullSpeedEnabled,
    initialHarderCollisions: config.harderCollisions,
    onToggleRacingAltitude: (enabled) => physics.setRacingAltitude(enabled),
    onToggleFullSpeed: (enabled) => physics.setFullSpeed(enabled),
    onToggleHarderCollisions: (enabled) => physics.setHarderCollisions(enabled),
    onStartRace: () => startRace(),
    onRestartRace: () => restartRace(),
    onStopRace: () => stopRace(),
  });

  const input = createControlInput({
    throttleRate: config.throttleRate,
    onReset: () => {
      const collided = physics.state.collision;
      sound.playUiClick('reset');
      physics.reset();
      input.resetThrottle();
      if (race.isActive()) race.resetRun();
      if (collided) {
        // straight back to the runway, without flying the camera across the campus
        shake.set(0, 0, 0);
        syncModelTransform();
        snapActiveCamera();
      }
    },
    onTogglePause: () => {
      sound.playUiClick('pause');
      physics.togglePause();
    },
    onToggleCamera: () => {
      sound.playUiClick('camera');
      const prevMode = cameraMode;
      const nextIdx = (CAMERA_MODES.indexOf(cameraMode) + 1) % CAMERA_MODES.length;
      cameraMode = CAMERA_MODES[nextIdx];
      if (prevMode === 'FPV' && cameraMode !== 'FPV') {
        // Step cleanly out of the nose mesh so we don't lerp through the fuselage
        camera.up.set(0, 1, 0);
        snapActiveCamera();
      }
    },
  });

  const camOffset = new THREE.Vector3();
  const desiredCamPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const smoothedLookTarget = new THREE.Vector3();
  const interpPos = new THREE.Vector3();
  const fpvLocalPos = new THREE.Vector3(0, 0.10, -0.36);
  const fpvWorldPos = new THREE.Vector3();
  const fpvVibEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  const fpvVibQuat = new THREE.Quaternion();
  const shake = new THREE.Vector3(); // camera offset of the current frame
  let smoothedHeading = config.spawn.heading;
  let smoothedPitch = 0;
  let smoothedRoll = 0;
  let camClock = 0;

  function updateDynamicFov(targetFov, dt, snap = false) {
    if (snap) {
      currentFov = targetFov;
    } else {
      const blend = 1 - Math.exp(-6.0 * Math.min(dt, 0.1));
      currentFov += (targetFov - currentFov) * blend;
    }
    if (Math.abs(camera.fov - currentFov) > 0.025) {
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
    }
  }

  function syncModelTransform() {
    const s = physics.state;
    const a = s.paused ? 1 : s.interpAlpha;
    interpPos.lerpVectors(s.prevPosition, s.position, a);
    const gearY = THREE.MathUtils.lerp(s.prevGearCompression, s.gearCompression, a);
    model.root.position.set(interpPos.x, interpPos.y + gearY, interpPos.z);
    model.root.rotation.order = 'YXZ';
    model.root.rotation.y = THREE.MathUtils.lerp(s.prevHeading, s.heading, a);
    model.root.rotation.x = THREE.MathUtils.lerp(s.prevPitch, s.pitch, a);
    model.root.rotation.z = THREE.MathUtils.lerp(s.prevRoll, s.roll, a);
    model.root.updateMatrixWorld();
  }

  function updateChaseCamera(dt) {
    const s = physics.state;
    const snap = dt >= 0.99;
    const clampedDt = Math.min(dt, 0.1);
    const rotFollow = 1 - Math.exp(-6.8 * clampedDt);
    const rollFollow = 1 - Math.exp(-5.5 * clampedDt);
    const posFollow = 1 - Math.exp(-8.5 * clampedDt);
    const lookFollow = 1 - Math.exp(-10.5 * clampedDt);

    if (snap) {
      smoothedHeading = model.root.rotation.y;
      smoothedPitch = model.root.rotation.x;
      smoothedRoll = model.root.rotation.z;
    } else {
      smoothedHeading += (model.root.rotation.y - smoothedHeading) * rotFollow;
      smoothedPitch += (model.root.rotation.x - smoothedPitch) * rotFollow;
      smoothedRoll += (model.root.rotation.z - smoothedRoll) * rollFollow;
    }

    const sinH = Math.sin(smoothedHeading);
    const cosH = Math.cos(smoothedHeading);
    const rightX = cosH;
    const rightZ = -sinH;

    // Speed-dependent FOV (50 deg at rest -> ~59 deg at 32 m/s) & smooth pullback
    const speedT = THREE.MathUtils.clamp(s.airspeed / 32, 0, 1);
    updateDynamicFov(baseFov + Math.pow(speedT, 1.15) * 9.0, clampedDt, snap);

    const dist = (3.9 + speedT * 1.35) * config.modelScale;
    const height = (1.68 - Math.sin(smoothedPitch) * 0.45 + speedT * 0.18) * config.modelScale;
    // Natural turn inertia: aircraft shifts subtly toward the inside of the turn
    const lateral = -Math.sin(smoothedRoll) * 0.42 * config.modelScale;

    camOffset.set(sinH * dist + rightX * lateral, height, cosH * dist + rightZ * lateral);
    desiredCamPos.copy(model.root.position).add(camOffset);
    desiredCamPos.y = Math.max(groundHeight(desiredCamPos.x, desiredCamPos.z) + 0.45, desiredCamPos.y);

    if (snap) {
      camera.position.copy(desiredCamPos);
    } else {
      camera.position.lerp(desiredCamPos, posFollow);
    }

    // Subtle horizon banking (~24% of aircraft roll) adds flight immersion without disorienting
    const bank = smoothedRoll * 0.24;
    const sinB = Math.sin(bank);
    const cosB = Math.cos(bank);
    camera.up.set(-rightX * sinB, cosB, -rightZ * sinB).normalize();

    // Smooth look-ahead frames both the UAV and upcoming campus landmarks / rings
    const ahead = 5.2 + speedT * 1.2;
    lookTarget.set(
      model.root.position.x - sinH * ahead,
      model.root.position.y + 0.42 + Math.sin(smoothedPitch) * 2.1,
      model.root.position.z - cosH * ahead
    );
    if (snap) {
      smoothedLookTarget.copy(lookTarget);
    } else {
      smoothedLookTarget.lerp(lookTarget, lookFollow);
    }
    camera.lookAt(smoothedLookTarget);
  }

  function updateFpvCamera(dt = 0.016, snap = false) {
    const s = physics.state;
    const clampedDt = Math.min(dt, 0.1);
    const speedT = THREE.MathUtils.clamp(s.airspeed / 32, 0, 1);
    updateDynamicFov(baseFov + 4.0 + Math.pow(speedT, 1.1) * 11.0, clampedDt, snap);

    fpvWorldPos.copy(fpvLocalPos).applyMatrix4(model.root.matrixWorld);
    camera.position.copy(fpvWorldPos);
    camera.quaternion.copy(model.root.quaternion);

    // Subtle airspeed-driven airframe micro-vibration (zero at rest or when paused)
    if (!s.paused && s.airspeed > 1.0) {
      const vib = Math.pow(speedT, 1.35) * 0.0026;
      const vp = (Math.sin(camClock * 43.0) + Math.sin(camClock * 67.0 + 1.3)) * 0.5 * vib;
      const vr = (Math.sin(camClock * 53.0 + 0.7) + Math.cos(camClock * 79.0)) * 0.5 * vib * 1.3;
      fpvVibEuler.set(vp, 0, vr);
      fpvVibQuat.setFromEuler(fpvVibEuler);
      camera.quaternion.multiply(fpvVibQuat);
    }
  }

  function updateCinematicCamera(dt) {
    const s = physics.state;
    const snap = dt >= 0.99;
    const clampedDt = Math.min(dt, 0.1);
    const rotFollow = 1 - Math.exp(-2.8 * clampedDt);
    const posFollow = 1 - Math.exp(-3.4 * clampedDt);
    const lookFollow = 1 - Math.exp(-5.4 * clampedDt);

    if (snap) {
      smoothedHeading = model.root.rotation.y;
      smoothedPitch = model.root.rotation.x;
      smoothedRoll = model.root.rotation.z;
    } else {
      smoothedHeading += (model.root.rotation.y - smoothedHeading) * rotFollow;
      smoothedPitch += (model.root.rotation.x - smoothedPitch) * rotFollow;
      smoothedRoll += (model.root.rotation.z - smoothedRoll) * rotFollow;
    }

    const speedT = THREE.MathUtils.clamp(s.airspeed / 32, 0, 1);
    // Slightly tighter medium-telephoto FOV frames campus architecture & distant hills dramatically
    updateDynamicFov(baseFov - 3.0 + speedT * 6.5, clampedDt, snap);

    // Gentle sweeping orbit behind-and-beside the aircraft
    const sweep = Math.sin(camClock * 0.22) * 0.48;
    const viewAngle = smoothedHeading + sweep;
    const sinA = Math.sin(viewAngle);
    const cosA = Math.cos(viewAngle);
    const dist = (7.8 + speedT * 2.4) * config.modelScale;
    const height = (3.1 + Math.sin(camClock * 0.17 + 1.1) * 0.55 + speedT * 0.6) * config.modelScale;

    desiredCamPos.set(
      model.root.position.x + sinA * dist,
      model.root.position.y + height,
      model.root.position.z + cosA * dist
    );
    desiredCamPos.y = Math.max(groundHeight(desiredCamPos.x, desiredCamPos.z) + 0.85, desiredCamPos.y);

    if (snap) {
      camera.position.copy(desiredCamPos);
    } else {
      camera.position.lerp(desiredCamPos, posFollow);
    }

    const bank = smoothedRoll * 0.12;
    const rightX = Math.cos(viewAngle);
    const rightZ = -Math.sin(viewAngle);
    camera.up.set(-rightX * Math.sin(bank), Math.cos(bank), -rightZ * Math.sin(bank)).normalize();

    const sinH = Math.sin(smoothedHeading);
    const cosH = Math.cos(smoothedHeading);
    const ahead = 2.6 + speedT * 1.6;
    lookTarget.set(
      model.root.position.x - sinH * ahead,
      model.root.position.y + 0.35 + Math.sin(smoothedPitch) * 1.2,
      model.root.position.z - cosH * ahead
    );
    if (snap) {
      smoothedLookTarget.copy(lookTarget);
    } else {
      smoothedLookTarget.lerp(lookTarget, lookFollow);
    }
    camera.lookAt(smoothedLookTarget);
  }

  function snapActiveCamera() {
    if (cameraMode === 'FPV') updateFpvCamera(1.0, true);
    else if (cameraMode === 'CINEMATIC') updateCinematicCamera(1.0);
    else updateChaseCamera(1.0);
  }

  /** Short, fading jolt after a crash impact or minor/moderate graze. */
  function shakeCamera() {
    const { collision, graze, paused } = physics.state;
    shake.set(0, 0, 0);
    if (paused) return;

    let size = 0;
    let t = 0;
    if (collision) {
      const left = 1 - collision.age / SHAKE_TIME;
      if (left <= 0) return;
      size = SHAKE_SIZE * Math.min(1, collision.speed / 18) * left * left;
      t = collision.age;
    } else if (graze) {
      const left = 1 - graze.age / graze.duration;
      if (left <= 0) return;
      const mult = graze.severity === 'MODERATE' ? 0.72 : 0.28;
      size = SHAKE_SIZE * mult * Math.min(1, graze.speed / 18) * left * left;
      t = graze.age;
    } else {
      return;
    }
    shake.set(Math.sin(t * 71) + Math.sin(t * 113 + 1), Math.sin(t * 89 + 2) + Math.sin(t * 131), Math.sin(t * 97 + 4)).multiplyScalar(size / 2);
    camera.position.add(shake);
  }

  function applyDefaultLimitations() {
    physics.resetLimitations();
    hud.setLimitations({
      racingAltitude: true,
      fullSpeed: false,
      harderCollisions: false,
    });
  }

  function setActive(next) {
    const target = Boolean(next);
    if (active === target) return;
    active = target;

    if (active) {
      if (fpp && fpp.isActive()) fpp.setActive(false);
      applyDefaultLimitations();
      controls.enabled = false;
      input.setEnabled(true);
      hud.setVisible(true);
      syncModelTransform();
      snapActiveCamera();
      hud.update(physics.state, config, cameraMode, race.getState());
    } else {
      race.stop();
      input.setEnabled(false);
      hud.setVisible(false);
      camera.up.set(0, 1, 0);
      if (Math.abs(camera.fov - baseFov) > 0.01) {
        camera.fov = baseFov;
        camera.updateProjectionMatrix();
      }
      currentFov = baseFov;
      controls.target.copy(physics.state.position).add(new THREE.Vector3(0, 0.4, 0));
      controls.enabled = true;
    }
  }

  function startRace() {
    applyDefaultLimitations();
    physics.reset();
    input.resetThrottle();
    shake.set(0, 0, 0);
    race.start();
    if (!active) {
      setActive(true);
    } else {
      syncModelTransform();
      snapActiveCamera();
      hud.update(physics.state, config, cameraMode, race.getState());
    }
  }

  function restartRace() {
    physics.reset();
    input.resetThrottle();
    shake.set(0, 0, 0);
    race.resetRun();
    syncModelTransform();
    snapActiveCamera();
    hud.update(physics.state, config, cameraMode, race.getState());
  }

  function stopRace() {
    race.stop();
    applyDefaultLimitations();
    hud.update(physics.state, config, cameraMode, race.getState());
  }

  function toggleRace() {
    if (race.isActive()) stopRace();
    else startRace();
  }

  function toggle() {
    setActive(!active);
  }

  function update(dt) {
    if (active) {
      const c = input.sample(dt);
      physics.update(c, dt);
      race.update(physics.state, c, dt);
      if (physics.state.flightState === 'CRASHED') {
        input.resetThrottle();
      }
      if (!physics.state.paused) {
        camClock += Math.min(dt, 0.1);
        model.updatePropeller(physics.state.throttle, dt);
      }
      syncModelTransform();
      camera.position.sub(shake); // the follow camera eases on from its own path
      if (cameraMode === 'FPV') {
        updateFpvCamera(dt, false);
      } else if (cameraMode === 'CINEMATIC') {
        updateCinematicCamera(dt);
      } else {
        updateChaseCamera(dt);
      }
      shakeCamera();
      sound.update({
        active: true,
        paused: physics.state.paused,
        state: physics.state,
        controls: c,
        config,
        colliders: physics.getColliders(),
        cameraMode,
        dt,
      });
      hud.update(physics.state, config, cameraMode, race.getState());
    } else {
      sound.update({ active: false, paused: false, state: null, controls: null, config, cameraMode, dt });
      syncModelTransform();
    }
  }

  syncModelTransform();

  return {
    model,
    physics,
    input,
    hud,
    race,
    sound,
    isActive: () => active,
    isRaceActive: () => race.isActive(),
    getCameraMode: () => cameraMode,
    setActive,
    startRace,
    restartRace,
    stopRace,
    toggleRace,
    toggle,
    update,
    getShadowTarget: () => physics.state.position,
  };
}
