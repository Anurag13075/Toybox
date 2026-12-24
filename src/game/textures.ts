import * as THREE from 'three';
import castleStoneImg from '../assets/images/castle_stone_1797170430615.jpg';
import cliffRockSoilImg from '../assets/images/cliff_rock_soil_1797170480817.jpg';
import roofTilesImg from '../assets/images/roof_tiles_1797170526931.jpg';
import skySummerCloudsImg from '../assets/images/sky_summer_clouds_1797170427473.jpg';
import terrainMeadowImg from '../assets/images/terrain_meadow_1797170429260.jpg';
import trackAsphaltImg from '../assets/images/track_asphalt_1797170430619.jpg';
import treeBarkImg from '../assets/images/tree_bark_1797170479237.jpg';
import woodPlanksImg from '../assets/images/wood_planks_1797170478525.jpg';

export interface GameTextureSet {
  // Artist-painted generated PBR world textures
  skyPanorama: THREE.Texture;
  meadowGrassMap: THREE.Texture;
  castleStoneMap: THREE.Texture;
  asphaltMap: THREE.Texture;
  woodPlankMap: THREE.Texture;
  treeBarkMap: THREE.Texture;
  cliffRockMap: THREE.Texture;
  roofTilesMap: THREE.Texture;

  // Crisp alpha-cutout painterly botanical foliage cards
  oakLeafCard: THREE.CanvasTexture;
  mapleLeafCard: THREE.CanvasTexture;
  cypressLeafCard: THREE.CanvasTexture;
  grassTuftCard: THREE.CanvasTexture;
  sunflowerCard: THREE.CanvasTexture;
  wildflowerPurpleCard: THREE.CanvasTexture;
  wildflowerPinkCard: THREE.CanvasTexture;
  fernCard: THREE.CanvasTexture;

  // Racing craft surfaces & signage
  curbMap: THREE.CanvasTexture;
  boostPadMap: THREE.CanvasTexture;
  jumpRampMap: THREE.CanvasTexture;
  startFinishMap: THREE.CanvasTexture;
  gantryBannerMap: THREE.CanvasTexture;
  bridgeBannerMap: THREE.CanvasTexture;
  grandstandApronMap: THREE.CanvasTexture;
  chevronSignMap: THREE.CanvasTexture;
  tireTreadBump: THREE.CanvasTexture;
  carbonFiberMap: THREE.CanvasTexture;
  batteryFaceMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  lightningFlagMap: THREE.CanvasTexture;
  festivalTentMap: THREE.CanvasTexture;
  goldBoostPadMap: THREE.CanvasTexture;
  neonArchBannerMap: THREE.CanvasTexture;
  sandSurfaceMap: THREE.CanvasTexture;
  workbenchWoodMap: THREE.CanvasTexture;
  liveryMaps: Record<'lime_burst' | 'thunder_bolt' | 'pixel_wave' | 'retro_racer', THREE.CanvasTexture>;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function toCanvasTex(
  canvas: HTMLCanvasElement,
  opts: { srgb?: boolean; clamp?: boolean; repeatX?: number; repeatY?: number; aniso?: number } = {}
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (opts.repeatX || opts.repeatY) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.anisotropy = opts.aniso ?? 4;
  tex.needsUpdate = true;
  return tex;
}

function loadPaintedTexture(
  loader: THREE.TextureLoader,
  url: string,
  opts: { clamp?: boolean; repeatX?: number; repeatY?: number; aniso: number }
): THREE.Texture {
  const tex = loader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (opts.repeatX || opts.repeatY) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.anisotropy = opts.aniso;
  return tex;
}

/**
 * Paints an authentic multi-leaf painterly canopy card with crisp alpha silhouette,
 * backlit sunlit leaf highlights, and rich emerald shaded undersides (ZERO primitive spheres!).
 */
function paintLeafClusterCard(
  palette: [string, string, string, string],
  seed: number,
  leafCount = 68
): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.clearRect(0, 0, 512, 512);
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // Subtle dark twig core
  ctx.strokeStyle = '#3b2414';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let b = 0; b < 5; b++) {
    const a = (b / 5) * Math.PI * 2 + rnd() * 0.5;
    ctx.beginPath();
    ctx.moveTo(256, 265);
    ctx.lineTo(256 + Math.cos(a) * 115, 256 + Math.sin(a) * 115);
    ctx.stroke();
  }

  // Layer leaves from shaded deep interior -> bright sunlit rim
  for (let i = 0; i < leafCount; i++) {
    const layer = i / leafCount;
    const angle = rnd() * Math.PI * 2;
    const radius = Math.pow(rnd(), 0.62) * 185;
    const cx = 256 + Math.cos(angle) * radius;
    const cy = 256 + Math.sin(angle) * radius * 0.88;
    const rx = 24 + rnd() * 26;
    const ry = 13 + rnd() * 14;
    const rot = angle + (rnd() - 0.5) * 0.9;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);

    // Leaf color shifts warmer & brighter near top-right sunlit crown
    const sunBias = (cx - 120) / 380 + (360 - cy) / 380;
    const idx =
      layer < 0.25
        ? 0
        : sunBias > 1.05 || layer > 0.78
        ? 3
        : sunBias > 0.65
        ? 2
        : 1;

    ctx.fillStyle = palette[idx];
    ctx.beginPath();
    ctx.moveTo(-rx, 0);
    ctx.quadraticCurveTo(0, -ry * 1.35, rx, 0);
    ctx.quadraticCurveTo(0, ry * 1.35, -rx, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle crisp leaf vein & sunlit tip accent
    ctx.strokeStyle = 'rgba(255,255,220,0.22)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.6, 0);
    ctx.lineTo(rx * 0.65, 0);
    ctx.stroke();
    ctx.restore();
  }
  return c;
}

