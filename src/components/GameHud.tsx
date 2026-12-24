import React from 'react';
import {
  Camera,
  Pause,
  RotateCcw,
  Star,
  TrainFront,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { TouchInputState } from '../game/engine';
import { formatExploreTime, formatHudTimer } from '../game/rules';
import { CameraPreset, GameSettings, HudSnapshot } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  settings: GameSettings;
  onPause: () => void;
  onResetCar: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onTouchInput: (partial: Partial<TouchInputState>) => void;
}

function cameraLabel(preset: CameraPreset): string {
  if (preset === 'hero') return 'HERO';
  if (preset === 'wide') return 'WIDE';
  return 'MINI';
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  settings,
  onPause,
  onResetCar,
  onCycleCamera,
  onToggleMute,
  onTouchInput,
}) => {
  const playerStanding = hud.standings.find((s) => s.isPlayer);
  const lc = hud.livingCircuit;
  const isFreeDrive = hud.mode === 'free_drive';
  const isShowdown = hud.mode === 'rival_showdown';
  const isGrandPrix = hud.mode === 'grand_prix';
  const isTrainDuel = hud.mode === 'train_duel';

  const boostCells = 14;
  const filledBoostCells = Math.round((hud.boostPercent / 100) * boostCells);
  const speedRatio = Math.min(1, hud.speedKmh / 165);
  const tachArcLen = 226;
  const tachFillLen = Math.round(speedRatio * tachArcLen);
  const needleAngleDeg = -130 + speedRatio * 260;

  const modeHeaderText = isShowdown
    ? `SHOWDOWN • vs ${(lc.activeRivalName ?? 'CAPTAIN BOLT').toUpperCase()}`
    : isFreeDrive
    ? 'FREE DRIVE • PLAYGROUND EXPLORATION'
    : isTrainDuel
    ? 'EXPRESS DUEL • STEAM TRAIN'
    : 'GRAND PRIX • CASTLE PLAYGROUND';

  const boostStatusText =
    hud.isAirborne && hud.isBoosting
      ? 'AIR BOOST ACTIVE'
      : hud.isBoosting
      ? 'TURBO SURGE ACTIVE!'
      : hud.boostPercent >= 90
      ? 'MAX BOOST AVAILABLE'
      : hud.boostPercent >= 22
      ? 'BOOST READY! (SHIFT)'
      : 'DRIFT OR STUNT TO CHARGE';

  const topStandings = (() => {
    const top = hud.standings.slice(0, 4);
    const hasPlayer = top.some((e) => e.isPlayer);
    if (hasPlayer || !playerStanding) return top;
    return [...hud.standings.slice(0, 3), playerStanding];
  })();

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-5 select-none">
      {/* FLOATING 3D-PROJECTED RIVAL NAMEPLATES */}
      {hud.phase === 'racing' && hud.rivalTags.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
          {hud.rivalTags.map((tag) => (
            <div
              key={tag.id}
              style={{
                left: `${tag.xPct}%`,
                top: `${tag.yPct}%`,
                transform: 'translate(-50%, -100%)',
              }}
              className="absolute flex items-center gap-1.5 rounded-lg border border-white/40 bg-[#0b162e]/92 px-2 py-0.5 text-[10px] font-black text-white shadow-[0_4px_12px_rgba(0,0,0,0.55)]"
            >
              <span
                className="flex h-4 w-4 items-center justify-center rounded text-[9px] font-black text-slate-950"
                style={{ backgroundColor: tag.paintHex }}
              >
                {tag.position}
              </span>
              <span className="max-w-[92px] truncate tracking-wide">{tag.name}</span>
            </div>
          ))}
        </div>
      )}

      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-4">
        {/* TOP-LEFT: Mode Plaque + Standings / 1v1 Duel Bars / 8-Star Tracker */}
        <div className="flex w-[224px] flex-col gap-1.5 sm:w-[244px]">
          <div className="rounded-lg border border-sky-300/45 bg-[#0b162e]/92 px-3 py-1 text-[10px] font-black tracking-[0.11em] text-amber-200 uppercase shadow-[0_6px_16px_rgba(0,0,0,0.45)]">
            {modeHeaderText}
          </div>

          {/* 1v1 SHOWDOWN DUAL RANK BARS */}
          {isShowdown && (
            <div className="flex flex-col gap-1.5">
              {hud.standings.slice(0, 2).map((entry) => {
                const isFirst = entry.position === 1;
                const gapText =
                  entry.gapSec && entry.gapSec > 0 ? `+${entry.gapSec.toFixed(1)}s` : 'LEAD';
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between rounded-xl border-2 px-3 py-1.5 shadow-[0_6px_18px_rgba(0,0,0,0.45)] ${
                      entry.isPlayer
                        ? 'border-amber-200 bg-amber-400 text-slate-950'
                        : 'border-sky-300/70 bg-[#14539a]/95 text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base font-black italic leading-none tabular-nums">
                        {entry.position}
                      </span>
                      <span className="truncate text-xs font-black italic uppercase tracking-wide">
                        {entry.isPlayer ? 'YOU' : entry.name}
                      </span>
                    </div>
                    <span
                      className={`text-[11px] font-black tabular-nums ${
                        entry.isPlayer
                          ? 'text-slate-900'
                          : isFirst
                          ? 'text-amber-200'
                          : 'text-sky-100'
                      }`}
                    >
                      {gapText}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* GRAND PRIX 4-RACER STANDINGS */}
          {isGrandPrix && (
            <div className="flex flex-col gap-1 rounded-xl border border-sky-300/35 bg-[#0b162e]/90 p-1.5 shadow-[0_8px_22px_rgba(0,0,0,0.45)]">
              {topStandings.map((entry) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1 text-[11px] font-black ${
                    entry.isPlayer
                      ? 'bg-amber-400 text-slate-950 shadow'
                      : 'bg-[#122447]/85 text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-3 text-center tabular-nums">{entry.position}</span>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/70"
                      style={{ backgroundColor: entry.paintHex }}
                    />
                    <span className="truncate">{entry.name}</span>
                  </div>
                  {entry.position > 1 && entry.gapSec !== undefined && entry.gapSec > 0 && (
                    <span
                      className={`text-[10px] font-extrabold tabular-nums ${
                        entry.isPlayer ? 'text-slate-900' : 'text-sky-200/80'
                      }`}
                    >
                      +{entry.gapSec.toFixed(1)}s
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* FREE DRIVE 8-STAR EXPLORATION TRACKER */}
          {isFreeDrive && (
            <div className="rounded-xl border border-amber-300/55 bg-[#0b162e]/92 px-3 py-2 shadow-[0_8px_20px_rgba(0,0,0,0.45)]">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10px] font-black tracking-[0.12em] text-amber-300 uppercase">
                  FIND {lc.totalStarsCount} STARS
                </span>
                <span className="text-xs font-black tabular-nums text-white">
                  {lc.starsCollectedCount} / {lc.totalStarsCount}
                </span>
              </div>
              <div className="grid grid-cols-8 gap-1">
                {Array.from({ length: lc.totalStarsCount }).map((_, idx) => {
                  const found = idx < lc.starsCollectedCount;
                  return (
                    <Star
                      key={idx}
                      className={`h-4 w-4 ${
                        found
                          ? 'fill-amber-300 text-amber-200 drop-shadow-[0_0_6px_rgba(250,204,21,0.75)]'
                          : 'fill-slate-800 text-slate-600'
                      }`}
                    />
                  );
                })}
              </div>
              {hud.nearbyStarDistM !== null && (
                <div className="mt-1.5 text-[10px] font-bold text-cyan-200">
                  Nearest Star: <span className="font-black text-amber-300">{hud.nearbyStarDistM}m</span>
                </div>
              )}
            </div>
          )}

          {/* EXPRESS TRAIN DUEL PROGRESS */}
          {isTrainDuel &&
            lc.trainDuelProgress !== undefined &&
            lc.playerDuelProgress !== undefined && (
              <div className="rounded-xl border border-amber-300/60 bg-[#0b162e]/92 px-3 py-2 shadow-lg">
                <div className="mb-1 flex justify-between text-[10px] font-black uppercase">
                  <span className="text-cyan-300">YOU {lc.playerDuelProgress}%</span>
                  <span className="text-rose-300">EXPRESS {lc.trainDuelProgress}%</span>
                </div>
                <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="absolute left-0 top-0 h-full bg-rose-500/85"
                    style={{ width: `${lc.trainDuelProgress}%` }}
                  />
                  <div
                    className="absolute left-0 top-0 h-full bg-cyan-400"
                    style={{ width: `${lc.playerDuelProgress}%` }}
                  />
                </div>
              </div>
            )}
        </div>

        {/* TOP-CENTER: Context Banner (Final Lap / Stunt Combo / New Area Discovery / Alerts) */}
        <div className="flex flex-col items-center gap-1.5 max-w-[44%]">
          {hud.wrongWay && hud.phase === 'racing' ? (
            <div className="rounded-xl border-2 border-red-300 bg-red-600/95 px-5 py-1.5 text-sm font-black italic tracking-wider text-white uppercase shadow-xl">
              WRONG WAY — TURN AROUND!
            </div>
          ) : lc.trainCrossingSoon ? (
            <div className="flex items-center gap-1.5 rounded-xl border-2 border-red-400 bg-red-950/95 px-4 py-1.5 text-xs font-black tracking-wider text-red-100 uppercase shadow-lg">
              <TrainFront className="h-4 w-4 text-red-300" />
              STEAM TRAIN CROSSING AHEAD
            </div>
          ) : hud.areaDiscoveryBanner ? (
            <div className="rounded-xl border-2 border-emerald-300/80 bg-[#0b162e]/95 px-4 py-1.5 text-center text-xs font-black italic tracking-wide text-emerald-200 uppercase shadow-[0_8px_22px_rgba(0,0,0,0.55)]">
              {hud.areaDiscoveryBanner}
            </div>
          ) : hud.airTrickBanner ? (
            <div className="rounded-xl border-2 border-amber-300 bg-[#0b162e]/95 px-4 py-1.5 text-center text-xs font-black italic tracking-wide text-amber-300 uppercase shadow-[0_8px_22px_rgba(0,0,0,0.55)]">
              STUNT COMBO x{hud.airTrickBanner.combo} • {hud.airTrickBanner.headline}!
            </div>
          ) : hud.lapBanner ? (
            <div className="rounded-xl border-2 border-amber-300/90 bg-[#0b162e]/95 px-5 py-1.5 text-center text-xs font-black italic tracking-wider text-amber-200 uppercase shadow-[0_8px_22px_rgba(0,0,0,0.55)]">
              {hud.lapBanner}
            </div>
          ) : (
            <div className="rounded-lg border border-sky-300/35 bg-[#0b162e]/88 px-3.5 py-1 text-[10px] font-black tracking-[0.14em] text-sky-100 uppercase shadow">
              {lc.zoneName}
            </div>
          )}

          {/* Compact shortcut active indicators */}
          {(lc.drawbridgeLowered || lc.dominoesCleared) && (
            <div className="flex items-center gap-1.5">
              {lc.drawbridgeLowered && (
                <span className="rounded bg-amber-400 px-2 py-0.5 text-[9px] font-black tracking-wider text-slate-950 uppercase shadow">
                  DRAWBRIDGE OPEN
                </span>
              )}
              {lc.dominoesCleared && (
                <span className="rounded bg-cyan-400 px-2 py-0.5 text-[9px] font-black tracking-wider text-slate-950 uppercase shadow">
                  DOMINO CUT OPEN
                </span>
              )}
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Lap + Race Timer OR Explore Timer + Utility Buttons */}
        <div className="flex flex-col items-end gap-1.5">
          {isFreeDrive ? (
            <div className="rounded-xl border border-sky-300/45 bg-[#0b162e]/92 px-3.5 py-2 text-right shadow-[0_8px_22px_rgba(0,0,0,0.45)]">
              <div className="text-[10px] font-black tracking-[0.1em] text-sky-300 uppercase">
                EXPLORE TIME:{' '}
                <span className="ml-1 text-sm tabular-nums text-white">
                  {formatExploreTime(hud.raceTimeSec)}
                </span>
              </div>
              <div className="mt-0.5 text-[10px] font-black tracking-[0.1em] text-amber-300 uppercase">
                STARS FOUND:{' '}
                <span className="ml-1 tabular-nums text-white">
                  {lc.starsCollectedCount} / {lc.totalStarsCount}
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-sky-300/45 bg-[#0b162e]/92 px-3.5 py-2 text-right shadow-[0_8px_22px_rgba(0,0,0,0.45)]">
              <div className="flex items-baseline justify-end gap-1.5">
                <span className="text-[11px] font-black italic tracking-wider text-sky-300">
                  LAP
                </span>
                <span className="text-lg font-black italic leading-none tabular-nums text-amber-300">
                  {hud.lap}
                </span>
                <span className="text-xs font-extrabold text-sky-200/75">/ {hud.totalLaps}</span>
              </div>
              <div className="mt-0.5 text-xl font-black italic leading-none tabular-nums text-white">
                {formatHudTimer(hud.raceTimeSec)}
              </div>
              {hud.bestLapSec !== null && (
                <div className="mt-0.5 text-[10px] font-extrabold tabular-nums text-amber-300">
                  BEST {formatHudTimer(hud.bestLapSec)}
                </div>
              )}
            </div>
          )}

          {/* Compact Utility Buttons */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onCycleCamera();
              }}
              aria-label="Switch camera view"
              title="Switch camera (C)"
              className="flex items-center gap-1 rounded-lg border border-sky-300/40 bg-[#0b162e]/90 px-2 py-1.5 text-[10px] font-black text-sky-100 shadow transition hover:border-amber-300 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 text-amber-300" />
              {cameraLabel(settings.cameraPreset)}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onResetCar();
              }}
              aria-label="Reset vehicle on track"
              title="Reset car on track (R)"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-300/40 bg-[#0b162e]/90 text-sky-100 shadow transition hover:border-amber-300 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
              title="Toggle audio"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-300/40 bg-[#0b162e]/90 text-sky-100 shadow transition hover:border-amber-300 cursor-pointer"
            >
              {settings.muted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              aria-label="Pause race"
              title="Pause (Esc / P)"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-300/40 bg-[#0b162e]/90 text-sky-100 shadow transition hover:border-amber-300 cursor-pointer"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* CENTER-UPPER: Countdown & Vibrant Neon Air-Trick Popup */}
      <div className="flex flex-col items-center justify-center gap-2">
        {hud.phase === 'countdown' && (
          <div className="text-7xl font-black italic tracking-tight text-amber-300 drop-shadow-[0_6px_20px_rgba(0,0,0,0.85)]">
            {hud.countdownValue > 0 ? hud.countdownValue : 'GO!'}
          </div>
        )}

        {hud.airTrickBanner && hud.phase === 'racing' && (
          <div className="rounded-2xl border-2 border-cyan-300 bg-[#0b162e]/92 px-6 py-2 text-center shadow-[0_0_26px_rgba(34,211,238,0.45)]">
            <div className="text-xl font-black italic tracking-tight text-amber-300 drop-shadow">
              {hud.airTrickBanner.headline}
            </div>
            <div className="text-[11px] font-black tracking-[0.16em] text-cyan-200 uppercase">
              {hud.airTrickBanner.detail}
            </div>
          </div>
        )}

        {!hud.airTrickBanner && hud.activeEvent && hud.phase === 'racing' && (
          <div className="rounded-xl border border-amber-300/80 bg-[#0b162e]/92 px-4 py-1 text-center shadow-xl">
            <span className="text-xs font-black italic tracking-wide text-amber-300">
              {hud.activeEvent.label}
            </span>
            <span className="ml-2 text-xs font-black tabular-nums text-cyan-300">
              +{hud.activeEvent.points}
            </span>
          </div>
        )}
      </div>

      {/* BOTTOM BAR: Circular Minimap | Segmented Neon Boost Bar | Elevation + Circular Tachometer */}
      <div className="flex items-end justify-between gap-4">
        {/* BOTTOM-LEFT: Circular Translucent Dark-Slate Minimap */}
        <div className="flex flex-col items-center gap-1">
          {isFreeDrive && (
            <div className="rounded-md border border-cyan-300/50 bg-[#0b162e]/90 px-2.5 py-0.5 text-[9px] font-black tracking-[0.14em] text-cyan-200 uppercase shadow">
              ELEVATION {hud.elevationMeters.toFixed(1)}M
            </div>
          )}
          <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-full border-[3px] border-sky-300/75 bg-[#0b162e]/90 shadow-[0_8px_24px_rgba(0,0,0,0.58)] sm:h-32 sm:w-32">
            <svg viewBox="0 0 100 100" className="h-full w-full">
              {/* Subtle radar grid ring */}
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#1e3a5f"
                strokeWidth="0.8"
                strokeDasharray="3 3"
              />
              {/* Track outline & bright road ribbon */}
              <path
                d={hud.minimapPath}
                fill="none"
                stroke="#1e3a5f"
                strokeWidth="7.5"
                strokeLinejoin="round"
              />
              <path
                d={hud.minimapPath}
                fill="none"
                stroke="#dbeafe"
                strokeWidth="3.4"
                strokeLinejoin="round"
              />
              {/* Start/Finish pin */}
              <circle
                cx={hud.minimapStart.x * 100}
                cy={hud.minimapStart.y * 100}
                r="2.8"
                fill="#ffffff"
                stroke="#0f172a"
                strokeWidth="1"
              />
              {/* Landmark pins (Castle, Loop, Treehouse) */}
              {hud.minimapLandmarks.map((lm) => (
                <circle
                  key={lm.id}
                  cx={lm.x * 100}
                  cy={lm.y * 100}
                  r="2.4"
                  fill={
                    lm.kind === 'castle'
                      ? '#facc15'
                      : lm.kind === 'loop'
                      ? '#38bdf8'
                      : '#34d399'
                  }
                  stroke="#0b162e"
                  strokeWidth="0.9"
                />
              ))}
              {/* 8 Golden Star markers in Free Drive */}
              {isFreeDrive &&
                hud.minimapStars.map((st) =>
                  st.collected ? null : (
                    <circle
                      key={st.id}
                      cx={st.x * 100}
                      cy={st.y * 100}
                      r="2.6"
                      fill="#fde047"
                      stroke="#92400e"
                      strokeWidth="0.9"
                    />
                  )
                )}
              {/* Racers & Directional Player Arrow */}
              {hud.minimapDots.map((dot) =>
                dot.isPlayer ? (
                  <g
                    key={dot.id}
                    transform={`translate(${dot.x * 100}, ${dot.y * 100}) rotate(${(-dot.yaw * 180) / Math.PI + 180})`}
                  >
                    <polygon
                      points="0,-5.8 4.4,4.5 0,2.2 -4.4,4.5"
                      fill="#facc15"
                      stroke="#0f172a"
                      strokeWidth="1.2"
                    />
                  </g>
                ) : (
                  <circle
                    key={dot.id}
                    cx={dot.x * 100}
                    cy={dot.y * 100}
                    r="3.2"
                    fill={dot.paintHex}
                    stroke="#ffffff"
                    strokeWidth="1"
                  />
                )
              )}
            </svg>
          </div>
        </div>

        {/* BOTTOM-CENTER: Segmented Neon Boost Bar + Live Air/Drift Status */}
        <div className="flex flex-col items-center gap-1.5">
          {(hud.isAirborne || hud.isWallRiding || hud.flowCombo > 1 || hud.driftTier > 0) && (
            <div className="flex items-center gap-2 rounded-lg border border-cyan-300/60 bg-[#0b162e]/92 px-3 py-0.5 text-[10px] font-black italic shadow">
              {hud.isAirborne && <span className="text-amber-300">AIR TRICK: A/D 360° • S FLIP</span>}
              {hud.isWallRiding && <span className="text-amber-300">SKYWAY WALL RIDE!</span>}
              {hud.flowCombo > 1 && <span className="text-amber-300">COMBO x{hud.flowCombo}</span>}
              {hud.driftTier > 0 && (
                <span className="text-cyan-300">
                  {hud.driftTier === 3
                    ? 'ULTRA DRIFT'
                    : hud.driftTier === 2
                    ? 'SUPER DRIFT'
                    : 'MINI DRIFT'}
                </span>
              )}
            </div>
          )}

          <div
            className={`flex items-center gap-2 rounded-2xl border-2 bg-[#0b162e]/94 px-3.5 py-2 shadow-[0_8px_22px_rgba(0,0,0,0.55)] ${
              hud.isBoosting || hud.boostPercent >= 90
                ? 'border-cyan-300'
                : 'border-sky-400/55'
            }`}
          >
            <Zap
              className={`h-4 w-4 ${
                hud.isBoosting || hud.boostPercent >= 22
                  ? 'fill-cyan-300 text-cyan-200'
                  : 'text-slate-500'
              }`}
            />
            <span className="text-[11px] font-black italic tracking-wider text-white">BOOST</span>
            <div className="flex items-center gap-1">
              {Array.from({ length: boostCells }).map((_, idx) => {
                const filled = idx < filledBoostCells;
                const cellColor = !filled
                  ? 'bg-slate-800/90'
                  : hud.isBoosting
                  ? 'bg-amber-300 shadow-[0_0_8px_#facc15]'
                  : idx >= boostCells - 3
                  ? 'bg-cyan-300 shadow-[0_0_6px_#22d3ee]'
                  : 'bg-sky-400';
                return (
                  <div
                    key={idx}
                    className={`h-3.5 w-2.5 -skew-x-12 rounded-[2px] transition-colors sm:w-3 ${cellColor}`}
                  />
                );
              })}
            </div>
          </div>

          <div className="h-4 text-center">
            <span
              className={`text-[10px] font-black italic tracking-[0.16em] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${
                hud.isBoosting ? 'text-amber-300' : 'text-cyan-200'
              }`}
            >
              {boostStatusText}
            </span>
          </div>
        </div>

        {/* BOTTOM-RIGHT: Vertical Cyan Elevation Gauge (Free Drive) + Circular Tachometer */}
        <div className="flex items-end gap-2.5">
          {isFreeDrive && (
            <div className="hidden flex-col items-center gap-1 rounded-xl border border-cyan-300/55 bg-[#0b162e]/92 px-2 py-2 shadow-[0_8px_20px_rgba(0,0,0,0.5)] sm:flex">
              <span className="text-[8px] font-black tracking-widest text-cyan-200 uppercase">
                ALT
              </span>
              <div className="relative h-24 w-3 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="absolute bottom-0 left-0 right-0 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]"
                  style={{ height: `${Math.max(8, Math.round(hud.elevationRatio * 100))}%` }}
                />
              </div>
              <span className="text-[9px] font-black tabular-nums text-amber-300">
                {hud.elevationMeters.toFixed(0)}m
              </span>
            </div>
          )}

          {/* Circular Radial Analog + Digital Racing Tachometer */}
          <div
            data-testid="hud-speed"
            className="relative flex h-32 w-32 shrink-0 flex-col items-center justify-center rounded-full border-[3px] border-sky-300/80 bg-[#0b162e]/94 shadow-[0_10px_28px_rgba(0,0,0,0.62)] sm:h-36 sm:w-36"
          >
            <svg viewBox="0 0 120 120" className="absolute inset-0 h-full w-full">
              <defs>
                <linearGradient id="tachArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#0ea5e9" />
                  <stop offset="52%" stopColor="#22d3ee" />
                  <stop offset="78%" stopColor="#facc15" />
                  <stop offset="100%" stopColor="#ef4444" />
                </linearGradient>
              </defs>

              <circle
                cx="60"
                cy="60"
                r="48"
                fill="none"
                stroke="#172c52"
                strokeWidth="9"
                strokeDasharray={`${tachArcLen} 400`}
                strokeLinecap="round"
                transform="rotate(140 60 60)"
              />

              <circle
                cx="60"
                cy="60"
                r="48"
                fill="none"
                stroke="#ef4444"
                strokeOpacity="0.45"
                strokeWidth="9"
                strokeDasharray="48 400"
                strokeDashoffset="-178"
                strokeLinecap="round"
                transform="rotate(140 60 60)"
              />

              <circle
                cx="60"
                cy="60"
                r="48"
                fill="none"
                stroke={hud.isBoosting ? '#facc15' : 'url(#tachArcGrad)'}
                strokeWidth="9"
                strokeDasharray={`${Math.max(4, tachFillLen)} 400`}
                strokeLinecap="round"
                transform="rotate(140 60 60)"
              />

              {Array.from({ length: 11 }).map((_, tick) => {
                const deg = -130 + (tick / 10) * 260;
                const rad = ((deg - 90) * Math.PI) / 180;
                const x1 = 60 + Math.cos(rad) * 39;
                const y1 = 60 + Math.sin(rad) * 39;
                const x2 = 60 + Math.cos(rad) * 44;
                const y2 = 60 + Math.sin(rad) * 44;
                const lx = 60 + Math.cos(rad) * 31.5;
                const ly = 60 + Math.sin(rad) * 31.5;
                const isRedline = tick >= 8;
                return (
                  <g key={tick}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isRedline ? '#f87171' : '#bae6fd'}
                      strokeWidth={tick % 2 === 0 ? '2' : '1.2'}
                    />
                    {tick % 2 === 0 && (
                      <text
                        x={lx}
                        y={ly + 2.5}
                        textAnchor="middle"
                        fontSize="7.5"
                        fontWeight="900"
                        fill={isRedline ? '#fca5a5' : '#93c5fd'}
                      >
                        {tick}
                      </text>
                    )}
                  </g>
                );
              })}

              <g transform={`rotate(${needleAngleDeg} 60 60)`}>
                <polygon
                  points="58.2,60 60,18 61.8,60"
                  fill={hud.isBoosting ? '#facc15' : '#fb923c'}
                />
                <circle
                  cx="60"
                  cy="60"
                  r="4.5"
                  fill="#e2e8f0"
                  stroke="#0b162e"
                  strokeWidth="1.5"
                />
              </g>
            </svg>

            <div className="relative z-10 mt-10 flex flex-col items-center">
              <span className="text-xl font-black italic leading-none tabular-nums text-white drop-shadow">
                {hud.speedKmh}
              </span>
              <span className="text-[9px] font-extrabold italic tracking-wider text-sky-300">
                km/h
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Touch Controls for Mobile / Tablet */}
      <div className="pointer-events-auto fixed inset-x-4 bottom-36 flex justify-between sm:hidden">
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Steer left"
            onPointerDown={() => onTouchInput({ steer: 1 })}
            onPointerUp={() => onTouchInput({ steer: 0 })}
            onPointerLeave={() => onTouchInput({ steer: 0 })}
            className="h-12 w-12 rounded-xl border border-sky-300/50 bg-[#0b162e]/90 text-sm font-black text-white"
          >
            ◀
          </button>
          <button
            type="button"
            aria-label="Steer right"
            onPointerDown={() => onTouchInput({ steer: -1 })}
            onPointerUp={() => onTouchInput({ steer: 0 })}
            onPointerLeave={() => onTouchInput({ steer: 0 })}
            className="h-12 w-12 rounded-xl border border-sky-300/50 bg-[#0b162e]/90 text-sm font-black text-white"
          >
            ▶
          </button>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onPointerDown={() => onTouchInput({ drift: true })}
            onPointerUp={() => onTouchInput({ drift: false })}
            className="h-12 rounded-xl border border-cyan-300/60 bg-[#0b162e]/90 px-3 text-xs font-black text-cyan-200"
          >
            DRIFT
          </button>
          <button
            type="button"
            onPointerDown={() => onTouchInput({ boost: true })}
            onPointerUp={() => onTouchInput({ boost: false })}
            className="h-12 rounded-xl border border-amber-300/70 bg-amber-400 px-3 text-xs font-black text-slate-950"
          >
            BOOST
          </button>
          <button
            type="button"
            onPointerDown={() => onTouchInput({ throttle: 1 })}
            onPointerUp={() => onTouchInput({ throttle: 0 })}
            className="h-12 rounded-xl border border-emerald-300/70 bg-emerald-500 px-3 text-xs font-black text-slate-950"
          >
            GAS
          </button>
        </div>
      </div>
    </div>
  );
};
