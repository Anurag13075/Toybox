import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AiMemory, computeAiInput, createAiMemory } from './ai';
import { racingAudio } from './audio';
import { crazyGames } from './crazygames';
import { buildGarageWorkshopDiorama, GarageWorkshopDiorama } from './garageDiorama';
import { RacingParticlePool } from './particles';
import {
  awardFlow,
  createVehicleState,
  resetVehicleToTrack,
  resolveCarCollisions,
  stepVehiclePhysics,
  VehicleInput,
  VehiclePhysicsState,
} from './physics';
import { computeRaceBoltsReward, evaluateRaceMedal, getLapEvolutionLabel } from './rules';
import { createGameTextures, GameTextureSet } from './textures';
import {
  buildTrackData,
  getZoneNameAtU,
  sampleTrackAtU,
  TrackData,
  worldToMinimap,
} from './trackMath';
import {
  AI_OPPONENTS,
  AiRacerProfile,
  AirTrickBanner,
  CameraPreset,
  FLAGSHIP_TRACK,
  FlowEventToast,
  GameMode,
  GamePhase,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  MinimapDot,
  MinimapLandmark,
  MinimapStar,
  RaceResultsSummary,
  RivalScreenTag,
  SaveProfile,
  StandingEntry,
  TrackId,
  VALLEY_LANDMARKS,
  VALLEY_STAR_CORES,
  VEHICLE_SPECS,
  VehicleCustomization,
  VehicleId,
} from './types';
import {
  applyCustomizationToRig,
  buildRcVehicleRig,
  RcVehicleRig,
} from './vehicles';
import { buildTrackWorld, WorldDynamicHandles } from './worldBuilder';

interface RacerEntity {
  id: string;
  name: string;
  isPlayer: boolean;
  paintHex: string;
  state: VehiclePhysicsState;
  rig: RcVehicleRig;
  aiProfile?: AiRacerProfile;
  aiMemory?: AiMemory;
}

export interface TouchInputState {
  steer: number;
  throttle: number;
  brake: number;
  drift: boolean;
  boost: boolean;
}

export interface DiscoveryEvent {
  starId?: string;
  landmarkId?: string;
}

