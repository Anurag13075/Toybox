import {
  creekCenterX,
  projectPointToTrack,
  sampleElevatedDeckHeight,
  sampleLoopTransform,
  terrainHeightAt,
  TrackData,
  TrackProjection,
} from './trackMath';
import {
  AirTrickBanner,
  FlowEventToast,
  SurfaceType,
  VEHICLE_SPECS,
  VehicleId,
  VehicleUpgrades,
} from './types';

export interface VehicleInput {
  throttle: number;
  brake: number;
  steer: number;
  drift: boolean;
  boost: boolean;
}

export interface LivingCircuitFrame {
  windmillSurgeActive: boolean;
  drawbridgeLowered: boolean;
  dominoesCleared: boolean;
  skywayFinalLapOpen: boolean;
  isFreeDrive?: boolean;
  trainBoxCenter?: { x: number; z: number; radius: number };
  pressurePlatePos?: { x: number; z: number; radius: number };
  dominoTriggerPos?: { x: number; z: number; radius: number };
  waterfallGeyserPos?: { x: number; z: number; radius: number };
  skywayBoostRampPos?: { x: number; z: number; radius: number };
}

export interface VehiclePhysicsState {
  id: string;
  vehicleId: VehicleId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  speed: number;
  lateralSpeed: number;
  steerAngle: number;
  wheelSpin: number;

  pitch: number;
  roll: number;
  heave: number;
  heaveVel: number;
  antennaSwingX: number;
  antennaSwingZ: number;

  grounded: boolean;
  airTime: number;
  airSpinRad: number;
  airFlipRad: number;
  airTricksThisJump: number;
  stuntsLanded: number;
  isWallRiding: boolean;
  wallRideAccum: number;
  rampCooldown: number;
  wallContactTimer: number;

  isDrifting: boolean;
  driftDir: number;
  driftCharge: number;
  driftTier: 0 | 1 | 2 | 3;
  driftScoreAccum: number;
  hopCooldown: number;

  flowEnergy: number;
  flowCombo: number;
  flowComboTimer: number;
  boostTimer: number;
  padCooldown: number;
  totalFlowScore: number;
  maxFlowCombo: number;

  trackSampleIndex: number;
  trackU: number;
  lap: number;
  highestSector: number;
  totalProgress: number;
  wrongWay: boolean;
  currentSurface: SurfaceType;
  finished: boolean;
  finishTimeSec: number | null;
  lapStartTimeSec: number;
  lapTimes: number[];
  bestLapSec: number | null;

  impactIntensity: number;
  justHopped: boolean;
  justLandedPerfect: boolean;
  justTriggeredBoost: boolean;
  justHitPad: boolean;
  justHitRamp: boolean;
  justTriggeredDrawbridge: boolean;
  justTriggeredDominoes: boolean;
  justTriggeredWaterfallGeyser: boolean;
  inLoop: boolean;
  loopProgress: number;
  loopPitch: number;
  loopCooldown: number;
  airBoostActive: boolean;
  latestAirTrick: AirTrickBanner | null;
  pendingEvents: FlowEventToast[];
}

let eventSeq = 1;

export function createVehicleState(
  id: string,
  vehicleId: VehicleId,
  track: TrackData,
  startU: number,
  lateralOffset: number
): VehiclePhysicsState {
  const sampleIdx =
    Math.floor((((startU % 1) + 1) % 1) * track.samples.length) % track.samples.length;
  const s = track.samples[sampleIdx];
  const x = s.pos.x + s.right.x * lateralOffset;
  const z = s.pos.z + s.right.z * lateralOffset;
  const y = s.pos.y + lateralOffset * s.right.y;
  const yaw = Math.atan2(s.tangent.x, s.tangent.z);

  return {
    id,
    vehicleId,
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw,
    speed: 0,
    lateralSpeed: 0,
    steerAngle: 0,
    wheelSpin: 0,
    pitch: 0,
    roll: 0,
    heave: 0,
    heaveVel: 0,
    antennaSwingX: 0,
    antennaSwingZ: 0,
    grounded: true,
    airTime: 0,
    airSpinRad: 0,
    airFlipRad: 0,
    airTricksThisJump: 0,
    stuntsLanded: 0,
    isWallRiding: false,
    wallRideAccum: 0,
    rampCooldown: 0,
    wallContactTimer: 0,
    isDrifting: false,
    driftDir: 0,
    driftCharge: 0,
    driftTier: 0,
    driftScoreAccum: 0,
    hopCooldown: 0,
    flowEnergy: 25,
    flowCombo: 1,
    flowComboTimer: 0,
    boostTimer: 0,
    padCooldown: 0,
    totalFlowScore: 0,
    maxFlowCombo: 1,
    trackSampleIndex: sampleIdx,
    trackU: s.u,
    lap: 1,
    highestSector: 0,
    totalProgress: startU > 0.8 ? startU - 1 : startU,
    wrongWay: false,
    currentSurface: s.surface,
    finished: false,
    finishTimeSec: null,
    lapStartTimeSec: 0,
    lapTimes: [],
    bestLapSec: null,
    impactIntensity: 0,
    justHopped: false,
    justLandedPerfect: false,
    justTriggeredBoost: false,
    justHitPad: false,
    justHitRamp: false,
    justTriggeredDrawbridge: false,
    justTriggeredDominoes: false,
    justTriggeredWaterfallGeyser: false,
    inLoop: false,
    loopProgress: 0,
    loopPitch: 0,
    loopCooldown: 0,
    airBoostActive: false,
    latestAirTrick: null,
    pendingEvents: [],
  };
}

