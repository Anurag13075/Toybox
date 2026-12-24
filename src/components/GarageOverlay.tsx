import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Flame,
  Flag,
  Gauge,
  Palette,
  Play,
  Sparkles,
  Star,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  computeLicenseRank,
  computeVehicleLevel,
  getGarageBreakdown,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
} from '../game/rules';
import {
  AntennaTopper,
  BoostTrailStyle,
  DecalStyle,
  LIVERY_PRESETS,
  PAINT_SWATCHES,
  RimFinish,
  SaveProfile,
  SpoilerStyle,
  SpringStyle,
  TireStyle,
  VALLEY_STAR_CORES,
  VEHICLE_ORDER,
  VEHICLE_SPECS,
  VehicleCustomization,
  VehicleId,
  VehicleUpgradeKey,
} from '../game/types';

type GarageTab = 'vehicles' | 'parts' | 'skins' | 'decals' | 'boost';

interface GarageOverlayProps {
  save: SaveProfile;
  onSelectVehicle: (id: VehicleId) => void;
  onUpdateCustom: (id: VehicleId, patch: Partial<VehicleCustomization>) => void;
  onBuyUpgrade: (id: VehicleId, key: VehicleUpgradeKey) => void;
  onTestDrive: () => void;
  onStartRace: () => void;
  onBack: () => void;
}

const UPGRADE_ROWS: Array<{
  key: VehicleUpgradeKey;
  label: string;
  sub: string;
}> = [
  { key: 'engine', label: 'BODY & CHASSIS', sub: 'Top Speed & Motor' },
  { key: 'suspension', label: 'SUSPENSION', sub: 'Ramp Launch & Air Tricks' },
  { key: 'handling', label: 'TIRES & TRACTION', sub: 'Apex Drift & Grip' },
  { key: 'turbo', label: 'BATTERY & BOOST', sub: 'Nitro Surge & Recharge' },
];

const TIRE_OPTIONS: Array<{ id: TireStyle; label: string; ringColor: string }> = [
  { id: 'knobby', label: 'Knobby', ringColor: '#475569' },
  { id: 'redline', label: 'Redline', ringColor: '#ef4444' },
  { id: 'neon_cyan', label: 'Neon', ringColor: '#22d3ee' },
];

const SPRING_OPTIONS: Array<{ id: SpringStyle; label: string; color: string }> = [
  { id: 'gold', label: 'Gold', color: '#facc15' },
  { id: 'crimson', label: 'Crimson', color: '#ef4444' },
  { id: 'cyan_glow', label: 'Volt', color: '#22d3ee' },
];

const SPOILER_OPTIONS: Array<{ id: SpoilerStyle; label: string; main: string; accent: string }> = [
  { id: 'carbon', label: 'Carbon', main: '#334155', accent: '#facc15' },
  { id: 'racing_red', label: 'GT Red', main: '#dc2626', accent: '#fef08a' },
  { id: 'holo_cyan', label: 'Holo', main: '#0ea5e9', accent: '#f472b6' },
];

const BOOST_TRAIL_OPTIONS: Array<{
  id: BoostTrailStyle;
  label: string;
  desc: string;
  grad: string;
}> = [
  {
    id: 'electric_blue',
    label: 'ELECTRIC BLUE',
    desc: 'Plasma cyan-blue nitro jets',
    grad: 'from-sky-400 via-cyan-300 to-blue-600',
  },
  {
    id: 'solar_gold',
    label: 'SOLAR GOLD',
    desc: 'Golden festival flame burst',
    grad: 'from-yellow-300 via-amber-400 to-orange-500',
  },
  {
    id: 'hyper_pink',
    label: 'HYPER PINK',
    desc: 'Neon magenta sunset plasma',
    grad: 'from-pink-400 via-fuchsia-500 to-purple-600',
  },
];

const RIM_OPTIONS: Array<{ id: RimFinish; label: string; swatch: string }> = [
  { id: 'matte_black', label: 'Stealth', swatch: '#1e293b' },
  { id: 'gold', label: 'Gold', swatch: '#facc15' },
  { id: 'chrome', label: 'Chrome', swatch: '#e2e8f0' },
  { id: 'cyan_alloy', label: 'Cyan', swatch: '#22d3ee' },
];

