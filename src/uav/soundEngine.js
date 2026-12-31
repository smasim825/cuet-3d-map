/**
 * Zero-dependency Web Audio synthesizer for the fixed-wing UAV simulator.
 * Covers continuous propulsion/airflow/ground/ambience loops plus one-shot
 * touchdown, grazing, crash, stall warning, ceiling nudge, race, and UI sounds.
 * Safe in headless Node environments (no-ops when window/AudioContext is absent).
 */
export function createSoundEngine() {
  const isBrowser = typeof window !== 'undefined';
  const AC = isBrowser ? (window.AudioContext || window.webkitAudioContext) : null;

  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let whiteBuf = null;
  let pinkBuf = null;
  let initialized = false;
  let muted = false;
  let volume = 0.72;
  let timeOfDay = 'sunset'; // 'sunset' | 'day'

  // Continuous loop nodes
  let motorOsc = null;
  let motorSub = null;
  let escOsc = null;
  let motorFilter = null;
  let motorGain = null;
  let motorPanner = null;
  let chopOsc = null;
  let chopDepth = null;
  let escGain = null;

  let windFilter = null;
  let windGain = null;

  let brakeAirFilter = null;
  let brakeAirGain = null;

  let rollFilter = null;
  let rollGain = null;

  let tyreGain = null;
  let ambientGain = null;
  let ambientFilter = null;

  // Edge tracking & timers
  let wasAirborne = false;
  let prevFlightState = 'GROUND';
  let prevGrazeRef = null;
  let prevHeading = null;
  let stallBeepTimer = 0;
  let ceilingTickTimer = 0;
  let ambientChirpTimer = 2.5;
  let probeTimer = 0;
  const passCooldown = { left: 0, right: 0, below: 0 };
  const tmpNormal = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }, normalize() { const l = Math.hypot(this.x, this.y, this.z) || 1; this.x /= l; this.y /= l; this.z /= l; return this; } };

  const GROUND_STATES = new Set(['GROUND', 'TOUCHDOWN', 'ROLLOUT', 'LANDED']);

  function createNoiseBuffers(audioCtx) {
    const len = audioCtx.sampleRate * 2;
    const w = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const wd = w.getChannelData(0);
    for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;

    // Paul Kellet pink noise filter
    const p = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const pd = p.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const x = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + x * 0.0555179;
      b1 = 0.99332 * b1 + x * 0.0750759;
      b2 = 0.96900 * b2 + x * 0.1538520;
      b3 = 0.86650 * b3 + x * 0.3104856;
      b4 = 0.55000 * b4 + x * 0.5329522;
      b5 = -0.7616 * b5 - x * 0.0168980;
      pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11;
      b6 = x * 0.115926;
    }
    return { w, p };
  }

  function makeLoopSource(buf) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.start();
    return src;
  }

  function ensureInit() {
    if (!AC) return false;
    if (initialized) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      ctx = new AC();
      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 6;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.12;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : volume;
      masterGain.connect(compressor);
      compressor.connect(ctx.destination);

      const bufs = createNoiseBuffers(ctx);
      whiteBuf = bufs.w;
      pinkBuf = bufs.p;

      // 1. Brushless motor + 10-inch propeller hum
      motorOsc = ctx.createOscillator();
      motorOsc.type = 'sawtooth';
      motorOsc.frequency.value = 88;

      motorSub = ctx.createOscillator();
      motorSub.type = 'triangle';
      motorSub.frequency.value = 44;

      escOsc = ctx.createOscillator();
      escOsc.type = 'sine';
      escOsc.frequency.value = 280;

      motorFilter = ctx.createBiquadFilter();
      motorFilter.type = 'lowpass';
      motorFilter.frequency.value = 260;
      motorFilter.Q.value = 1.4;

      motorGain = ctx.createGain();
      motorGain.gain.value = 0;

      escGain = ctx.createGain();
      escGain.gain.value = 0;

      const motorSubGain = ctx.createGain();
      motorSubGain.gain.value = 0.65;

      // Subtle blade-chop tremolo driven by turning / banking / angular load
      chopOsc = ctx.createOscillator();
      chopOsc.type = 'sine';
      chopOsc.frequency.value = 22;
      chopDepth = ctx.createGain();
      chopDepth.gain.value = 0;
      chopOsc.connect(chopDepth).connect(motorGain.gain);
      chopOsc.start();

      // Stereo panner shifts motor slightly left/right during banked turns
      motorPanner = typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;

      motorOsc.connect(motorFilter);
      motorSub.connect(motorSubGain).connect(motorFilter);
      if (motorPanner) {
        motorFilter.connect(motorGain).connect(motorPanner);
        escOsc.connect(escGain).connect(motorPanner);
        motorPanner.connect(masterGain);
      } else {
        motorFilter.connect(motorGain).connect(masterGain);
        escOsc.connect(escGain).connect(masterGain);
      }

      motorOsc.start();
      motorSub.start();
      escOsc.start();

      // 2. Airflow / wind rush + bank G-load whoosh
      windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 320;
      windFilter.Q.value = 0.7;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      makeLoopSource(pinkBuf).connect(windFilter).connect(windGain).connect(masterGain);

      // 3. Airbrake (Space) drag whoosh
      brakeAirFilter = ctx.createBiquadFilter();
      brakeAirFilter.type = 'bandpass';
      brakeAirFilter.frequency.value = 380;
      brakeAirFilter.Q.value = 1.05;
      brakeAirGain = ctx.createGain();
      brakeAirGain.gain.value = 0;
      makeLoopSource(pinkBuf).connect(brakeAirFilter).connect(brakeAirGain).connect(masterGain);

      // 4. Ground wheel roll rumble + tyre brake scrub
      rollFilter = ctx.createBiquadFilter();
      rollFilter.type = 'lowpass';
      rollFilter.frequency.value = 160;
      rollGain = ctx.createGain();
      rollGain.gain.value = 0;
      makeLoopSource(pinkBuf).connect(rollFilter).connect(rollGain).connect(masterGain);

      const tyreFilter = ctx.createBiquadFilter();
      tyreFilter.type = 'bandpass';
      tyreFilter.frequency.value = 1150;
      tyreFilter.Q.value = 2.4;
      tyreGain = ctx.createGain();
      tyreGain.gain.value = 0;
      makeLoopSource(whiteBuf).connect(tyreFilter).connect(tyreGain).connect(masterGain);

      // 5. Outdoor campus breeze ambience
      ambientFilter = ctx.createBiquadFilter();
      ambientFilter.type = 'bandpass';
      ambientFilter.frequency.value = 480;
      ambientFilter.Q.value = 0.6;
      ambientGain = ctx.createGain();
      ambientGain.gain.value = 0;
      makeLoopSource(pinkBuf).connect(ambientFilter).connect(ambientGain).connect(masterGain);

      initialized = true;
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    ensureInit();
  }
  if (isBrowser) {
    window.addEventListener('pointerdown', unlock, { passive: true, once: false });
    window.addEventListener('keydown', unlock, { passive: true, once: false });
  }

  function canPlay() {
    return initialized && ctx && ctx.state === 'running' && !muted;
  }

  function smooth(param, target, tc = 0.06) {
    param.setTargetAtTime(target, ctx.currentTime, tc);
  }

  // ---- One-shot sound helpers ----
  function playNoiseBurst({ buf = whiteBuf, filterType = 'bandpass', freq = 1000, freqEnd = null, q = 1.0, duration = 0.2, gainPeak = 0.12 }) {
    if (!canPlay() || !buf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + Math.min(0.012, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter).connect(gain).connect(masterGain);
    src.start(now, Math.random() * 0.8);
    src.stop(now + duration + 0.02);
  }

  function playTone({ type = 'triangle', freq = 660, freqEnd = null, duration = 0.12, gainPeak = 0.08, delay = 0 }) {
    if (!canPlay()) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // ---- Specific SFX ----
  function playTouchdown(vsMag = 1.0) {
    const k = Math.max(0.25, Math.min(1.0, vsMag / 3.2));
    playTone({ type: 'sine', freq: 115 - k * 25, freqEnd: 38, duration: 0.18 + k * 0.08, gainPeak: 0.18 * k });
    playNoiseBurst({ buf: pinkBuf, filterType: 'lowpass', freq: 420 + k * 300, duration: 0.16, gainPeak: 0.14 * k });
  }

  function playLeafGraze() {
    // Crisp foliage rustle + light twig whip
    playNoiseBurst({ buf: whiteBuf, filterType: 'bandpass', freq: 2400, freqEnd: 1150, q: 1.2, duration: 0.24, gainPeak: 0.11 });
    playNoiseBurst({ buf: pinkBuf, filterType: 'bandpass', freq: 950, freqEnd: 480, q: 1.8, duration: 0.18, gainPeak: 0.09 });
  }

  function playWoodGraze() {
    // Branch snap + woody thump
    playTone({ type: 'triangle', freq: 150, freqEnd: 52, duration: 0.16, gainPeak: 0.22 });
    playNoiseBurst({ buf: whiteBuf, filterType: 'bandpass', freq: 1300, freqEnd: 420, q: 1.6, duration: 0.14, gainPeak: 0.16 });
  }

  function playPoleClang() {
    // Inharmonic metallic clang / ping
    playTone({ type: 'triangle', freq: 520, freqEnd: 495, duration: 0.42, gainPeak: 0.14 });
    playTone({ type: 'sine', freq: 835, freqEnd: 810, duration: 0.34, gainPeak: 0.09 });
    playTone({ type: 'sine', freq: 1310, freqEnd: 1270, duration: 0.24, gainPeak: 0.06 });
    playNoiseBurst({ buf: whiteBuf, filterType: 'highpass', freq: 1800, duration: 0.06, gainPeak: 0.12 });
  }

  function playCrash(speed = 18) {
    const k = Math.max(0.4, Math.min(1.0, speed / 20));
    playTone({ type: 'sawtooth', freq: 95, freqEnd: 28, duration: 0.42, gainPeak: 0.26 * k });
    playNoiseBurst({ buf: whiteBuf, filterType: 'lowpass', freq: 2400, freqEnd: 260, duration: 0.48, gainPeak: 0.32 * k });
    // Secondary debris rattle
    playNoiseBurst({ buf: pinkBuf, filterType: 'bandpass', freq: 900, freqEnd: 240, duration: 0.65, gainPeak: 0.14 * k });
  }

  function playStallBeep() {
    playTone({ type: 'triangle', freq: 680, duration: 0.07, gainPeak: 0.045, delay: 0 });
    playTone({ type: 'triangle', freq: 680, duration: 0.07, gainPeak: 0.045, delay: 0.11 });
  }

  function playCeilingTick() {
    playTone({ type: 'sine', freq: 420, freqEnd: 370, duration: 0.06, gainPeak: 0.03 });
  }

  /** Stereo Doppler fly-by whoosh when skimming past trees, poles, or buildings. */
  function playPassBy({ side = 0, proximity = 0.7, speed = 18, kind = 'prism' } = {}) {
    if (!canPlay() || !pinkBuf || !whiteBuf) return;
    const now = ctx.currentTime;
    const isNarrow = kind === 'cylinder';
    const isLeaves = kind === 'ellipsoid';
    const spdT = Math.min(1, Math.max(0, (speed - 6) / 28));
    const duration = isNarrow ? 0.22 + (1 - spdT) * 0.1 : 0.3 + (1 - spdT) * 0.14;
    const peakTime = duration * 0.36;

    const src = ctx.createBufferSource();
    src.buffer = isNarrow ? whiteBuf : pinkBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const fStart = isNarrow ? 1280 + speed * 42 : isLeaves ? 980 + speed * 30 : 820 + speed * 28;
    const fEnd = isNarrow ? 260 + speed * 8 : isLeaves ? 220 + speed * 6 : 165 + speed * 6;
    filter.frequency.setValueAtTime(fStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(70, fEnd), now + duration);
    filter.Q.value = isNarrow ? 1.8 : isLeaves ? 1.15 : 0.9;

    const gain = ctx.createGain();
    const peakGain = (0.045 + 0.11 * spdT) * proximity * (isNarrow ? 0.85 : isLeaves ? 0.72 : 1.0);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), now + peakTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    let tail = gain;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, side * 0.82)), now);
      gain.connect(panner);
      tail = panner;
    }
    src.connect(filter).connect(gain);
    tail.connect(masterGain);
    src.start(now, Math.random() * 0.9);
    src.stop(now + duration + 0.03);
  }

  function probeNearbyObstacles(state, colliders, speed, dt) {
    if (passCooldown.left > 0) passCooldown.left = Math.max(0, passCooldown.left - dt);
    if (passCooldown.right > 0) passCooldown.right = Math.max(0, passCooldown.right - dt);
    if (passCooldown.below > 0) passCooldown.below = Math.max(0, passCooldown.below - dt);
    if (!colliders?.hit || speed < 7.5) return;

    probeTimer -= dt;
    if (probeTimer > 0) return;
    probeTimer = 0.05; // 20 Hz lightweight spatial-hash check

    const p = state.position;
    const h = state.heading || 0;
    const rightX = Math.cos(h);
    const rightZ = -Math.sin(h);
    const yMid = p.y + 0.25;

    // Left / right close (2.2 m) and mid (4.4 m) probes
    for (const [channel, sign] of [['left', -1], ['right', 1]]) {
      if (passCooldown[channel] > 0) continue;
      for (const [dist, prox] of [[2.2, 1.0], [4.4, 0.58]]) {
        const hit = colliders.hit(p.x + rightX * sign * dist, yMid, p.z + rightZ * sign * dist, tmpNormal);
        if (hit) {
          playPassBy({ side: sign, proximity: prox, speed, kind: hit.kind || 'prism' });
          passCooldown[channel] = 0.36;
          break;
        }
      }
    }

    // Skimming directly over a roof, wall, or treetop
    if (passCooldown.below === 0) {
      const hitBelow = colliders.hit(p.x, p.y - 2.1, p.z, tmpNormal);
      if (hitBelow) {
        playPassBy({ side: 0, proximity: 0.72, speed, kind: hitBelow.kind || 'ellipsoid' });
        passCooldown.below = 0.42;
      }
    }
  }

  function playRaceGo() {
    playTone({ type: 'triangle', freq: 523.25, duration: 0.1, gainPeak: 0.09, delay: 0 });
    playTone({ type: 'triangle', freq: 783.99, duration: 0.16, gainPeak: 0.11, delay: 0.08 });
  }

  function playRaceRing(ringNum, totalRings = 15) {
    const step = Math.min(1, ringNum / Math.max(1, totalRings));
    const baseFreq = 580 + step * 360;
    playNoiseBurst({ buf: pinkBuf, filterType: 'bandpass', freq: 500, freqEnd: 1700, q: 1.5, duration: 0.16, gainPeak: 0.07 });
    playTone({ type: 'triangle', freq: baseFreq, duration: 0.11, gainPeak: 0.09 });
    playTone({ type: 'sine', freq: baseFreq * 1.25, duration: 0.14, gainPeak: 0.06, delay: 0.05 });
  }

  function playRaceFinish(isNewBest = false) {
    const notes = isNewBest ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
    notes.forEach((f, idx) => {
      playTone({ type: 'triangle', freq: f, duration: 0.24 + (idx === notes.length - 1 ? 0.28 : 0), gainPeak: 0.1, delay: idx * 0.09 });
    });
  }

  function playUiClick(kind = 'camera') {
    if (!ensureInit()) return;
    if (kind === 'camera') {
      playTone({ type: 'sine', freq: 980, freqEnd: 520, duration: 0.04, gainPeak: 0.05 });
    } else if (kind === 'reset') {
      playTone({ type: 'triangle', freq: 440, freqEnd: 620, duration: 0.07, gainPeak: 0.05 });
    } else {
      playTone({ type: 'sine', freq: 620, freqEnd: 480, duration: 0.05, gainPeak: 0.045 });
    }
  }

  function playAmbientChirp() {
    if (timeOfDay === 'sunset') {
      // Soft evening cricket shimmer
      const f = 3850 + Math.random() * 250;
      playTone({ type: 'sine', freq: f, duration: 0.045, gainPeak: 0.008, delay: 0 });
      playTone({ type: 'sine', freq: f, duration: 0.045, gainPeak: 0.008, delay: 0.08 });
      playTone({ type: 'sine', freq: f, duration: 0.045, gainPeak: 0.007, delay: 0.16 });
    } else {
      // Soft distant bird chirp
      const f = 2200 + Math.random() * 650;
      playTone({ type: 'sine', freq: f, freqEnd: f * 1.28, duration: 0.09, gainPeak: 0.012, delay: 0 });
      playTone({ type: 'sine', freq: f * 1.18, freqEnd: f * 0.92, duration: 0.1, gainPeak: 0.01, delay: 0.14 });
    }
  }

  function silenceLoops() {
    if (!initialized || !ctx) return;
    smooth(motorGain.gain, 0, 0.08);
    smooth(escGain.gain, 0, 0.08);
    if (chopDepth) smooth(chopDepth.gain, 0, 0.06);
    smooth(windGain.gain, 0, 0.1);
    smooth(brakeAirGain.gain, 0, 0.08);
    smooth(rollGain.gain, 0, 0.08);
    smooth(tyreGain.gain, 0, 0.06);
    smooth(ambientGain.gain, 0, 0.2);
  }

  function update({ active, paused, state, controls, config, colliders = null, cameraMode = 'CHASE', dt = 0.016 }) {
    if (!initialized || !ctx || ctx.state !== 'running') return;
    if (!active || paused || !state) {
      prevHeading = null;
      silenceLoops();
      return;
    }

    const crashed = state.flightState === 'CRASHED';
    const onGround = GROUND_STATES.has(state.flightState);
    const airborne = !onGround && !crashed;
    const speed = state.airspeed || 0;
    const gndSpeed = state.groundSpeed || 0;
    const thr = state.throttle || 0;
    const safeDt = Math.max(dt, 1e-3);

    // Track turning / yaw rate for maneuver-reactive motor pitch & blade chop
    let headingRate = 0;
    if (prevHeading !== null) {
      let dH = (state.heading || 0) - prevHeading;
      while (dH > Math.PI) dH -= Math.PI * 2;
      while (dH < -Math.PI) dH += Math.PI * 2;
      headingRate = Math.min(3.5, Math.abs(dH) / safeDt);
    }
    prevHeading = state.heading || 0;

    // Camera perspective voicing
    const camGain = cameraMode === 'FPV' ? 1.26 : cameraMode === 'CINEMATIC' ? 0.64 : 1.0;
    const camCutoff = cameraMode === 'FPV' ? 1.38 : cameraMode === 'CINEMATIC' ? 0.72 : 1.0;

    // 1. Motor + propeller hum (reacts dynamically to pitch, climb/dive, roll & turns)
    if (crashed) {
      smooth(motorGain.gain, 0, 0.04);
      smooth(escGain.gain, 0, 0.04);
      if (chopDepth) smooth(chopDepth.gain, 0, 0.04);
    } else {
      const pitchRad = state.pitch || 0;
      const rollRad = state.roll || 0;
      const angRate = Math.abs(state.rollVel || 0) + Math.abs(state.pitchVel || 0);
      const turnLoad = airborne
        ? Math.min(1.3, Math.abs(Math.sin(rollRad)) * 0.65 + angRate * 0.28 + headingRate * 0.35)
        : Math.min(0.6, headingRate * 0.3);
      // Climbing loads the prop slightly lower; diving lets it unload & spin brighter
      const pitchShift = airborne
        ? (pitchRad >= 0 ? -pitchRad * 34 : Math.abs(pitchRad) * 46)
        : 0;
      const propPitch = Math.max(60, 82 + thr * 195 + Math.min(speed, 36) * 1.45 + pitchShift + turnLoad * 24);

      smooth(motorOsc.frequency, propPitch, 0.045);
      smooth(motorSub.frequency, propPitch * 0.5, 0.045);
      smooth(escOsc.frequency, propPitch * 3.15 + turnLoad * 42, 0.05);
      smooth(motorFilter.frequency, (220 + thr * 680 + speed * 12 + turnLoad * 420 - Math.max(0, pitchRad) * 140) * camCutoff, 0.055);
      smooth(motorFilter.Q, 1.4 + turnLoad * 1.5, 0.06);

      const mVol = (0.015 + Math.pow(thr, 0.85) * 0.095 + turnLoad * 0.022 * Math.max(0.25, thr)) * camGain;
      smooth(motorGain.gain, mVol, 0.05);
      smooth(escGain.gain, (thr > 0.03 ? (0.012 * thr + turnLoad * 0.009) : 0) * camGain, 0.05);

      if (chopOsc && chopDepth) {
        smooth(chopOsc.frequency, 16 + thr * 16 + turnLoad * 10, 0.05);
        smooth(chopDepth.gain, thr > 0.05 ? turnLoad * mVol * 0.26 : 0, 0.05);
      }

      if (motorPanner) {
        const pan = cameraMode === 'FPV' ? 0 : Math.max(-0.35, Math.min(0.35, -Math.sin(rollRad) * 0.28));
        smooth(motorPanner.pan, pan, 0.06);
      }
    }

    // 2. Wind rush + high-G bank whoosh + directional Doppler pass-by whooshes
    const spdT = Math.min(1, speed / 34);
    const bankLoad = airborne ? Math.abs(Math.sin(state.roll || 0)) * spdT : 0;
    smooth(windFilter.frequency, 260 + spdT * 920 + bankLoad * 360, 0.08);
    smooth(windGain.gain, (Math.pow(spdT, 1.35) * 0.14 + bankLoad * 0.045) * camGain, 0.08);

    if (airborne) {
      probeNearbyObstacles(state, colliders, speed, dt);
    }

    // 3. Airbrake (Space) whoosh
    const airbrakeOn = airborne && (controls?.airbrake ?? 0) > 0.1 && speed > 3;
    smooth(brakeAirGain.gain, airbrakeOn ? Math.min(0.11, speed * 0.0042) * camGain : 0, 0.07);

    // 4. Ground wheel roll & brake scrub
    if (onGround && gndSpeed > 0.4) {
      const rT = Math.min(1, gndSpeed / 18);
      smooth(rollFilter.frequency, 110 + rT * 210, 0.06);
      smooth(rollGain.gain, rT * 0.12, 0.06);
      const braking = (state.brakeInput ?? 0) > 0.08 && gndSpeed > 1.2;
      smooth(tyreGain.gain, braking ? (state.brakeInput * 0.055 * rT) : 0, 0.05);
    } else {
      smooth(rollGain.gain, 0, 0.06);
      smooth(tyreGain.gain, 0, 0.05);
    }

    // 5. Low-altitude campus breeze + sunset crickets / daytime birds
    const altFade = Math.max(0, 1 - (state.altitude || 0) / 28);
    smooth(ambientFilter.frequency, timeOfDay === 'sunset' ? 420 : 540, 0.4);
    smooth(ambientGain.gain, 0.022 * altFade, 0.25);
    if (altFade > 0.25 && speed < 14 && !crashed) {
      ambientChirpTimer -= dt;
      if (ambientChirpTimer <= 0) {
        playAmbientChirp();
        ambientChirpTimer = timeOfDay === 'sunset' ? 3.2 + Math.random() * 4.5 : 4.0 + Math.random() * 5.5;
      }
    }

    // 6. Edge-triggered crash, touchdown, and graze sounds
    if (crashed && prevFlightState !== 'CRASHED') {
      playCrash(Math.max(speed, state.collision?.speed || 14));
    } else if (wasAirborne && onGround && !crashed) {
      const vs = state.touchdownVs !== null && state.touchdownVs !== undefined
        ? Math.abs(state.touchdownVs)
        : Math.abs(state.verticalSpeed || 1.0);
      playTouchdown(vs);
    }

    if (state.graze && state.graze !== prevGrazeRef) {
      if (state.graze.severity === 'MINOR') {
        playLeafGraze();
      } else if (state.graze.what === 'Pole') {
        playPoleClang();
      } else {
        playWoodGraze();
      }
    }

    // 7. Stall warning & 8m ceiling nudge
    if (airborne && speed < config.stallSpeed && state.altitude > 1.2) {
      stallBeepTimer -= dt;
      if (stallBeepTimer <= 0) {
        playStallBeep();
        stallBeepTimer = 0.85;
      }
    } else {
      stallBeepTimer = 0.15;
    }

    if (ceilingTickTimer > 0) ceilingTickTimer = Math.max(0, ceilingTickTimer - dt);
    if (
      airborne &&
      Number.isFinite(config.maxAltitude) &&
      state.altitude >= config.maxAltitude - 0.18 &&
      (controls?.pitch ?? 0) > 0.2 &&
      ceilingTickTimer === 0
    ) {
      playCeilingTick();
      ceilingTickTimer = 1.0;
    }

    wasAirborne = airborne;
    prevFlightState = state.flightState;
    prevGrazeRef = state.graze;
  }

  function setMuted(next) {
    muted = Boolean(next);
    if (masterGain && ctx) {
      smooth(masterGain.gain, muted ? 0 : volume, 0.03);
    }
  }

  function setVolume(next) {
    volume = Math.max(0, Math.min(1, Number(next) || 0));
    if (masterGain && ctx && !muted) {
      smooth(masterGain.gain, volume, 0.03);
    }
  }

  function setTimeOfDay(next) {
    timeOfDay = next === 'day' ? 'day' : 'sunset';
  }

  function dispose() {
    if (isBrowser) {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    }
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
    initialized = false;
  }

  return {
    update,
    setMuted,
    isMuted: () => muted,
    setVolume,
    setTimeOfDay,
    playRaceGo,
    playRaceRing,
    playRaceFinish,
    playPassBy,
    playUiClick,
    dispose,
  };
}
