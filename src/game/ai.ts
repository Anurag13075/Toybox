import { VehicleInput, VehiclePhysicsState } from './physics';
import { sampleTrackAtU, TrackData } from './trackMath';
import { AiRacerProfile, DifficultyLevel } from './types';

export interface AiMemory {
  laneOffset: number;
  mistakeTimer: number;
  mistakeSteerBias: number;
  boostCooldown: number;
  stuckTimer: number;
}

export function createAiMemory(profile: AiRacerProfile): AiMemory {
  return {
    laneOffset: profile.preferredOffset,
    mistakeTimer: 0,
    mistakeSteerBias: 0,
    boostCooldown: 2.0,
    stuckTimer: 0,
  };
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function computeAiInput(
  aiState: VehiclePhysicsState,
  profile: AiRacerProfile,
  memory: AiMemory,
  allRacers: VehiclePhysicsState[],
  playerProgress: number,
  track: TrackData,
  difficulty: DifficultyLevel,
  dt: number,
  raceTimeSec: number
): VehicleInput {
  const diffMult =
    difficulty === 'rookie' ? 0.86 : difficulty === 'legend' ? 1.03 : 0.95;

  if (memory.boostCooldown > 0) memory.boostCooldown -= dt;
  if (memory.mistakeTimer > 0) memory.mistakeTimer -= dt;

  const progressGap = playerProgress - aiState.totalProgress;
  const paceMod = Math.max(0.92, Math.min(1.06, 1 + progressGap * 0.14));
  const effectivePace = profile.paceSkill * diffMult * paceMod;

  let desiredOffset = profile.preferredOffset;
  for (const other of allRacers) {
    if (other.id === aiState.id) continue;
    let du = other.trackU - aiState.trackU;
    if (du > 0.5) du -= 1;
    if (du < -0.5) du += 1;
    if (du > 0.004 && du < 0.055) {
      const dx = other.x - aiState.x;
      const dz = other.z - aiState.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 11.5) {
        const shift = other.trackU > aiState.trackU ? (memory.laneOffset > 0 ? -0.45 : 0.45) : 0;
        desiredOffset = Math.max(-0.62, Math.min(0.62, desiredOffset + shift));
      }
    }
  }

  for (const pad of track.boostPads) {
    let du = pad.u - aiState.trackU;
    if (du < 0) du += 1;
    if (du > 0.008 && du < 0.065) {
      desiredOffset = pad.lateralOffset;
      break;
    }
  }

  memory.laneOffset += (desiredOffset - memory.laneOffset) * Math.min(1, dt * 3.5);

  const lookaheadMeters = 11 + Math.max(0, aiState.speed) * 0.36;
  const lookaheadU = (aiState.trackU + lookaheadMeters / track.totalLength) % 1;
  const targetSample = sampleTrackAtU(track, lookaheadU);

  const farSample = sampleTrackAtU(
    track,
    (aiState.trackU + (lookaheadMeters + 16) / track.totalLength) % 1
  );
  const upcomingCurve = Math.max(
    Math.abs(targetSample.curvature),
    Math.abs(farSample.curvature)
  );

  const apexBias =
    upcomingCurve > 0.014 ? Math.sign(farSample.curvature) * -0.28 : 0;
  const targetLat =
    Math.max(-0.7, Math.min(0.7, memory.laneOffset + apexBias)) *
    (targetSample.width * 0.5);

  const tx = targetSample.pos.x + targetSample.right.x * targetLat;
  const tz = targetSample.pos.z + targetSample.right.z * targetLat;

  const desiredYaw = Math.atan2(tx - aiState.x, tz - aiState.z);
  let yawError = normalizeAngle(desiredYaw - aiState.yaw);

  const deterministicWave = Math.sin(raceTimeSec * 0.7 + profile.aggression * 17.3);
  if (deterministicWave > 0.985 && memory.mistakeTimer <= 0 && difficulty !== 'legend') {
    memory.mistakeTimer = 0.65;
    memory.mistakeSteerBias = (deterministicWave > 0.992 ? 1 : -1) * 0.14;
  }
  if (memory.mistakeTimer > 0) {
    yawError += memory.mistakeSteerBias;
  }

  const steer = Math.max(-1, Math.min(1, yawError * 2.15));

  let throttle = Math.min(1, effectivePace);
  let brake = 0;
  if (upcomingCurve > 0.025 && aiState.speed > 28) {
    throttle = 0.45 * effectivePace;
    brake = 0.28;
  } else if (Math.abs(yawError) > 0.85 && aiState.speed > 18) {
    throttle = 0.35;
    brake = 0.35;
  }

  const wantDrift =
    aiState.speed > 21 &&
    Math.abs(steer) > 0.48 &&
    upcomingCurve > 0.015 &&
    profile.driftTendency > 0.5;

  const wantBoost =
    memory.boostCooldown <= 0 &&
    aiState.flowEnergy >= 42 &&
    upcomingCurve < 0.012 &&
    Math.abs(yawError) < 0.24 &&
    aiState.speed > 20;

  if (wantBoost) {
    memory.boostCooldown = 4.2 + (1 - profile.aggression) * 2.5;
  }

  if (aiState.speed < 2.2) {
    memory.stuckTimer += dt;
  } else {
    memory.stuckTimer = 0;
  }

  return {
    throttle,
    brake,
    steer,
    drift: wantDrift,
    boost: wantBoost,
  };
}
