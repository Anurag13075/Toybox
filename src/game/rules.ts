import {
  createDefaultCustomizations,
  createDefaultUpgrades,
  DEFAULT_SAVE,
  DEFAULT_SETTINGS,
  GameMode,
  GameSettings,
  LicenseRank,
  SaveProfile,
  VEHICLE_ORDER,
  VehicleId,
  VehicleSpec,
  VehicleUpgrades,
} from './types';

export const UPGRADE_COSTS: readonly number[] = [120, 260, 480];
export const MAX_UPGRADE_LEVEL = UPGRADE_COSTS.length;

export function getUpgradeCost(currentLevel: number): number | null {
  if (!Number.isFinite(currentLevel) || currentLevel < 0 || currentLevel >= MAX_UPGRADE_LEVEL) {
    return null;
  }
  return UPGRADE_COSTS[Math.floor(currentLevel)] ?? null;
}

export function computeRaceBoltsReward(
  mode: GameMode,
  position: number,
  flowScore: number,
  stuntsLanded: number
): number {
  const base =
    mode === 'train_duel' || mode === 'rival_showdown'
      ? position === 1
        ? 240
        : 95
      : position === 1
      ? 220
      : position === 2
      ? 165
      : position === 3
      ? 125
      : 85;
  const flowBonus = Math.min(180, Math.floor(Math.max(0, flowScore) / 45));
  const stuntBonus = Math.min(100, Math.max(0, stuntsLanded) * 20);
  return base + flowBonus + stuntBonus;
}

export function getEffectiveVehicleStats(
  spec: VehicleSpec,
  upgrades?: VehicleUpgrades
): {
  statSpeed: number;
  statAccel: number;
  statDrift: number;
  statOffroad: number;
} {
  const eng = upgrades?.engine ?? 0;
  const trb = upgrades?.turbo ?? 0;
  const hnd = upgrades?.handling ?? 0;
  const sus = upgrades?.suspension ?? 0;
  return {
    statSpeed: Math.min(100, spec.statSpeed + eng * 4 + trb * 2),
    statAccel: Math.min(100, spec.statAccel + eng * 2 + trb * 4),
    statDrift: Math.min(100, spec.statDrift + hnd * 5),
    statOffroad: Math.min(100, spec.statOffroad + sus * 5),
  };
}

export function computeVehicleLevel(upgrades?: VehicleUpgrades): number {
  if (!upgrades) return 1;
  const total =
    Math.max(0, upgrades.engine) +
    Math.max(0, upgrades.turbo) +
    Math.max(0, upgrades.handling) +
    Math.max(0, upgrades.suspension);
  return Math.max(1, Math.min(10, 1 + Math.round((total / (MAX_UPGRADE_LEVEL * 4)) * 9)));
}

export function getGarageBreakdown(
  spec: VehicleSpec,
  upgrades?: VehicleUpgrades
): {
  speed: number;
  handling: number;
  boost: number;
  airTricks: number;
} {
  const eng = upgrades?.engine ?? 0;
  const trb = upgrades?.turbo ?? 0;
  const hnd = upgrades?.handling ?? 0;
  const sus = upgrades?.suspension ?? 0;
  return {
    speed: Math.min(100, Math.round(spec.statSpeed * 0.84 + eng * 5 + trb * 2)),
    handling: Math.min(100, Math.round(spec.statDrift * 0.88 + hnd * 5)),
    boost: Math.min(100, Math.round(spec.statAccel * 0.78 + trb * 6 + eng * 2)),
    airTricks: Math.min(100, Math.round(spec.jumpBoost * 68 + sus * 6)),
  };
}

export function formatRaceTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec) || sec < 0) {
    return '--:--.---';
  }
  const totalMs = Math.round(sec * 1000);
  const mins = Math.floor(totalMs / 60000);
  const remMs = totalMs % 60000;
  const secs = Math.floor(remMs / 1000);
  const ms = remMs % 1000;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function formatHudTimer(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec) || sec < 0) {
    return '--:--.-';
  }
  const totalTenths = Math.floor(sec * 10);
  const mins = Math.floor(totalTenths / 600);
  const remTenths = totalTenths % 600;
  const secs = Math.floor(remTenths / 10);
  const tenths = remTenths % 10;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatExploreTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec) || sec < 0) {
    return '00:00';
  }
  const totalSecs = Math.floor(sec);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function evaluateRaceMedal(
  mode: GameMode,
  position: number,
  _totalTimeSec: number
): 'gold' | 'silver' | 'bronze' | 'none' {
  if (mode === 'train_duel' || mode === 'rival_showdown') {
    return position === 1 ? 'gold' : 'bronze';
  }
  if (position === 1) return 'gold';
  if (position === 2) return 'silver';
  if (position === 3) return 'bronze';
  return 'none';
}

