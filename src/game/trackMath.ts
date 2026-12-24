import { SurfaceType, TrackId } from './types';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface TrackControlPoint {
  x: number;
  y: number;
  z: number;
  width: number;
  bankRad: number;
  surface: SurfaceType;
}

export interface TrackSample {
  index: number;
  u: number;
  dist: number;
  pos: Vec3;
  tangent: Vec3;
  right: Vec3;
  up: Vec3;
  width: number;
  bankRad: number;
  curvature: number;
  surface: SurfaceType;
}

export interface BoostPadDef {
  u: number;
  lateralOffset: number;
  length: number;
  width: number;
  isWindmillPowered?: boolean;
  variant?: 'cyan' | 'gold';
}

export interface JumpRampDef {
  u: number;
  lateralOffset: number;
  length: number;
  width: number;
  height: number;
  launchVy: number;
}

export interface WoodenLoopDef {
  u: number;
  radius: number;
  width: number;
  lateralShift: number;
}

export interface ElevatedDeckDef {
  id: string;
  x0: number;
  z0: number;
  y0: number;
  x1: number;
  z1: number;
  y1: number;
  halfWidth: number;
  surface: SurfaceType;
}

export interface TrackProjection {
  sampleIndex: number;
  u: number;
  lateralOffset: number;
  distanceToCenter: number;
  roadY: number;
  halfWidth: number;
  onRoad: boolean;
  onCurb: boolean;
  surface: SurfaceType;
  sample: TrackSample;
}

