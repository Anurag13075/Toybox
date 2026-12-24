export type GamePhase = 'title' | 'garage' | 'countdown' | 'racing' | 'paused' | 'results';

export type TrackId = 'sunshine_gp';

export type GameMode = 'grand_prix' | 'train_duel' | 'rival_showdown' | 'free_drive';

export type VehicleId = 'thunder_buggy' | 'drift_fox' | 'velocity_x' | 'mud_monster';

export type SurfaceType =
  | 'asphalt'
  | 'grass'
  | 'wood_bridge'
  | 'stone_tunnel'
  | 'banked_wood'
  | 'wet_sprinkler'
  | 'shallow_water'
  | 'cave_stone'
  | 'sand';

export type RimFinish = 'gold' | 'chrome' | 'matte_black' | 'cyan_alloy';
export type AntennaTopper = 'orb' | 'bolt' | 'flag' | 'star';
export type DecalStyle = 'lightning' | 'stripes' | 'checkers' | 'rally';
export type LiveryId = 'lime_burst' | 'thunder_bolt' | 'pixel_wave' | 'retro_racer';
export type TireStyle = 'knobby' | 'redline' | 'neon_cyan';
export type SpringStyle = 'gold' | 'crimson' | 'cyan_glow';
export type SpoilerStyle = 'carbon' | 'racing_red' | 'holo_cyan';
export type BoostTrailStyle = 'electric_blue' | 'solar_gold' | 'hyper_pink';

export type GraphicsQuality = 'auto' | 'low' | 'medium' | 'high';
export type DifficultyLevel = 'rookie' | 'pro' | 'legend';
export type CameraPreset = 'hero' | 'wide' | 'miniature';

export type LicenseRank =
  | 'Rookie'
  | 'Club Racer'
  | 'Valley Pro'
  | 'Playground Master'
  | 'Toybox Legend';

export interface VehicleCustomization {
  paintHex: string;
  accentHex: string;
  rimFinish: RimFinish;
  antennaTopper: AntennaTopper;
  decalStyle: DecalStyle;
  liveryId: LiveryId;
  tireStyle: TireStyle;
  springStyle: SpringStyle;
  spoilerStyle: SpoilerStyle;
  boostTrail: BoostTrailStyle;
}

export interface LiveryPreset {
  id: LiveryId;
  name: string;
  paintHex: string;
  accentHex: string;
  antennaHex: string;
  decalStyle: DecalStyle;
}

export const LIVERY_PRESETS: LiveryPreset[] = [
  {
    id: 'lime_burst',
    name: 'LIME BURST',
    paintHex: '#7ed926',
    accentHex: '#facc15',
    antennaHex: '#f472b6',
    decalStyle: 'lightning',
  },
  {
    id: 'thunder_bolt',
    name: 'THUNDER BOLT',
    paintHex: '#1d7af2',
    accentHex: '#facc15',
    antennaHex: '#38bdf8',
    decalStyle: 'lightning',
  },
  {
    id: 'pixel_wave',
    name: 'PIXEL WAVE',
    paintHex: '#7c3aed',
    accentHex: '#22d3ee',
    antennaHex: '#ec4899',
    decalStyle: 'checkers',
  },
  {
    id: 'retro_racer',
    name: 'RETRO RACER',
    paintHex: '#f5efe0',
    accentHex: '#f97316',
    antennaHex: '#f59e0b',
    decalStyle: 'stripes',
  },
];

export type VehicleUpgradeKey = 'engine' | 'turbo' | 'handling' | 'suspension';

export interface VehicleUpgrades {
  engine: number; // 0..3
  turbo: number; // 0..3
  handling: number; // 0..3
  suspension: number; // 0..3
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  role: string;
  worldTrait: string;
  tagline: string;
  defaultPaint: string;
  defaultAccent: string;
  defaultLivery: LiveryId;
  unlockTrophies: number;
  maxSpeed: number;
  boostMaxSpeed: number;
  accelForce: number;
  brakeForce: number;
  turnRate: number;
  normalGrip: number;
  driftGrip: number;
  offroadRetention: number;
  waterRetention: number;
  jumpBoost: number;
  airSpinRate: number;
  suspensionStiffness: number;
  mass: number;
  statSpeed: number;
  statAccel: number;
  statDrift: number;
  statOffroad: number;
}

export const VEHICLE_ORDER: VehicleId[] = [
  'thunder_buggy',
  'drift_fox',
  'velocity_x',
  'mud_monster',
];