function paintGrassTuftCard(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  let s = 313;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 28; i++) {
    const bx = 34 + (i / 27) * 188 + (rnd() - 0.5) * 14;
    const lean = (bx - 128) * 0.45 + (rnd() - 0.5) * 35;
    const h = 115 + rnd() * 115;
    const grad = ctx.createLinearGradient(bx, 254, bx + lean, 254 - h);
    grad.addColorStop(0, '#2a6f24');
    grad.addColorStop(0.55, '#59b52c');
    grad.addColorStop(1, '#a9eb4b');
    ctx.fillStyle = grad;
    const w = 5 + rnd() * 5;
    ctx.beginPath();
    ctx.moveTo(bx - w, 256);
    ctx.quadraticCurveTo(bx + lean * 0.35 - w * 0.5, 256 - h * 0.55, bx + lean, 256 - h);
    ctx.quadraticCurveTo(bx + lean * 0.35 + w * 0.5, 256 - h * 0.55, bx + w, 256);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

function paintSunflowerCard(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const drawFlower = (fx: number, fy: number, rad: number, stemX: number) => {
    // Stem & leaves
    ctx.strokeStyle = '#3b8c25';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(stemX, 256);
    ctx.quadraticCurveTo((stemX + fx) * 0.5, (256 + fy) * 0.55, fx, fy);
    ctx.stroke();

    ctx.fillStyle = '#4fa62e';
    ctx.beginPath();
    ctx.ellipse(stemX - 18, 210, 22, 11, -0.45, 0, Math.PI * 2);
    ctx.ellipse(stemX + 20, 185, 22, 11, 0.4, 0, Math.PI * 2);
    ctx.fill();

    // Sunburst golden petals
    for (let p = 0; p < 14; p++) {
      const a = (p / 14) * Math.PI * 2;
      ctx.save();
      ctx.translate(fx + Math.cos(a) * rad * 0.72, fy + Math.sin(a) * rad * 0.72);
      ctx.rotate(a);
      ctx.fillStyle = p % 2 === 0 ? '#facc15' : '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, 0, rad * 0.52, rad * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    // Rich chocolate center
    ctx.fillStyle = '#5c3114';
    ctx.beginPath();
    ctx.arc(fx, fy, rad * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7c451e';
    ctx.beginPath();
    ctx.arc(fx - rad * 0.1, fy - rad * 0.1, rad * 0.25, 0, Math.PI * 2);
    ctx.fill();
  };

  drawFlower(78, 96, 36, 98);
  drawFlower(176, 112, 32, 160);
  drawFlower(128, 66, 42, 128);
  return c;
}

function paintWildflowerCard(petalA: string, petalB: string, centerCol: string): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  // Lush leaf bush base
  for (let i = 0; i < 16; i++) {
    const x = 35 + i * 12;
    const h = 80 + (i % 4) * 32;
    ctx.fillStyle = i % 2 === 0 ? '#2f7f24' : '#53b22d';
    ctx.beginPath();
    ctx.ellipse(x, 238 - h * 0.42, 14, h * 0.52, (x - 128) * 0.004, 0, Math.PI * 2);
    ctx.fill();
  }
  // Abundant flower blooms
  const spots: Array<[number, number, number]> = [
    [66, 145, 20],
    [118, 92, 24],
    [178, 125, 22],
    [94, 175, 19],
    [152, 165, 21],
    [146, 72, 18],
    [76, 108, 18],
    [198, 168, 18],
  ];
  for (const [bx, by, br] of spots) {
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.fillStyle = p % 2 === 0 ? petalA : petalB;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * br * 0.58, by + Math.sin(a) * br * 0.58, br * 0.44, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = centerCol;
    ctx.beginPath();
    ctx.arc(bx, by, br * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function paintFernCard(): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const fronds = [-0.65, -0.3, 0.02, 0.35, 0.68];
  for (const ang of fronds) {
    ctx.save();
    ctx.translate(128, 252);
    ctx.rotate(ang);
    ctx.strokeStyle = '#2d7a22';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -195);
    ctx.stroke();
    for (let k = 1; k < 10; k++) {
      const y = -k * 19;
      const w = (10 - k) * 3.8 + 6;
      ctx.fillStyle = k > 6 ? '#7bd938' : '#409e29';
      ctx.beginPath();
      ctx.ellipse(-w * 0.55, y, w * 0.62, 6, -0.25, 0, Math.PI * 2);
      ctx.ellipse(w * 0.55, y, w * 0.62, 6, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  return c;
}

export function createGameTextures(maxAnisotropy: number): GameTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const loader = new THREE.TextureLoader();

  // 8 Artist-Painted World Textures bundled with relative paths for CrazyGames & static hosting
  const skyPanorama = loadPaintedTexture(loader, skySummerCloudsImg, { clamp: true, aniso });
  const meadowGrassMap = loadPaintedTexture(loader, terrainMeadowImg, {
    repeatX: 1,
    repeatY: 1,
    aniso,
  });
  const castleStoneMap = loadPaintedTexture(loader, castleStoneImg, {
    repeatX: 2,
    repeatY: 2,
    aniso,
  });
  const asphaltMap = loadPaintedTexture(loader, trackAsphaltImg, {
    repeatX: 1,
    repeatY: 1,
    aniso,
  });
  const woodPlankMap = loadPaintedTexture(loader, woodPlanksImg, {
    repeatX: 2,
    repeatY: 2,
    aniso,
  });
  const treeBarkMap = loadPaintedTexture(loader, treeBarkImg, {
    repeatX: 1,
    repeatY: 3,
    aniso,
  });
  const cliffRockMap = loadPaintedTexture(loader, cliffRockSoilImg, {
    repeatX: 1,
    repeatY: 1,
    aniso,
  });
  const roofTilesMap = loadPaintedTexture(loader, roofTilesImg, {
    repeatX: 3,
    repeatY: 2,
    aniso,
  });

  // Botanical alpha-cutout foliage cards
  const oakLeafCard = toCanvasTex(
    paintLeafClusterCard(['#1e5c1f', '#358c28', '#5cc232', '#9fe648'], 107, 74),
    { clamp: true, aniso }
  );
  const mapleLeafCard = toCanvasTex(
    paintLeafClusterCard(['#2d6f24', '#4fa62c', '#82d134', '#cde848'], 409, 68),
    { clamp: true, aniso }
  );
  const cypressLeafCard = toCanvasTex(
    paintLeafClusterCard(['#174a29', '#246b37', '#389643', '#6bc454'], 811, 64),
    { clamp: true, aniso }
  );
  const grassTuftCard = toCanvasTex(paintGrassTuftCard(), { clamp: true, aniso });
  const sunflowerCard = toCanvasTex(paintSunflowerCard(), { clamp: true, aniso });
  const wildflowerPurpleCard = toCanvasTex(
    paintWildflowerCard('#a855f7', '#c084fc', '#fde047'),
    { clamp: true, aniso }
  );
  const wildflowerPinkCard = toCanvasTex(
    paintWildflowerCard('#f472b6', '#fb7185', '#fef08a'),
    { clamp: true, aniso }
  );
  const fernCard = toCanvasTex(paintFernCard(), { clamp: true, aniso });

  // Handcrafted weathered racing curbs (warm crimson & cream painted concrete)
  const [curbC, curbCtx] = makeCanvas(256, 256);
  curbCtx.fillStyle = '#d92626';
  curbCtx.fillRect(0, 0, 256, 128);
  curbCtx.fillStyle = '#f8f5ee';
  curbCtx.fillRect(0, 128, 256, 128);
  for (let i = 0; i < 650; i++) {
    curbCtx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.07)';
    curbCtx.fillRect((i * 53) % 256, (i * 97) % 256, 4, 3);
  }
  curbCtx.fillStyle = 'rgba(15,23,42,0.22)';
  curbCtx.fillRect(0, 124, 256, 6);
  curbCtx.fillRect(0, 250, 256, 6);
  const curbMap = toCanvasTex(curbC, { aniso });

  // Glowing electric cyan boost pad chevrons
  const [bpC, bpCtx] = makeCanvas(256, 512);
  bpCtx.fillStyle = '#07243b';
  bpCtx.fillRect(0, 0, 256, 512);
  bpCtx.strokeStyle = '#38bdf8';
  bpCtx.lineWidth = 10;
  bpCtx.strokeRect(8, 8, 240, 496);
  for (let i = 0; i < 3; i++) {
    const cy = 115 + i * 145;
    bpCtx.fillStyle = '#22d3ee';
    bpCtx.beginPath();
    bpCtx.moveTo(128, cy - 62);
    bpCtx.lineTo(220, cy + 16);
    bpCtx.lineTo(190, cy + 48);
    bpCtx.lineTo(128, cy - 6);
    bpCtx.lineTo(66, cy + 48);
    bpCtx.lineTo(36, cy + 16);
    bpCtx.closePath();
    bpCtx.fill();
  }
  const boostPadMap = toCanvasTex(bpC, { clamp: true, aniso });

  // Jump ramp painted wooden chevrons
  const [jrC, jrCtx] = makeCanvas(256, 512);
  jrCtx.fillStyle = '#cc2222';
  jrCtx.fillRect(0, 0, 256, 512);
  jrCtx.fillStyle = '#facc15';
  jrCtx.fillRect(0, 0, 18, 512);
  jrCtx.fillRect(238, 0, 18, 512);
  for (let i = 0; i < 3; i++) {
    const cy = 110 + i * 148;
    jrCtx.fillStyle = '#fef08a';
    jrCtx.beginPath();
    jrCtx.moveTo(128, cy - 58);
    jrCtx.lineTo(212, cy + 20);
    jrCtx.lineTo(182, cy + 50);
    jrCtx.lineTo(128, cy);
    jrCtx.lineTo(74, cy + 50);
    jrCtx.lineTo(44, cy + 20);
    jrCtx.closePath();
    jrCtx.fill();
  }
  const jumpRampMap = toCanvasTex(jrC, { clamp: true, aniso });

  // Checkered Start/Finish Strip
  const [sfC, sfCtx] = makeCanvas(512, 128);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      sfCtx.fillStyle = (x + y) % 2 === 0 ? '#f8fafc' : '#111827';
      sfCtx.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  const startFinishMap = toCanvasTex(sfC, { clamp: true, aniso });

  // Championship Start Arch Banner
  const [gbC, gbCtx] = makeCanvas(1024, 192);
  const gbGrad = gbCtx.createLinearGradient(0, 0, 0, 192);
  gbGrad.addColorStop(0, '#1e40af');
  gbGrad.addColorStop(1, '#0b1b44');
  gbCtx.fillStyle = gbGrad;
  gbCtx.fillRect(0, 0, 1024, 192);
  gbCtx.strokeStyle = '#facc15';
  gbCtx.lineWidth = 12;
  gbCtx.strokeRect(8, 8, 1008, 176);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 3; c++) {
      gbCtx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f172a';
      gbCtx.fillRect(20 + c * 28, 18 + r * 26, 28, 26);
      gbCtx.fillRect(920 + c * 28, 18 + r * 26, 28, 26);
    }
  }
  gbCtx.fillStyle = '#fde047';
  gbCtx.font = 'bold 38px sans-serif';
  gbCtx.textAlign = 'center';
  gbCtx.fillText('TOYBOX RC RUSH', 512, 72);
  gbCtx.fillStyle = '#ffffff';
  gbCtx.font = 'bold 62px sans-serif';
  gbCtx.fillText('SUNSHINE GRAND PRIX', 512, 146);
  const gantryBannerMap = toCanvasTex(gbC, { clamp: true, aniso });

  // Overpass Bridge Banner
  const [bbC, bbCtx] = makeCanvas(1024, 192);
  bbCtx.fillStyle = '#173377';
  bbCtx.fillRect(0, 0, 1024, 192);
  bbCtx.strokeStyle = '#facc15';
  bbCtx.lineWidth = 12;
  bbCtx.strokeRect(8, 8, 1008, 176);
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 3; c++) {
      bbCtx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f172a';
      bbCtx.fillRect(20 + c * 28, 18 + r * 26, 28, 26);
      bbCtx.fillRect(920 + c * 28, 18 + r * 26, 28, 26);
    }
  }
  bbCtx.fillStyle = '#ffffff';
  bbCtx.font = 'bold 70px sans-serif';
  bbCtx.textAlign = 'center';
  bbCtx.fillText('TOYBOX RC RUSH', 512, 122);
  const bridgeBannerMap = toCanvasTex(bbC, { clamp: true, aniso });

  // Grandstand Checkered Blue Apron
  const [apC, apCtx] = makeCanvas(512, 128);
  apCtx.fillStyle = '#1d4ed8';
  apCtx.fillRect(0, 0, 512, 128);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 16; c++) {
      if (c >= 6 && c <= 9) continue;
      apCtx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#1d4ed8';
      apCtx.fillRect(c * 32, r * 32, 32, 32);
    }
  }
  apCtx.fillStyle = '#facc15';
  apCtx.beginPath();
  apCtx.moveTo(266, 14);
  apCtx.lineTo(226, 68);
  apCtx.lineTo(254, 68);
  apCtx.lineTo(240, 114);
  apCtx.lineTo(286, 56);
  apCtx.lineTo(258, 56);
  apCtx.closePath();
  apCtx.fill();
  const grandstandApronMap = toCanvasTex(apC, { clamp: true, aniso });

  // Trackside Corner Warning Chevron Sign
  const [chC, chCtx] = makeCanvas(256, 128);
  chCtx.fillStyle = '#0f172a';
  chCtx.fillRect(0, 0, 256, 128);
  chCtx.strokeStyle = '#facc15';
  chCtx.lineWidth = 8;
  chCtx.strokeRect(4, 4, 248, 120);
  chCtx.fillStyle = '#facc15';
  for (let i = 0; i < 3; i++) {
    const x = 42 + i * 74;
    chCtx.beginPath();
    chCtx.moveTo(x, 22);
    chCtx.lineTo(x + 36, 64);
    chCtx.lineTo(x, 106);
    chCtx.lineTo(x + 24, 106);
    chCtx.lineTo(x + 60, 64);
    chCtx.lineTo(x + 24, 22);
    chCtx.closePath();
    chCtx.fill();
  }
  const chevronSignMap = toCanvasTex(chC, { clamp: true, aniso });

  // Knobby RC Tire Tread Bump Map
  const [ttC, ttCtx] = makeCanvas(256, 256);
  ttCtx.fillStyle = '#303030';
  ttCtx.fillRect(0, 0, 256, 256);
  ttCtx.fillStyle = '#ececec';
  for (let y = 0; y < 256; y += 24) {
    ttCtx.fillRect(14, y, 96, 12);
    ttCtx.fillRect(146, y + 12, 96, 12);
    ttCtx.fillRect(114, y + 6, 28, 10);
  }
  const tireTreadBump = toCanvasTex(ttC, { srgb: false, repeatX: 2, repeatY: 6, aniso });

  // Woven Carbon Fiber Chassis Texture
  const [cfC, cfCtx] = makeCanvas(128, 128);
  cfCtx.fillStyle = '#141923';
  cfCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      cfCtx.fillStyle = (x + y) % 16 === 0 ? '#242c3c' : '#1b2230';
      cfCtx.fillRect(x, y, 7, 4);
    }
  }
  const carbonFiberMap = toCanvasTex(cfC, { repeatX: 4, repeatY: 6, aniso });

  // Glossy OLED Battery Racer Visor
  const [bfC, bfCtx] = makeCanvas(256, 192);
  bfCtx.fillStyle = '#071022';
  bfCtx.fillRect(0, 0, 256, 192);
  bfCtx.strokeStyle = '#38bdf8';
  bfCtx.lineWidth = 8;
  bfCtx.strokeRect(10, 10, 236, 172);
  bfCtx.strokeStyle = '#22d3ee';
  bfCtx.lineWidth = 14;
  bfCtx.lineCap = 'round';
  bfCtx.beginPath();
  bfCtx.arc(82, 86, 22, Math.PI * 1.1, Math.PI * 1.9);
  bfCtx.stroke();
  bfCtx.beginPath();
  bfCtx.arc(174, 86, 22, Math.PI * 1.1, Math.PI * 1.9);
  bfCtx.stroke();
  bfCtx.beginPath();
  bfCtx.arc(128, 118, 25, Math.PI * 0.16, Math.PI * 0.84);
  bfCtx.stroke();
  const batteryFaceMap = toCanvasTex(bfC, { clamp: true, aniso });

  // Soft Radial Contact Shadow
  const [csC, csCtx] = makeCanvas(128, 128);
  const csGrad = csCtx.createRadialGradient(64, 64, 14, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(6, 10, 20, 0.92)');
  csGrad.addColorStop(0.58, 'rgba(6, 10, 20, 0.45)');
  csGrad.addColorStop(1, 'rgba(6, 10, 20, 0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = toCanvasTex(csC, { clamp: true, aniso: 1 });

  // Castle Lightning Flag
  const [flC, flCtx] = makeCanvas(128, 64);
  flCtx.fillStyle = '#dc2626';
  flCtx.fillRect(0, 0, 128, 64);
  flCtx.fillStyle = '#facc15';
  flCtx.beginPath();
  flCtx.moveTo(72, 6);
  flCtx.lineTo(48, 34);
  flCtx.lineTo(64, 34);
  flCtx.lineTo(54, 58);
  flCtx.lineTo(82, 28);
  flCtx.lineTo(66, 28);
  flCtx.closePath();
  flCtx.fill();
  const lightningFlagMap = toCanvasTex(flC, { clamp: true, aniso });

  // Red & White Festival Paddock Tent Canopy Stripes
  const [ftC, ftCtx] = makeCanvas(256, 256);
  for (let i = 0; i < 8; i++) {
    ftCtx.fillStyle = i % 2 === 0 ? '#dc2626' : '#fef9ee';
    ftCtx.fillRect(i * 32, 0, 32, 256);
  }
  const festivalTentMap = toCanvasTex(ftC, { repeatX: 2, repeatY: 1, aniso });

  // Gold Twin Boost Pad (Sunset Showdown paired boost pads)
  const [gbpC, gbpCtx] = makeCanvas(256, 512);
  gbpCtx.fillStyle = '#3b2104';
  gbpCtx.fillRect(0, 0, 256, 512);
  gbpCtx.strokeStyle = '#fbbf24';
  gbpCtx.lineWidth = 10;
  gbpCtx.strokeRect(8, 8, 240, 496);
  for (let i = 0; i < 3; i++) {
    const cy = 115 + i * 145;
    gbpCtx.fillStyle = '#fde047';
    gbpCtx.beginPath();
    gbpCtx.moveTo(128, cy - 62);
    gbpCtx.lineTo(220, cy + 16);
    gbpCtx.lineTo(190, cy + 48);
    gbpCtx.lineTo(128, cy - 6);
    gbpCtx.lineTo(66, cy + 48);
    gbpCtx.lineTo(36, cy + 16);
    gbpCtx.closePath();
    gbpCtx.fill();
  }
  const goldBoostPadMap = toCanvasTex(gbpC, { clamp: true, aniso });

  // Neon Magenta/Cyan Sunset Showdown Arch Banner
  const [naC, naCtx] = makeCanvas(1024, 192);
  const naGrad = naCtx.createLinearGradient(0, 0, 1024, 0);
  naGrad.addColorStop(0, '#160c2e');
  naGrad.addColorStop(0.5, '#1d1444');
  naGrad.addColorStop(1, '#0b223f');
  naCtx.fillStyle = naGrad;
  naCtx.fillRect(0, 0, 1024, 192);
  naCtx.strokeStyle = '#ec4899';
  naCtx.lineWidth = 14;
  naCtx.strokeRect(10, 10, 1004, 172);
  naCtx.strokeStyle = '#22d3ee';
  naCtx.lineWidth = 6;
  naCtx.strokeRect(24, 24, 976, 144);
  naCtx.fillStyle = '#ffffff';
  naCtx.font = '900 72px sans-serif';
  naCtx.textAlign = 'center';
  naCtx.shadowColor = '#22d3ee';
  naCtx.shadowBlur = 18;
  naCtx.fillText('TOYBOX RC RUSH', 512, 122);
  naCtx.shadowBlur = 0;
  const neonArchBannerMap = toCanvasTex(naC, { clamp: true, aniso });

  // Warm Golden Sandbox Grain Texture
  const [sdC, sdCtx] = makeCanvas(512, 512);
  sdCtx.fillStyle = '#e7c27d';
  sdCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4800; i++) {
    const x = (i * 73) % 512;
    const y = (i * 139 + Math.floor(i / 7) * 19) % 512;
    sdCtx.fillStyle = i % 3 === 0 ? '#d8ad62' : i % 3 === 1 ? '#f5dca4' : '#caa05a';
    sdCtx.fillRect(x, y, 3, 2);
  }
  sdCtx.strokeStyle = 'rgba(180, 132, 68, 0.22)';
  sdCtx.lineWidth = 8;
  for (let y = 24; y < 512; y += 44) {
    sdCtx.beginPath();
    for (let x = 0; x <= 512; x += 32) {
      const wy = y + Math.sin(x * 0.03 + y * 0.1) * 7;
      if (x === 0) sdCtx.moveTo(x, wy);
      else sdCtx.lineTo(x, wy);
    }
    sdCtx.stroke();
  }
  const sandSurfaceMap = toCanvasTex(sdC, { repeatX: 6, repeatY: 6, aniso });

  // Warm Sunlit Workshop Workbench Timber Grain
  const [wbC, wbCtx] = makeCanvas(512, 512);
  wbCtx.fillStyle = '#8b5a34';
  wbCtx.fillRect(0, 0, 512, 512);
  for (let p = 0; p < 5; p++) {
    const py = p * 102;
    wbCtx.fillStyle = p % 2 === 0 ? '#936038' : '#7e502d';
    wbCtx.fillRect(0, py, 512, 99);
    wbCtx.fillStyle = '#4e2e16';
    wbCtx.fillRect(0, py + 99, 512, 3);
    for (let g = 0; g < 26; g++) {
      wbCtx.strokeStyle = g % 2 === 0 ? 'rgba(65,36,16,0.22)' : 'rgba(220,165,110,0.14)';
      wbCtx.lineWidth = 2;
      wbCtx.beginPath();
      wbCtx.moveTo(0, py + g * 4);
      wbCtx.bezierCurveTo(170, py + g * 4 + Math.sin(g) * 4, 340, py + g * 4 - Math.cos(g) * 4, 512, py + g * 4);
      wbCtx.stroke();
    }
  }
  const workbenchWoodMap = toCanvasTex(wbC, { repeatX: 2, repeatY: 2, aniso });

  // 4 Signature RC Livery Textures (LIME BURST, THUNDER BOLT, PIXEL WAVE, RETRO RACER)
  const paintLimeBurst = () => {
    const [c, ctx] = makeCanvas(512, 512);
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#6bc61d');
    grad.addColorStop(0.5, '#86e22d');
    grad.addColorStop(1, '#4da312');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#d9f99d';
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(40 + i * 58, 120 + (i % 3) * 85);
      ctx.lineTo(130 + i * 52, 65 + (i % 2) * 70);
      ctx.lineTo(100 + i * 54, 175 + (i % 3) * 65);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 232, 512, 22);
    ctx.fillStyle = '#14532d';
    ctx.fillRect(0, 254, 512, 8);
    return toCanvasTex(c, { repeatX: 1, repeatY: 1, aniso });
  };

  const paintThunderBolt = () => {
    const [c, ctx] = makeCanvas(512, 512);
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#1357c9');
    grad.addColorStop(0.5, '#1d7af2');
    grad.addColorStop(1, '#0e3c96');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#facc15';
    for (const [ox, oy, sc] of [
      [140, 80, 1.0],
      [340, 220, 1.15],
      [110, 320, 0.9],
    ]) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(sc, sc);
      ctx.beginPath();
      ctx.moveTo(40, -60);
      ctx.lineTo(-22, 12);
      ctx.lineTo(12, 12);
      ctx.lineTo(-28, 86);
      ctx.lineTo(52, -4);
      ctx.lineTo(14, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 0, 512, 28);
    ctx.fillRect(0, 484, 512, 28);
    return toCanvasTex(c, { repeatX: 1, repeatY: 1, aniso });
  };

  const paintPixelWave = () => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#1b1140';
    ctx.fillRect(0, 0, 512, 512);
    const cols = ['#22d3ee', '#38bdf8', '#a855f7', '#ec4899'];
    const cell = 32;
    for (let x = 0; x < 16; x++) {
      const waveH = 4 + Math.round((Math.sin(x * 0.7) * 0.5 + 0.5) * 8);
      for (let y = 0; y < waveH; y++) {
        ctx.fillStyle = cols[Math.min(3, Math.floor((y / waveH) * 4))];
        ctx.fillRect(x * cell + 2, (15 - y) * cell + 2, cell - 4, cell - 4);
      }
    }
    return toCanvasTex(c, { repeatX: 1, repeatY: 1, aniso });
  };

  const paintRetroRacer = () => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#f5efe0';
    ctx.fillRect(0, 0, 512, 512);
    const stripes = ['#0f766e', '#0ea5e9', '#f59e0b', '#ea580c', '#dc2626'];
    stripes.forEach((col, idx) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, 148 + idx * 42, 512, 36);
    });
    return toCanvasTex(c, { repeatX: 1, repeatY: 1, aniso });
  };

  const liveryMaps = {
    lime_burst: paintLimeBurst(),
    thunder_bolt: paintThunderBolt(),
    pixel_wave: paintPixelWave(),
    retro_racer: paintRetroRacer(),
  };

  const all: THREE.Texture[] = [
    skyPanorama,
    meadowGrassMap,
    castleStoneMap,
    asphaltMap,
    woodPlankMap,
    treeBarkMap,
    cliffRockMap,
    roofTilesMap,
    oakLeafCard,
    mapleLeafCard,
    cypressLeafCard,
    grassTuftCard,
    sunflowerCard,
    wildflowerPurpleCard,
    wildflowerPinkCard,
    fernCard,
    curbMap,
    boostPadMap,
    goldBoostPadMap,
    jumpRampMap,
    startFinishMap,
    gantryBannerMap,
    neonArchBannerMap,
    bridgeBannerMap,
    grandstandApronMap,
    chevronSignMap,
    tireTreadBump,
    carbonFiberMap,
    batteryFaceMap,
    contactShadowMap,
    lightningFlagMap,
    festivalTentMap,
    sandSurfaceMap,
    workbenchWoodMap,
    liveryMaps.lime_burst,
    liveryMaps.thunder_bolt,
    liveryMaps.pixel_wave,
    liveryMaps.retro_racer,
  ];

  return {
    skyPanorama,
    meadowGrassMap,
    castleStoneMap,
    asphaltMap,
    woodPlankMap,
    treeBarkMap,
    cliffRockMap,
    roofTilesMap,
    oakLeafCard,
    mapleLeafCard,
    cypressLeafCard,
    grassTuftCard,
    sunflowerCard,
    wildflowerPurpleCard,
    wildflowerPinkCard,
    fernCard,
    curbMap,
    boostPadMap,
    goldBoostPadMap,
    jumpRampMap,
    startFinishMap,
    gantryBannerMap,
    neonArchBannerMap,
    bridgeBannerMap,
    grandstandApronMap,
    chevronSignMap,
    tireTreadBump,
    carbonFiberMap,
    batteryFaceMap,
    contactShadowMap,
    lightningFlagMap,
    festivalTentMap,
    sandSurfaceMap,
    workbenchWoodMap,
    liveryMaps,
    dispose: () => {
      for (const t of all) t.dispose();
    },
  };
}
