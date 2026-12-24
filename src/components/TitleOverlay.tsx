import React from 'react';
import {
  Compass,
  Play,
  Settings,
  Sparkles,
  Swords,
  TrainFront,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import { computeLicenseRank, formatRaceTime } from '../game/rules';
import {
  AI_OPPONENTS,
  GameMode,
  GameSettings,
  SaveProfile,
  VALLEY_STAR_CORES,
  VEHICLE_SPECS,
} from '../game/types';
import { ToyboxLogo } from './ToyboxLogo';

interface TitleOverlayProps {
  save: SaveProfile;
  settings: GameSettings;
  onStartRace: (mode: GameMode) => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  save,
  settings,
  onStartRace,
  onOpenGarage,
  onOpenSettings,
  onToggleMute,
}) => {
  const activeVehicle = VEHICLE_SPECS[save.selectedVehicle];
  const bestLap = save.bestLapByTrack.sunshine_gp ?? null;
  const license = computeLicenseRank(save);
  const nextRival =
    AI_OPPONENTS.find((r) => !save.rivalsDefeated.includes(r.id)) ?? AI_OPPONENTS[0];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-7 select-none">
      {/* Top Bar: Iconic Emblem + License / Star Cores / Audio / Settings */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto flex flex-col items-start gap-1.5">
          <ToyboxLogo />
          <div className="rounded-lg border border-amber-300/60 bg-[#0b1834]/95 px-2.5 py-0.5 shadow-lg">
            <span className="text-[10px] font-black tracking-[0.12em] text-amber-200 uppercase">
              Living Playground Edition
            </span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <div className="hidden items-center gap-3 rounded-xl border border-amber-400/50 bg-[#0b1834]/95 px-3.5 py-2 shadow-lg md:flex">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-amber-300" />
              <span className="text-xs font-black tracking-wide text-amber-200 uppercase">
                {license.rank}
              </span>
            </div>
            <span className="h-3.5 w-px bg-sky-400/30" />
            <div className="flex items-center gap-1 text-xs font-black tabular-nums text-white">
              <Trophy className="h-3.5 w-3.5 text-amber-400" />
              {save.trophies}
            </div>
            <span className="h-3.5 w-px bg-sky-400/30" />
            <div className="flex items-center gap-1 text-xs font-black tabular-nums text-amber-300">
              <Zap className="h-3.5 w-3.5 fill-amber-400 text-amber-300" />
              {save.bolts}
            </div>
            <span className="h-3.5 w-px bg-sky-400/30" />
            <div className="text-xs font-black tabular-nums text-cyan-300">
              ★ {save.collectedStars.length}/{VALLEY_STAR_CORES.length}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-300/40 bg-[#0b1834]/95 text-sky-100 shadow-lg transition hover:border-amber-300 hover:text-amber-300 cursor-pointer"
          >
            {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-300/40 bg-[#0b1834]/95 text-sky-100 shadow-lg transition hover:border-amber-300 hover:text-amber-300 cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Action Rail — Clean Left Safe-Area Commercial Stack */}
      <div className="flex flex-col-reverse items-start justify-between gap-4 sm:flex-row sm:items-end">
        <div className="pointer-events-auto flex w-full max-w-[340px] flex-col gap-2">
          {/* Primary Start CTA */}
          <button
            type="button"
            data-start="true"
            onClick={() => onStartRace('grand_prix')}
            className="group relative flex w-full items-center justify-between overflow-hidden rounded-2xl border-2 border-amber-200 bg-[#f59e0b] px-5 py-3.5 text-left shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition hover:scale-[1.02] hover:bg-[#fbbf24] active:scale-[0.99] cursor-pointer"
          >
            <div>
              <div className="text-xl font-black italic tracking-tight text-slate-950">
                GRAND PRIX
              </div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-950/80">
                Castle Playground · 360° Loop · 5 Rivals
              </div>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-950 text-amber-300 shadow-md transition group-hover:translate-x-0.5">
              <Play className="h-5 w-5 fill-current" />
            </div>
          </button>

          {/* Beyond-Racing Adventure Modes */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onStartRace('rival_showdown')}
              className="flex flex-col items-start gap-1 rounded-xl border border-amber-400/55 bg-[#0b1834]/95 px-3 py-2.5 text-left shadow-lg transition hover:border-amber-300 hover:bg-[#10244d] cursor-pointer"
            >
              <Swords className="h-4 w-4 text-amber-400" />
              <div className="text-[11px] font-black italic leading-tight text-white">
                SHOWDOWN
              </div>
              <div className="truncate text-[9px] font-bold text-amber-200/85">
                Sunset vs {nextRival.name.split(' ')[0]}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onStartRace('free_drive')}
              className="flex flex-col items-start gap-1 rounded-xl border border-emerald-400/55 bg-[#0b1834]/95 px-3 py-2.5 text-left shadow-lg transition hover:border-emerald-300 hover:bg-[#10244d] cursor-pointer"
            >
              <Compass className="h-4 w-4 text-emerald-300" />
              <div className="text-[11px] font-black italic leading-tight text-white">
                FREE DRIVE
              </div>
              <div className="text-[9px] font-bold text-emerald-200/85">Treehouse · 8 ★</div>
            </button>

            <button
              type="button"
              onClick={() => onStartRace('train_duel')}
              className="flex flex-col items-start gap-1 rounded-xl border border-sky-400/50 bg-[#0b1834]/95 px-3 py-2.5 text-left shadow-lg transition hover:border-amber-300 hover:bg-[#10244d] cursor-pointer"
            >
              <TrainFront className="h-4 w-4 text-sky-300" />
              <div className="text-[11px] font-black italic leading-tight text-white">
                TRAIN DUEL
              </div>
              <div className="text-[9px] font-bold text-sky-200/75">Beat Express</div>
            </button>
          </div>

          {/* 3D Workshop Garage Button */}
          <button
            type="button"
            onClick={onOpenGarage}
            className="flex w-full items-center justify-between rounded-xl border border-amber-300/60 bg-[#0b1834]/95 px-4 py-2.5 text-left shadow-lg transition hover:border-amber-300 hover:bg-[#10244d] cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
                <Wrench className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs font-black italic tracking-wide text-white">
                  RC WORKSHOP GARAGE · {activeVehicle.name.toUpperCase()}
                </div>
                <div className="text-[10px] font-semibold text-cyan-200/85">
                  3D Workbench · Parts · Liveries · Upgrades
                </div>
              </div>
            </div>
            <span
              className="h-4 w-4 shrink-0 rounded-full border-2 border-white/80 shadow"
              style={{ backgroundColor: save.customizations[save.selectedVehicle].paintHex }}
            />
          </button>
        </div>

        {/* Bottom-Right Personal Best & Clean Flat Control Hint */}
        <div className="pointer-events-auto hidden flex-col items-end gap-2 sm:flex">
          {bestLap !== null && (
            <div className="rounded-xl border border-amber-300/45 bg-[#0b1834]/95 px-4 py-1.5 text-right shadow-lg">
              <div className="text-[10px] font-extrabold tracking-widest text-amber-300 uppercase">
                Best Lap
              </div>
              <div className="text-base font-black tabular-nums text-white">
                {formatRaceTime(bestLap)}
              </div>
            </div>
          )}
          <p className="text-xs font-extrabold text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
            WASD Drive · Space Drift · Shift Boost · Air A/D 360° · C Camera
          </p>
        </div>
      </div>
    </div>
  );
};