export interface TrackData {
  id: TrackId;
  samples: TrackSample[];
  totalLength: number;
  boostPads: BoostPadDef[];
  jumpRamps: JumpRampDef[];
  loopDef: WoodenLoopDef;
  sandboxRange: [number, number];
  elevatedDecks: ElevatedDeckDef[];
  tunnelRange: [number, number];
  bridgeRange: [number, number];
  bankedBowlRange: [number, number];
  sprinklerRange: [number, number];
  trainCrossingU: number;
  windmillBoostU: number;
  minimapPath: string;
  minimapBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  minimapStart: { x: number; y: number };
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function getZoneNameAtU(u: number): string {
  if (u < 0.1 || u > 0.92) return 'Racing Festival';
  if (u < 0.24) return 'Grand Treehouse & Train Crossing';
  if (u < 0.44) return 'Crystal Creek Bridge';
  if (u < 0.59) return 'Castle Summit Viaduct';
  if (u < 0.69) return 'Windmill Meadows';
  if (u < 0.78) return 'Timber Skyway Bowl';
  return 'Stone Rock Tunnel';
}

const trackCache = new Map<TrackId, TrackData>();

export function buildTrackData(trackId: TrackId): TrackData {
  const cached = trackCache.get(trackId);
  if (cached) return cached;

  // Flagship SUNSHINE VALLEY GRAND PRIX — Sweeping, elevated, geographically coherent miniature diorama!
  const pts: TrackControlPoint[] = [
    // 0: Racing Festival Start/Finish Straight (heading -Z toward Wooden Overpass & Castle Summit!)
    { x: 0, y: 0.42, z: 54, width: 14.8, bankRad: 0, surface: 'asphalt' },
    // 1: Festival Straight past Grandstand & Grand Treehouse
    { x: 0, y: 0.52, z: 18, width: 14.2, bankRad: 0, surface: 'asphalt' },
    // 2: Garden Circuit sweeping left curve (Miniature Train Crossing!)
    { x: -24, y: 1.1, z: -6, width: 13.8, bankRad: -0.1, surface: 'asphalt' },
    // 3: Wildflower Hairpin beside ancient oak roots
    { x: -56, y: 2.3, z: -24, width: 13.6, bankRad: 0.14, surface: 'asphalt' },
    // 4: Crystal Creek Timber Bridge Approach
    { x: -34, y: 3.3, z: -48, width: 13.0, bankRad: 0.04, surface: 'wood_bridge' },
    // 5: Crossing Crystal Creek with Watermill, Rubber Duck & Waterfall ahead
    { x: -4, y: 4.8, z: -58, width: 12.8, bankRad: 0, surface: 'wood_bridge' },
    // 6: Climbing into Castle Summit Stone Viaduct
    { x: 26, y: 7.8, z: -76, width: 13.4, bankRad: 0.16, surface: 'asphalt' },
    // 7: Castle Summit Panoramic Crest overlooking the entire Valley!
    { x: 64, y: 8.5, z: -66, width: 14.0, bankRad: 0.2, surface: 'asphalt' },
    // 8: Windmill Meadows Descent + Rotating Garden Sprinklers
    { x: 84, y: 4.8, z: -28, width: 14.2, bankRad: 0.16, surface: 'wet_sprinkler' },
    // 9: Elevated Banked Timber Skyway Bowl!
    { x: 76, y: 3.0, z: 12, width: 14.6, bankRad: 0.26, surface: 'banked_wood' },
    // 10: Stone Rock Tunnel through sunlit mossy hill
    { x: 56, y: 1.3, z: 44, width: 13.2, bankRad: 0.04, surface: 'stone_tunnel' },
    // 11: Final sweeping chicane past pinwheel & paddock tents
    { x: 26, y: 0.72, z: 72, width: 14.2, bankRad: 0.12, surface: 'asphalt' },
    // 12: Aligning cleanly onto Festival Start Straight
    { x: 2, y: 0.46, z: 74, width: 14.6, bankRad: 0.05, surface: 'asphalt' },
  ];

  const bridgeRange: [number, number] = [0.31, 0.43];
  const sandboxRange: [number, number] = [0.112, 0.162];
  const sprinklerRange: [number, number] = [0.61, 0.68];
  const bankedBowlRange: [number, number] = [0.68, 0.76];
  const tunnelRange: [number, number] = [0.77, 0.84];
  const trainCrossingU = 0.175;
  const windmillBoostU = 0.635;

  const loopDef: WoodenLoopDef = {
    u: 0.088,
    radius: 8.6,
    width: 6.2,
    lateralShift: 1.8,
  };

  // Climbable Treehouse Canopy & Picnic Table Stunt Park wooden plank decks!
  const elevatedDecks: ElevatedDeckDef[] = [
    // Picnic Table Stunt Ramp & Flat Tabletop (east of Ancient Oak)
    { id: 'picnic_ramp_up', x0: -6.5, z0: 22, y0: 0.55, x1: -10.5, z1: 22, y1: 2.9, halfWidth: 3.1, surface: 'wood_bridge' },
    { id: 'picnic_table_top', x0: -10.5, z0: 22, y0: 2.9, x1: -15.5, z1: 22, y1: 2.9, halfWidth: 3.3, surface: 'wood_bridge' },
    // Multi-tier climbable wooden ramps spiraling up around the Ancient Oak to the lit Treehouse Canopy!
    { id: 'tree_ramp_1', x0: -15.2, z0: 24.5, y0: 2.6, x1: -24.5, z1: 29.0, y1: 4.4, halfWidth: 2.8, surface: 'wood_bridge' },
    { id: 'tree_ramp_2', x0: -24.5, z0: 29.0, y0: 4.4, x1: -32.2, z1: 21.0, y1: 5.9, halfWidth: 2.8, surface: 'wood_bridge' },
    { id: 'tree_ramp_3', x0: -32.2, z0: 21.0, y0: 5.9, x1: -26.5, z1: 12.8, y1: 7.3, halfWidth: 2.9, surface: 'wood_bridge' },
    { id: 'tree_canopy_deck', x0: -27.5, z0: 12.5, y0: 7.3, x1: -18.5, z1: 12.5, y1: 7.3, halfWidth: 3.6, surface: 'wood_bridge' },
  ];

  const boostPads: BoostPadDef[] = [
    // Twin paired Cyan & Gold flush boost pads right before the opening Jump Ramp!
    { u: 0.036, lateralOffset: -0.26, length: 7.2, width: 3.9, variant: 'cyan' },
    { u: 0.036, lateralOffset: 0.26, length: 7.2, width: 3.9, variant: 'gold' },
    { u: 0.215, lateralOffset: -0.1, length: 7.5, width: 4.5, variant: 'cyan' },
    { u: 0.425, lateralOffset: 0, length: 7.5, width: 4.5, variant: 'gold' },
    { u: windmillBoostU, lateralOffset: 0.08, length: 8.6, width: 5.2, isWindmillPowered: true, variant: 'cyan' },
    { u: 0.885, lateralOffset: 0, length: 8.0, width: 4.8, variant: 'gold' },
  ];

  const jumpRamps: JumpRampDef[] = [
    { u: 0.062, lateralOffset: 0, length: 7.8, width: 5.6, height: 1.55, launchVy: 11.8 },
    { u: 0.56, lateralOffset: 0, length: 8.5, width: 5.4, height: 1.7, launchVy: 12.4 },
    { u: 0.72, lateralOffset: -0.04, length: 8.0, width: 5.2, height: 1.6, launchVy: 11.8 },
  ];

  const nCtrl = pts.length;
  const SAMPLE_COUNT = 420;
  const rawPos: Vec3[] = [];
  const rawWidth: number[] = [];
  const rawBank: number[] = [];
  const rawSurface: SurfaceType[] = [];

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const u = i / SAMPLE_COUNT;
    const scaled = u * nCtrl;
    const seg = Math.floor(scaled) % nCtrl;
    const localT = scaled - Math.floor(scaled);

    const p0 = pts[(seg - 1 + nCtrl) % nCtrl];
    const p1 = pts[seg];
    const p2 = pts[(seg + 1) % nCtrl];
    const p3 = pts[(seg + 2) % nCtrl];

    rawPos.push({
      x: catmullRom(p0.x, p1.x, p2.x, p3.x, localT),
      y: catmullRom(p0.y, p1.y, p2.y, p3.y, localT),
      z: catmullRom(p0.z, p1.z, p2.z, p3.z, localT),
    });
    rawWidth.push(catmullRom(p0.width, p1.width, p2.width, p3.width, localT));
    rawBank.push(catmullRom(p0.bankRad, p1.bankRad, p2.bankRad, p3.bankRad, localT));

    let surface: SurfaceType = localT < 0.5 ? p1.surface : p2.surface;
    if (u >= sandboxRange[0] && u <= sandboxRange[1]) surface = 'sand';
    else if (u >= bridgeRange[0] && u <= bridgeRange[1]) surface = 'wood_bridge';
    else if (u >= tunnelRange[0] && u <= tunnelRange[1]) surface = 'stone_tunnel';
    else if (u >= bankedBowlRange[0] && u <= bankedBowlRange[1]) surface = 'banked_wood';
    else if (u >= sprinklerRange[0] && u <= sprinklerRange[1]) surface = 'wet_sprinkler';
    rawSurface.push(surface);
  }

