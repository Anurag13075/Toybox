import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GarageOverlay } from './components/GarageOverlay';
import { PauseSettingsModal, ResultsModal } from './components/Modals';
import { TitleOverlay } from './components/TitleOverlay';
import { racingAudio } from './game/audio';
import { crazyGames } from './game/crazygames';
import { DiscoveryEvent, TouchInputState, ToyboxRacingEngine } from './game/engine';
import { getUpgradeCost } from './game/rules';
import {
  FLAGSHIP_TRACK,
  GameMode,
  GameSettings,
  HudSnapshot,
  RaceResultsSummary,
  SaveProfile,
  VALLEY_LANDMARKS,
  VALLEY_STAR_CORES,
  VehicleCustomization,
  VehicleId,
  VehicleUpgradeKey,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'grand_prix',
  trackId: 'sunshine_gp',
  countdownValue: 3,
  lap: 1,
  totalLaps: FLAGSHIP_TRACK.laps,
  raceTimeSec: 0,
  bestLapSec: null,
  speedKmh: 0,
  boostPercent: 25,
  isBoosting: false,
  isDrifting: false,
  isAirborne: false,
  isWallRiding: false,
  driftTier: 0,
  flowCombo: 1,
  flowScore: 0,
  wrongWay: false,
  standings: [],
  rivalTags: [],
  minimapPath: '',
  minimapStart: { x: 0.5, y: 0.5 },
  minimapDots: [],
  minimapStars: [],
  minimapLandmarks: [],
  activeEvent: null,
  airTrickBanner: null,
  areaDiscoveryBanner: null,
  lapBanner: null,
  elevationMeters: 0,
  elevationRatio: 0,
  nearbyStarDistM: null,
  livingCircuit: {
    trainCrossingSoon: false,
    windmillBoostActive: false,
    drawbridgeLowered: false,
    dominoesCleared: false,
    skywayFinalLapOpen: false,
    lapPhaseLabel: 'LAP 1',
    zoneName: 'Racing Festival',
    starsCollectedCount: 0,
    totalStarsCount: VALLEY_STAR_CORES.length,
    landmarksFoundCount: 0,
    totalLandmarksCount: VALLEY_LANDMARKS.length,
  },
  results: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ToyboxRacingEngine | null>(null);

  const [save, setSave] = useState<SaveProfile>(() => crazyGames.loadSave());
  const [settings, setSettings] = useState<GameSettings>(() => crazyGames.loadSettings());

  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [bonusClaimed, setBonusClaimed] = useState(false);
  const [bonusLoading, setBonusLoading] = useState(false);

  const persistSave = useCallback((next: SaveProfile) => {
    setSave(next);
    engineRef.current?.syncSave(next);
    crazyGames.persistSave(next);
  }, []);

  const persistSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    engineRef.current?.applySettings(next);
    crazyGames.persistSettings(next);
  }, []);

  const handleDiscovery = useCallback((evt: DiscoveryEvent) => {
    setSave((prev) => {
      const nextStars =
        evt.starId && !prev.collectedStars.includes(evt.starId)
          ? [...prev.collectedStars, evt.starId]
          : prev.collectedStars;
      const nextLandmarks =
        evt.landmarkId && !prev.discoveredLandmarks.includes(evt.landmarkId)
          ? [...prev.discoveredLandmarks, evt.landmarkId]
          : prev.discoveredLandmarks;
      if (nextStars === prev.collectedStars && nextLandmarks === prev.discoveredLandmarks) {
        return prev;
      }
      const next: SaveProfile = {
        ...prev,
        collectedStars: nextStars,
        discoveredLandmarks: nextLandmarks,
      };
      crazyGames.persistSave(next);
      return next;
    });
  }, []);

  const handleRaceComplete = useCallback((summary: RaceResultsSummary) => {
    setBonusClaimed(false);
    setBonusLoading(false);
    setSave((prev) => {
      const prevBestLap = prev.bestLapByTrack[summary.trackId];
      const nextBestLap =
        summary.bestLapSec !== null &&
        (prevBestLap === undefined || summary.bestLapSec < prevBestLap)
          ? summary.bestLapSec
          : prevBestLap;

      const prevBestRace = prev.bestRaceByTrack[summary.trackId];
      const nextBestRace =
        prevBestRace === undefined || summary.totalTimeSec < prevBestRace
          ? summary.totalTimeSec
          : prevBestRace;

      const nextRivals =
        summary.rivalDefeatedId && !prev.rivalsDefeated.includes(summary.rivalDefeatedId)
          ? [...prev.rivalsDefeated, summary.rivalDefeatedId]
          : prev.rivalsDefeated;

      const next: SaveProfile = {
        ...prev,
        bolts: prev.bolts + summary.boltsEarned,
        trophies: prev.trophies + summary.trophiesEarned,
        racesCompleted: prev.racesCompleted + 1,
        wins: prev.wins + (summary.playerPosition === 1 ? 1 : 0),
        trainDuelWins:
          prev.trainDuelWins + (summary.mode === 'train_duel' && summary.playerPosition === 1 ? 1 : 0),
        rivalsDefeated: nextRivals,
        bestLapByTrack:
          nextBestLap !== undefined
            ? { ...prev.bestLapByTrack, [summary.trackId]: nextBestLap }
            : prev.bestLapByTrack,
        bestRaceByTrack: { ...prev.bestRaceByTrack, [summary.trackId]: nextBestRace },
      };
      engineRef.current?.syncSave(next);
      crazyGames.persistSave(next);
      return next;
    });
  }, []);

  useEffect(() => {
    let disposed = false;
    crazyGames.loadingStart();
    void crazyGames.init().then(() => {
      if (disposed) return;
      // Sync cloud profile if CrazyGames SDK returned a newer save
      const cloudSave = crazyGames.loadSave();
      setSave((prev) => (cloudSave.racesCompleted > prev.racesCompleted ? cloudSave : prev));
    });

    const unsubscribeMute = crazyGames.subscribeSettingsChange((portalMuted) => {
      racingAudio.setSystemMute(portalMuted);
    });

    if (!mountRef.current) return unsubscribeMute;

    const engine = new ToyboxRacingEngine(
      mountRef.current,
      save,
      settings,
      (snap) => setHud(snap),
      handleRaceComplete,
      handleDiscovery
    );
    engineRef.current = engine;
    crazyGames.loadingStop();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startRace('grand_prix', save);
    }

    return () => {
      disposed = true;
      unsubscribeMute();
      engine.dispose();
      engineRef.current = null;
      racingAudio.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStartRace = (mode: GameMode) => {
    setSettingsModalOpen(false);
    engineRef.current?.startRace(mode, save);
  };

  const handleOpenGarage = () => {
    setSettingsModalOpen(false);
    engineRef.current?.enterGarage();
  };

  const handleSelectVehicle = (id: VehicleId) => {
    const next = { ...save, selectedVehicle: id };
    persistSave(next);
    engineRef.current?.previewVehicle(id, next.customizations[id]);
  };

  const handleUpdateCustom = (id: VehicleId, patch: Partial<VehicleCustomization>) => {
    const merged: VehicleCustomization = {
      ...save.customizations[id],
      ...patch,
    };
    const next: SaveProfile = {
      ...save,
      selectedVehicle: id,
      customizations: {
        ...save.customizations,
        [id]: merged,
      },
    };
    persistSave(next);
    engineRef.current?.updateGarageCustomization(id, merged);
  };

  const handleToggleMute = () => {
    persistSettings({ ...settings, muted: !settings.muted });
  };

  const handleCycleCamera = () => {
    const nextPreset = engineRef.current?.cycleCameraPreset();
    if (nextPreset) {
      persistSettings({ ...settings, cameraPreset: nextPreset });
    }
  };

  const handleTouchInput = (partial: Partial<TouchInputState>) => {
    engineRef.current?.setTouchInput(partial);
  };

  const handleBuyUpgrade = (id: VehicleId, key: VehicleUpgradeKey) => {
    const currentLv = save.upgrades[id][key];
    const cost = getUpgradeCost(currentLv);
    if (cost === null || save.bolts < cost) return;
    const next: SaveProfile = {
      ...save,
      bolts: save.bolts - cost,
      upgrades: {
        ...save.upgrades,
        [id]: {
          ...save.upgrades[id],
          [key]: currentLv + 1,
        },
      },
    };
    persistSave(next);
    racingAudio.playLapBell();
  };

  const handleClaimRewardedBonus = () => {
    if (bonusClaimed || bonusLoading || !hud.results) return;
    const extraBolts = hud.results.boltsEarned;
    setBonusLoading(true);
    crazyGames.requestRewardedAd({
      onAdStarted: () => {
        racingAudio.setSystemMute(true);
      },
      onRewarded: () => {
        racingAudio.setSystemMute(crazyGames.isPortalMuted());
        setBonusLoading(false);
        setBonusClaimed(true);
        setSave((prev) => {
          const next = { ...prev, bolts: prev.bolts + extraBolts };
          engineRef.current?.syncSave(next);
          crazyGames.persistSave(next);
          return next;
        });
        racingAudio.playVictoryFanfare();
      },
      onError: () => {
        racingAudio.setSystemMute(crazyGames.isPortalMuted());
        setBonusLoading(false);
      },
    });
  };

  const runWithMidgameAd = (action: () => void) => {
    crazyGames.requestMidgameAd({
      onAdStarted: () => {
        racingAudio.setSystemMute(true);
      },
      onComplete: () => {
        racingAudio.setSystemMute(crazyGames.isPortalMuted());
        action();
      },
    });
  };

  return (
    <div
      className="relative h-screen w-screen overflow-hidden bg-[#6ec4ff]"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        ref={mountRef}
        data-testid="webgl-viewport"
        className="absolute inset-0 h-full w-full"
      />

      {hud.phase === 'title' && (
        <TitleOverlay
          save={save}
          settings={settings}
          onStartRace={handleStartRace}
          onOpenGarage={handleOpenGarage}
          onOpenSettings={() => setSettingsModalOpen(true)}
          onToggleMute={handleToggleMute}
        />
      )}

      {hud.phase === 'garage' && (
        <GarageOverlay
          save={save}
          onSelectVehicle={handleSelectVehicle}
          onUpdateCustom={handleUpdateCustom}
          onBuyUpgrade={handleBuyUpgrade}
          onBack={() => engineRef.current?.returnToTitle()}
          onTestDrive={() => engineRef.current?.testDrive()}
          onStartRace={() => handleStartRace('grand_prix')}
        />
      )}

      {(hud.phase === 'countdown' || hud.phase === 'racing') && (
        <GameHud
          hud={hud}
          settings={settings}
          onPause={() => engineRef.current?.togglePause()}
          onResetCar={() => engineRef.current?.resetPlayerToTrack()}
          onCycleCamera={handleCycleCamera}
          onToggleMute={handleToggleMute}
          onTouchInput={handleTouchInput}
        />
      )}

      {(hud.phase === 'paused' || settingsModalOpen) && (
        <PauseSettingsModal
          isPausedRace={hud.phase === 'paused'}
          settings={settings}
          onUpdateSettings={persistSettings}
          onClose={() => {
            if (hud.phase === 'paused') engineRef.current?.togglePause();
            setSettingsModalOpen(false);
          }}
          onRestart={() => {
            setSettingsModalOpen(false);
            engineRef.current?.restartRace();
          }}
          onExitToMenu={() => {
            setSettingsModalOpen(false);
            engineRef.current?.returnToTitle();
          }}
        />
      )}

      {hud.phase === 'results' && hud.results && (
        <ResultsModal
          results={hud.results}
          bonusClaimed={bonusClaimed}
          bonusLoading={bonusLoading}
          onClaimRewardedBonus={handleClaimRewardedBonus}
          onRaceAgain={() => runWithMidgameAd(() => engineRef.current?.restartRace())}
          onOpenGarage={() => runWithMidgameAd(() => handleOpenGarage())}
          onMainMenu={() => runWithMidgameAd(() => engineRef.current?.returnToTitle())}
        />
      )}
    </div>
  );
}
