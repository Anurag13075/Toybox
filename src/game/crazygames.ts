import { DEFAULT_SAVE, DEFAULT_SETTINGS, GameSettings, SaveProfile } from './types';
import { parseSaveProfile, parseSettings } from './rules';

interface CrazyGamesSettings {
  muteAudio?: boolean;
  disableChat?: boolean;
}

interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

interface CrazyGamesSDK {
  environment?: string;
  init?: () => Promise<void>;
  game?: {
    settings?: CrazyGamesSettings;
    addSettingsChangeListener?: (cb: (settings: CrazyGamesSettings) => void) => void;
    removeSettingsChangeListener?: (cb: (settings: CrazyGamesSettings) => void) => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    happytime?: () => void;
    loadingStart?: () => void;
    loadingStop?: () => void;
  };
  ad?: {
    requestAd?: (type: 'midgame' | 'rewarded', callbacks?: CrazyGamesAdCallbacks) => void;
  };
  data?: {
    getItem?: (key: string) => string | null;
    setItem?: (key: string, value: string) => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDK;
    };
  }
}

const SAVE_KEY = 'toybox_rc_rush_beyond_save_v2';
const SETTINGS_KEY = 'toybox_rc_rush_beyond_settings_v2';

class CrazyGamesBridge {
  private initPromise: Promise<void> | null = null;
  private initialized = false;
  private gameplayActive = false;
  private lastAdMs = 0;

  private sdk(): CrazyGamesSDK | undefined {
    return typeof window !== 'undefined' ? window.CrazyGames?.SDK : undefined;
  }

  async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      try {
        const sdk = this.sdk();
        if (sdk?.init) {
          await sdk.init();
          this.initialized = true;
        }
      } catch {
        // Safe no-op fallback outside CrazyGames portal
      }
    })();
    return this.initPromise;
  }

  private runWhenReady(fn: (sdk: CrazyGamesSDK) => void): void {
    const sdk = this.sdk();
    if (!sdk) return;
    if (this.initialized) {
      try {
        fn(sdk);
      } catch {
        // Ignore SDK call failures outside live portal
      }
      return;
    }
    void this.init().then(() => {
      if (!this.initialized) return;
      try {
        const readySdk = this.sdk();
        if (readySdk) fn(readySdk);
      } catch {
        // Ignore
      }
    });
  }

  loadingStart(): void {
    this.runWhenReady((sdk) => sdk.game?.loadingStart?.());
  }

  loadingStop(): void {
    this.runWhenReady((sdk) => sdk.game?.loadingStop?.());
  }

  gameplayStart(): void {
    if (this.gameplayActive) return;
    this.gameplayActive = true;
    this.runWhenReady((sdk) => sdk.game?.gameplayStart?.());
  }

  gameplayStop(): void {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;
    this.runWhenReady((sdk) => sdk.game?.gameplayStop?.());
  }

  happytime(): void {
    this.runWhenReady((sdk) => sdk.game?.happytime?.());
  }

  isPortalMuted(): boolean {
    try {
      return Boolean(this.sdk()?.game?.settings?.muteAudio);
    } catch {
      return false;
    }
  }

  subscribeSettingsChange(onMuteChange: (muted: boolean) => void): () => void {
    const handler = (settings: CrazyGamesSettings) => {
      if (typeof settings?.muteAudio === 'boolean') {
        onMuteChange(settings.muteAudio);
      }
    };

    let attached = false;
    this.runWhenReady((sdk) => {
      if (typeof sdk.game?.settings?.muteAudio === 'boolean') {
        onMuteChange(sdk.game.settings.muteAudio);
      }
      if (sdk.game?.addSettingsChangeListener) {
        sdk.game.addSettingsChangeListener(handler);
        attached = true;
      }
    });

    return () => {
      if (!attached) return;
      try {
        this.sdk()?.game?.removeSettingsChangeListener?.(handler);
      } catch {
        // Ignore
      }
    };
  }

  /**
   * Requests a midgame commercial break between completed races (rate-limited to >= 90s).
   * Always invokes onComplete even when SDK is unavailable or blocked so gameplay never stalls.
   */
  requestMidgameAd(callbacks: {
    onAdStarted?: () => void;
    onComplete: () => void;
  }): void {
    const now = Date.now();
    const sdk = this.sdk();
    if (!this.initialized || !sdk?.ad?.requestAd || now - this.lastAdMs < 90_000) {
      callbacks.onComplete();
      return;
    }

    let settled = false;
    const finishOnce = () => {
      if (settled) return;
      settled = true;
      this.lastAdMs = Date.now();
      callbacks.onComplete();
    };

    try {
      this.gameplayStop();
      sdk.ad.requestAd('midgame', {
        adStarted: () => {
          callbacks.onAdStarted?.();
        },
        adFinished: () => {
          finishOnce();
        },
        adError: () => {
          finishOnce();
        },
      });
    } catch {
      finishOnce();
    }
  }

  /**
   * Requests an optional CrazyGames Rewarded Ad (e.g., 2x Bolts Bonus after a race).
   * Grants reward on adFinished, or smoothly in offline/local preview when SDK is absent.
   */
  requestRewardedAd(callbacks: {
    onAdStarted?: () => void;
    onRewarded: () => void;
    onError?: () => void;
  }): void {
    const sdk = this.sdk();
    if (!this.initialized || !sdk?.ad?.requestAd) {
      // Local dev preview fallback: simulate quick reward so UI & flow work everywhere
      window.setTimeout(() => callbacks.onRewarded(), 240);
      return;
    }

    let settled = false;
    try {
      this.gameplayStop();
      sdk.ad.requestAd('rewarded', {
        adStarted: () => {
          callbacks.onAdStarted?.();
        },
        adFinished: () => {
          if (settled) return;
          settled = true;
          callbacks.onRewarded();
        },
        adError: () => {
          if (settled) return;
          settled = true;
          callbacks.onError?.();
        },
      });
    } catch {
      if (!settled) {
        settled = true;
        callbacks.onError?.();
      }
    }
  }

  loadSave(): SaveProfile {
    try {
      const fromSdk = this.initialized ? this.sdk()?.data?.getItem?.(SAVE_KEY) : null;
      if (fromSdk) return parseSaveProfile(fromSdk);
      const fromLocal = window.localStorage.getItem(SAVE_KEY);
      return parseSaveProfile(fromLocal);
    } catch {
      return { ...DEFAULT_SAVE };
    }
  }

  persistSave(save: SaveProfile): void {
    try {
      const payload = JSON.stringify(save);
      if (this.initialized) {
        this.sdk()?.data?.setItem?.(SAVE_KEY, payload);
      }
      window.localStorage.setItem(SAVE_KEY, payload);
    } catch {
      // Ignore storage quota errors
    }
  }

  loadSettings(): GameSettings {
    try {
      const fromLocal = window.localStorage.getItem(SETTINGS_KEY);
      return parseSettings(fromLocal);
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  persistSettings(settings: GameSettings): void {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }
}

export const crazyGames = new CrazyGamesBridge();