  const samples: TrackSample[] = [];
  let accumDist = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const prev = rawPos[(i - 1 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const curr = rawPos[i];
    const next = rawPos[(i + 1) % SAMPLE_COUNT];
    if (i > 0) accumDist += Math.hypot(curr.x - prev.x, curr.y - prev.y, curr.z - prev.z);

    minX = Math.min(minX, curr.x);
    maxX = Math.max(maxX, curr.x);
    minZ = Math.min(minZ, curr.z);
    maxZ = Math.max(maxZ, curr.z);

    const tangent = normalize3({
      x: next.x - prev.x,
      y: next.y - prev.y,
      z: next.z - prev.z,
    });
    const worldUp: Vec3 = { x: 0, y: 1, z: 0 };
    const flatRight = normalize3(cross3(tangent, worldUp));
    const flatUp = normalize3(cross3(flatRight, tangent));

    const bank = rawBank[i];
    const cosB = Math.cos(bank);
    const sinB = Math.sin(bank);
    const right = normalize3({
      x: flatRight.x * cosB + flatUp.x * sinB,
      y: flatRight.y * cosB + flatUp.y * sinB,
      z: flatRight.z * cosB + flatUp.z * sinB,
    });
    const up = normalize3(cross3(right, tangent));

    const tPrev = normalize3({ x: curr.x - prev.x, y: 0, z: curr.z - prev.z });
    const tNext = normalize3({ x: next.x - curr.x, y: 0, z: next.z - curr.z });
    const crossY = tPrev.x * tNext.z - tPrev.z * tNext.x;
    const segLen = Math.hypot(next.x - prev.x, next.z - prev.z) || 1;
    const curvature = crossY / segLen;

    samples.push({
      index: i,
      u: i / SAMPLE_COUNT,
      dist: accumDist,
      pos: curr,
      tangent,
      right,
      up,
      width: Math.max(12.0, Math.min(16.0, rawWidth[i])),
      bankRad: bank,
      curvature,
      surface: rawSurface[i],
    });
  }

  const last = rawPos[SAMPLE_COUNT - 1];
  const first = rawPos[0];
  const totalLength = accumDist + Math.hypot(first.x - last.x, first.y - last.y, first.z - last.z);

  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const maxSpan = Math.max(spanX, spanZ);
  const pad = 14;
  const usable = 100 - pad * 2;
  const offsetX = pad + ((maxSpan - spanX) * 0.5 * usable) / maxSpan;
  const offsetZ = pad + ((maxSpan - spanZ) * 0.5 * usable) / maxSpan;
  const toMapX = (wx: number) => offsetX + ((wx - minX) / maxSpan) * usable;
  const toMapY = (wz: number) => offsetZ + ((wz - minZ) / maxSpan) * usable;

  let pathStr = '';
  for (let i = 0; i < SAMPLE_COUNT; i += 4) {
    const p = samples[i].pos;
    pathStr += i === 0 ? `M ${toMapX(p.x).toFixed(1)} ${toMapY(p.z).toFixed(1)}` : ` L ${toMapX(p.x).toFixed(1)} ${toMapY(p.z).toFixed(1)}`;
  }
  pathStr += ' Z';

  const data: TrackData = {
    id: trackId,
    samples,
    totalLength,
    boostPads,
    jumpRamps,
    loopDef,
    sandboxRange,
    elevatedDecks,
    tunnelRange,
    bridgeRange,
    bankedBowlRange,
    sprinklerRange,
    trainCrossingU,
    windmillBoostU,
    minimapPath: pathStr,
    minimapBounds: { minX, maxX, minZ, maxZ },
    minimapStart: {
      x: toMapX(samples[0].pos.x) / 100,
      y: toMapY(samples[0].pos.z) / 100,
    },
  };
  trackCache.set(trackId, data);
  return data;
}

/**
 * Samples driveable elevated wooden ramps & platforms (Treehouse Canopy & Picnic Table Ramp Park).
 * Only snaps upward when the car's current height is close to or above the deck, so cars can still
 * drive smoothly underneath elevated ramps!
 */
export function sampleElevatedDeckHeight(
  track: TrackData,
  x: number,
  z: number,
  currentY: number
): { y: number; surface: SurfaceType; deckId: string } | null {
  let bestY = -Infinity;
  let bestSurface: SurfaceType = 'wood_bridge';
  let bestId = '';
  for (const d of track.elevatedDecks) {
    const dx = d.x1 - d.x0;
    const dz = d.z1 - d.z0;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-4) continue;
    const len = Math.sqrt(lenSq);
    const tRaw = ((x - d.x0) * dx + (z - d.z0) * dz) / lenSq;
    if (tRaw < -0.06 || tRaw > 1.06) continue;
    const t = Math.max(0, Math.min(1, tRaw));
    const px = d.x0 + dx * t;
    const pz = d.z0 + dz * t;
    const lat = Math.hypot(x - px, z - pz);
    if (lat > d.halfWidth) continue;
    const deckY = d.y0 + (d.y1 - d.y0) * t;
    // Allow driving onto ramp smoothly while allowing passing under high decks
    if (currentY >= deckY - 1.55 && deckY > bestY && len > 0) {
      bestY = deckY;
      bestSurface = d.surface;
      bestId = d.id;
    }
  }
  return bestY > -Infinity ? { y: bestY, surface: bestSurface, deckId: bestId } : null;
}