export function awardFlow(
  state: VehiclePhysicsState,
  energyGain: number,
  scorePoints: number,
  label?: string,
  accent: FlowEventToast['accent'] = 'cyan'
): void {
  if (state.wallContactTimer > 0) return;
  state.flowEnergy = Math.min(100, state.flowEnergy + energyGain);
  state.flowComboTimer = 5.4;
  const multiplied = Math.round(scorePoints * state.flowCombo);
  state.totalFlowScore += multiplied;
  if (label && multiplied > 0) {
    state.pendingEvents.push({
      id: eventSeq++,
      label,
      points: multiplied,
      accent,
    });
  }
}

export function incrementFlowCombo(state: VehiclePhysicsState): void {
  if (state.wallContactTimer > 0) return;
  state.flowCombo = Math.min(5, state.flowCombo + 1);
  state.flowComboTimer = 5.6;
  if (state.flowCombo > state.maxFlowCombo) {
    state.maxFlowCombo = state.flowCombo;
  }
}

export function resetVehicleToTrack(state: VehiclePhysicsState, track: TrackData): void {
  const s = track.samples[state.trackSampleIndex % track.samples.length];
  state.x = s.pos.x;
  state.y = s.pos.y + 0.35;
  state.z = s.pos.z;
  state.vx = 0;
  state.vy = 0;
  state.vz = 0;
  state.speed = 0;
  state.lateralSpeed = 0;
  state.yaw = Math.atan2(s.tangent.x, s.tangent.z);
  state.grounded = true;
  state.airTime = 0;
  state.airSpinRad = 0;
  state.airFlipRad = 0;
  state.airTricksThisJump = 0;
  state.isWallRiding = false;
  state.isDrifting = false;
  state.driftDir = 0;
  state.driftCharge = 0;
  state.driftTier = 0;
  state.wrongWay = false;
  state.wallContactTimer = 0;
  state.inLoop = false;
  state.loopProgress = 0;
  state.loopPitch = 0;
  state.loopCooldown = 0;
  state.airBoostActive = false;
}

