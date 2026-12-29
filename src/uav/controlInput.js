// Unified RC-transmitter-ready control input interface.
// Decouples keyboard events from flight physics so a physical RC receiver or
// Gamepad API can feed the exact same control object in the future.

const HELD_CODES = new Set([
  'KeyW',
  'KeyS',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

export function createControlInput({
  throttleRate = 0.65,
  onReset = () => {},
  onToggleCamera = () => {},
  onTogglePause = () => {},
} = {}) {
  let enabled = false;
  let externalProvider = null;
  const keys = new Set();

  // Unified control state consumed by flightPhysics
  const controls = {
    throttle: 0, // [0, 1]
    pitch: 0, // [-1, 1] (+1 pitch up)
    roll: 0, // [-1, 1] (+1 roll left)
    yaw: 0, // [-1, 1] (+1 yaw left)
    airbrake: 0, // [0, 1]
    brake: false, // ground wheel brake (S)
  };

  function isTypingTarget(target) {
    if (!target) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
  }

  function clearKeys() {
    keys.clear();
    controls.pitch = 0;
    controls.roll = 0;
    controls.yaw = 0;
    controls.airbrake = 0;
    controls.brake = false;
  }

  function onKeyDown(e) {
    if (!enabled || isTypingTarget(e.target)) return;

    if (HELD_CODES.has(e.code)) {
      if (e.code.startsWith('Arrow') || e.code === 'Space') {
        e.preventDefault();
      }
      keys.add(e.code);
      return;
    }

    if (e.repeat) return;
    if (e.code === 'KeyR') {
      e.preventDefault();
      onReset();
    } else if (e.code === 'KeyC') {
      e.preventDefault();
      onToggleCamera();
    } else if (e.code === 'KeyP') {
      e.preventDefault();
      onTogglePause();
    }
  }

  function onKeyUp(e) {
    if (HELD_CODES.has(e.code)) {
      keys.delete(e.code);
    }
  }

  function onBlur() {
    clearKeys();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  function setEnabled(next) {
    enabled = Boolean(next);
    if (!enabled) clearKeys();
  }

  function setExternalProvider(provider) {
    externalProvider = typeof provider === 'function' ? provider : null;
  }

  function resetThrottle() {
    controls.throttle = 0;
    controls.brake = false;
    controls.airbrake = 0;
  }

  function sample(dt) {
    if (externalProvider) {
      const ext = externalProvider(dt);
      if (ext) {
        controls.throttle = Math.max(0, Math.min(1, ext.throttle ?? controls.throttle));
        controls.pitch = Math.max(-1, Math.min(1, ext.pitch ?? 0));
        controls.roll = Math.max(-1, Math.min(1, ext.roll ?? 0));
        controls.yaw = Math.max(-1, Math.min(1, ext.yaw ?? 0));
        controls.airbrake = Math.max(0, Math.min(1, ext.airbrake ?? 0));
        controls.brake = Boolean(ext.brake);
        return controls;
      }
    }

    if (!enabled) return controls;

    const throttleUp = keys.has('KeyW') ? 1 : 0;
    const throttleDown = keys.has('KeyS') ? 1 : 0;
    if (throttleUp !== throttleDown) {
      controls.throttle = Math.max(
        0,
        Math.min(1, controls.throttle + (throttleUp - throttleDown) * throttleRate * dt)
      );
    }

    controls.brake = keys.has('KeyS');
    controls.airbrake = keys.has('Space') ? 1 : 0;
    // Yaw via A/D removed; turns use Arrow Left/Right (yaw field kept for future RC input)
    controls.yaw = 0;
    controls.pitch = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0);
    controls.roll = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);

    return controls;
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
  }

  return {
    controls,
    isEnabled: () => enabled,
    setEnabled,
    setExternalProvider,
    resetThrottle,
    sample,
    dispose,
  };
}