/**
 * Computes the exact 3D position and vertical loop pitch along the Driveable Wooden 360° Loop-de-Loop.
 * progress ∈ [0, 1] sweeps 0..2π around the vertical circle while drifting gently sideways by lateralShift.
 */
export function sampleLoopTransform(
  track: TrackData,
  progress: number
): { pos: Vec3; pitchRad: number; yawRad: number } {
  const s = sampleTrackAtU(track, track.loopDef.u);
  const r = track.loopDef.radius;
  const p = Math.max(0, Math.min(1, progress));
  const theta = p * Math.PI * 2;
  const fwdDist = Math.sin(theta) * r;
  const upDist = (1 - Math.cos(theta)) * r;
  const latDist = (p - 0.5) * track.loopDef.lateralShift;

  return {
    pos: {
      x: s.pos.x + s.tangent.x * fwdDist + s.right.x * latDist,
      y: s.pos.y + upDist,
      z: s.pos.z + s.tangent.z * fwdDist + s.right.z * latDist,
    },
    pitchRad: theta,
    yawRad: Math.atan2(s.tangent.x, s.tangent.z),
  };
}

export function worldToMinimap(
  track: TrackData,
  wx: number,
  wz: number
): { x: number; y: number } {
  const { minX, maxX, minZ, maxZ } = track.minimapBounds;
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const maxSpan = Math.max(spanX, spanZ);
  const pad = 0.14;
  const usable = 1 - pad * 2;
  const offsetX = pad + ((maxSpan - spanX) * 0.5 * usable) / maxSpan;
  const offsetZ = pad + ((maxSpan - spanZ) * 0.5 * usable) / maxSpan;
  return {
    x: Math.max(0.04, Math.min(0.96, offsetX + ((wx - minX) / maxSpan) * usable)),
    y: Math.max(0.04, Math.min(0.96, offsetZ + ((wz - minZ) / maxSpan) * usable)),
  };
}