export class ToyboxRacingEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimFill: THREE.DirectionalLight;
  private textures: GameTextureSet;
  private particles: RacingParticlePool;
  private pmremEnvTex: THREE.Texture | null = null;

  private trackId: TrackId = 'sunshine_gp';
  private track: TrackData;
  private world: WorldDynamicHandles | null = null;
  private garageDiorama: GarageWorkshopDiorama;
  private atmosphereMode: 'daylight' | 'sunset' | 'workshop' = 'daylight';
  private racers: RacerEntity[] = [];
  private heroShowcaseRig: RcVehicleRig | null = null;

  private phase: GamePhase = 'title';
  private prePausePhase: GamePhase = 'racing';
  private mode: GameMode = 'grand_prix';
  private activeRivalProfile: AiRacerProfile | null = null;
  private settings: GameSettings;
  private save: SaveProfile;
  private effectiveQuality: Exclude<GraphicsQuality, 'auto'> = 'high';
  private isSoftwareGl = false;

  private rafId: number | null = null;
  private softwareTimeoutId: number | null = null;
  private lastFrameMs = 0;
  private worldTime = 0;
  private raceTimeSec = 0;
  private countdownTimer = 3.2;
  private lastCountdownInt = 4;
  private totalLaps = FLAGSHIP_TRACK.laps;
  private trainDuelDurationSec = 64;
  private hudEmitAccum = 0;

  private activeEvent: FlowEventToast | null = null;
  private activeEventTimer = 0;
  private airTrickBanner: AirTrickBanner | null = null;
  private airTrickTimer = 0;
  private areaDiscoveryBanner: string | null = null;
  private areaDiscoveryTimer = 0;
  private lapBanner: string | null = null;
  private lapBannerTimer = 0;
  private latestResults: RaceResultsSummary | null = null;

  private keys = new Set<string>();
  private touchInput: TouchInputState = {
    steer: 0,
    throttle: 0,
    brake: 0,
    drift: false,
    boost: false,
  };

  // Pre-allocated camera & projection scratch vectors (zero per-frame GC!)
  private camPos = new THREE.Vector3(0, 6, 72);
  private camLook = new THREE.Vector3(0, 2, 30);
  private _desiredCamPos = new THREE.Vector3();
  private _desiredCamLook = new THREE.Vector3();
  private _projVec = new THREE.Vector3();
  private camRoll = 0;
  private camLateralSwing = 0;
  private camShake = 0;
  private garageOrbitYaw = 0.56;
  private garageOrbitTargetYaw = 0.56;
  private garageDragging = false;
  private garageLastPointerX = 0;

  private onHudUpdate: (snap: HudSnapshot) => void;
  private onRaceComplete: (summary: RaceResultsSummary) => void;
  private onDiscovery: (evt: DiscoveryEvent) => void;
  private contextLost = false;
  private disposed = false;

  constructor(
    container: HTMLElement,
    save: SaveProfile,
    settings: GameSettings,
    onHudUpdate: (snap: HudSnapshot) => void,
    onRaceComplete: (summary: RaceResultsSummary) => void,
    onDiscovery: (evt: DiscoveryEvent) => void
  ) {
    this.container = container;
    this.save = save;
    this.settings = settings;
    this.onHudUpdate = onHudUpdate;
    this.onRaceComplete = onRaceComplete;
    this.onDiscovery = onDiscovery;

    // Probe software WebGL from GPU renderer string before creating main context
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /swiftshader|llvmpipe|softpipe|software|mesa offscreen|basic render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.effectiveQuality = this.resolveQuality(settings.quality);
    this.applyRendererQuality();

    this.renderer.setSize(
      container.clientWidth || window.innerWidth,
      container.clientHeight || window.innerHeight
    );
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x88c9ff);
    this.scene.fog = new THREE.FogExp2(0xb8e2ff, 0.0022);

    // Studio PMREM reflection environment on EVERY device (consistent metallic rims & clearcoat!)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.pmremEnvTex = pmrem.fromScene(envScene, 0.04).texture;
    this.scene.environment = this.pmremEnvTex;
    this.scene.environmentIntensity = 0.52;
    pmrem.dispose();

    const aspect =
      (container.clientWidth || window.innerWidth) /
      Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.25, 720);

    // Crisp Sunny Golden Afternoon Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x9be0ff, 0x4c823b, 0.98);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1cc, 2.55);
    this.sunLight.position.set(62, 58, -76);
    this.sunLight.castShadow = !this.isSoftwareGl && this.effectiveQuality !== 'low';
    const shadowSize = this.effectiveQuality === 'high' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 220;
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimFill = new THREE.DirectionalLight(0x7dd3fc, 0.52);
    this.rimFill.position.set(-45, 22, 55);
    this.scene.add(this.rimFill);

    this.textures = createGameTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.particles = new RacingParticlePool(this.effectiveQuality === 'low' ? 140 : 280);
    this.scene.add(this.particles.mesh);

    // 3D Sunlit Wooden Shed Workshop Garage Diorama (isolated off-stage until Garage opens)
    this.garageDiorama = buildGarageWorkshopDiorama(this.textures);
    this.garageDiorama.root.visible = false;
    this.scene.add(this.garageDiorama.root);

    this.track = buildTrackData(this.trackId);
    this.rebuildWorld();
    this.setupFestivalTitleShowcase();
    this.syncBodyDatasetState();

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearHeldKeys);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
      false
    );

    (window as unknown as Record<string, unknown>).__TOYBOX_ENGINE__ = this;

    // Support ?autostart=1 query param for instant race jump!
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        this.startRace('grand_prix', this.save);
      }
    } catch {
      // Ignore
    }

    this.lastFrameMs = performance.now();
    this.emitHud();
    this.scheduleNextTick();
  }

  private resolveQuality(q: GraphicsQuality): Exclude<GraphicsQuality, 'auto'> {
    if (q !== 'auto') return q;
    const dpr = window.devicePixelRatio || 1;
    return dpr >= 1.5 ? 'high' : 'medium';
  }

  private applyRendererQuality(): void {
    const maxDpr = this.isSoftwareGl
      ? 1.0
      : this.effectiveQuality === 'low'
      ? 1.0
      : this.effectiveQuality === 'medium'
      ? 1.5
      : 2.0;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.effectiveQuality !== 'low';
  }

  private syncBodyDatasetState(): void {
    if (typeof document === 'undefined') return;
    const mapped =
      this.phase === 'countdown' || this.phase === 'racing'
        ? 'playing'
        : this.phase === 'results'
        ? 'gameover'
        : this.phase;
    document.body.dataset.state = mapped;
  }

  private rebuildWorld(): void {
    if (this.world) {
      this.scene.remove(this.world.root);
      this.world.dispose();
      this.world = null;
    }
    this.world = buildTrackWorld(this.track, this.textures, this.effectiveQuality);
    this.world.playground.syncCollectedStars(this.save.collectedStars);
    this.scene.add(this.world.root);
  }

  private clearRacers(): void {
    for (const r of this.racers) {
      this.scene.remove(r.rig.root);
    }
    this.racers = [];
  }

  private buildAiCustomization(profile: AiRacerProfile, idx: number): VehicleCustomization {
    const spec = VEHICLE_SPECS[profile.vehicleId];
    return {
      paintHex: profile.paintHex,
      accentHex: profile.accentHex,
      rimFinish: idx % 2 === 0 ? 'gold' : 'chrome',
      antennaTopper: idx === 0 ? 'bolt' : idx === 1 ? 'star' : 'orb',
      decalStyle: idx % 2 === 0 ? 'lightning' : 'stripes',
      liveryId: spec.defaultLivery,
      tireStyle: idx === 0 ? 'neon_cyan' : idx % 2 === 0 ? 'knobby' : 'redline',
      springStyle: idx === 0 ? 'cyan_glow' : idx % 2 === 0 ? 'gold' : 'crimson',
      spoilerStyle: idx === 0 ? 'holo_cyan' : idx % 2 === 0 ? 'carbon' : 'racing_red',
      boostTrail: idx === 0 ? 'electric_blue' : idx === 1 ? 'hyper_pink' : 'solar_gold',
    };
  }

  private applyAtmosphereMode(mode: 'daylight' | 'sunset' | 'workshop'): void {
    this.atmosphereMode = mode;
    if (mode === 'workshop') {
      if (this.world) this.world.root.visible = false;
      this.garageDiorama.root.visible = true;
      this.scene.background = new THREE.Color(0x2d1e14);
      this.scene.fog = null;
      this.hemiLight.color.setHex(0xffe6c2);
      this.hemiLight.groundColor.setHex(0x4a2f1d);
      this.hemiLight.intensity = 0.65;
      this.sunLight.intensity = 0.35;
      this.rimFill.intensity = 0.2;
      this.renderer.toneMappingExposure = 1.18;
      return;
    }

    if (this.world) this.world.root.visible = true;
    this.garageDiorama.root.visible = false;

    if (mode === 'sunset') {
      this.world?.setSunsetMode(true);
      this.scene.background = new THREE.Color(0xf69a68);
      this.scene.fog = new THREE.FogExp2(0xf49d6e, 0.0024);
      this.hemiLight.color.setHex(0xffc08c);
      this.hemiLight.groundColor.setHex(0x4a3140);
      this.hemiLight.intensity = 1.05;
      this.sunLight.color.setHex(0xff9e54);
      this.sunLight.intensity = 2.85;
      this.rimFill.color.setHex(0xe879f9);
      this.rimFill.intensity = 0.65;
      this.renderer.toneMappingExposure = 1.16;
    } else {
      this.world?.setSunsetMode(false);
      this.scene.background = new THREE.Color(0x88c9ff);
      this.scene.fog = new THREE.FogExp2(0xb8e2ff, 0.0022);
      this.hemiLight.color.setHex(0x9be0ff);
      this.hemiLight.groundColor.setHex(0x4c823b);
      this.hemiLight.intensity = 0.98;
      this.sunLight.color.setHex(0xfff1cc);
      this.sunLight.intensity = 2.55;
      this.rimFill.color.setHex(0x7dd3fc);
      this.rimFill.intensity = 0.52;
      this.renderer.toneMappingExposure = 1.12;
    }
  }

  private clearHeroShowcase(): void {
    if (this.heroShowcaseRig) {
      this.heroShowcaseRig.root.parent?.remove(this.heroShowcaseRig.root);
      this.heroShowcaseRig = null;
    }
  }

  private setupFestivalTitleShowcase(): void {
    this.applyAtmosphereMode('daylight');
    this.clearRacers();
    this.clearHeroShowcase();
    this.world?.playground.resetForRace();
    this.world?.playground.syncCollectedStars(this.save.collectedStars);

    const sHero = sampleTrackAtU(this.track, 0.022);
    const custom = this.save.customizations[this.save.selectedVehicle];
    this.heroShowcaseRig = buildRcVehicleRig(this.save.selectedVehicle, custom, this.textures, {
      castShadow: !this.isSoftwareGl && this.effectiveQuality !== 'low',
    });
    this.heroShowcaseRig.root.position.set(sHero.pos.x + 1.5, sHero.pos.y, sHero.pos.z + 2.2);
    // Front-3/4 hero showcase facing camera with Twin Boost Pads, Arch & Wooden 360° Loop behind!
    this.heroShowcaseRig.root.rotation.y = -0.52;
    this.scene.add(this.heroShowcaseRig.root);

    const demoProfiles = AI_OPPONENTS.slice(0, 4);
    demoProfiles.forEach((profile, idx) => {
      const startU = (0.14 + idx * 0.22) % 1;
      const state = createVehicleState(
        profile.id,
        profile.vehicleId,
        this.track,
        startU,
        profile.preferredOffset * 4
      );
      state.speed = 24;
      const rig = buildRcVehicleRig(
        profile.vehicleId,
        this.buildAiCustomization(profile, idx),
        this.textures,
        { castShadow: false }
      );
      this.scene.add(rig.root);
      this.racers.push({
        id: profile.id,
        name: profile.name,
        isPlayer: false,
        paintHex: profile.paintHex,
        state,
        rig,
        aiProfile: profile,
        aiMemory: createAiMemory(profile),
      });
    });

    this.setGantryLights(0x22c55e, 0.8);
  }

  public enterGarage(): void {
    racingAudio.unlock(this.settings);
    this.phase = 'garage';
    this.syncBodyDatasetState();
    this.clearRacers();
    this.clearHeroShowcase();
    this.applyAtmosphereMode('workshop');
    this.garageOrbitYaw = 0.56;
    this.garageOrbitTargetYaw = 0.56;

    const origin = this.garageDiorama.stageOrigin;
    this.camPos.set(origin.x + 0.4, origin.y + 2.35, origin.z + 5.15);
    this.camLook.set(origin.x, origin.y + 0.9, origin.z);

    this.rebuildHeroGarageCar();
    this.emitHud();
  }

  public testDrive(): void {
    this.startRace('free_drive', this.save);
  }

  private rebuildHeroGarageCar(): void {
    if (this.heroShowcaseRig) {
      this.heroShowcaseRig.root.parent?.remove(this.heroShowcaseRig.root);
      this.heroShowcaseRig = null;
    }
    const custom = this.save.customizations[this.save.selectedVehicle];
    this.heroShowcaseRig = buildRcVehicleRig(this.save.selectedVehicle, custom, this.textures, {
      castShadow: !this.isSoftwareGl && this.effectiveQuality !== 'low',
    });

    if (this.phase === 'garage') {
      this.heroShowcaseRig.root.position.set(0, 0.02, 0);
      this.heroShowcaseRig.root.rotation.y = 0;
      this.garageDiorama.carAnchor.add(this.heroShowcaseRig.root);
    } else {
      const s = sampleTrackAtU(this.track, 0.022);
      this.heroShowcaseRig.root.position.set(s.pos.x + 1.5, s.pos.y, s.pos.z + 2.2);
      this.heroShowcaseRig.root.rotation.y = -0.52;
      this.scene.add(this.heroShowcaseRig.root);
    }
  }

  public previewVehicle(vehicleId: VehicleId, custom: VehicleCustomization): void {
    this.save = {
      ...this.save,
      selectedVehicle: vehicleId,
      customizations: {
        ...this.save.customizations,
        [vehicleId]: custom,
      },
    };
    if (this.phase === 'garage' || this.phase === 'title') {
      this.rebuildHeroGarageCar();
    }
  }

  public updateGarageCustomization(vehicleId: VehicleId, custom: VehicleCustomization): void {
    this.save = {
      ...this.save,
      selectedVehicle: vehicleId,
      customizations: {
        ...this.save.customizations,
        [vehicleId]: custom,
      },
    };
    if (this.heroShowcaseRig) {
      applyCustomizationToRig(this.heroShowcaseRig, custom, this.textures);
    }
  }

  public nudgeGarageOrbit(deltaX: number): void {
    this.garageOrbitTargetYaw += deltaX * 0.011;
  }

  public returnToTitle(): void {
    crazyGames.gameplayStop();
    racingAudio.updateMotor(0, false, false, false);
    this.phase = 'title';
    this.syncBodyDatasetState();
    this.latestResults = null;
    this.activeEvent = null;
    this.lapBanner = null;
    this.clearHeldKeys();
    this.setupFestivalTitleShowcase();
    this.emitHud();
  }

  public startRace(mode: GameMode, save: SaveProfile): void {
    racingAudio.unlock(this.settings);
    this.save = save;
    this.mode = mode;
    this.totalLaps =
      mode === 'free_drive' ? 99 : mode === 'train_duel' ? 2 : mode === 'rival_showdown' ? 2 : FLAGSHIP_TRACK.laps;
    this.trainDuelDurationSec =
      this.settings.difficulty === 'rookie' ? 72 : this.settings.difficulty === 'legend' ? 56 : 64;
    this.latestResults = null;
    this.activeEvent = null;
    this.activeEventTimer = 0;
    this.airTrickBanner = null;
    this.airTrickTimer = 0;
    this.areaDiscoveryBanner = null;
    this.areaDiscoveryTimer = 0;
    this.lapBanner = null;
    this.lapBannerTimer = 0;
    this.raceTimeSec = 0;
    this.countdownTimer = mode === 'free_drive' ? 0 : 2.3;
    this.lastCountdownInt = 4;
    this.activeRivalProfile = null;
    this.clearHeldKeys();

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    // Apply Sunset 1v1 Duel atmosphere vs Bright Daylight Playground
    this.applyAtmosphereMode(mode === 'rival_showdown' ? 'sunset' : 'daylight');

    this.clearHeroShowcase();
    this.clearRacers();
    this.world?.playground.resetForRace();
    this.world?.playground.syncCollectedStars(this.save.collectedStars);
    if (mode === 'free_drive') {
      this.world?.playground.setEvolutionLap(3);
    }

    // Properly spaced 2-wide starting grid in actual track meters (6.8m row gap, zero bumper overlap!)
    const rowDu = 6.8 / Math.max(250, this.track.totalLength);
    const wrapU = (u: number) => ((u % 1) + 1) % 1;
    const row1U = wrapU(0.992);
    const row2U = wrapU(0.992 - rowDu);
    const row3U = wrapU(0.992 - rowDu * 2);

    const playerCustom = this.save.customizations[this.save.selectedVehicle];
    const startUPlayer = mode === 'grand_prix' ? row3U : row1U;
    const playerState = createVehicleState(
      'player',
      this.save.selectedVehicle,
      this.track,
      startUPlayer,
      mode === 'grand_prix' || mode === 'rival_showdown' ? -2.2 : 0
    );

    // Free Drive launches on the elevated Picnic Table Stunt Park facing the climbable Treehouse Canopy!
    if (mode === 'free_drive') {
      playerState.x = -11.4;
      playerState.z = 22.2;
      playerState.y = 2.95;
      playerState.yaw = -Math.PI * 0.42;
      playerState.flowEnergy = 82;
    }

    const playerRig = buildRcVehicleRig(this.save.selectedVehicle, playerCustom, this.textures, {
      castShadow: !this.isSoftwareGl && this.effectiveQuality !== 'low',
    });
    this.scene.add(playerRig.root);
    this.racers.push({
      id: 'player',
      name: 'You',
      isPlayer: true,
      paintHex: playerCustom.paintHex,
      state: playerState,
      rig: playerRig,
    });

    if (mode === 'grand_prix') {
      const gridOffsets: Array<[number, number]> = [
        [row1U, -2.6],
        [row1U, 2.6],
        [row2U, -2.6],
        [row2U, 2.6],
        [row3U, 2.6],
      ];
      AI_OPPONENTS.forEach((profile, idx) => {
        const [uStart, lat] = gridOffsets[idx];
        this.spawnAiRacer(profile, uStart, lat, idx);
      });
    } else if (mode === 'rival_showdown') {
      // Pick the next undefeated Valley Boss Rival (or cycle back to Captain Bolt!)
      const nextRival =
        AI_OPPONENTS.find((p) => !this.save.rivalsDefeated.includes(p.id)) ?? AI_OPPONENTS[0];
      this.activeRivalProfile = nextRival;
      this.spawnAiRacer(nextRival, row1U, 2.2, 0);
      this.showLapBanner(`SUNSET SHOWDOWN • VS ${nextRival.name.toUpperCase()}!`);
    } else if (mode === 'train_duel') {
      this.showLapBanner('EXPRESS TRAIN DUEL • BEAT THE STEAM EXPRESS!');
    } else if (mode === 'free_drive') {
      this.areaDiscoveryBanner = 'NEW AREA: THE TREEHOUSE CANOPY • 2 STARS NEARBY!';
      this.areaDiscoveryTimer = 4.2;
    }

    const fwdX = Math.sin(playerState.yaw);
    const fwdZ = Math.cos(playerState.yaw);
    this.camPos.set(playerState.x - fwdX * 6.0, playerState.y + 2.45, playerState.z - fwdZ * 6.0);
    this.camLook.set(playerState.x + fwdX * 14, playerState.y + 1.35, playerState.z + fwdZ * 14);
    this.camRoll = 0;
    this.camLateralSwing = 0;

    this.phase = mode === 'free_drive' ? 'racing' : 'countdown';
    this.syncBodyDatasetState();
    this.setGantryLights(
      mode === 'free_drive' ? 0x22c55e : 0xef4444,
      mode === 'free_drive' ? 1.5 : 0.1
    );
    if (mode === 'free_drive') crazyGames.gameplayStart();
    this.emitHud();
  }

  private spawnAiRacer(profile: AiRacerProfile, uStart: number, lat: number, idx: number): void {
    const aiState = createVehicleState(profile.id, profile.vehicleId, this.track, uStart, lat);
    const aiRig = buildRcVehicleRig(
      profile.vehicleId,
      this.buildAiCustomization(profile, idx),
      this.textures,
      { castShadow: !this.isSoftwareGl && this.effectiveQuality === 'high' }
    );
    this.scene.add(aiRig.root);
    this.racers.push({
      id: profile.id,
      name: profile.name,
      isPlayer: false,
      paintHex: profile.paintHex,
      state: aiState,
      rig: aiRig,
      aiProfile: profile,
      aiMemory: createAiMemory(profile),
    });
  }

  private showLapBanner(text: string): void {
    this.lapBanner = text;
    this.lapBannerTimer = 3.2;
  }

  public restartRace(): void {
    this.startRace(this.mode, this.save);
  }

  public togglePause(): void {
    if (this.phase === 'racing' || this.phase === 'countdown') {
      this.prePausePhase = this.phase;
      this.phase = 'paused';
      this.syncBodyDatasetState();
      this.clearHeldKeys();
      crazyGames.gameplayStop();
      racingAudio.updateMotor(0, false, false, false);
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = this.prePausePhase === 'countdown' ? 'countdown' : 'racing';
      this.syncBodyDatasetState();
      if (this.phase === 'racing') crazyGames.gameplayStart();
      this.lastFrameMs = performance.now();
      this.emitHud();
    }
  }

  public cycleCameraPreset(): CameraPreset {
    const order: CameraPreset[] = ['hero', 'wide', 'miniature'];
    const next = order[(order.indexOf(this.settings.cameraPreset) + 1) % order.length];
    this.settings = { ...this.settings, cameraPreset: next };
    return next;
  }

  public applySettings(next: GameSettings): void {
    const prevQuality = this.effectiveQuality;
    this.settings = next;
    racingAudio.applySettings(next);
    this.effectiveQuality = this.resolveQuality(next.quality);
    this.applyRendererQuality();
    if (prevQuality !== this.effectiveQuality) {
      this.rebuildWorld();
    }
  }

  public setTouchInput(partial: Partial<TouchInputState>): void {
    this.touchInput = { ...this.touchInput, ...partial };
  }

  public syncSave(next: SaveProfile): void {
    this.save = next;
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.clearHeldKeys();
    if (this.phase === 'racing' || this.phase === 'countdown') {
      this.togglePause();
    }
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastFrameMs = performance.now();
    this.handleResize();
  };

  public resetPlayerToTrack(): void {
    const player = this.racers.find((r) => r.isPlayer);
    if (player && this.phase === 'racing') {
      resetVehicleToTrack(player.state, this.track);
    }
  }

  private setGantryLights(hexColor: number, intensity: number, count = 4): void {
    if (!this.world) return;
    this.world.gantryLightMats.forEach((m, idx) => {
      if (idx < count) {
        m.color.setHex(hexColor);
        m.emissive.setHex(hexColor);
        m.emissiveIntensity = intensity;
      } else {
        m.color.setHex(0x222222);
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      }
    });
  }

  private clearHeldKeys = (): void => {
    this.keys.clear();
    this.touchInput = { steer: 0, throttle: 0, brake: 0, drift: false, boost: false };
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearHeldKeys();
      racingAudio.setSystemMute(true);
      if (this.phase === 'racing' || this.phase === 'countdown') {
        this.togglePause();
      }
    } else {
      racingAudio.setSystemMute(crazyGames.isPortalMuted());
      this.lastFrameMs = performance.now();
    }
  };

  private readPlayerInput(): VehicleInput {
    const up = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const down = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    const driftKey = this.keys.has('Space');
    const boostKey =
      this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.keys.has('KeyE');

    const keySteer = (left ? 1 : 0) - (right ? 1 : 0);
    const steer = Math.abs(this.touchInput.steer) > 0.05 ? this.touchInput.steer : keySteer;
    return {
      throttle: Math.max(up ? 1 : 0, this.touchInput.throttle),
      brake: Math.max(down ? 1 : 0, this.touchInput.brake),
      steer,
      drift: driftKey || this.touchInput.drift,
      boost: boostKey || this.touchInput.boost,
    };
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    // Prevent Arrow keys & Space from ever scrolling the host CrazyGames iframe page
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    // Allow Enter/Space on Title Screen to jump straight into Grand Prix!
    if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
      e.preventDefault();
      this.startRace('grand_prix', this.save);
      return;
    }

    this.keys.add(e.code);

    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (this.phase === 'racing' || this.phase === 'countdown' || this.phase === 'paused') {
        this.togglePause();
      }
    } else if (e.code === 'KeyR' && this.phase === 'racing') {
      this.resetPlayerToTrack();
    } else if (e.code === 'KeyC' && (this.phase === 'racing' || this.phase === 'countdown')) {
      this.cycleCameraPreset();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'garage') return;
    this.garageDragging = true;
    this.garageLastPointerX = e.clientX;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.garageDragging || this.phase !== 'garage') return;
    const dx = e.clientX - this.garageLastPointerX;
    this.garageLastPointerX = e.clientX;
    this.nudgeGarageOrbit(dx);
  };

  private handlePointerUp = (): void => {
    this.garageDragging = false;
  };

  /**
   * GPU-friendly rAF loop on hardware GPUs; WebGL2 fenceSync + 80ms pacing on Software WebGL
   * so headless browsers & integrated VDI environments stay responsive and never drop input!
   */
  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush?.();
      const poll = () => {
        if (this.disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.softwareTimeoutId = window.setTimeout(poll, 6);
        } else {
          if (sync) gl.deleteSync(sync);
          this.softwareTimeoutId = window.setTimeout(() => this.loop(performance.now()), 80);
        }
      };
      this.softwareTimeoutId = window.setTimeout(poll, 6);
    } else {
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  private loop = (nowMs: number): void => {
    if (this.disposed) return;

    const rawDt = Math.max(0.001, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;

    // Real-time substepping ensures countdowns & driving progress smoothly at 1:1 speed even on software WebGL!
    const totalDt = Math.min(0.32, rawDt);
    const subSteps = Math.max(1, Math.min(7, Math.ceil(totalDt / 0.045)));
    const stepDt = totalDt / subSteps;

    if (this.phase !== 'paused') {
      for (let i = 0; i < subSteps; i++) {
        this.worldTime += stepDt;
        this.world?.update(this.worldTime, stepDt);
        this.stepSimulation(stepDt);
        this.particles.update(stepDt);
      }
    }

    this.updateCamera(Math.min(0.12, totalDt));
    if (!this.contextLost) {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += totalDt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.scheduleNextTick();
  };

  private stepSimulation(dt: number): void {
    const isFreeDrive = this.mode === 'free_drive';
    const living = this.world?.getLivingCircuitFrame(this.worldTime, isFreeDrive);

    if (this.phase === 'title' || this.phase === 'garage') {
      if (this.heroShowcaseRig) {
        this.heroShowcaseRig.chassisGroup.position.y = Math.sin(this.worldTime * 3.0) * 0.014;
        this.heroShowcaseRig.antennaPivot.rotation.z = Math.sin(this.worldTime * 2.6) * 0.09;
        // Subtle idle electric-blue nitro flare on Title Screen showcase
        this.heroShowcaseRig.boostFlameGroup.visible = this.phase === 'title';
        if (this.phase === 'title') {
          const pulse = 0.55 + Math.sin(this.worldTime * 18) * 0.14;
          this.heroShowcaseRig.boostFlameGroup.scale.set(0.72, 0.72, pulse);
        }
        if (this.phase === 'garage') {
          this.garageOrbitYaw += (this.garageOrbitTargetYaw - this.garageOrbitYaw) * Math.min(1, dt * 8);
          this.garageDiorama.update(this.worldTime, dt, this.garageOrbitYaw);
        }
      }
      if (this.phase === 'title') {
        const allStates = this.racers.map((r) => r.state);
        for (const r of this.racers) {
          if (!r.aiProfile || !r.aiMemory) continue;
          const aiInput = computeAiInput(
            r.state,
            r.aiProfile,
            r.aiMemory,
            allStates,
            r.state.totalProgress,
            this.track,
            'pro',
            dt,
            this.worldTime
          );
          stepVehiclePhysics(r.state, aiInput, this.track, dt, this.worldTime, 999, true, living);
          if (r.aiMemory.stuckTimer > 2.2) {
            resetVehicleToTrack(r.state, this.track);
            r.aiMemory.stuckTimer = 0;
          }
          this.syncVehicleRig(r, aiInput);
        }
      }
      return;
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const curInt = Math.ceil(this.countdownTimer);
      if (curInt !== this.lastCountdownInt && curInt >= 1 && curInt <= 3) {
        this.lastCountdownInt = curInt;
        racingAudio.playCountdown(false);
        this.setGantryLights(0xef4444, 2.2, 4 - curInt);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'racing';
        this.syncBodyDatasetState();
        this.setGantryLights(0x22c55e, 2.4, 4);
        racingAudio.playCountdown(true);
        crazyGames.gameplayStart();
      }
    }

    if (this.phase === 'racing') {
      this.raceTimeSec += dt;
    }

    const allowMove = this.phase === 'racing' || this.phase === 'results';
    const playerEntity = this.racers.find((r) => r.isPlayer);
    const playerProgress = playerEntity ? playerEntity.state.totalProgress : 0;
    const allStates = this.racers.map((r) => r.state);

    for (const r of this.racers) {
      let input: VehicleInput;
      if (r.isPlayer && this.phase !== 'results') {
        input = this.readPlayerInput();
      } else if (r.aiProfile && r.aiMemory) {
        input = computeAiInput(
          r.state,
          r.aiProfile,
          r.aiMemory,
          allStates,
          playerProgress,
          this.track,
          this.mode === 'rival_showdown' ? 'legend' : this.settings.difficulty,
          dt,
          this.raceTimeSec
        );
      } else {
        input = { throttle: 0.4, brake: 0, steer: 0, drift: false, boost: false };
      }

      const prevLap = r.state.lap;
      stepVehiclePhysics(
        r.state,
        input,
        this.track,
        dt,
        this.raceTimeSec,
        this.totalLaps,
        allowMove,
        living,
        r.isPlayer ? this.save.upgrades[r.state.vehicleId] : undefined
      );

      // Trigger Living Playground physical world contraptions from ANY racer or the player!
      if (r.state.justTriggeredDrawbridge) {
        this.world?.playground.triggerDrawbridge();
        if (r.isPlayer) {
          racingAudio.playLapBell();
          this.particles.emitConfettiBurst(r.state.x, r.state.y + 1, r.state.z);
        }
      }
      if (r.state.justTriggeredDominoes) {
        this.world?.playground.triggerDominoes();
        if (r.isPlayer) {
          racingAudio.playBoost();
          this.particles.emitConfettiBurst(r.state.x, r.state.y + 1, r.state.z);
        }
      }
      if (r.state.justTriggeredWaterfallGeyser && r.isPlayer) {
        racingAudio.playJump();
        this.particles.emitConfettiBurst(r.state.x, r.state.y + 1, r.state.z);
      }

      if (r.aiMemory && r.aiMemory.stuckTimer > 2.4) {
        resetVehicleToTrack(r.state, this.track);
        r.aiMemory.stuckTimer = 0;
      }

      this.syncVehicleRig(r, input);

      if (r.isPlayer) {
        // Evolving Circuit Lap Transitions!
        if (r.state.lap > prevLap) {
          racingAudio.playLapBell();
          if (this.mode === 'grand_prix') {
            this.world?.playground.setEvolutionLap(r.state.lap);
            this.showLapBanner(getLapEvolutionLabel(r.state.lap, this.mode));
            if (r.state.lap >= 3) {
              this.particles.emitConfettiBurst(r.state.x, r.state.y + 3, r.state.z);
            }
          } else if (this.mode === 'rival_showdown') {
            this.showLapBanner('FINAL LAP • 1v1 DUEL!');
          } else if (this.mode === 'train_duel') {
            this.showLapBanner('FINAL LAP • OUTRUN THE EXPRESS!');
          }
        }

        if (r.state.justTriggeredBoost || r.state.justHitPad) {
          racingAudio.playBoost();
          if (!this.settings.reducedShake) this.camShake = Math.max(this.camShake, 0.22);
        }
        if (r.state.justHitRamp || r.state.justHopped) racingAudio.playJump();
        if (r.state.impactIntensity > 0.35 && !this.settings.reducedShake) {
          this.camShake = Math.max(this.camShake, r.state.impactIntensity * 0.38);
        }

        // Check Collectible Golden Star Cores & Secret Landmark Discoveries!
        if (this.phase === 'racing') {
          this.checkWorldDiscoveries(r.state);
        }

        if (r.state.latestAirTrick) {
          this.airTrickBanner = r.state.latestAirTrick;
          this.airTrickTimer = 2.4;
        }

        if (r.state.pendingEvents.length > 0) {
          this.activeEvent = r.state.pendingEvents[r.state.pendingEvents.length - 1];
          r.state.pendingEvents.length = 0;
          this.activeEventTimer = 1.95;
        }

        racingAudio.updateMotor(
          r.state.speed,
          r.state.isDrifting,
          r.state.boostTimer > 0,
          this.phase === 'racing'
        );

        this.emitVehicleParticles(r.state);

        // Race completion check (including Express Train Duel win/loss!)
        if (this.phase === 'racing' && this.mode !== 'free_drive') {
          if (r.state.finished) {
            this.finishRace(true);
          } else if (
            this.mode === 'train_duel' &&
            this.raceTimeSec >= this.trainDuelDurationSec
          ) {
            this.finishRace(false);
          }
        }
      }
    }

    if (allowMove && this.racers.length > 1) {
      const contacts = resolveCarCollisions(allStates);
      for (const c of contacts) {
        const sparkCount = Math.max(4, Math.round(c.intensity * 10));
        for (let sIdx = 0; sIdx < sparkCount; sIdx++) {
          this.particles.emit(
            c.x + (Math.random() - 0.5) * 0.5,
            c.y + Math.random() * 0.4,
            c.z + (Math.random() - 0.5) * 0.5,
            (Math.random() - 0.5) * 14,
            2.5 + Math.random() * 6.5,
            (Math.random() - 0.5) * 14,
            sIdx % 2 === 0 ? 0xfef08a : 0xf97316,
            0.55 + Math.random() * 0.35,
            0.28 + Math.random() * 0.18,
            -16
          );
        }
      }
    }

    if (this.activeEventTimer > 0) {
      this.activeEventTimer = Math.max(0, this.activeEventTimer - dt);
      if (this.activeEventTimer === 0) this.activeEvent = null;
    }
    if (this.airTrickTimer > 0) {
      this.airTrickTimer = Math.max(0, this.airTrickTimer - dt);
      if (this.airTrickTimer === 0) this.airTrickBanner = null;
    }
    if (this.areaDiscoveryTimer > 0) {
      this.areaDiscoveryTimer = Math.max(0, this.areaDiscoveryTimer - dt);
      if (this.areaDiscoveryTimer === 0) this.areaDiscoveryBanner = null;
    }
    if (this.lapBannerTimer > 0) {
      this.lapBannerTimer = Math.max(0, this.lapBannerTimer - dt);
      if (this.lapBannerTimer === 0) this.lapBanner = null;
    }

    if (playerEntity) {
      this.sunLight.target.position.set(
        playerEntity.state.x,
        playerEntity.state.y,
        playerEntity.state.z
      );
      if (this.atmosphereMode === 'sunset') {
        this.sunLight.position.set(
          playerEntity.state.x + 38,
          playerEntity.state.y + 18,
          playerEntity.state.z - 88
        );
      } else {
        this.sunLight.position.set(
          playerEntity.state.x + 54,
          playerEntity.state.y + 52,
          playerEntity.state.z - 64
        );
      }
    }
  }

  private checkWorldDiscoveries(s: VehiclePhysicsState): void {
    for (const star of VALLEY_STAR_CORES) {
      if (this.save.collectedStars.includes(star.id)) continue;
      const starY = star.elevatedY ?? 0.9;
      const horiz = Math.hypot(s.x - star.x, s.z - star.z);
      const vert = Math.abs(s.y + 0.7 - starY);
      if (horiz < 4.5 && vert < 3.6) {
        this.save = {
          ...this.save,
          collectedStars: [...this.save.collectedStars, star.id],
        };
        this.world?.playground.syncCollectedStars(this.save.collectedStars);
        this.onDiscovery({ starId: star.id });
        racingAudio.playVictoryFanfare();
        this.particles.emitConfettiBurst(star.x, s.y + 1.5, star.z);
        awardFlow(
          s,
          35,
          500,
          `STAR FOUND (${this.save.collectedStars.length}/${VALLEY_STAR_CORES.length})`,
          'gold'
        );
      }
    }

    for (const lm of VALLEY_LANDMARKS) {
      if (this.save.discoveredLandmarks.includes(lm.id)) continue;
      if (Math.hypot(s.x - lm.x, s.z - lm.z) < lm.radius) {
        this.save = {
          ...this.save,
          discoveredLandmarks: [...this.save.discoveredLandmarks, lm.id],
        };
        this.onDiscovery({ landmarkId: lm.id });
        racingAudio.playLapBell();
        this.areaDiscoveryBanner = `NEW AREA: ${lm.name.toUpperCase()} • 1 STAR NEARBY!`;
        this.areaDiscoveryTimer = 4.2;
        awardFlow(s, 25, 350, `DISCOVERED: ${lm.name.toUpperCase()}`, 'emerald');
      }
    }
  }

  private syncVehicleRig(r: RacerEntity, input: VehicleInput): void {
    const s = r.state;
    const rig = r.rig;
    rig.root.position.set(s.x, s.y, s.z);
    rig.root.rotation.y = s.yaw + s.airSpinRad;

    rig.chassisGroup.position.y = s.heave;
    rig.chassisGroup.rotation.x = s.inLoop ? -s.loopPitch : s.pitch + s.airFlipRad;
    rig.chassisGroup.rotation.z = s.roll;

    for (const p of rig.frontSteerPivots) p.rotation.y = s.steerAngle;
    for (const w of rig.wheelMeshes) w.rotation.x = s.wheelSpin;

    rig.antennaPivot.rotation.x = s.antennaSwingZ;
    rig.antennaPivot.rotation.z = s.antennaSwingX;
    rig.driverHead.rotation.y = s.steerAngle * 0.65;

    const boosting = s.boostTimer > 0;
    rig.boostFlameGroup.visible = boosting;
    if (boosting) {
      const flicker = 0.85 + Math.sin(this.worldTime * 48) * 0.28;
      rig.boostFlameGroup.scale.set(1, 1, flicker);
    }

    rig.brakeLightMat.emissiveIntensity = input.brake > 0.1 ? 3.2 : 0.7;
    const heightAboveRoad = Math.max(0, s.y - sampleTrackAtU(this.track, s.trackU).pos.y);
    rig.contactShadow.visible = !s.inLoop;
    rig.contactShadow.scale.setScalar(Math.max(0.55, 1 - heightAboveRoad * 0.08));
  }

  private emitVehicleParticles(s: VehiclePhysicsState): void {
    if (!s.grounded || Math.abs(s.speed) < 8) return;
    const backX = -Math.sin(s.yaw);
    const backZ = -Math.cos(s.yaw);
    const rx = Math.cos(s.yaw);
    const rz = -Math.sin(s.yaw);

    if (s.isWallRiding) {
      this.particles.emit(
        s.x + rx * 0.85,
        s.y + 0.35,
        s.z + rz * 0.85,
        backX * 6,
        2.4,
        backZ * 6,
        0xfacc15,
        0.72,
        0.34,
        -6
      );
    } else if (s.isDrifting) {
      const sparkCol =
        s.driftTier === 3
          ? 0xfacc15
          : s.driftTier === 2
          ? 0x38bdf8
          : s.driftTier === 1
          ? 0x22d3ee
          : 0xe2e8f0;
      for (const side of [-0.75, 0.75]) {
        this.particles.emit(
          s.x + backX * 0.95 + rx * side,
          s.y + 0.22,
          s.z + backZ * 0.95 + rz * side,
          backX * 5 + (Math.random() - 0.5) * 3,
          1.4 + Math.random() * 2.2,
          backZ * 5 + (Math.random() - 0.5) * 3,
          sparkCol,
          s.driftTier >= 2 ? 0.65 : 0.46,
          0.32,
          -8
        );
      }
    } else if (s.currentSurface === 'sand') {
      for (const side of [-0.72, 0.72]) {
        this.particles.emit(
          s.x + backX * 0.95 + rx * side,
          s.y + 0.24,
          s.z + backZ * 0.95 + rz * side,
          backX * 4.5 + (Math.random() - 0.5) * 3.5,
          2.2 + Math.random() * 1.8,
          backZ * 4.5 + (Math.random() - 0.5) * 3.5,
          0xf4d28b,
          0.72,
          0.42,
          -9
        );
      }
    } else if (s.currentSurface === 'wet_sprinkler' || s.currentSurface === 'shallow_water') {
      this.particles.emit(
        s.x + backX * 1.0,
        s.y + 0.25,
        s.z + backZ * 1.0,
        backX * 4 + (Math.random() - 0.5) * 3.0,
        3.1,
        backZ * 4 + (Math.random() - 0.5) * 3.0,
        0xbae6fd,
        0.65,
        0.38,
        -9
      );
    } else if (s.currentSurface === 'grass' && Math.random() < 0.5) {
      this.particles.emit(
        s.x + backX * 1.0,
        s.y + 0.2,
        s.z + backZ * 1.0,
        backX * 3 + (Math.random() - 0.5) * 2,
        2.0,
        backZ * 3 + (Math.random() - 0.5) * 2,
        0x65a30d,
        0.5,
        0.38,
        -9
      );
    }
  }

  private finishRace(playerCrossedLine: boolean): void {
    this.phase = 'results';
    this.syncBodyDatasetState();
    crazyGames.gameplayStop();
    crazyGames.happytime();
    racingAudio.playVictoryFanfare();

    const standings = this.computeStandings();
    const playerStanding = standings.find((s) => s.isPlayer);
    const player = this.racers.find((r) => r.isPlayer)!;
    const totalTimeSec = player.state.finishTimeSec ?? this.raceTimeSec;

    let pos = playerStanding?.position ?? 1;
    let headline = pos === 1 ? 'SUNSHINE VALLEY CHAMPION!' : `FINISHED #${pos}`;
    let rivalDefeatedId: string | undefined;

    if (this.mode === 'train_duel') {
      pos = playerCrossedLine ? 1 : 2;
      headline = playerCrossedLine
        ? 'BEAT THE SUNSHINE EXPRESS!'
        : 'THE EXPRESS REACHED STATION FIRST!';
    } else if (this.mode === 'rival_showdown' && this.activeRivalProfile) {
      if (pos === 1) {
        rivalDefeatedId = this.activeRivalProfile.id;
        headline = `DEFEATED ${this.activeRivalProfile.name.toUpperCase()}!`;
      } else {
        headline = `${this.activeRivalProfile.name.toUpperCase()} HELD THE CROWN`;
      }
    }

    const medal = evaluateRaceMedal(this.mode, pos, totalTimeSec);
    const trophiesEarned =
      medal === 'gold' ? 3 : medal === 'silver' ? 2 : medal === 'bronze' ? 1 : 0;
    const boltsEarned = computeRaceBoltsReward(
      this.mode,
      pos,
      player.state.totalFlowScore,
      player.state.stuntsLanded
    );

    this.particles.emitConfettiBurst(player.state.x, player.state.y + 1.5, player.state.z);

    this.latestResults = {
      mode: this.mode,
      trackId: this.trackId,
      playerPosition: pos,
      totalTimeSec,
      bestLapSec: player.state.bestLapSec,
      medal,
      flowScore: player.state.totalFlowScore,
      maxFlowCombo: player.state.maxFlowCombo,
      stuntsLanded: player.state.stuntsLanded,
      trophiesEarned,
      boltsEarned,
      headline,
      rivalDefeatedId,
      standings,
    };

    this.onRaceComplete(this.latestResults);
    this.emitHud();
  }

  private updateCamera(dt: number): void {
    if (this.phase === 'title') {
      const sHero = sampleTrackAtU(this.track, 0.022);
      const carX = sHero.pos.x + 1.5;
      const carY = sHero.pos.y;
      const carZ = sHero.pos.z + 2.2;
      const breath = Math.sin(this.worldTime * 0.34);

      this.camera.fov += (48 - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();

      this._desiredCamPos.set(
        carX - 2.3 + breath * 0.72,
        carY + 1.78 + Math.cos(this.worldTime * 0.42) * 0.14,
        carZ + 4.35
      );
      this._desiredCamLook.set(carX - 0.5, carY + 1.25, carZ - 13.0);
      this.camPos.lerp(this._desiredCamPos, Math.min(1, dt * 3.5));
      this.camLook.lerp(this._desiredCamLook, Math.min(1, dt * 3.5));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    if (this.phase === 'garage') {
      const origin = this.garageDiorama.stageOrigin;
      const breath = Math.sin(this.worldTime * 0.65) * 0.12;
      this._desiredCamPos.set(origin.x + breath, origin.y + 2.52, origin.z + 5.95);
      this._desiredCamLook.set(origin.x, origin.y + 0.94, origin.z);
      this.camera.fov += (45 - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
      this.camPos.lerp(this._desiredCamPos, Math.min(1, dt * 7));
      this.camLook.lerp(this._desiredCamLook, Math.min(1, dt * 7));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
      return;
    }

    const player = this.racers.find((r) => r.isPlayer);
    if (!player) return;
    const s = player.state;
    const preset = this.settings.cameraPreset;

    const fwdX = Math.sin(s.yaw);
    const fwdZ = Math.cos(s.yaw);
    const rightX = Math.cos(s.yaw);
    const rightZ = -Math.sin(s.yaw);
    const speedRatio = Math.max(0, Math.min(1.25, s.speed / 44));
    const boosting = s.boostTimer > 0;

    let dist = 5.45 + speedRatio * 0.95 + (boosting ? 0.45 : 0);
    let height = 2.2 + speedRatio * 0.32;
    let lookAhead = 13.5;
    let baseFov = 58 + speedRatio * 6 + (boosting ? 6 : 0);

    if (preset === 'wide') {
      dist = 7.6 + speedRatio * 1.1;
      height = 3.45 + speedRatio * 0.35;
      lookAhead = 16.0;
      baseFov = 60 + speedRatio * 5 + (boosting ? 5 : 0);
    } else if (preset === 'miniature') {
      dist = 11.2;
      height = 7.1;
      lookAhead = 9.0;
      baseFov = 48;
    }

    const targetSwing = s.isDrifting ? -s.driftDir * 1.25 : -s.steerAngle * 0.7;
    this.camLateralSwing += (targetSwing - this.camLateralSwing) * Math.min(1, dt * 5.5);

    this._desiredCamPos.set(
      s.x - fwdX * dist + rightX * this.camLateralSwing,
      s.y + height + (s.grounded ? 0 : Math.min(1.8, s.airTime * 0.85)),
      s.z - fwdZ * dist + rightZ * this.camLateralSwing
    );
    this._desiredCamLook.set(s.x + fwdX * lookAhead, s.y + 1.18, s.z + fwdZ * lookAhead);

    if (this.phase === 'results') {
      const orbitA = this.worldTime * 0.85;
      this._desiredCamPos.set(s.x + Math.sin(orbitA) * 6.4, s.y + 2.6, s.z + Math.cos(orbitA) * 6.4);
      this._desiredCamLook.set(s.x, s.y + 0.9, s.z);
    }

    const followRate = 1 - Math.exp(-9.5 * dt);
    this.camPos.lerp(this._desiredCamPos, followRate);
    this.camLook.lerp(this._desiredCamLook, 1 - Math.exp(-12.0 * dt));

    if (this.camShake > 0.005) {
      this.camPos.x += (Math.random() - 0.5) * this.camShake;
      this.camPos.y += (Math.random() - 0.5) * this.camShake * 0.7;
      this.camShake *= Math.exp(-dt * 9);
    } else {
      this.camShake = 0;
    }

    this.camera.fov += (baseFov - this.camera.fov) * (1 - Math.exp(-7 * dt));
    this.camera.updateProjectionMatrix();

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    const targetRoll =
      preset === 'hero' && this.phase === 'racing'
        ? Math.max(-0.04, Math.min(0.04, -s.steerAngle * 0.065 * speedRatio))
        : 0;
    this.camRoll += (targetRoll - this.camRoll) * (1 - Math.exp(-6 * dt));
    this.camera.rotation.z += this.camRoll;
  }

  private computeStandings(): StandingEntry[] {
    const sorted = [...this.racers].sort((a, b) => b.state.totalProgress - a.state.totalProgress);
    const leaderProg = sorted[0]?.state.totalProgress ?? 0;
    const nominalLapSec = Math.max(24, this.track.totalLength / 36);
    return sorted.map((r, idx) => ({
      id: r.id,
      name: r.name,
      position: idx + 1,
      paintHex: r.paintHex,
      isPlayer: r.isPlayer,
      finished: r.state.finished,
      finishTimeSec: r.state.finishTimeSec,
      gapSec:
        idx === 0
          ? 0
          : Math.max(0.1, Number(((leaderProg - r.state.totalProgress) * nominalLapSec).toFixed(1))),
    }));
  }

  private emitHud(): void {
    const player = this.racers.find((r) => r.isPlayer);
    const standings = this.computeStandings();

    const minimapDots: MinimapDot[] = this.racers.map((r) => {
      const m = worldToMinimap(this.track, r.state.x, r.state.z);
      return {
        id: r.id,
        x: m.x,
        y: m.y,
        yaw: r.state.yaw,
        paintHex: r.paintHex,
        isPlayer: r.isPlayer,
      };
    });

    const minimapStars: MinimapStar[] = VALLEY_STAR_CORES.map((star) => {
      const m = worldToMinimap(this.track, star.x, star.z);
      return {
        id: star.id,
        x: m.x,
        y: m.y,
        collected: this.save.collectedStars.includes(star.id),
      };
    });

    const loopPos = sampleTrackAtU(this.track, this.track.loopDef.u).pos;
    const castlePos = sampleTrackAtU(this.track, 0.136).pos;
    const minimapLandmarks: MinimapLandmark[] = [
      { id: 'castle', kind: 'castle', ...worldToMinimap(this.track, castlePos.x, castlePos.z) },
      { id: 'loop', kind: 'loop', ...worldToMinimap(this.track, loopPos.x, loopPos.z) },
      { id: 'treehouse', kind: 'treehouse', ...worldToMinimap(this.track, -32, 16) },
    ];

    let nearbyStarDistM: number | null = null;
    if (player) {
      for (const star of VALLEY_STAR_CORES) {
        if (this.save.collectedStars.includes(star.id)) continue;
        const d = Math.hypot(player.state.x - star.x, player.state.z - star.z);
        if (nearbyStarDistM === null || d < nearbyStarDistM) nearbyStarDistM = Math.round(d);
      }
    }

    const elevationMeters = player ? Math.max(0, Number(player.state.y.toFixed(1))) : 0;
    const elevationRatio = Math.max(0, Math.min(1, elevationMeters / 9.2));

    const isFreeDrive = this.mode === 'free_drive';
    const livingFrame = this.world?.getLivingCircuitFrame(this.worldTime, isFreeDrive);
    const playerU = player ? player.state.trackU : 0;
    const currentLap = player ? Math.min(this.totalLaps, player.state.lap) : 1;

    const trainDuelProgress =
      this.mode === 'train_duel'
        ? Math.min(100, Math.round((this.raceTimeSec / this.trainDuelDurationSec) * 100))
        : undefined;
    const playerDuelProgress =
      this.mode === 'train_duel' && player
        ? Math.max(0, Math.min(100, Math.round((player.state.totalProgress / this.totalLaps) * 100)))
        : undefined;

    // Project up to 3 nearby opponents ahead of the camera for crisp floating nameplate tags
    const rivalTags: RivalScreenTag[] = [];
    if (this.phase === 'racing' || this.phase === 'countdown') {
      const posById = new Map<string, number>();
      for (const st of standings) posById.set(st.id, st.position);

      for (const r of this.racers) {
        if (r.isPlayer) continue;
        this._projVec.set(r.state.x, r.state.y + 2.35, r.state.z);
        const dist = this.camera.position.distanceTo(this._projVec);
        if (dist < 4.5 || dist > 64) continue;
        this._projVec.project(this.camera);
        if (this._projVec.z < -1 || this._projVec.z > 1) continue;
        const xPct = (this._projVec.x * 0.5 + 0.5) * 100;
        const yPct = (-this._projVec.y * 0.5 + 0.5) * 100;
        if (xPct < 10 || xPct > 90 || yPct < 14 || yPct > 76) continue;
        rivalTags.push({
          id: r.id,
          name: r.name,
          position: posById.get(r.id) ?? 2,
          xPct,
          yPct,
          paintHex: r.paintHex,
          distanceM: Math.round(dist),
        });
      }
      rivalTags.sort((a, b) => a.distanceM - b.distanceM);
      if (rivalTags.length > 3) rivalTags.length = 3;
    }

    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      trackId: this.trackId,
      countdownValue: Math.max(0, Math.ceil(this.countdownTimer)),
      lap: currentLap,
      totalLaps: this.totalLaps,
      raceTimeSec: this.raceTimeSec,
      bestLapSec: player?.state.bestLapSec ?? this.save.bestLapByTrack[this.trackId] ?? null,
      speedKmh: player ? Math.max(0, Math.round(Math.abs(player.state.speed) * 3.1)) : 0,
      boostPercent: player ? Math.round(player.state.flowEnergy) : 0,
      isBoosting: Boolean(player && player.state.boostTimer > 0),
      isDrifting: Boolean(player && player.state.isDrifting),
      isAirborne: Boolean(player && !player.state.grounded && player.state.airTime > 0.14),
      isWallRiding: Boolean(player && player.state.isWallRiding),
      driftTier: player ? player.state.driftTier : 0,
      flowCombo: player ? player.state.flowCombo : 1,
      flowScore: player ? player.state.totalFlowScore : 0,
      wrongWay: Boolean(player && player.state.wrongWay),
      standings,
      rivalTags,
      minimapPath: this.track.minimapPath,
      minimapStart: this.track.minimapStart,
      minimapDots,
      minimapStars,
      minimapLandmarks,
      activeEvent: this.activeEvent,
      airTrickBanner: this.airTrickBanner,
      areaDiscoveryBanner: this.areaDiscoveryBanner,
      lapBanner: this.lapBanner,
      elevationMeters,
      elevationRatio,
      nearbyStarDistM,
      livingCircuit: {
        trainCrossingSoon: Boolean(
          this.world &&
            this.world.isTrainCrossingSoon(this.worldTime) &&
            playerU > 0.04 &&
            playerU < 0.24
        ),
        windmillBoostActive: Boolean(livingFrame?.windmillSurgeActive),
        drawbridgeLowered: Boolean(livingFrame?.drawbridgeLowered),
        dominoesCleared: Boolean(livingFrame?.dominoesCleared),
        skywayFinalLapOpen: Boolean(livingFrame?.skywayFinalLapOpen),
        lapPhaseLabel: getLapEvolutionLabel(currentLap, this.mode),
        zoneName: getZoneNameAtU(playerU),
        trainDuelProgress,
        playerDuelProgress,
        activeRivalName: this.activeRivalProfile?.name,
        starsCollectedCount: this.save.collectedStars.length,
        totalStarsCount: VALLEY_STAR_CORES.length,
        landmarksFoundCount: this.save.discoveredLandmarks.length,
        totalLandmarksCount: VALLEY_LANDMARKS.length,
      },
      results: this.latestResults,
    });
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.softwareTimeoutId !== null) clearTimeout(this.softwareTimeoutId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clearHeldKeys);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.removeEventListener(
      'webglcontextrestored',
      this.handleContextRestored,
      false
    );
    crazyGames.gameplayStop();
    racingAudio.updateMotor(0, false, false, false);
    this.world?.dispose();
    this.garageDiorama.dispose();
    this.particles.dispose();
    this.textures.dispose();
    this.pmremEnvTex?.dispose();
    this.renderer.dispose();
  }
}