export const VEHICLE_SPECS: Record<VehicleId, VehicleSpec> = {
  thunder_buggy: {
    id: 'thunder_buggy',
    name: 'Thunder Buggy',
    role: 'Aerial Competition Buggy',
    worldTrait: 'Sky Jumper · +18% Ramp Launch & Rapid 360° Air Tricks',
    tagline: '1/8th scale lime championship buggy with helical coilovers & soaring aerial balance.',
    defaultPaint: '#7ed926',
    defaultAccent: '#facc15',
    defaultLivery: 'lime_burst',
    unlockTrophies: 0,
    maxSpeed: 40.5,
    boostMaxSpeed: 54.0,
    accelForce: 31.2,
    brakeForce: 42.5,
    turnRate: 2.42,
    normalGrip: 9.6,
    driftGrip: 2.7,
    offroadRetention: 0.84,
    waterRetention: 0.72,
    jumpBoost: 1.18,
    airSpinRate: 5.4,
    suspensionStiffness: 1.05,
    mass: 1.0,
    statSpeed: 86,
    statAccel: 88,
    statDrift: 88,
    statOffroad: 82,
  },
  drift_fox: {
    id: 'drift_fox',
    name: 'Drift Fox',
    role: 'Widebody Apex Rally',
    worldTrait: 'Drift Master · 30% faster Ultra Drift & Skyway wall-ride boost',
    tagline: 'Flared solar-orange rally coupe tuned for effortless apex drift chains & Domino cuts.',
    defaultPaint: '#f97316',
    defaultAccent: '#fef08a',
    defaultLivery: 'retro_racer',
    unlockTrophies: 0,
    maxSpeed: 39.8,
    boostMaxSpeed: 53.5,
    accelForce: 32.2,
    brakeForce: 43.5,
    turnRate: 2.68,
    normalGrip: 8.9,
    driftGrip: 2.18,
    offroadRetention: 0.8,
    waterRetention: 0.7,
    jumpBoost: 1.06,
    airSpinRate: 4.9,
    suspensionStiffness: 1.15,
    mass: 0.96,
    statSpeed: 84,
    statAccel: 93,
    statDrift: 99,
    statOffroad: 78,
  },
  velocity_x: {
    id: 'velocity_x',
    name: 'Velocity X',
    role: 'Formula-RC Aero',
    worldTrait: 'Windmill Overdrive · Blistering top speed & double surge duration',
    tagline: 'Low-slung cobalt aero prototype built to shatter Valley speed traps & beat the Express.',
    defaultPaint: '#1d7af2',
    defaultAccent: '#facc15',
    defaultLivery: 'thunder_bolt',
    unlockTrophies: 0,
    maxSpeed: 43.8,
    boostMaxSpeed: 57.5,
    accelForce: 29.6,
    brakeForce: 43.0,
    turnRate: 2.32,
    normalGrip: 10.8,
    driftGrip: 3.0,
    offroadRetention: 0.72,
    waterRetention: 0.62,
    jumpBoost: 1.02,
    airSpinRate: 4.5,
    suspensionStiffness: 1.32,
    mass: 0.92,
    statSpeed: 99,
    statAccel: 86,
    statDrift: 82,
    statOffroad: 66,
  },
  mud_monster: {
    id: 'mud_monster',
    name: 'Mud Monster',
    role: 'All-Terrain Trophy Truck',
    worldTrait: 'Creek Crusher · Zero slowdown through Crystal Creek & Waterfall Cave',
    tagline: 'Long-travel Baja truck with oversized chevron tires that storm riverbeds & dominoes.',
    defaultPaint: '#65a30d',
    defaultAccent: '#facc15',
    defaultLivery: 'pixel_wave',
    unlockTrophies: 0,
    maxSpeed: 39.2,
    boostMaxSpeed: 52.8,
    accelForce: 31.8,
    brakeForce: 40.5,
    turnRate: 2.28,
    normalGrip: 9.2,
    driftGrip: 2.55,
    offroadRetention: 0.98,
    waterRetention: 0.96,
    jumpBoost: 1.14,
    airSpinRate: 4.2,
    suspensionStiffness: 0.84,
    mass: 1.38,
    statSpeed: 82,
    statAccel: 91,
    statDrift: 84,
    statOffroad: 99,
  },
};