export function stepVehiclePhysics(
  state: VehiclePhysicsState,
  input: VehicleInput,
  track: TrackData,
  dt: number,
  raceTimeSec: number,
  totalLaps: number,
  allowMove: boolean,
  living?: LivingCircuitFrame,
  upgrades?: VehicleUpgrades
): TrackProjection {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
  const baseSpec = VEHICLE_SPECS[state.vehicleId];
  const engLv = upgrades?.engine ?? 0;
  const turboLv = upgrades?.turbo ?? 0;
  const handLv = upgrades?.handling ?? 0;
  const suspLv = upgrades?.suspension ?? 0;
  const spec =
    engLv || turboLv || handLv || suspLv
      ? {
          ...baseSpec,
          maxSpeed: baseSpec.maxSpeed * (1 + engLv * 0.045),
          accelForce: baseSpec.accelForce * (1 + engLv * 0.055),
          boostMaxSpeed: baseSpec.boostMaxSpeed * (1 + turboLv * 0.05),
          turnRate: baseSpec.turnRate * (1 + handLv * 0.045),
          offroadRetention: Math.min(1.0, baseSpec.offroadRetention + suspLv * 0.04),
          waterRetention: Math.min(0.99, baseSpec.waterRetention + suspLv * 0.04),
          jumpBoost: baseSpec.jumpBoost * (1 + suspLv * 0.045),
        }
      : baseSpec;
  const boostDurationMult = 1 + turboLv * 0.12;
  const driftChargeUpgradeMult = 1 + handLv * 0.09;

  state.impactIntensity = 0;
  state.justHopped = false;
  state.justLandedPerfect = false;
  state.justTriggeredBoost = false;
  state.justHitPad = false;
  state.justHitRamp = false;
  state.justTriggeredDrawbridge = false;
  state.justTriggeredDominoes = false;
  state.justTriggeredWaterfallGeyser = false;
  state.isWallRiding = false;
  state.airBoostActive = false;
  state.latestAirTrick = null;

  if (state.hopCooldown > 0) state.hopCooldown = Math.max(0, state.hopCooldown - clampedDt);
  if (state.padCooldown > 0) state.padCooldown = Math.max(0, state.padCooldown - clampedDt);
  if (state.rampCooldown > 0) state.rampCooldown = Math.max(0, state.rampCooldown - clampedDt);
  if (state.loopCooldown > 0) state.loopCooldown = Math.max(0, state.loopCooldown - clampedDt);
  if (state.wallContactTimer > 0) {
    state.wallContactTimer = Math.max(0, state.wallContactTimer - clampedDt);
  }

  if (state.flowComboTimer > 0) {
    state.flowComboTimer = Math.max(0, state.flowComboTimer - clampedDt);
    if (state.flowComboTimer === 0) state.flowCombo = 1;
  }

  const proj = projectPointToTrack(track, state.x, state.z, state.trackSampleIndex);
  state.trackSampleIndex = proj.sampleIndex;

  // --- DRIVEABLE 360° WOODEN LOOP-DE-LOOP TRAVERSAL ---
  if (state.inLoop && allowMove) {
    const loop = track.loopDef;
    const loopSpeed = Math.max(26, Math.abs(state.speed), spec.maxSpeed * 0.84);
    const circumference = 2 * Math.PI * loop.radius;
    state.loopProgress += (loopSpeed / circumference) * clampedDt;

    if (state.loopProgress >= 1.0) {
      const exitT = sampleLoopTransform(track, 1.0);
      state.inLoop = false;
      state.loopProgress = 0;
      state.loopPitch = 0;
      state.loopCooldown = 2.2;
      state.x = exitT.pos.x;
      state.y = exitT.pos.y;
      state.z = exitT.pos.z;
      state.yaw = exitT.yawRad;
      state.grounded = true;
      state.vy = 0;
      const exitSpeed = Math.max(loopSpeed, spec.maxSpeed * 0.96);
      state.vx = Math.sin(state.yaw) * exitSpeed;
      state.vz = Math.cos(state.yaw) * exitSpeed;
      state.speed = exitSpeed;
      state.boostTimer = Math.max(state.boostTimer, 1.35);
      state.justTriggeredBoost = true;
      state.stuntsLanded += 1;
      incrementFlowCombo(state);
      const pts = Math.round(450 * state.flowCombo);
      awardFlow(state, 28, 450, '360° WOODEN LOOP!', 'gold');
      state.latestAirTrick = {
        id: eventSeq++,
        points: pts,
        headline: `+${pts} LOOP STUNT`,
        detail: '360° WOODEN LOOP-DE-LOOP',
        combo: state.flowCombo,
      };
      return projectPointToTrack(track, state.x, state.z, state.trackSampleIndex);
    }

    const lt = sampleLoopTransform(track, state.loopProgress);
    state.x = lt.pos.x;
    state.y = lt.pos.y;
    state.z = lt.pos.z;
    state.yaw = lt.yawRad;
    state.loopPitch = lt.pitchRad;
    state.pitch = 0;
    state.roll = 0;
    state.speed = loopSpeed;
    state.vx = Math.sin(state.yaw) * loopSpeed;
    state.vz = Math.cos(state.yaw) * loopSpeed;
    state.vy = 0;
    state.grounded = true;
    state.isDrifting = false;
    state.wheelSpin += (loopSpeed / 0.42) * clampedDt;
    state.currentSurface = 'wood_bridge';
    state.trackU = proj.u;
    return proj;
  }

  // Detect special playground off-road surfaces (Crystal Creek shallow water & Waterfall Cave!)
  const inCreekWater =
    !proj.onRoad &&
    state.z > -88 &&
    state.z < 42 &&
    Math.abs(state.x - creekCenterX(state.z)) < 8.4;
  const inWaterfallCave = Math.hypot(state.x - 6, state.z + 88) < 11.5;

  let activeSurface: SurfaceType = proj.surface;
  if (inWaterfallCave) activeSurface = 'cave_stone';
  else if (inCreekWater) activeSurface = 'shallow_water';
  state.currentSurface = activeSurface;

  if (!allowMove) {
    const rev = input.throttle * 0.035;
    state.heave = Math.sin(raceTimeSec * 36) * rev;
    state.steerAngle += (input.steer * 0.42 - state.steerAngle) * Math.min(1, clampedDt * 12);
    state.y = proj.roadY;
    return proj;
  }

  const fwdX = Math.sin(state.yaw);
  const fwdZ = Math.cos(state.yaw);
  const rightX = Math.cos(state.yaw);
  const rightZ = -Math.sin(state.yaw);

  let forwardVel = state.vx * fwdX + state.vz * fwdZ;
  let lateralVel = state.vx * rightX + state.vz * rightZ;
  const headingDotNow = fwdX * proj.sample.tangent.x + fwdZ * proj.sample.tangent.z;

  const againstCorridorWall =
    !living?.isFreeDrive && Math.abs(proj.lateralOffset) > proj.halfWidth + 3.2;

  // Activate RC Flow Turbo (works both grounded AND mid-air for AIR BOOST!)
  if (
    input.boost &&
    state.flowEnergy >= 22 &&
    state.boostTimer < 0.25 &&
    state.wallContactTimer <= 0 &&
    !againstCorridorWall &&
    (forwardVel > 5 || !state.grounded) &&
    (living?.isFreeDrive || headingDotNow > 0.2)
  ) {
    const consume = Math.min(state.flowEnergy, 30);
    state.flowEnergy -= consume;
    state.boostTimer = Math.max(
      state.boostTimer,
      (1.45 + (consume / 30) * 0.65) * boostDurationMult
    );
    state.justTriggeredBoost = true;
    forwardVel = Math.max(forwardVel + 9.0, spec.maxSpeed * 1.07);
    if (!state.grounded) {
      state.vy = Math.max(state.vy, 2.2);
      awardFlow(state, 0, 120, 'AIR BOOST!', 'cyan');
    } else {
      awardFlow(state, 0, 50, 'TURBO SURGE', 'gold');
    }
  }

  if (state.boostTimer > 0) state.boostTimer = Math.max(0, state.boostTimer - clampedDt);
  const isBoosting = state.boostTimer > 0;
  state.airBoostActive = !state.grounded && isBoosting;

  // Surface traction & vehicle-unique trait modifiers
  let surfaceSpeedMult = 1.0;
  let surfaceGripMult = 1.0;
  if (activeSurface === 'grass') {
    surfaceSpeedMult = spec.offroadRetention;
    surfaceGripMult = 0.74;
  } else if (activeSurface === 'sand') {
    surfaceSpeedMult = 0.94;
    surfaceGripMult = 0.84;
  } else if (activeSurface === 'shallow_water') {
    surfaceSpeedMult = spec.waterRetention;
    surfaceGripMult = state.vehicleId === 'mud_monster' ? 0.92 : 0.66;
  } else if (activeSurface === 'cave_stone') {
    surfaceSpeedMult = 1.04;
    surfaceGripMult = 0.95;
  } else if (activeSurface === 'wet_sprinkler') {
    surfaceSpeedMult = 0.96;
    surfaceGripMult = 0.66;
  } else if (activeSurface === 'wood_bridge' || activeSurface === 'banked_wood') {
    surfaceSpeedMult = 1.04;
    surfaceGripMult = 0.97;
  }

  // Banked Timber Skyway Wall-Ride mechanic!
  if (
    state.grounded &&
    proj.surface === 'banked_wood' &&
    proj.lateralOffset > proj.halfWidth * 0.36 &&
    forwardVel > 20 &&
    state.wallContactTimer <= 0
  ) {
    state.isWallRiding = true;
    state.wallRideAccum += clampedDt;
    const foxBonus = state.vehicleId === 'drift_fox' ? 1.14 : 1.08;
    surfaceSpeedMult *= foxBonus;
    state.flowEnergy = Math.min(100, state.flowEnergy + clampedDt * 15.0);
    if (state.wallRideAccum > 0.65) {
      state.wallRideAccum = 0;
      incrementFlowCombo(state);
      awardFlow(state, 10, 140, 'SKYWAY WALL RIDE!', 'gold');
    }
  } else {
    state.wallRideAccum = 0;
  }

  const topSpeed = (isBoosting ? spec.boostMaxSpeed : spec.maxSpeed) * surfaceSpeedMult;

  // --- HOP & DRIFT INITIATION ---
  if (
    state.grounded &&
    input.drift &&
    !state.isDrifting &&
    forwardVel > 14.5 &&
    state.wallContactTimer <= 0 &&
    (living?.isFreeDrive || headingDotNow > 0.35) &&
    Math.abs(input.steer) > 0.14
  ) {
    state.isDrifting = true;
    state.driftDir = input.steer > 0 ? 1 : -1;
    state.driftCharge = 0;
    state.driftTier = 0;
    state.driftScoreAccum = 0;
    if (state.hopCooldown <= 0) {
      state.vy = 4.1;
      state.grounded = false;
      state.hopCooldown = 0.35;
      state.justHopped = true;
    }
  }

  // Exit drift & fire Mini-Turbo ONLY if clean
  if (state.isDrifting && (!input.drift || forwardVel < 10.5 || state.wallContactTimer > 0)) {
    const cleanExit = state.wallContactTimer <= 0 && forwardVel >= 10.5;
    const tier = cleanExit ? state.driftTier : 0;
    const bankedDrift = Math.round(state.driftScoreAccum);
    state.isDrifting = false;
    state.driftDir = 0;
    state.driftCharge = 0;
    state.driftTier = 0;
    state.driftScoreAccum = 0;

    if (tier >= 1) {
      const miniDuration = tier === 3 ? 1.45 : tier === 2 ? 0.9 : 0.48;
      const flowGain = tier === 3 ? 28 : tier === 2 ? 17 : 10;
      const label = tier === 3 ? 'ULTRA DRIFT!' : tier === 2 ? 'SUPER DRIFT!' : 'MINI-TURBO!';
      state.boostTimer = Math.max(state.boostTimer, miniDuration);
      state.justTriggeredBoost = true;
      incrementFlowCombo(state);
      awardFlow(state, flowGain, Math.max(85 * tier, bankedDrift), label, tier === 3 ? 'gold' : 'cyan');
    }
  }

  // --- STEERING, DRIFT YAW & AIRBORNE TRICK ROTATION ---
  const absSpeed = Math.abs(forwardVel);
  const speedSteerScale = Math.min(1, absSpeed / 7.2) * (1 - Math.min(0.28, (absSpeed / 65) * 0.34));
  const reverseFlip = forwardVel < -1 ? -1 : 1;

  let targetYawRate = 0;
  if (state.isDrifting) {
    const driftSteer = state.driftDir * (0.72 + input.steer * state.driftDir * 0.46);
    targetYawRate = driftSteer * spec.turnRate * (state.grounded ? 1.06 : 0.42);
    if ((proj.onRoad || living?.isFreeDrive) && state.wallContactTimer <= 0) {
      const foxDriftRate = state.vehicleId === 'drift_fox' ? 1.3 : 1.0;
      state.driftCharge +=
        clampedDt * (0.88 + Math.abs(input.steer) * 0.55) * foxDriftRate * driftChargeUpgradeMult;
      state.driftScoreAccum += (115 + absSpeed * 4.4) * clampedDt;
      state.flowEnergy = Math.min(100, state.flowEnergy + clampedDt * 8.5);
      state.flowComboTimer = Math.max(state.flowComboTimer, 3.2);
    }
    if (state.driftCharge >= 2.05) state.driftTier = 3;
    else if (state.driftCharge >= 1.05) state.driftTier = 2;
    else if (state.driftCharge >= 0.42) state.driftTier = 1;
  } else {
    targetYawRate = input.steer * spec.turnRate * speedSteerScale * reverseFlip * (state.grounded ? 1.0 : 0.35);
  }

  state.yaw += targetYawRate * clampedDt;

  // Airborne Stunts: Spin 360° with A/D or Backflip with W/S during big jumps!
  if (!state.grounded && state.airTime > 0.14) {
    const prevSpinTurns = Math.floor(Math.abs(state.airSpinRad) / (Math.PI * 1.72));
    const prevFlipTurns = Math.floor(Math.abs(state.airFlipRad) / (Math.PI * 1.65));

    if (Math.abs(input.steer) > 0.2) {
      state.airSpinRad += input.steer * spec.airSpinRate * clampedDt;
    }
    if (input.brake > 0.25) {
      state.airFlipRad -= spec.airSpinRate * 0.85 * clampedDt;
    }

    const nextSpinTurns = Math.floor(Math.abs(state.airSpinRad) / (Math.PI * 1.72));
    const nextFlipTurns = Math.floor(Math.abs(state.airFlipRad) / (Math.PI * 1.65));

    if (nextSpinTurns > prevSpinTurns) {
      state.airTricksThisJump += 1;
      incrementFlowCombo(state);
      const pts = Math.round(300 * state.flowCombo);
      awardFlow(state, 18, 300, 'AIR 360° SPIN!', 'gold');
      state.latestAirTrick = {
        id: eventSeq++,
        points: pts,
        headline: `+${pts} AIR TRICK`,
        detail: 'RAPID 360° SPIN',
        combo: state.flowCombo,
      };
    }
    if (nextFlipTurns > prevFlipTurns) {
      state.airTricksThisJump += 1;
      incrementFlowCombo(state);
      const pts = Math.round(340 * state.flowCombo);
      awardFlow(state, 22, 340, 'RC BACKFLIP!', 'amber');
      state.latestAirTrick = {
        id: eventSeq++,
        points: pts,
        headline: `+${pts} AIR TRICK`,
        detail: 'RC BACKFLIP',
        combo: state.flowCombo,
      };
    }
  } else {
    state.airSpinRad *= Math.exp(-clampedDt * 18);
    state.airFlipRad *= Math.exp(-clampedDt * 18);
  }

  const targetWheelSteer = state.isDrifting
    ? state.driftDir * 0.3 + input.steer * 0.2
    : input.steer * 0.44;
  state.steerAngle += (targetWheelSteer - state.steerAngle) * Math.min(1, clampedDt * 14);

  const newFwdX = Math.sin(state.yaw);
  const newFwdZ = Math.cos(state.yaw);
  const newRightX = Math.cos(state.yaw);
  const newRightZ = -Math.sin(state.yaw);

  if (state.grounded) {
    const vDotF = state.vx * newFwdX + state.vz * newFwdZ;
    const vDotR = state.vx * newRightX + state.vz * newRightZ;
    forwardVel = vDotF;
    lateralVel = vDotR;

    if (isBoosting) {
      forwardVel += spec.accelForce * 1.58 * clampedDt;
    } else if (input.throttle > 0) {
      const ratio = Math.max(0, Math.min(1, forwardVel / topSpeed));
      const torqueCurve = 1.28 - ratio * 0.72;
      forwardVel += input.throttle * spec.accelForce * torqueCurve * clampedDt;
    }

    if (input.brake > 0) {
      if (forwardVel > 1.5) forwardVel -= input.brake * spec.brakeForce * clampedDt;
      else forwardVel -= input.brake * (spec.accelForce * 0.65) * clampedDt;
    }

    const drag = input.throttle > 0.05 || isBoosting ? 0.42 : 2.1;
    if (forwardVel > 0) forwardVel = Math.max(0, forwardVel - drag * clampedDt);
    else if (forwardVel < 0) forwardVel = Math.min(0, forwardVel + drag * 1.6 * clampedDt);

    if (forwardVel > topSpeed) {
      forwardVel -= (forwardVel - topSpeed) * Math.min(1, clampedDt * 2.8);
    }
    if (forwardVel < -14) forwardVel = -14;

    const lateralGrip = (state.isDrifting ? spec.driftGrip : spec.normalGrip) * surfaceGripMult;
    lateralVel *= Math.exp(-lateralGrip * clampedDt);
    if (state.isDrifting && Math.abs(lateralVel) < 9.0) {
      lateralVel -= state.driftDir * 7.2 * clampedDt;
    }

    if (
      proj.onRoad &&
      state.wallContactTimer <= 0 &&
      headingDotNow > 0.75 &&
      forwardVel > spec.maxSpeed * 0.85 &&
      Math.abs(proj.lateralOffset) < proj.halfWidth * 0.65
    ) {
      state.flowEnergy = Math.min(100, state.flowEnergy + clampedDt * 2.6);
    }
  }

  state.vx = newFwdX * forwardVel + newRightX * lateralVel;
  state.vz = newFwdZ * forwardVel + newRightZ * lateralVel;
  state.speed = forwardVel;
  state.lateralSpeed = lateralVel;

  // --- LIVING PLAYGROUND INTERACTIVE CONTRAPTIONS ---
  if (living) {
    // 1. Pressure Plate activates the Mechanical Drawbridge!
    if (living.pressurePlatePos && !living.drawbridgeLowered) {
      const pp = living.pressurePlatePos;
      if (Math.hypot(state.x - pp.x, state.z - pp.z) < pp.radius) {
        state.justTriggeredDrawbridge = true;
        state.boostTimer = Math.max(state.boostTimer, 1.15);
        incrementFlowCombo(state);
        awardFlow(state, 20, 220, 'DRAWBRIDGE LOWERED!', 'gold');
      }
    }

    // 2. Slamming the Lead Domino triggers the Domino Cascade Shortcut!
    if (living.dominoTriggerPos && !living.dominoesCleared) {
      const dom = living.dominoTriggerPos;
      if (Math.hypot(state.x - dom.x, state.z - dom.z) < dom.radius) {
        state.justTriggeredDominoes = true;
        state.boostTimer = Math.max(state.boostTimer, 1.1);
        incrementFlowCombo(state);
        awardFlow(state, 22, 260, 'DOMINO CASCADE!', 'amber');
      }
    }

    // 3. Secret Waterfall Cave Crystal Geyser Super-Launch!
    if (living.waterfallGeyserPos && state.grounded && state.rampCooldown <= 0) {
      const gey = living.waterfallGeyserPos;
      if (Math.hypot(state.x - gey.x, state.z - gey.z) < gey.radius) {
        state.vy = 15.5 * spec.jumpBoost;
        state.grounded = false;
        state.airTime = 0;
        state.rampCooldown = 1.6;
        state.boostTimer = Math.max(state.boostTimer, 1.8);
        state.justTriggeredWaterfallGeyser = true;
        state.justHitRamp = true;
        incrementFlowCombo(state);
        awardFlow(state, 30, 350, 'WATERFALL GEYSER LAUNCH!', 'cyan');
      }
    }

    // 4. Lap-3 Evolving Skyway Stunt Bridge Launch!
    if (living.skywayFinalLapOpen && living.skywayBoostRampPos && state.grounded && state.rampCooldown <= 0) {
      const sr = living.skywayBoostRampPos;
      if (Math.hypot(state.x - sr.x, state.z - sr.z) < sr.radius && forwardVel > 16) {
        state.vy = 14.2 * spec.jumpBoost;
        state.grounded = false;
        state.airTime = 0;
        state.rampCooldown = 1.2;
        state.boostTimer = Math.max(state.boostTimer, 1.65);
        state.justHitRamp = true;
        incrementFlowCombo(state);
        awardFlow(state, 26, 300, 'FINAL-LAP SKYWAY LAUNCH!', 'gold');
      }
    }
  }

  // --- BOOST PADS (including Living Circuit Windmill-Powered Surge Pad!) ---
  if (state.grounded && state.padCooldown <= 0 && state.wallContactTimer <= 0) {
    for (const pad of track.boostPads) {
      let du = proj.u - pad.u;
      if (du > 0.5) du -= 1;
      if (du < -0.5) du += 1;
      const along = du * track.totalLength;
      const latCenter = pad.lateralOffset * proj.halfWidth;
      if (
        Math.abs(along) < pad.length * 0.55 &&
        Math.abs(proj.lateralOffset - latCenter) < pad.width * 0.65
      ) {
        const isSuper = Boolean(pad.isWindmillPowered && living?.windmillSurgeActive);
        const aeroMult = isSuper && state.vehicleId === 'velocity_x' ? 1.55 : 1.0;
        state.boostTimer = Math.max(state.boostTimer, (isSuper ? 1.85 : 1.2) * aeroMult);
        state.padCooldown = 0.85;
        state.justHitPad = true;
        state.justTriggeredBoost = true;
        incrementFlowCombo(state);
        awardFlow(
          state,
          isSuper ? 28 : 16,
          isSuper ? 220 : 110,
          isSuper ? 'WINDMILL SURGE!' : 'BOOST PAD',
          isSuper ? 'gold' : 'cyan'
        );
        break;
      }
    }
  }

  // --- WOODEN 360° LOOP-DE-LOOP ENTRY TRIGGER ---
  if (
    state.grounded &&
    !state.inLoop &&
    state.loopCooldown <= 0 &&
    forwardVel > 16.5 &&
    headingDotNow > 0.45
  ) {
    const loop = track.loopDef;
    let du = proj.u - loop.u;
    if (du > 0.5) du -= 1;
    if (du < -0.5) du += 1;
    const along = du * track.totalLength;
    if (along >= -2.5 && along <= 2.5 && Math.abs(proj.lateralOffset) < loop.width * 0.68) {
      state.inLoop = true;
      state.loopProgress = 0.02;
      state.loopPitch = 0;
      state.isDrifting = false;
      state.justHitRamp = true;
    }
  }

  // --- JUMP RAMPS ---
  if (state.grounded && !state.inLoop && state.rampCooldown <= 0 && forwardVel > 15.5) {
    for (const ramp of track.jumpRamps) {
      let du = proj.u - ramp.u;
      if (du > 0.5) du -= 1;
      if (du < -0.5) du += 1;
      const along = du * track.totalLength;
      const latCenter = ramp.lateralOffset * proj.halfWidth;
      if (
        along >= ramp.length * 0.15 &&
        along <= ramp.length * 0.62 &&
        Math.abs(proj.lateralOffset - latCenter) <= ramp.width * 0.62
      ) {
        const speedRatio = Math.min(1.25, forwardVel / 34);
        state.vy = ramp.launchVy * spec.jumpBoost * speedRatio;
        state.grounded = false;
        state.airTime = 0;
        state.airTricksThisJump = 0;
        state.rampCooldown = 1.0;
        state.justHitRamp = true;
        awardFlow(state, 12, 140, 'AIR LAUNCH', 'amber');
        break;
      }
    }
  }

  // --- LIVING CIRCUIT: MINIATURE STEAM TRAIN CROSSING COLLISION ---
  if (living?.trainBoxCenter) {
    const tc = living.trainBoxCenter;
    const dx = state.x - tc.x;
    const dz = state.z - tc.z;
    const dSq = dx * dx + dz * dz;
    const minR = tc.radius + 1.3;
    if (dSq < minR * minR && dSq > 0.001) {
      const d = Math.sqrt(dSq);
      const nx = dx / d;
      const nz = dz / d;
      state.x = tc.x + nx * minR;
      state.z = tc.z + nz * minR;
      state.vx = nx * 12;
      state.vz = nz * 12;
      state.vy = Math.max(state.vy, 3.2);
      state.wallContactTimer = 0.6;
      state.isDrifting = false;
      state.driftDir = 0;
      state.driftCharge = 0;
      state.driftTier = 0;
      state.driftScoreAccum = 0;
      state.impactIntensity = 0.85;
    }
  }

  // --- INTEGRATE POSITION & CORRIDOR / OPEN VALLEY BOUNDARIES ---
  state.x += state.vx * clampedDt;
  state.z += state.vz * clampedDt;

  const newProj = projectPointToTrack(track, state.x, state.z, state.trackSampleIndex);
  state.trackSampleIndex = newProj.sampleIndex;

  if (living?.isFreeDrive) {
    // Open Miniature Valley Sandbox: roam freely across Crystal Creek, Waterfall Cave & meadows!
    const distFromCenter = Math.hypot(state.x - 16, state.z + 6);
    const maxValleyRadius = 122;
    if (distFromCenter > maxValleyRadius) {
      const nx = (state.x - 16) / distFromCenter;
      const nz = (state.z + 6) / distFromCenter;
      state.x = 16 + nx * maxValleyRadius;
      state.z = -6 + nz * maxValleyRadius;
      state.vx *= 0.6;
      state.vz *= 0.6;
    }
  } else {
    // Allow extra width around active shortcuts (Drawbridge, Domino Cut & Waterfall Cave!)
    const nearDrawbridge = living?.drawbridgeLowered && newProj.u > 0.21 && newProj.u < 0.37;
    const nearDominoCut = living?.dominoesCleared && newProj.u > 0.43 && newProj.u < 0.54;
    const extraShortcutWidth = nearDrawbridge ? 16.0 : nearDominoCut ? 12.0 : 0;

    const maxCorridor =
      newProj.halfWidth +
      (newProj.sample.surface === 'wood_bridge' || newProj.sample.surface === 'stone_tunnel'
        ? 0.55
        : 3.6 + extraShortcutWidth);

    if (Math.abs(newProj.lateralOffset) > maxCorridor) {
      const sign = Math.sign(newProj.lateralOffset);
      const excess = Math.abs(newProj.lateralOffset) - maxCorridor;
      state.x -= newProj.sample.right.x * sign * (excess + 0.08);
      state.z -= newProj.sample.right.z * sign * (excess + 0.08);

      state.wallContactTimer = 0.45;
      state.isDrifting = false;
      state.driftDir = 0;
      state.driftCharge = 0;
      state.driftTier = 0;
      state.driftScoreAccum = 0;

      const outVel =
        state.vx * newProj.sample.right.x * sign + state.vz * newProj.sample.right.z * sign;
      if (outVel > 0) {
        state.vx -= newProj.sample.right.x * sign * outVel * 1.38;
        state.vz -= newProj.sample.right.z * sign * outVel * 1.38;
        state.vx *= 0.86;
        state.vz *= 0.86;
        state.impactIntensity = Math.min(1, outVel / 16);
        if (outVel > 9) {
          state.flowCombo = 1;
        }
      }

      const tangentYaw = Math.atan2(newProj.sample.tangent.x, newProj.sample.tangent.z);
      let diff = tangentYaw - state.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.yaw += diff * Math.min(1, clampedDt * 3.8);
    }
  }

  // --- VERTICAL PHYSICS, ELEVATED TREEHOUSE RAMPS & STUNT LANDINGS ---
  let groundY =
    living?.isFreeDrive && !newProj.onRoad && !newProj.onCurb
      ? Math.max(-0.55, terrainHeightAt(track, state.x, state.z))
      : newProj.roadY;

  const deckHit = sampleElevatedDeckHeight(track, state.x, state.z, state.y);
  if (deckHit && deckHit.y > groundY) {
    groundY = deckHit.y;
    state.currentSurface = deckHit.surface;
  }

  if (!state.grounded) {
    state.airTime += clampedDt;
    state.vy -= 26.0 * clampedDt;
    state.y += state.vy * clampedDt;

    if (state.y <= groundY) {
      const impactSpeed = Math.abs(state.vy);
      state.y = groundY;
      state.vy = 0;
      state.grounded = true;
      state.heaveVel = -Math.min(5.2, impactSpeed * 0.42);
      state.impactIntensity = Math.max(state.impactIntensity, Math.min(1, impactSpeed / 16));

      if (state.airTime >= 0.42 && state.wallContactTimer <= 0) {
        const alignDot =
          newFwdX * newProj.sample.tangent.x + newFwdZ * newProj.sample.tangent.z;
        const stuntPts = Math.round(state.airTime * 320) + state.airTricksThisJump * 180;
        if (state.airTricksThisJump > 0 || (alignDot > 0.72 && (newProj.onRoad || living?.isFreeDrive))) {
          state.justLandedPerfect = true;
          state.stuntsLanded += 1;
          state.boostTimer = Math.max(state.boostTimer, 0.95 + state.airTricksThisJump * 0.35);
          incrementFlowCombo(state);
          awardFlow(
            state,
            24,
            stuntPts + 140,
            state.airTricksThisJump > 0 ? 'STUNT LANDING!' : 'PERFECT LANDING!',
            'emerald'
          );
        }
      }
      state.airTime = 0;
      state.airTricksThisJump = 0;
    }
  } else {
    if (state.y - groundY > 0.65 && forwardVel > 18) {
      state.grounded = false;
      state.airTime = 0;
      state.airTricksThisJump = 0;
    } else {
      state.y += (groundY - state.y) * Math.min(1, clampedDt * 24);
    }
  }

  const springK = 140 * spec.suspensionStiffness;
  const springDamp = 15 * Math.sqrt(spec.suspensionStiffness);
  state.heaveVel += (-springK * state.heave - springDamp * state.heaveVel) * clampedDt;
  state.heave = Math.max(-0.22, Math.min(0.22, state.heave + state.heaveVel * clampedDt));

  const targetPitch = state.grounded
    ? input.brake > 0.1
      ? 0.08
      : isBoosting
      ? -0.11
      : -input.throttle * 0.055
    : Math.max(-0.32, Math.min(0.28, -state.vy * 0.025));
  const targetRoll = state.grounded
    ? Math.max(-0.18, Math.min(0.18, -targetYawRate * 0.052 - lateralVel * 0.008))
    : 0;

  state.pitch += (targetPitch - state.pitch) * Math.min(1, clampedDt * 10);
  state.roll += (targetRoll - state.roll) * Math.min(1, clampedDt * 10);

  const targetAntX = Math.max(-0.45, Math.min(0.45, -targetYawRate * 0.14));
  const targetAntZ = Math.max(-0.55, Math.min(0.35, -forwardVel * 0.011 - (isBoosting ? 0.18 : 0)));
  state.antennaSwingX += (targetAntX - state.antennaSwingX) * Math.min(1, clampedDt * 8);
  state.antennaSwingZ += (targetAntZ - state.antennaSwingZ) * Math.min(1, clampedDt * 8);
  state.wheelSpin += (forwardVel / 0.42) * clampedDt;

  // --- WRONG WAY & 4-SECTOR LAP VALIDATION ---
  const headingDot =
    newFwdX * newProj.sample.tangent.x + newFwdZ * newProj.sample.tangent.z;
  state.wrongWay = !living?.isFreeDrive && forwardVel > 3.5 && headingDot < -0.35;

  const prevU = state.trackU;
  const nextU = newProj.u;
  state.trackU = nextU;

  const sector = Math.min(3, Math.floor(nextU * 4));
  if (sector === state.highestSector + 1) state.highestSector = sector;

  if (prevU > 0.82 && nextU < 0.18 && state.highestSector >= 2 && !state.finished) {
    const lapDuration = raceTimeSec - state.lapStartTimeSec;
    if (lapDuration > 4.0) {
      state.lapTimes.push(lapDuration);
      if (state.bestLapSec === null || lapDuration < state.bestLapSec) {
        state.bestLapSec = lapDuration;
      }
      state.lapStartTimeSec = raceTimeSec;
      state.highestSector = 0;
      if (state.lap >= totalLaps) {
        state.finished = true;
        state.finishTimeSec = raceTimeSec;
      } else {
        state.lap += 1;
      }
    }
  }

  const adjustedU =
    state.lap === 1 && state.highestSector === 0 && nextU > 0.8 ? nextU - 1 : nextU;
  state.totalProgress = state.finished
    ? totalLaps + 100 - (state.finishTimeSec ?? raceTimeSec) * 0.01
    : state.lap - 1 + adjustedU;

  return newProj;
}