export function sampleTrackAtU(track: TrackData, u: number): TrackSample {
  const wrapped = ((u % 1) + 1) % 1;
  const idx = Math.floor(wrapped * track.samples.length) % track.samples.length;
  return track.samples[idx];
}

export function projectPointToTrack(
  track: TrackData,
  x: number,
  z: number,
  hintIndex?: number
): TrackProjection {
  const samples = track.samples;
  const n = samples.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < n) {
    const windowRadius = 26;
    for (let d = -windowRadius; d <= windowRadius; d++) {
      const idx = (hintIndex + d + n) % n;
      const p = samples[idx].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
  }

  if (bestDistSq > 480) {
    bestDistSq = Infinity;
    for (let i = 0; i < n; i += 3) {
      const p = samples[i].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
      }
    }
    const coarse = bestIdx;
    for (let d = -4; d <= 4; d++) {
      const idx = (coarse + d + n) % n;
      const p = samples[idx].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
  }

  const sample = samples[bestIdx];
  const dx = x - sample.pos.x;
  const dz = z - sample.pos.z;
  const lateralOffset = dx * sample.right.x + dz * sample.right.z;
  const absLat = Math.abs(lateralOffset);
  const halfWidth = sample.width * 0.5;
  const onRoad = absLat <= halfWidth;
  const onCurb = absLat > halfWidth - 0.7 && absLat <= halfWidth + 0.95;

  const clampedLat = Math.max(-halfWidth, Math.min(halfWidth, lateralOffset));
  const roadY = sample.pos.y + clampedLat * sample.right.y;

  let rampExtraY = 0;
  for (const ramp of track.jumpRamps) {
    let du = sample.u - ramp.u;
    if (du > 0.5) du -= 1;
    if (du < -0.5) du += 1;
    const alongDist = du * track.totalLength;
    const rampCenterLat = ramp.lateralOffset * halfWidth;
    if (
      alongDist >= -ramp.length * 0.5 &&
      alongDist <= ramp.length * 0.5 &&
      Math.abs(lateralOffset - rampCenterLat) <= ramp.width * 0.55
    ) {
      const t = (alongDist + ramp.length * 0.5) / ramp.length;
      rampExtraY = Math.max(rampExtraY, t * ramp.height);
    }
  }

  return {
    sampleIndex: bestIdx,
    u: sample.u,
    lateralOffset,
    distanceToCenter: Math.sqrt(bestDistSq),
    roadY: roadY + rampExtraY,
    halfWidth,
    onRoad,
    onCurb,
    surface: onRoad || onCurb ? sample.surface : 'grass',
    sample,
  };
}

