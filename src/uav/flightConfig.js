// Configurable parameters for the fixed-wing UAV flight simulation.
// Calibrated to the user's real SD7062 fixed-wing UAV specs:
//   With 1 payload: 2.8 kg | stall 9.2 m/s | takeoff 11.0 m/s | cruise 15 m/s @ ~38% | max ~37 m/s
//   No payload:     2.35 kg | stall 8.5 m/s | takeoff 10.0 m/s
//   Wing: 0.378 m² (1.41 m span x 26.8 cm chord, SD7062), Max static thrust: 41 N (~4.2 kgf, T/W ≈ 1.5)

export const PAYLOAD_PRESETS = {
  withPayload: { mass: 2.8, stallSpeed: 9.2, takeoffSpeed: 11.0 },
  noPayload: { mass: 2.35, stallSpeed: 8.5, takeoffSpeed: 10.0 },
};

// Full_Aircraft.glb measured vertex by vertex with all node transforms applied
// (npm run validate). Wingspan lies along x, length along z, height along y.
const MODEL = {
  wingspan: 1.44803, // m, winglet to winglet
  lowest: -0.235, // m, underside of the main wheels
};
export const WINGSPAN = 1.41; // m, the real aircraft
const MODEL_SCALE = WINGSPAN / MODEL.wingspan; // 0.97374, the same on every axis

