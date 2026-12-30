import * as THREE from 'three';
import { FLIGHT_CONFIG } from './flightConfig.js';
import { createControlInput } from './controlInput.js';
import { loadAircraftModel } from './aircraftModel.js';
import { createFlightPhysics } from './flightPhysics.js';
import { createFlightHud } from './flightHud.js';
import { createRaceMode } from './raceMode.js';
import { groundHeight } from '../data/ground.js';

const SHAKE_TIME = 0.7; // seconds
const SHAKE_SIZE = 0.22; // metres at full speed

/**
 * Orchestrates the UAV model, unified control input, fixed-timestep physics,
 * Chase / FPV nose cameras (C toggle), and full Flight HUD.
 */
export function createUavController({ scene, camera, controls, fpp, config = FLIGHT_CONFIG }) {
  let active = false;
  let cameraMode = 'CHASE'; // 'CHASE' | 'FPV'

  const model = loadAircraftModel({
    modelScale: config.modelScale,
    wheelOffsetY: config.wheelOffsetY,
  });
  scene.add(model.root);

  const physics = createFlightPhysics(config);
  const race = createRaceMode({ scene, spawn: config.spawn });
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
      physics.reset();
      input.resetThrottle();
      if (race.isActive()) race.resetRun();
      if (collided) {
        // straight back to the runway, without flying the camera across the campus
        shake.set(0, 0, 0);
        syncModelTransform();
        if (cameraMode === 'CHASE') updateChaseCamera(1.0);
      }
    },
    onTogglePause: () => {
      physics.togglePause();
    },
    onToggleCamera: () => {
      cameraMode = cameraMode === 'CHASE' ? 'FPV' : 'CHASE';
      if (cameraMode === 'CHASE') {
        camera.up.set(0, 1, 0);
        updateChaseCamera(1.0);
      }
    },
  });

  const camOffset = new THREE.Vector3();
  const desiredCamPos = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const smoothedLookTarget = new THREE.Vector3();
  const interpPos = new THREE.Vector3();
  const fpvLocalPos = new THREE.Vector3(0, 0.09, -0.34);
  const fpvWorldPos = new THREE.Vector3();
  const shake = new THREE.Vector3(); // camera offset of the current frame
  let smoothedHeading = config.spawn.heading;
  let smoothedPitch = 0;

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
    const rotFollow = 1 - Math.exp(-8.0 * clampedDt);
    const posFollow = 1 - Math.exp(-9.0 * clampedDt);
    const lookFollow = 1 - Math.exp(-10.0 * clampedDt);

    if (snap) {
      smoothedHeading = model.root.rotation.y;
      smoothedPitch = model.root.rotation.x;
    } else {
      smoothedHeading += (model.root.rotation.y - smoothedHeading) * rotFollow;
      smoothedPitch += (model.root.rotation.x - smoothedPitch) * rotFollow;
    }

    const sinH = Math.sin(smoothedHeading);
    const cosH = Math.cos(smoothedHeading);
    // Subtle speed-based pullback (4.0 m on ground -> ~5.2 m at high speed)
    const speedT = THREE.MathUtils.clamp(s.airspeed / 24, 0, 1);
    // In proportion to the model, so the aircraft fills the same part of the picture
    const dist = (4.0 + speedT * 1.2) * config.modelScale;
    const height = (1.75 - Math.sin(smoothedPitch) * 0.45 + speedT * 0.15) * config.modelScale;

    camOffset.set(sinH * dist, height, cosH * dist);
    desiredCamPos.copy(model.root.position).add(camOffset);
    desiredCamPos.y = Math.max(groundHeight(desiredCamPos.x, desiredCamPos.z) + 0.45, desiredCamPos.y);

    if (snap) {
      camera.position.copy(desiredCamPos);
    } else {
      camera.position.lerp(desiredCamPos, posFollow);
    }
    camera.up.set(0, 1, 0);

    // Smooth look-ahead prevents jitter during climbs, dives, and turns
    const ahead = 4.8;
    lookTarget.set(
      model.root.position.x - sinH * ahead,
      model.root.position.y + 0.45 + Math.sin(smoothedPitch) * 2.0,
      model.root.position.z - cosH * ahead
    );
    if (snap) {
      smoothedLookTarget.copy(lookTarget);
    } else {
      smoothedLookTarget.lerp(lookTarget, lookFollow);
    }
    camera.lookAt(smoothedLookTarget);
  }

  function updateFpvCamera() {
    fpvWorldPos.copy(fpvLocalPos).applyMatrix4(model.root.matrixWorld);
    camera.position.copy(fpvWorldPos);
    camera.quaternion.copy(model.root.quaternion);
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

  function setActive(next) {
    const target = Boolean(next);
    if (active === target) return;
    active = target;

    if (active) {
      if (fpp && fpp.isActive()) fpp.setActive(false);
      controls.enabled = false;
      input.setEnabled(true);
      hud.setVisible(true);
      syncModelTransform();
      if (cameraMode === 'FPV') {
        updateFpvCamera();
      } else {
        updateChaseCamera(1.0);
      }
      hud.update(physics.state, config, cameraMode, race.getState());
    } else {
      race.stop();
      input.setEnabled(false);
      hud.setVisible(false);
      camera.up.set(0, 1, 0);
      controls.target.copy(physics.state.position).add(new THREE.Vector3(0, 0.4, 0));
      controls.enabled = true;
    }
  }

  function startRace() {
    physics.reset();
    input.resetThrottle();
    shake.set(0, 0, 0);
    race.start();
    if (!active) {
      setActive(true);
    } else {
      syncModelTransform();
      if (cameraMode === 'FPV') updateFpvCamera();
      else updateChaseCamera(1.0);
      hud.update(physics.state, config, cameraMode, race.getState());
    }
  }

  function restartRace() {
    physics.reset();
    input.resetThrottle();
    shake.set(0, 0, 0);
    race.resetRun();
    syncModelTransform();
    if (cameraMode === 'FPV') updateFpvCamera();
    else updateChaseCamera(1.0);
    hud.update(physics.state, config, cameraMode, race.getState());
  }

  function stopRace() {
    race.stop();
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
        model.updatePropeller(physics.state.throttle, dt);
      }
      syncModelTransform();
      camera.position.sub(shake); // the chase camera eases on from its own path
      if (cameraMode === 'FPV') {
        updateFpvCamera();
      } else {
        updateChaseCamera(dt);
      }
      shakeCamera();
      hud.update(physics.state, config, cameraMode, race.getState());
    } else {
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