export const PAINT_SWATCHES: Array<{ name: string; hex: string; accent: string }> = [
  { name: 'Crimson', hex: '#d91e2b', accent: '#facc15' },
  { name: 'Cobalt', hex: '#0284c7', accent: '#38bdf8' },
  { name: 'Solar Orange', hex: '#f97316', accent: '#fef08a' },
  { name: 'Volt Lime', hex: '#65a30d', accent: '#facc15' },
  { name: 'Hyper Rose', hex: '#e11d74', accent: '#fef08a' },
  { name: 'Royal Violet', hex: '#7c3aed', accent: '#fbbf24' },
  { name: 'Trophy Gold', hex: '#d97706', accent: '#0f172a' },
  { name: 'Pearl White', hex: '#f1f5f9', accent: '#d91e2b' },
];

export interface TrackMeta {
  id: TrackId;
  name: string;
  shortName: string;
  subtitle: string;
  laps: number;
  goldTimeSec: number;
  silverTimeSec: number;
  bronzeTimeSec: number;
}

export const FLAGSHIP_TRACK: TrackMeta = {
  id: 'sunshine_gp',
  name: 'Sunshine Valley Grand Prix',
  shortName: 'Sunshine Valley',
  subtitle: 'Living Playground · Drawbridge · Waterfall Cave · Castle Summit · Express Train',
  laps: 3,
  goldTimeSec: 84,
  silverTimeSec: 98,
  bronzeTimeSec: 114,
};

export interface AiRacerProfile {
  id: string;
  name: string;
  title: string;
  signatureStyle: string;
  vehicleId: VehicleId;
  paintHex: string;
  accentHex: string;
  paceSkill: number;
  aggression: number;
  driftTendency: number;
  shortcutAffinity: number;
  preferredOffset: number;
}

export const AI_OPPONENTS: AiRacerProfile[] = [
  {
    id: 'ai_bolt',
    name: 'Captain Bolt',
    title: 'Speedway Ace',
    signatureStyle: 'Dominates straights & chases Windmill Surge pads',
    vehicleId: 'velocity_x',
    paintHex: '#0284c7',
    accentHex: '#38bdf8',
    paceSkill: 1.0,
    aggression: 0.82,
    driftTendency: 0.72,
    shortcutAffinity: 0.65,
    preferredOffset: -0.2,
  },
  {
    id: 'ai_pixel',
    name: 'Queen Pixel',
    title: 'Apex Drift Champion',
    signatureStyle: 'Chains Ultra Drifts & rides the Timber Skyway wall',
    vehicleId: 'drift_fox',
    paintHex: '#e11d74',
    accentHex: '#fef08a',
    paceSkill: 0.97,
    aggression: 0.68,
    driftTendency: 0.94,
    shortcutAffinity: 0.5,
    preferredOffset: 0.24,
  },
  {
    id: 'ai_turbo',
    name: 'Baron Turbo',
    title: 'Shortcut Hunter',
    signatureStyle: 'Smashes Domino Cascades & storms off-road creek cuts',
    vehicleId: 'mud_monster',
    paintHex: '#65a30d',
    accentHex: '#facc15',
    paceSkill: 0.94,
    aggression: 0.76,
    driftTendency: 0.58,
    shortcutAffinity: 0.95,
    preferredOffset: -0.32,
  },
  {
    id: 'ai_nova',
    name: 'Nova',
    title: 'Stunt Daredevil',
    signatureStyle: 'Hunts jump ramps & Final-Lap Skyway launches',
    vehicleId: 'thunder_buggy',
    paintHex: '#7c3aed',
    accentHex: '#fbbf24',
    paceSkill: 0.91,
    aggression: 0.62,
    driftTendency: 0.74,
    shortcutAffinity: 0.8,
    preferredOffset: 0.3,
  },
  {
    id: 'ai_dash',
    name: 'Dash',
    title: 'Festival Wildcard',
    signatureStyle: 'Drafts rivals closely & saves turbo for the finish',
    vehicleId: 'drift_fox',
    paintHex: '#f97316',
    accentHex: '#ffffff',
    paceSkill: 0.88,
    aggression: 0.55,
    driftTendency: 0.86,
    shortcutAffinity: 0.45,
    preferredOffset: 0.04,
  },
];

export interface DiscoveryLandmarkDef {
  id: string;
  name: string;
  hint: string;
  x: number;
  z: number;
  radius: number;
}