export const FLIGHT_CONFIG = {
  // Spawn on the straight main campus asphalt road just north of the Main Gate
  // (~160 m clear runway straight ahead along -Z).
  spawn: {
    x: 2.0,
    groundY: 0.09, // top of the asphalt above the ground there
    z: -22.0,
    heading: 0, // 0 rad faces -Z (north along the campus road)
  },

  // Model alignment: true wingspan, wheels resting on y = 0
  modelScale: MODEL_SCALE,
  wheelOffsetY: -MODEL.lowest * MODEL_SCALE,

  // Fixed-timestep physics loop
  fixedDt: 1 / 60,
  maxSubSteps: 5,

  // Core mass, geometry & gravity (default: with 1 payload)
  mass: PAYLOAD_PRESETS.withPayload.mass, // kg (27.47 N weight)
  gravity: 9.81, // m/s^2
  airDensity: 1.225, // kg/m^3
  wingArea: 0.378, // m^2 (1.41 m span x 0.268 m mean chord, SD7062)
  aspectRatio: 5.26, // b^2 / S = 1.41^2 / 0.378
  oswaldE: 0.8, // span efficiency factor

  // Propulsion (default: 0-100% mapped across 0-26 m/s; full speed toggle: 41 N / ~36 m/s)
  standardMaxSpeed: 26.0, // m/s default level-flight max
  fullMaxSpeed: 36.0, // m/s real UAV max when Full Speed is enabled
  standardMaxThrust: 31.0, // N (0-100% throttle reaches ~26 m/s smoothly)
  standardPropPitchSpeed: 35.0, // m/s linear thrust decay for 26 m/s mode
  fullMaxThrust: 41.0, // N static thrust (T/W ≈ 1.5)
  fullPropPitchSpeed: 58.0, // m/s linear thrust decay for 36 m/s mode
  fullSpeedEnabled: false,
  harderCollisions: false,

  maxThrust: 31.0, // active static thrust (N)
  propPitchSpeed: 35.0, // active linear thrust decay speed (m/s)
  throttlePower: 2.15, // realistic ESC/prop curve
  throttleRate: 0.42, // per second while holding W / S
  throttleResponse: 2.8, // slower, smoother throttle lag so plane doesn't jump up after liftoff

  // Aerodynamics (SD7062: stall 9.2 m/s, glide L/D ≈ 9:1 at 12 m/s, top speed ≈ 37 m/s)
  baseCl: 0.32, // zero-pitch lift coefficient (SD7062 cambered airfoil)
  clPerRad: 3.4, // lift-curve slope (dCl/dAlpha)
  maxCl: 1.4, // SD7062 Cl_max (9.2 m/s stall @ 2.8 kg, 8.5 m/s @ 2.35 kg)
  cd0: 0.04, // parasitic drag (gives L/D ≈ 9:1 @ 12 m/s & ~37 m/s top level speed)
  airbrakeDragCoeff: 0.34, // noticeable extra drag when holding Space

  // Ground handling & caps
  groundRollingFriction: 0.04,
  groundBrakeDecel: 10.5, // m/s^2 wheel braking with S
  groundSteerRate: 0.85, // rad/s crisp, controlled ground steering
  maxGroundSpeed: 20.0, // m/s
  maxFlightSpeed: 26.0, // m/s active max airspeed cap (26 standard / 36 full speed)

  // Takeoff & climb
  takeoffSpeed: PAYLOAD_PRESETS.withPayload.takeoffSpeed, // m/s (1.2 x stall speed)
  takeoffHysteresis: 1.5, // m/s buffer to prevent threshold bounce
  takeoffPitch: 0.12, // ~7 deg smooth nose-up rotation during liftoff
  takeoffPitchRate: 1.5, // smoothing rate for automatic rotation
  flightAltitudeThreshold: 2.5, // m above ground to enter FLIGHT state
  verticalDamping: 5.2, // N / (m/s) smooth aerodynamic damping
  maxClimbRate: 4.5, // m/s normal climb cap (prevents jumping up at full throttle)
  racingAltitudeLimit: 8.0, // m AGL cap when Racing Altitude mode is enabled
  racingAltitudeEnabled: true, // default: Racing (8 m); uncheck for unlimited exploring
  maxAltitude: 8.0, // active m AGL ceiling (Infinity when exploring)
  cruisePitch: 0.02, // slight level-flight attitude baseline
  stallSpeed: PAYLOAD_PRESETS.withPayload.stallSpeed, // m/s

  // Control feel: crisp hold + sharper response + controlled bank
  pitchRate: 1.25, // rad/s
  rollRate: 1.65, // rad/s (controlled, less twitchy)
  yawRate: 0.85, // rad/s
  maxPitch: 0.52, // ~30 deg
  maxRoll: 0.78, // ~45 deg
  pitchInertia: 12.5, // sharper angular response
  rollInertia: 14.0, // sharper angular response
  stabilizeDelay: 0.18, // seconds after key release before auto-level engages
  pitchAutoLevelRate: 1.0, // gentle pitch leveling after delay
  rollAutoLevelRate: 1.8, // crisper wings-leveling after delay
  bankTurnRate: 1.0, // coordinated turn rate driven by sin(roll)
  bankNoseDrop: 0.24, // subtle nose-drop tendency in steep banks
  pitchEnergyFactor: 0.9, // real gravity climb/dive energy exchange
  flightAssist: 1.0, // 0..1 configurable stabilization strength

  // Descent, landing, ground effect, gear suspension & crash thresholds
  landingApproachAltitude: 4.5, // m below which descending low-throttle enters LANDING
  groundEffectAltitude: 1.4, // m below which ground-effect lift cushions touchdown
  groundEffectBoost: 0.16, // +16% lift cushion right above the runway
  touchdownFriction: 0.1, // extra landing-gear rolling resistance on rollout
  gearSpringK: 85.0, // suspension spring stiffness
  gearDamping: 14.0, // suspension damping
  crashVerticalSpeed: 7.0, // m/s max safe sink rate at touchdown
  crashMaxPitch: 0.45, // ~26 deg max safe nose-down pitch at touchdown
  crashMaxRoll: 0.72, // ~41 deg max safe bank angle at touchdown
  crashSlideDecel: 14.0, // m/s^2 slide deceleration after crash

  // Dedicated landing, spring-damper gear & safety thresholds (game-calibrated)
  landing: {
    approachAltitude: 5.5, // m AGL to enter APPROACH when descending with low throttle
    approachSpeed: 12.0, // m/s target approach speed for 2.8 kg config
    flareAltitude: 3.0, // m AGL to enter FLARE
    flareTargetPitch: 0.085, // ~4.9 deg gentle positive flare attitude
    flarePitchRate: 1.6, // smooth flare pitch nudge (never forces auto-landing)
    lowAltMaxBank: 0.44, // ~25 deg soft bank limit below 4 m AGL

    // Local gear contact points matching Full_Aircraft.glb (after PI Y-rot & +0.212 Y offset)
    gearPoints: {
      mainLeft: [-0.16, 0.0, 0.25],
      mainRight: [0.16, 0.0, 0.25],
      tailGear: [0.0, 0.07, 1.13],
      noseGuard: [0.0, 0.14, -0.02],
    },

    // Spring-damper suspension: F = -k * compression - c * compressionVelocity
    mainSpringK: 420.0, // N/m (absorbs majority of touchdown impact)
    mainDampingC: 58.0, // N/(m/s) (high damping prevents excessive bounce)
    tailSpringK: 140.0, // N/m (supports tail once lowered)
    tailDampingC: 24.0, // N/(m/s)
    maxCompression: 0.085, // m max suspension travel

    // Progressive braking & rollout
    brakeRampRate: 1.8, // 0 -> 1 per second while holding Space / S on ground
    brakeMaxDecel: 9.5, // m/s^2 progressive brake deceleration
    rolloutResistance: 0.055, // rolling friction coefficient during rollout
    landedSpeedThreshold: 0.6, // m/s below which ROLLOUT transitions to LANDED

    // Multi-condition landing safety thresholds (game-calibrated)
    normalMaxVs: 1.6, // m/s downward (ideal target 0.5-0.8 m/s)
    crashMaxVs: 3.6, // m/s downward hard-impact crash threshold
    hardMaxRoll: 0.22, // ~12.6 deg
    crashMaxRoll: 0.42, // ~24 deg wing-strike crash threshold
    hardMaxPitchDown: 0.14, // ~8 deg nose-down hard landing
    crashMaxPitchDown: 0.3, // ~17 deg nose-down crash
    hardMaxPitchUp: 0.38, // ~22 deg tail-strike / over-flare hard landing
    hardMaxSpeed: 19.0, // m/s excessive touchdown speed
    crashMaxSpeed: 25.0, // m/s severe overspeed touchdown
    surfaceRippleAmp: 0, // disabled to prevent continuous vertical jitter on rollout
  },
};