export function creekCenterX(z: number): number {
  return -6 + Math.sin(z * 0.042) * 14 + (z < -40 ? (z + 40) * -0.18 : 0);
}

export function baseLandscapeHeight(x: number, z: number): number {
  const dxCastle = x - 14;
  const dzCastle = z + 104;
  const castleHill = 15.2 * Math.exp(-(dxCastle * dxCastle + dzCastle * dzCastle) / 1450);

  const dxWind = x - 104;
  const dzWind = z + 56;
  const windHill = 12.2 * Math.exp(-(dxWind * dxWind + dzWind * dzWind) / 1300);

  const dxTree = x + 44;
  const dzTree = z - 24;
  const treeKnoll = 3.5 * Math.exp(-(dxTree * dxTree + dzTree * dzTree) / 720);

  // Rolling pastoral terraces & undulations
  const meadow =
    Math.sin(x * 0.025) * Math.cos(z * 0.025) * 1.65 +
    Math.sin(x * 0.055 + 1.2) * Math.sin(z * 0.048) * 0.65;

  const radialDist = Math.hypot(x - 16, z + 6);
  const outerRim = Math.max(0, (radialDist - 106) * 0.34);
  const rimUndulation =
    outerRim > 0 ? Math.sin(Math.atan2(z + 6, x - 16) * 5.0) * outerRim * 0.28 : 0;

  let creekCarve = 0;
  if (z > -88 && z < 46) {
    const cx = creekCenterX(z);
    const distCreek = Math.abs(x - cx);
    if (distCreek < 13.5) {
      const t = 1 - distCreek / 13.5;
      creekCarve = -2.5 * t * t * (3 - 2 * t);
    }
  }

  return 0.2 + castleHill + windHill + treeKnoll + meadow + outerRim + rimUndulation + creekCarve;
}

export function terrainHeightAt(track: TrackData, x: number, z: number): number {
  const baseH = baseLandscapeHeight(x, z);
  const proj = projectPointToTrack(track, x, z);

  const clampedLat = Math.max(-proj.halfWidth, Math.min(proj.halfWidth, proj.lateralOffset));
  const baseRoadY = proj.sample.pos.y + clampedLat * proj.sample.right.y;

  if (proj.sample.surface === 'wood_bridge') {
    return Math.min(baseH, baseRoadY - 2.6);
  }

  const edgeDist = Math.abs(proj.lateralOffset) - proj.halfWidth;
  if (edgeDist <= 1.35) {
    return baseRoadY - 0.16;
  }

  const blendWidth = 12.0;
  if (edgeDist < 1.35 + blendWidth) {
    const t = (edgeDist - 1.35) / blendWidth;
    const smooth = t * t * (3 - 2 * t);
    return (baseRoadY - 0.16) * (1 - smooth) + baseH * smooth;
  }

  return baseH;
}