export const VALLEY_LANDMARKS: DiscoveryLandmarkDef[] = [
  {
    id: 'waterfall_cave',
    name: 'Crystal Waterfall Grotto',
    hint: 'Drive straight through the cascading Castle Cliff waterfall!',
    x: 6,
    z: -88,
    radius: 11.5,
  },
  {
    id: 'grand_treehouse',
    name: 'THE TREEHOUSE CANOPY',
    hint: 'Climb the wooden plank ramps around the Ancient Oak to reach the lit Treehouse Canopy!',
    x: -24,
    z: 22,
    radius: 16.5,
  },
  {
    id: 'castle_overlook',
    name: 'CASTLE PLAYGROUND SANDBOX',
    hint: 'Blast through the drive-through Sandcastle Arch & Wooden 360° Loop-de-Loop!',
    x: 42,
    z: -74,
    radius: 15.5,
  },
  {
    id: 'watermill_cove',
    name: 'CRYSTAL WATERMILL COVE',
    hint: 'Splash down to the spinning wooden paddlewheel along Crystal Creek.',
    x: 2,
    z: -20,
    radius: 12.5,
  },
];

export interface StarCoreDef {
  id: string;
  label: string;
  x: number;
  yOffset: number;
  z: number;
  elevatedY?: number;
}

export const VALLEY_STAR_CORES: StarCoreDef[] = [
  { id: 'star_waterfall', label: 'Waterfall Grotto Star', x: 6, yOffset: 1.5, z: -86 },
  { id: 'star_drawbridge', label: 'Drawbridge Arch Star', x: -34, yOffset: 2.2, z: -32 },
  { id: 'star_treehouse', label: 'Treehouse Canopy Star', x: -24, yOffset: 1.5, z: 12.5, elevatedY: 7.4 },
  { id: 'star_picnic_park', label: 'Picnic Ramp Park Star', x: -12, yOffset: 1.4, z: 22, elevatedY: 3.1 },
  { id: 'star_castle', label: 'Sandcastle Arch Star', x: 52, yOffset: 2.1, z: -70 },
  { id: 'star_windmill', label: 'Windmill Surge Star', x: 84, yOffset: 1.6, z: -28 },
  { id: 'star_skyway', label: 'Timber Skyway Apex Star', x: 78, yOffset: 2.4, z: 10 },
  { id: 'star_creek_duck', label: 'Rubber Duck Creek Star', x: -8, yOffset: 1.2, z: -34 },
];

export interface GameSettings {
  quality: GraphicsQuality;
  difficulty: DifficultyLevel;
  cameraPreset: CameraPreset;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  reducedShake: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  quality: 'auto',
  difficulty: 'pro',
  cameraPreset: 'hero',
  musicVolume: 0.42,
  sfxVolume: 0.72,
  muted: false,
  reducedShake: false,
};

export interface SaveProfile {
  selectedVehicle: VehicleId;
  unlockedVehicles: VehicleId[];
  customizations: Record<VehicleId, VehicleCustomization>;
  upgrades: Record<VehicleId, VehicleUpgrades>;
  bolts: number;
  trophies: number;
  racesCompleted: number;
  wins: number;
  trainDuelWins: number;
  rivalsDefeated: string[];
  collectedStars: string[];
  discoveredLandmarks: string[];
  bestLapByTrack: Partial<Record<TrackId, number>>;
  bestRaceByTrack: Partial<Record<TrackId, number>>;
}

export function createDefaultCustomizations(): Record<VehicleId, VehicleCustomization> {
  const out = {} as Record<VehicleId, VehicleCustomization>;
  for (const id of VEHICLE_ORDER) {
    const spec = VEHICLE_SPECS[id];
    out[id] = {
      paintHex: spec.defaultPaint,
      accentHex: spec.defaultAccent,
      rimFinish: id === 'thunder_buggy' ? 'matte_black' : id === 'drift_fox' ? 'gold' : 'chrome',
      antennaTopper: 'orb',
      decalStyle: id === 'drift_fox' ? 'stripes' : id === 'mud_monster' ? 'rally' : 'lightning',
      liveryId: spec.defaultLivery,
      tireStyle: id === 'velocity_x' ? 'neon_cyan' : id === 'drift_fox' ? 'redline' : 'knobby',
      springStyle: id === 'drift_fox' ? 'crimson' : id === 'velocity_x' ? 'cyan_glow' : 'gold',
      spoilerStyle: id === 'drift_fox' ? 'racing_red' : id === 'velocity_x' ? 'holo_cyan' : 'carbon',
      boostTrail: id === 'drift_fox' ? 'solar_gold' : id === 'mud_monster' ? 'hyper_pink' : 'electric_blue',
    };
  }
  return out;
}