const DECAL_OPTIONS: Array<{ id: DecalStyle; label: string }> = [
  { id: 'lightning', label: 'Lightning' },
  { id: 'stripes', label: 'Racing Stripes' },
  { id: 'checkers', label: 'Checkered' },
  { id: 'rally', label: 'Rally Plate' },
];

const TOPPER_OPTIONS: Array<{ id: AntennaTopper; label: string }> = [
  { id: 'orb', label: 'Glow Orb' },
  { id: 'bolt', label: 'Volt Bolt' },
  { id: 'star', label: 'Star Core' },
  { id: 'flag', label: 'Race Flag' },
];

const LiveryCardPreview: React.FC<{
  id: (typeof LIVERY_PRESETS)[number]['id'];
}> = ({ id }) => {
  if (id === 'lime_burst') {
    return (
      <div className="relative h-14 w-full overflow-hidden rounded-lg bg-gradient-to-br from-[#6bc61d] via-[#86e22d] to-[#3f8f0f]">
        <div className="absolute inset-0 opacity-75">
          <div className="absolute -left-2 top-1 h-6 w-12 rotate-[-18deg] bg-[#d9f99d]" />
          <div className="absolute right-1 top-3 h-7 w-10 rotate-[22deg] bg-[#facc15]" />
          <div className="absolute bottom-1 left-4 h-3 w-full -rotate-6 bg-[#facc15]" />
        </div>
      </div>
    );
  }
  if (id === 'thunder_bolt') {
    return (
      <div className="relative flex h-14 w-full items-center justify-center overflow-hidden rounded-lg bg-gradient-to-br from-[#1357c9] via-[#1d7af2] to-[#0e3c96]">
        <Zap className="h-9 w-9 fill-yellow-300 text-yellow-300 drop-shadow" />
      </div>
    );
  }
  if (id === 'pixel_wave') {
    return (
      <div className="relative flex h-14 w-full items-end gap-0.5 overflow-hidden rounded-lg bg-[#1b1140] p-1">
        {[55, 80, 95, 65, 90, 70, 50, 85].map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-t-sm"
            style={{
              height: `${h}%`,
              background:
                i % 3 === 0
                  ? 'linear-gradient(to top, #ec4899, #22d3ee)'
                  : 'linear-gradient(to top, #7c3aed, #38bdf8)',
            }}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="relative flex h-14 w-full flex-col justify-center gap-1 overflow-hidden rounded-lg bg-[#f5efe0] px-2">
      <div className="h-2 w-full rounded-full bg-teal-600" />
      <div className="h-2 w-full rounded-full bg-amber-400" />
      <div className="h-2 w-full rounded-full bg-orange-600" />
    </div>
  );
};

export const GarageOverlay: React.FC<GarageOverlayProps> = ({
  save,
  onSelectVehicle,
  onUpdateCustom,
  onBuyUpgrade,
  onTestDrive,
  onStartRace,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<GarageTab>('parts');
  const selectedId = save.selectedVehicle;
  const spec = VEHICLE_SPECS[selectedId];
  const custom = save.customizations[selectedId];
  const upgrades = save.upgrades[selectedId];
  const vehicleLevel = computeVehicleLevel(upgrades);
  const breakdown = getGarageBreakdown(spec, upgrades);
  const license = computeLicenseRank(save);

  const statBars: Array<{ label: string; value: number }> = [
    { label: 'SPEED', value: breakdown.speed },
    { label: 'HANDLING', value: breakdown.handling },
    { label: 'BOOST', value: breakdown.boost },
    { label: 'AIR TRICKS', value: breakdown.airTricks },
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-5 select-none">
      {/* TOP BAR */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 rounded-2xl border border-sky-300/30 bg-[#0b162e]/92 px-4 py-2.5 shadow-xl">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-300/40">
            <Wrench className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-black tracking-[0.2em] text-amber-300 uppercase">
                RC GARAGE
              </span>
              <span className="text-sky-300/50">•</span>
              <span className="font-display text-lg font-black tracking-tight text-white uppercase">
                {spec.name}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold text-sky-200/85">
              <span>LEVEL {vehicleLevel} / 10</span>
              <span className="text-sky-400/50">·</span>
              <span className="text-sky-300/80">{spec.role}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-4 rounded-2xl border border-sky-300/25 bg-[#0b162e]/92 px-4 py-2.5 shadow-xl">
            <div className="flex items-center gap-1.5 text-sm font-black text-amber-300">
              <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
              <span>
                {save.collectedStars.length} / {VALLEY_STAR_CORES.length} STARS
              </span>
            </div>
            <div className="h-4 w-px bg-white/15" />
            <div className="flex items-center gap-1.5 text-sm font-black text-yellow-300">
              <Zap className="h-4 w-4 fill-yellow-300 text-yellow-300" />
              <span>{save.bolts} BOLTS</span>
            </div>
            <div className="hidden h-4 w-px bg-white/15 sm:block" />
            <span className="hidden text-xs font-extrabold tracking-wider text-sky-200 uppercase sm:inline">
              {license.rank}
            </span>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-[#0b162e]/92 px-3.5 py-2.5 text-xs font-extrabold text-white transition hover:bg-slate-800 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            BACK
          </button>
        </div>
      </div>

      {/* MIDDLE SYMMETRICAL PANELS — CENTER CLEAR FOR 3D TURNTABLE */}
      <div className="my-auto flex flex-1 items-center justify-between gap-4 py-3 overflow-hidden">
        {/* LEFT PANEL: Upgrades & Stats */}
        <div className="pointer-events-auto flex w-72 sm:w-80 max-h-[68vh] flex-col gap-3 overflow-y-auto rounded-2xl border border-sky-300/30 bg-[#0b162e]/92 p-4 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <h2 className="font-display text-sm font-black tracking-wider text-white uppercase">
              Upgrades &amp; Stats
            </h2>
            <span className="text-[11px] font-bold text-amber-300">LVL {vehicleLevel}/10</span>
          </div>

          {/* 4 Upgrade Rows */}
          <div className="space-y-2">
            {UPGRADE_ROWS.map((row) => {
              const tier = upgrades[row.key];
              const cost = getUpgradeCost(tier);
              const maxed = cost === null;
              const canAfford = cost !== null && save.bolts >= cost;
              return (
                <button
                  key={row.key}
                  type="button"
                  disabled={maxed || !canAfford}
                  onClick={() => onBuyUpgrade(selectedId, row.key)}
                  className={`group flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                    maxed
                      ? 'border-emerald-400/35 bg-emerald-950/40 cursor-default'
                      : canAfford
                      ? 'border-sky-300/25 bg-slate-900/75 hover:border-amber-300/70 hover:bg-slate-800/90 cursor-pointer'
                      : 'border-white/10 bg-slate-950/60 opacity-75 cursor-not-allowed'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-black tracking-wide text-white">{row.label}</div>
                    <div className="mt-1 flex items-center gap-1">
                      {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`h-1.5 w-6 rounded-full ${
                            idx < tier ? 'bg-amber-400' : 'bg-slate-700'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {maxed ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-400/20 px-2 py-1 text-[10px] font-black text-emerald-300">
                        <Check className="h-3 w-3" /> MAX
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-black ${
                          canAfford
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        <Zap className="h-3 w-3" /> {cost}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 4 Golden Stat Bars */}
          <div className="space-y-2 border-t border-white/10 pt-2.5">
            {statBars.map((s) => (
              <div key={s.label}>
                <div className="mb-1 flex items-center justify-between text-[11px] font-extrabold tracking-wider">
                  <span className="text-sky-100/90">{s.label}</span>
                  <span className="text-amber-300 tabular-nums">{s.value}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-200 transition-all duration-300"
                    style={{ width: `${s.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Active Perk Card */}
          <div className="rounded-xl border border-amber-300/35 bg-amber-950/35 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-black tracking-[0.18em] text-amber-300 uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              ACTIVE PERK
            </div>
            <p className="mt-1 text-xs font-bold leading-snug text-amber-50">{spec.worldTrait}</p>
          </div>
        </div>

        {/* CENTER HINT (Non-blocking, unobtrusive turntable cue) */}
        <div className="hidden flex-1 flex-col items-center justify-end self-end pb-2 lg:flex">
          <div className="rounded-full border border-white/15 bg-[#0b162e]/80 px-3 py-1 text-[11px] font-bold tracking-wide text-sky-100/80">
            Drag to rotate on workbench · Live 3D preview
          </div>
        </div>

        {/* RIGHT PANEL: Car Customization Options */}
        <div className="pointer-events-auto flex w-72 sm:w-80 max-h-[68vh] flex-col gap-3 overflow-y-auto rounded-2xl border border-sky-300/30 bg-[#0b162e]/92 p-4 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <h2 className="font-display text-sm font-black tracking-wider text-white uppercase">
              {activeTab === 'vehicles'
                ? 'RC Fleet'
                : activeTab === 'skins'
                ? 'Paint & Rims'
                : activeTab === 'decals'
                ? 'Decals & Topper'
                : activeTab === 'boost'
                ? 'Boost Trail'
                : 'Car Customization'}
            </h2>
            <span className="text-[11px] font-bold text-sky-300 uppercase">{activeTab}</span>
          </div>

          {/* TAB: PARTS (Default — matches reference: 3 Tires, 3 Springs, 3 Spoilers + 4 Livery Cards) */}
          {activeTab === 'parts' && (
            <div className="space-y-3">
              {/* Row 1: Tires */}
              <div>
                <div className="mb-1.5 text-[10px] font-black tracking-[0.16em] text-sky-200/80 uppercase">
                  TIRES
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {TIRE_OPTIONS.map((t) => {
                    const active = (custom.tireStyle ?? 'knobby') === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUpdateCustom(selectedId, { tireStyle: t.id })}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition cursor-pointer ${
                          active
                            ? 'border-sky-300 bg-sky-500/25 shadow-md'
                            : 'border-white/15 bg-slate-900/75 hover:border-white/35'
                        }`}
                      >
                        <svg viewBox="0 0 40 40" className="h-9 w-9">
                          <circle cx="20" cy="20" r="16" fill="#1e2430" stroke="#0f172a" strokeWidth="3" />
                          <circle cx="20" cy="20" r="12" fill="none" stroke={t.ringColor} strokeWidth="2.6" />
                          <circle cx="20" cy="20" r="7" fill="#94a3b8" />
                          <circle cx="20" cy="20" r="3" fill="#0f172a" />
                        </svg>
                        <span className="text-[10px] font-extrabold text-white">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 2: Coilover Springs */}
              <div>
                <div className="mb-1.5 text-[10px] font-black tracking-[0.16em] text-sky-200/80 uppercase">
                  COILOVER SPRINGS
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {SPRING_OPTIONS.map((s) => {
                    const active = (custom.springStyle ?? 'gold') === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onUpdateCustom(selectedId, { springStyle: s.id })}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition cursor-pointer ${
                          active
                            ? 'border-amber-300 bg-amber-400/20 shadow-md'
                            : 'border-white/15 bg-slate-900/75 hover:border-white/35'
                        }`}
                      >
                        <svg viewBox="0 0 40 40" className="h-9 w-9">
                          <rect x="17" y="4" width="6" height="32" rx="2" fill="#cbd5e1" />
                          <path
                            d="M11 10 L29 14 M11 16 L29 20 M11 22 L29 26 M11 28 L29 31"
                            stroke={s.color}
                            strokeWidth="3.5"
                            strokeLinecap="round"
                          />
                        </svg>
                        <span className="text-[10px] font-extrabold text-white">{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 3: Rear Spoilers */}
              <div>
                <div className="mb-1.5 text-[10px] font-black tracking-[0.16em] text-sky-200/80 uppercase">
                  REAR SPOILER
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {SPOILER_OPTIONS.map((sp) => {
                    const active = (custom.spoilerStyle ?? 'carbon') === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onUpdateCustom(selectedId, { spoilerStyle: sp.id })}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-2 transition cursor-pointer ${
                          active
                            ? 'border-sky-300 bg-sky-500/25 shadow-md'
                            : 'border-white/15 bg-slate-900/75 hover:border-white/35'
                        }`}
                      >
                        <svg viewBox="0 0 48 32" className="h-8 w-11">
                          <path d="M5 10 L43 10 L39 17 L9 17 Z" fill={sp.main} stroke="#e2e8f0" strokeWidth="1.2" />
                          <rect x="10" y="6" width="28" height="3.5" rx="1.5" fill={sp.accent} />
                          <rect x="14" y="17" width="4" height="9" fill="#64748b" />
                          <rect x="30" y="17" width="4" height="9" fill="#64748b" />
                        </svg>
                        <span className="text-[10px] font-extrabold text-white">{sp.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2x2 Signature Livery Cards */}
              <div>
                <div className="mb-1.5 text-[10px] font-black tracking-[0.16em] text-sky-200/80 uppercase">
                  LIVERIES
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {LIVERY_PRESETS.map((liv) => {
                    const active =
                      custom.liveryId === liv.id &&
                      custom.paintHex.toLowerCase() === liv.paintHex.toLowerCase();
                    return (
                      <button
                        key={liv.id}
                        type="button"
                        onClick={() =>
                          onUpdateCustom(selectedId, {
                            liveryId: liv.id,
                            paintHex: liv.paintHex,
                            accentHex: liv.accentHex,
                            decalStyle: liv.decalStyle,
                          })
                        }
                        className={`overflow-hidden rounded-xl border p-1.5 text-left transition cursor-pointer ${
                          active
                            ? 'border-amber-300 bg-amber-400/20 ring-1 ring-amber-300/70'
                            : 'border-white/15 bg-slate-900/80 hover:border-white/40'
                        }`}
                      >
                        <LiveryCardPreview id={liv.id} />
                        <div className="mt-1.5 flex items-center justify-between px-0.5">
                          <span className="text-[10px] font-black tracking-wide text-white">
                            {liv.name}
                          </span>
                          {active && <Check className="h-3.5 w-3.5 text-amber-300" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB: VEHICLES */}
          {activeTab === 'vehicles' && (
            <div className="space-y-2">
              {VEHICLE_ORDER.map((id) => {
                const v = VEHICLE_SPECS[id];
                const active = id === selectedId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectVehicle(id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition cursor-pointer ${
                      active
                        ? 'border-amber-300 bg-amber-400/20 shadow-md'
                        : 'border-white/15 bg-slate-900/75 hover:border-white/35'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="h-9 w-9 shrink-0 rounded-lg border border-white/30 shadow-inner"
                        style={{ backgroundColor: save.customizations[id].paintHex }}
                      />
                      <div>
                        <div className="text-sm font-black text-white">{v.name}</div>
                        <div className="text-[11px] font-semibold text-sky-200/80">{v.role}</div>
                      </div>
                    </div>
                    <ChevronRight className={`h-4 w-4 ${active ? 'text-amber-300' : 'text-slate-500'}`} />
                  </button>
                );
              })}
            </div>
          )}

          {/* TAB: SKINS (Custom Paint & Rims) */}
          {activeTab === 'skins' && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-[10px] font-black tracking-[0.16em] text-sky-200/80 uppercase">
                  CUSTOM PAINT FINISH
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {PAINT_SWATCHES.map((sw) => {
                    const active = custom.paintHex.toLowerCase() === sw.hex.toLowerCase();
                    return (
                      <button
                        key={sw.name}
                        type="button"
                        onClick={() =>
                          onUpdateCustom(selectedId, {
                            paintHex: sw.hex,
                            accentHex: sw.accent,
                          })
                        }
                        title={sw.name}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 transition cursor-pointer ${
                          active
                            ? 'border-amber-300 bg-amber-400/20'
                            : 'border-white/15 bg-slate-900/75 hover:border-white/35'
                        }`}
                      >
                        <span
                          className="h-7 w-7 rounded-full border-2 border-white/50 shadow"
                          style={{ backgroundColor: sw.hex }}
                        />
                        <span className="truncate w-full text-center text-[9px] font-bold text-slate-200">
                          {sw.name.split(' ')[0]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[10px] font-black tracking-[0.16em] text-sky-200/80 uppercase">
                  ALLOY RIM FINISH
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {RIM_OPTIONS.map((rim) => {
                    const active = custom.rimFinish === rim.id;
                    return (
                      <button
                        key={rim.id}
                        type="button"
                        onClick={() => onUpdateCustom(selectedId, { rimFinish: rim.id })}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                          active
                            ? 'border-sky-300 bg-sky-500/25 text-white'
                            : 'border-white/15 bg-slate-900/75 text-slate-200 hover:border-white/35'
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-white/40"
                          style={{ backgroundColor: rim.swatch }}
                        />
                        {rim.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB: DECALS */}
          {activeTab === 'decals' && (
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-[10px] font-black tracking-[0.16em] text-sky-200/80 uppercase">
                  HOOD EMBLEM
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {DECAL_OPTIONS.map((d) => {
                    const active = custom.decalStyle === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onUpdateCustom(selectedId, { decalStyle: d.id })}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-black transition cursor-pointer ${
                          active
                            ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                            : 'border-white/15 bg-slate-900/75 text-slate-200 hover:border-white/35'
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 text-[10px] font-black tracking-[0.16em] text-sky-200/80 uppercase">
                  ANTENNA TOPPER
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {TOPPER_OPTIONS.map((t) => {
                    const active = custom.antennaTopper === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onUpdateCustom(selectedId, { antennaTopper: t.id })}
                        className={`rounded-xl border px-3 py-2.5 text-xs font-black transition cursor-pointer ${
                          active
                            ? 'border-sky-300 bg-sky-500/25 text-white'
                            : 'border-white/15 bg-slate-900/75 text-slate-200 hover:border-white/35'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB: BOOST TRAIL */}
          {activeTab === 'boost' && (
            <div className="space-y-2.5">
              {BOOST_TRAIL_OPTIONS.map((bt) => {
                const active = (custom.boostTrail ?? 'electric_blue') === bt.id;
                return (
                  <button
                    key={bt.id}
                    type="button"
                    onClick={() => onUpdateCustom(selectedId, { boostTrail: bt.id })}
                    className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                      active
                        ? 'border-amber-300 bg-amber-400/20'
                        : 'border-white/15 bg-slate-900/75 hover:border-white/35'
                    }`}
                  >
                    <div className={`mb-2 h-3 w-full rounded-full bg-gradient-to-r ${bt.grad}`} />
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-white">{bt.label}</span>
                      {active && <Check className="h-4 w-4 text-amber-300" />}
                    </div>
                    <p className="mt-0.5 text-[11px] font-medium text-sky-200/75">{bt.desc}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM BAR: Category Tabs + TEST DRIVE CTA */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3">
        <div className="hidden rounded-xl border border-white/15 bg-[#0b162e]/88 px-3 py-1.5 text-xs font-bold text-sky-100 shadow md:block">
          {spec.tagline}
        </div>

        <div className="mx-auto flex flex-wrap items-center gap-1 rounded-2xl border border-sky-300/30 bg-[#0b162e]/95 p-1.5 shadow-2xl">
          {(
            [
              { id: 'vehicles', label: 'VEHICLES', icon: Gauge },
              { id: 'parts', label: 'PARTS', icon: Wrench },
              { id: 'skins', label: 'SKINS', icon: Palette },
              { id: 'decals', label: 'DECALS', icon: Sparkles },
              { id: 'boost', label: 'BOOST TRAIL', icon: Flame },
            ] as Array<{ id: GarageTab; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black tracking-wider transition cursor-pointer ${
                  active
                    ? 'bg-sky-400 text-slate-950 shadow'
                    : 'text-sky-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onStartRace}
            className="flex items-center gap-1.5 rounded-xl border border-sky-300/40 bg-sky-600 px-4 py-3 text-xs font-black tracking-wider text-white shadow-lg transition hover:bg-sky-500 cursor-pointer"
          >
            <Flag className="h-4 w-4" />
            GRAND PRIX
          </button>
          <button
            type="button"
            onClick={onTestDrive}
            className="flex items-center gap-2 rounded-xl border-2 border-amber-200 bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 px-5 py-3 text-sm font-black tracking-wider text-slate-950 shadow-xl transition hover:brightness-110 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            TEST DRIVE
          </button>
        </div>
      </div>
    </div>
  );
};
