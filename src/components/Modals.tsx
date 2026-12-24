import React from 'react';
import { Award, Check, Home, Play, RotateCcw, Trophy, Tv, Wrench, X, Zap } from 'lucide-react';
import { formatRaceTime } from '../game/rules';
import {
  CameraPreset,
  DifficultyLevel,
  GameSettings,
  GraphicsQuality,
  RaceResultsSummary,
} from '../game/types';

interface PauseSettingsModalProps {
  isPausedRace: boolean;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onClose: () => void;
  onRestart?: () => void;
  onExitToMenu?: () => void;
}

export const PauseSettingsModal: React.FC<PauseSettingsModalProps> = ({
  isPausedRace,
  settings,
  onUpdateSettings,
  onClose,
  onRestart,
  onExitToMenu,
}) => {
  const cameras: Array<{ id: CameraPreset; label: string }> = [
    { id: 'hero', label: 'Hero Chase' },
    { id: 'wide', label: 'Wide Chase' },
    { id: 'miniature', label: 'Miniature' },
  ];
  const diffs: Array<{ id: DifficultyLevel; label: string }> = [
    { id: 'rookie', label: 'Rookie' },
    { id: 'pro', label: 'Pro' },
    { id: 'legend', label: 'Legend' },
  ];
  const quals: Array<{ id: GraphicsQuality; label: string }> = [
    { id: 'auto', label: 'Auto' },
    { id: 'low', label: 'Low' },
    { id: 'medium', label: 'Medium' },
    { id: 'high', label: 'High' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 select-none">
      <div className="w-full max-w-md rounded-2xl border-2 border-amber-300/60 bg-[#0b1834] p-6 text-white shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-black italic tracking-wide text-amber-300">
            {isPausedRace ? 'RACE PAUSED' : 'SETTINGS'}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-400/35 text-sky-200 hover:border-amber-300 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-sky-300">
              Camera Angle
            </div>
            <div className="grid grid-cols-3 gap-2">
              {cameras.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, cameraPreset: c.id })}
                  className={`rounded-lg border py-2 text-xs font-bold transition cursor-pointer ${
                    settings.cameraPreset === c.id
                      ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                      : 'border-slate-700 bg-slate-900 text-sky-100/75 hover:border-sky-400'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-sky-300">
              AI Difficulty
            </div>
            <div className="grid grid-cols-3 gap-2">
              {diffs.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, difficulty: d.id })}
                  className={`rounded-lg border py-2 text-xs font-bold transition cursor-pointer ${
                    settings.difficulty === d.id
                      ? 'border-cyan-300 bg-cyan-400/20 text-cyan-200'
                      : 'border-slate-700 bg-slate-900 text-sky-100/75 hover:border-sky-400'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-sky-300">
              Graphics Quality
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {quals.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, quality: q.id })}
                  className={`rounded-lg border py-1.5 text-xs font-bold transition cursor-pointer ${
                    settings.quality === q.id
                      ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                      : 'border-slate-700 bg-slate-900 text-sky-100/75 hover:border-sky-400'
                  }`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 rounded-xl border border-sky-400/25 bg-[#071127] p-3">
            <label className="text-[11px] font-bold text-sky-200">
              Music ({Math.round(settings.musicVolume * 100)}%)
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, musicVolume: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-amber-400"
              />
            </label>
            <label className="text-[11px] font-bold text-sky-200">
              SFX ({Math.round(settings.sfxVolume * 100)}%)
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, sfxVolume: Number(e.target.value) })
                }
                className="mt-1.5 w-full accent-cyan-400"
              />
            </label>
          </div>

          <label className="flex items-center justify-between rounded-xl border border-sky-400/25 bg-[#071127] px-3.5 py-2.5 text-xs font-bold text-sky-100 cursor-pointer">
            <span>Reduce Camera Shake</span>
            <input
              type="checkbox"
              checked={settings.reducedShake}
              onChange={(e) =>
                onUpdateSettings({ ...settings, reducedShake: e.target.checked })
              }
              className="h-4 w-4 accent-amber-400"
            />
          </label>
        </div>

        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f59e0b] py-3 text-sm font-black italic text-slate-950 shadow-lg hover:bg-[#fbbf24] cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            {isPausedRace ? 'RESUME RACE' : 'DONE'}
          </button>

          {isPausedRace && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onRestart}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-slate-900 py-2.5 text-xs font-black text-sky-100 hover:border-amber-300 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                RESTART
              </button>
              <button
                type="button"
                onClick={onExitToMenu}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-slate-900 py-2.5 text-xs font-black text-sky-100 hover:border-amber-300 cursor-pointer"
              >
                <Home className="h-3.5 w-3.5" />
                MAIN MENU
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface ResultsModalProps {
  results: RaceResultsSummary;
  bonusClaimed: boolean;
  bonusLoading: boolean;
  onClaimRewardedBonus: () => void;
  onRaceAgain: () => void;
  onOpenGarage: () => void;
  onMainMenu: () => void;
}

export const ResultsModal: React.FC<ResultsModalProps> = ({
  results,
  bonusClaimed,
  bonusLoading,
  onClaimRewardedBonus,
  onRaceAgain,
  onOpenGarage,
  onMainMenu,
}) => {
  const medalColor =
    results.medal === 'gold'
      ? 'text-amber-300'
      : results.medal === 'silver'
      ? 'text-slate-200'
      : results.medal === 'bronze'
      ? 'text-orange-300'
      : 'text-sky-300';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 select-none">
      <div className="w-full max-w-lg rounded-2xl border-2 border-amber-300/75 bg-[#0b1834] p-6 text-white shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[11px] font-extrabold tracking-widest text-sky-300 uppercase">
              <span>Sunshine Valley · +{results.trophiesEarned} Trophies</span>
              <span className="inline-flex items-center gap-1 rounded bg-amber-400/20 px-1.5 py-0.5 text-amber-300">
                <Zap className="h-3 w-3 fill-amber-400" />
                +{bonusClaimed ? results.boltsEarned * 2 : results.boltsEarned} Bolts
              </span>
            </div>
            <h2 className={`text-2xl font-black italic ${medalColor}`}>{results.headline}</h2>
          </div>
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/60 bg-amber-400/15">
            {results.medal === 'gold' ? (
              <Trophy className="h-6 w-6 text-amber-300" />
            ) : (
              <Award className="h-6 w-6 text-sky-300" />
            )}
          </div>
        </div>

        <div className="mb-4 grid grid-cols-4 gap-2 rounded-xl border border-sky-400/25 bg-[#071127] p-3 text-center">
          <div>
            <div className="text-[9px] font-bold text-sky-300 uppercase">Time</div>
            <div className="mt-0.5 text-xs font-black tabular-nums">
              {formatRaceTime(results.totalTimeSec)}
            </div>
          </div>
          <div>
            <div className="text-[9px] font-bold text-sky-300 uppercase">Best Lap</div>
            <div className="mt-0.5 text-xs font-black tabular-nums text-amber-300">
              {formatRaceTime(results.bestLapSec)}
            </div>
          </div>
          <div>
            <div className="text-[9px] font-bold text-sky-300 uppercase">Flow</div>
            <div className="mt-0.5 text-xs font-black tabular-nums text-cyan-300">
              {results.flowScore.toLocaleString()}
            </div>
          </div>
          <div>
            <div className="text-[9px] font-bold text-sky-300 uppercase">Stunts</div>
            <div className="mt-0.5 text-xs font-black tabular-nums text-emerald-300">
              {results.stuntsLanded}
            </div>
          </div>
        </div>

        {results.standings.length > 1 && (
          <div className="mb-5 space-y-1.5">
            {results.standings.map((s) => (
              <div
                key={s.id}
                className={`flex items-center justify-between rounded-lg border px-3 py-1.5 text-xs font-bold ${
                  s.isPlayer
                    ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                    : 'border-slate-800 bg-slate-900/70 text-sky-100/80'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-4 font-black tabular-nums">#{s.position}</span>
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: s.paintHex }}
                  />
                  <span>{s.name}</span>
                </div>
                <span className="tabular-nums opacity-80">
                  {s.finishTimeSec ? formatRaceTime(s.finishTimeSec) : 'Finished'}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Optional CrazyGames Rewarded Ad for 2x Bolts Bonus */}
        <div className="mb-3">
          {bonusClaimed ? (
            <div className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/50 bg-emerald-500/15 py-2.5 text-xs font-black text-emerald-300">
              <Check className="h-4 w-4" />
              2x BOLTS BONUS CLAIMED (+{results.boltsEarned} EXTRA BOLTS!)
            </div>
          ) : (
            <button
              type="button"
              disabled={bonusLoading}
              onClick={onClaimRewardedBonus}
              className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-cyan-300/75 bg-cyan-500/20 py-2.5 text-xs font-black italic tracking-wide text-cyan-100 shadow transition hover:bg-cyan-500/30 disabled:opacity-60 cursor-pointer"
            >
              <Tv className="h-4 w-4 text-amber-300" />
              {bonusLoading
                ? 'LOADING BONUS...'
                : `2x BOLTS BONUS (+${results.boltsEarned} EXTRA · WATCH AD)`}
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onRaceAgain}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#f59e0b] py-3 text-xs font-black italic text-slate-950 shadow-lg hover:bg-[#fbbf24] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            RACE AGAIN
          </button>
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-slate-900 py-3 text-xs font-black text-white hover:border-amber-300 cursor-pointer"
          >
            <Wrench className="h-3.5 w-3.5 text-amber-300" />
            GARAGE
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-400/45 bg-slate-900 py-3 text-xs font-black text-white hover:border-amber-300 cursor-pointer"
          >
            <Home className="h-3.5 w-3.5 text-sky-300" />
            FESTIVAL
          </button>
        </div>
      </div>
    </div>
  );
};