export function createDefaultUpgrades(): Record<VehicleId, VehicleUpgrades> {
  const out = {} as Record<VehicleId, VehicleUpgrades>;
  for (const id of VEHICLE_ORDER) {
    out[id] = { engine: 0, turbo: 0, handling: 0, suspension: 0 };
  }
  return out;
}

export const DEFAULT_SAVE: SaveProfile = {
  selectedVehicle: 'thunder_buggy',
  unlockedVehicles: [...VEHICLE_ORDER],
  customizations: createDefaultCustomizations(),
  upgrades: createDefaultUpgrades(),
  bolts: 180,
  trophies: 0,
  racesCompleted: 0,
  wins: 0,
  trainDuelWins: 0,
  rivalsDefeated: [],
  collectedStars: [],
  discoveredLandmarks: [],
  bestLapByTrack: {},
  bestRaceByTrack: {},
};

export interface FlowEventToast {
  id: number;
  label: string;
  points: number;
  accent: 'cyan' | 'gold' | 'amber' | 'emerald';
}

export interface StandingEntry {
  id: string;
  name: string;
  position: number;
  paintHex: string;
  isPlayer: boolean;
  finished: boolean;
  finishTimeSec: number | null;
  gapSec: number;
}

export interface MinimapDot {
  id: string;
  x: number;
  y: number;
  yaw: number;
  paintHex: string;
  isPlayer: boolean;
}

export interface MinimapStar {
  id: string;
  x: number;
  y: number;
  collected: boolean;
}

export interface MinimapLandmark {
  id: string;
  kind: 'castle' | 'loop' | 'treehouse';
  x: number;
  y: number;
}

export interface AirTrickBanner {
  id: number;
  points: number;
  headline: string;
  detail: string;
  combo: number;
}

export interface LivingCircuitStatus {
  trainCrossingSoon: boolean;
  windmillBoostActive: boolean;
  drawbridgeLowered: boolean;
  dominoesCleared: boolean;
  skywayFinalLapOpen: boolean;
  lapPhaseLabel: string;
  zoneName: string;
  trainDuelProgress?: number; // 0..100% progress of the Express Train in Train Duel mode
  playerDuelProgress?: number; // 0..100% progress of player in Train Duel mode
  activeRivalName?: string;
  starsCollectedCount: number;
  totalStarsCount: number;
  landmarksFoundCount: number;
  totalLandmarksCount: number;
}

export interface RivalScreenTag {
  id: string;
  name: string;
  position: number;
  xPct: number;
  yPct: number;
  paintHex: string;
  distanceM: number;
}

export interface RaceResultsSummary {
  mode: GameMode;
  trackId: TrackId;
  playerPosition: number;
  totalTimeSec: number;
  bestLapSec: number | null;
  medal: 'gold' | 'silver' | 'bronze' | 'none';
  flowScore: number;
  maxFlowCombo: number;
  stuntsLanded: number;
  trophiesEarned: number;
  boltsEarned: number;
  headline: string;
  rivalDefeatedId?: string;
  standings: StandingEntry[];
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  trackId: TrackId;
  countdownValue: number;
  lap: number;
  totalLaps: number;
  raceTimeSec: number;
  bestLapSec: number | null;
  speedKmh: number;
  boostPercent: number;
  isBoosting: boolean;
  isDrifting: boolean;
  isAirborne: boolean;
  isWallRiding: boolean;
  driftTier: 0 | 1 | 2 | 3;
  flowCombo: number;
  flowScore: number;
  wrongWay: boolean;
  standings: StandingEntry[];
  rivalTags: RivalScreenTag[];
  minimapPath: string;
  minimapStart: { x: number; y: number };
  minimapDots: MinimapDot[];
  minimapStars: MinimapStar[];
  minimapLandmarks: MinimapLandmark[];
  activeEvent: FlowEventToast | null;
  airTrickBanner: AirTrickBanner | null;
  lapBanner: string | null;
  areaDiscoveryBanner: string | null;
  elevationMeters: number;
  elevationRatio: number;
  nearbyStarDistM: number | null;
  livingCircuit: LivingCircuitStatus;
  results: RaceResultsSummary | null;
}