export function computeLicenseRank(save: SaveProfile): {
  rank: LicenseRank;
  points: number;
  nextThreshold: number | null;
} {
  const points =
    save.trophies * 10 +
    save.collectedStars.length * 8 +
    save.discoveredLandmarks.length * 10 +
    save.rivalsDefeated.length * 20 +
    save.trainDuelWins * 25;

  if (points >= 220) return { rank: 'Toybox Legend', points, nextThreshold: null };
  if (points >= 140) return { rank: 'Playground Master', points, nextThreshold: 220 };
  if (points >= 75) return { rank: 'Valley Pro', points, nextThreshold: 140 };
  if (points >= 25) return { rank: 'Club Racer', points, nextThreshold: 75 };
  return { rank: 'Rookie', points, nextThreshold: 25 };
}

export function getLapEvolutionLabel(lap: number, mode: GameMode): string {
  if (mode === 'free_drive') return 'OPEN PLAYGROUND · EXPLORE & DISCOVER';
  if (mode === 'rival_showdown') {
    return lap >= 2 ? 'FINAL LAP • 1v1 DUEL!' : 'SUNSET SHOWDOWN • 1v1 DUEL!';
  }
  if (mode === 'train_duel') {
    return lap >= 2 ? 'FINAL SPRINT · BEAT THE EXPRESS!' : 'EXPRESS DUEL · OUTRUN THE TRAIN!';
  }
  if (lap >= 3) return 'FINAL LAP · SKYWAY STUNT BRIDGE OPEN!';
  if (lap === 2) return 'LAP 2 · SANDCASTLE ARCH & LOOP ACTIVE!';
  return 'LAP 1 · DISCOVER MECHANISMS & BUILD FLOW';
}

function clampUpgradeTier(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(MAX_UPGRADE_LEVEL, Math.floor(v)));
}

export function parseSaveProfile(raw: string | null): SaveProfile {
  const baseCustom = createDefaultCustomizations();
  const baseUpgrades = createDefaultUpgrades();
  if (!raw) return { ...DEFAULT_SAVE, customizations: baseCustom, upgrades: baseUpgrades };
  try {
    const parsed = JSON.parse(raw) as Partial<SaveProfile>;
    const mergedCustom = createDefaultCustomizations();
    if (parsed.customizations) {
      for (const id of VEHICLE_ORDER) {
        if (parsed.customizations[id]) {
          mergedCustom[id] = { ...mergedCustom[id], ...parsed.customizations[id] };
        }
      }
    }
    const mergedUpgrades = createDefaultUpgrades();
    if (parsed.upgrades) {
      for (const id of VEHICLE_ORDER) {
        const upg = parsed.upgrades[id];
        if (upg) {
          mergedUpgrades[id] = {
            engine: clampUpgradeTier(upg.engine),
            turbo: clampUpgradeTier(upg.turbo),
            handling: clampUpgradeTier(upg.handling),
            suspension: clampUpgradeTier(upg.suspension),
          };
        }
      }
    }

    const selectedVehicle: VehicleId =
      parsed.selectedVehicle && VEHICLE_ORDER.includes(parsed.selectedVehicle)
        ? parsed.selectedVehicle
        : 'thunder_buggy';

    return {
      selectedVehicle,
      unlockedVehicles: [...VEHICLE_ORDER],
      customizations: mergedCustom,
      upgrades: mergedUpgrades,
      bolts:
        typeof parsed.bolts === 'number' && Number.isFinite(parsed.bolts)
          ? Math.max(0, Math.floor(parsed.bolts))
          : DEFAULT_SAVE.bolts,
      trophies: typeof parsed.trophies === 'number' ? Math.max(0, parsed.trophies) : 0,
      racesCompleted: typeof parsed.racesCompleted === 'number' ? parsed.racesCompleted : 0,
      wins: typeof parsed.wins === 'number' ? parsed.wins : 0,
      trainDuelWins: typeof parsed.trainDuelWins === 'number' ? parsed.trainDuelWins : 0,
      rivalsDefeated: Array.isArray(parsed.rivalsDefeated) ? parsed.rivalsDefeated : [],
      collectedStars: Array.isArray(parsed.collectedStars) ? parsed.collectedStars : [],
      discoveredLandmarks: Array.isArray(parsed.discoveredLandmarks) ? parsed.discoveredLandmarks : [],
      bestLapByTrack: parsed.bestLapByTrack ?? {},
      bestRaceByTrack: parsed.bestRaceByTrack ?? {},
    };
  } catch {
    return { ...DEFAULT_SAVE, customizations: baseCustom, upgrades: baseUpgrades };
  }
}

export function parseSettings(raw: string | null): GameSettings {
  if (!raw) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    const cam = parsed.cameraPreset;
    const validCam = cam === 'hero' || cam === 'wide' || cam === 'miniature' ? cam : 'hero';
    return { ...DEFAULT_SETTINGS, ...parsed, cameraPreset: validCam };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
