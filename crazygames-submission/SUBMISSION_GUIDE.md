# TOYBOX: RC RUSH — Living Playground Edition
## Official CrazyGames Portal Submission Package

This folder contains the **100% verified, self-contained HTML5 CrazyGames submission package** — including the ready-to-upload game `.zip`, clean production build files, and exact-dimension CrazyGames Store Cover & Screenshot assets.

---

## 1. What to Upload on CrazyGames Developer Portal

### A. Game Build Upload (Direct ZIP)
Upload this single archive directly in the **Game Files / Build** section:
- **`crazygames-submission/toybox-rc-rush-crazygames.zip`** (~7.1 MB)
  - `index.html` is directly at the root of the ZIP.
  - 100% relative asset paths (`./assets/...`) — verified working from nested CDN/iframe URLs with **0 failed requests**.
  - Zero unused development files or external texture hotlinks.
  - Includes official `<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>` in `<head>`.

*(Unzipped copy is also provided in `crazygames-submission/build/` for quick inspection.)*

### B. CrazyGames Store Cover Images (`crazygames-submission/store-assets/`)
All 4 required CrazyGames portal aspect ratios are pre-formatted to exact pixel specifications:
1. **Landscape Cover (16:9)** — `store-assets/cover-landscape-1920x1080.jpg` (`1920 × 1080`)
2. **Game Card / Thumbnail (4:3)** — `store-assets/cover-card-1200x900.jpg` (`1200 × 900`)
3. **Portrait Cover (2:3)** — `store-assets/cover-portrait-800x1200.jpg` (`800 × 1200`)
4. **Square App Icon (1:1)** — `store-assets/icon-square-512x512.jpg` (`512 × 512`)

### C. In-Game Screenshots (`crazygames-submission/store-assets/`)
Captured directly from the live verified CrazyGames HTML5 build at `1440 × 900`:
- `store-assets/screenshot-1-title.png` — Live Festival Title Showcase & Backyard Circuit
- `store-assets/screenshot-2-garage.png` — 3D RC Garage Turntable, Tuning Parts & Paint Customization
- `store-assets/screenshot-3-race.png` — Live 3D Grand Prix Gameplay with Radial Tachometer, Boost Bar & Rival Tags

---

## 2. CrazyGames SDK v3 & QA Compliance Checklist

- **SDK Initialization**: `window.CrazyGames.SDK.init()` awaited cleanly on boot with offline/local fallback.
- **Loading Lifecycle**: `SDK.game.loadingStart()` and `SDK.game.loadingStop()` bracket initial 3D world construction.
- **Gameplay Lifecycle**: `SDK.game.gameplayStart()` fires when racing begins / resumes; `SDK.game.gameplayStop()` fires on Pause, Race Results, Tab Hidden, Midgame/Rewarded Ads, and Unmount (strictly balanced, never double-fired).
- **Celebration Hook**: `SDK.game.happytime()` fires on race victory / completion.
- **Audio & Portal Mute Sync**: Respects `SDK.game.settings.muteAudio` and `addSettingsChangeListener` dynamically, plus auto-pauses & mutes on browser tab switch (`visibilitychange`).
- **Midgame Ads**: `SDK.ad.requestAd('midgame', ...)` triggers between completed races (rate-limited to >= 90s, mutes audio during ads, gracefully resumes on `adFinished` or `adError`).
- **Rewarded Ads**: Optional **"2x Bolts Bonus (Watch Ad)"** button on the Race Results screen triggers `SDK.ad.requestAd('rewarded', ...)` so players can voluntarily double their Golden Bolts reward to upgrade vehicles faster.
- **Cloud Saves**: Player profile (Trophies, Golden Bolts, Tuning Upgrades, Vehicle Paint/Rims/Decals, Collected Star Cores, Discovered Landmarks, Best Laps) syncs to `SDK.data.getItem` / `setItem` with `localStorage` fallback.
- **Iframe & Browser Hygiene**:
  - `Arrow` keys and `Space` call `e.preventDefault()` so the host CrazyGames page never scrolls.
  - Right-click context menu disabled inside the game viewport.
  - WebGL `webglcontextlost` / `webglcontextrestored` recovery handlers attached.
  - Full desktop keyboard + touch/mobile on-screen controls (`WASD`/Arrows, `Space` Drift, `Shift` Boost, `C` Camera, `R` Reset, `Esc`/`P` Pause).

---

## 3. Recommended Portal Metadata

- **Title**: `TOYBOX: RC RUSH`
- **Tagline**: `Miniature 3D RC racing through a living sunlit backyard playground!`
- **Genre / Tags**: `Racing`, `3D`, `Driving`, `Car`, `Stunts`, `Drift`, `Upgrade`, `Arcade`
- **Controls Description**:
  - `W / A / S / D` or `Arrow Keys` — Drive & Steer (plus `A/D` 360° Air Spins & `S` Backflips mid-jump)
  - `Space` — Drift & Charge Mini-Turbo / Ultra Drift
  - `Shift` or `E` — Activate Nitro Boost
  - `C` — Switch Camera (`Hero`, `Wide`, `Miniature`)
  - `R` — Reset Car on Track
  - `P` or `Esc` — Pause & Settings
- **Core Loop & Retention**:
  - **4 Playable Modes**: 3-Lap Evolving Grand Prix, Express Steam Train Duel, Rival Showdown Bosses, and Open Playground Free Drive (8 Hidden Star Cores + 4 Secret Landmarks).
  - **4 Distinct RC Vehicles**: Thunder Buggy (Sky Jumper), Drift Fox (Apex Drift Master), Velocity X (Windmill Overdrive), and Mud Monster (Creek Crusher).
  - **Garage Tuning & Customization**: Spend earned Golden Bolts on 4-tier performance upgrades (`Brushless Motor`, `Nitro Overdrive`, `Pro Servo`, `Oil Coilovers`) plus 8 paints, 4 alloy rims, 4 decals, and 4 antenna toppers.