export interface CollisionContact {
  x: number;
  y: number;
  z: number;
  intensity: number;
}

export function resolveCarCollisions(racers: VehiclePhysicsState[]): CollisionContact[] {
  const minDist = 2.05;
  const minDistSq = minDist * minDist;
  const contacts: CollisionContact[] = [];

  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i];
      const b = racers[j];
      if (a.inLoop || b.inLoop) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      if (Math.abs(b.y - a.y) > 1.8) continue;

      const dSq = dx * dx + dz * dz;
      if (dSq > 0.0001 && dSq < minDistSq) {
        const dist = Math.sqrt(dSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = (minDist - dist) * 0.52;

        const massA = VEHICLE_SPECS[a.vehicleId].mass;
        const massB = VEHICLE_SPECS[b.vehicleId].mass;
        const invTotal = 1 / (massA + massB);

        a.x -= nx * overlap * (massB * invTotal * 2);
        a.z -= nz * overlap * (massB * invTotal * 2);
        b.x += nx * overlap * (massA * invTotal * 2);
        b.z += nz * overlap * (massA * invTotal * 2);

        const rvx = b.vx - a.vx;
        const rvz = b.vz - a.vz;
        const relNormal = rvx * nx + rvz * nz;
        const intensity = Math.max(0.28, Math.min(1, Math.abs(relNormal) / 11));
        if (relNormal < 0) {
          const impulse = -relNormal * 0.65;
          a.vx -= nx * impulse * (massB * invTotal);
          a.vz -= nz * impulse * (massB * invTotal);
          b.vx += nx * impulse * (massA * invTotal);
          b.vz += nz * impulse * (massA * invTotal);
          a.impactIntensity = Math.max(a.impactIntensity, intensity);
          b.impactIntensity = Math.max(b.impactIntensity, intensity);
        }
        contacts.push({
          x: (a.x + b.x) * 0.5,
          y: (a.y + b.y) * 0.5 + 0.45,
          z: (a.z + b.z) * 0.5,
          intensity,
        });
      }
    }
  }

  return contacts;
}
