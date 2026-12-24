import * as THREE from 'three';
import { LivingCircuitFrame } from './physics';
import {
  createCrystalWaterMaterial,
  createFoliageCardMaterial,
  createMasterpieceSkyMaterial,
  createMultiLayerTerrainMaterial,
  createWaterfallMaterial,
} from './shaders';
import { GameTextureSet } from './textures';
import {
  creekCenterX,
  projectPointToTrack,
  sampleTrackAtU,
  terrainHeightAt,
  TrackData,
} from './trackMath';
import { buildLivingPlayground, LivingPlaygroundHandle } from './livingPlayground';
import { GraphicsQuality } from './types';

export interface WorldDynamicHandles {
  root: THREE.Group;
  gantryLightMats: THREE.MeshStandardMaterial[];
  playground: LivingPlaygroundHandle;
  setSunsetMode: (enabled: boolean) => void;
  update: (timeSec: number, dt: number) => void;
  getLivingCircuitFrame: (timeSec: number, isFreeDrive?: boolean) => LivingCircuitFrame;
  isTrainCrossingSoon: (timeSec: number) => boolean;
  dispose: () => void;
}

function makeSeededRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Creates a crossed 3-plane botanical cluster geometry (for lush wildflowers, grass, ferns, and tree crowns)
 * so flora looks dense and volumetric from every driving angle with minimal draw calls.
 */
function createCrossedCardGeometry(w: number, h: number, yOffset = 0): THREE.BufferGeometry {
  const planes = 3;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < planes; i++) {
    const a = (i / planes) * Math.PI;
    const cx = Math.cos(a) * (w * 0.5);
    const cz = Math.sin(a) * (w * 0.5);
    const nx = -Math.sin(a);
    const nz = Math.cos(a);
    const base = i * 4;

    positions.push(
      -cx, yOffset, -cz,
      cx, yOffset, cz,
      cx, yOffset + h, cz,
      -cx, yOffset + h, -cz
    );
    for (let k = 0; k < 4; k++) normals.push(nx, 0.35, nz);
    uvs.push(0, 0, 1, 0, 1, 1, 0, 1);
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a real organic branching tree using curved TubeGeometry trunks + forked limbs
 * and layered crossed alpha-cutout leaf cards (ZERO sphere or dodecahedron trees!).
 */
function buildOrganicTree(
  barkMat: THREE.Material,
  leafMat: THREE.Material,
  cardGeo: THREE.BufferGeometry,
  scale: number,
  seed: number,
  castShadow: boolean
): THREE.Group {
  const rnd = makeSeededRng(seed);
  const group = new THREE.Group();

  const trunkH = (5.4 + rnd() * 2.4) * scale;
  const leanX = (rnd() - 0.5) * 1.1 * scale;
  const leanZ = (rnd() - 0.5) * 1.1 * scale;

  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.3, 0),
    new THREE.Vector3(leanX * 0.35, trunkH * 0.35, leanZ * 0.35),
    new THREE.Vector3(leanX * 0.85, trunkH * 0.72, leanZ * 0.85),
    new THREE.Vector3(leanX, trunkH, leanZ),
  ]);
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, 8, 0.42 * scale, 7, false);
  // Taper trunk smoothly from roots to crown
  const posAttr = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    const t = Math.max(0, Math.min(1, py / Math.max(0.1, trunkH)));
    const center = trunkCurve.getPoint(t);
    const radialScale = 1.38 - t * 0.76;
    posAttr.setX(i, center.x + (posAttr.getX(i) - center.x) * radialScale);
    posAttr.setZ(i, center.z + (posAttr.getZ(i) - center.z) * radialScale);
  }
  trunkGeo.computeVertexNormals();

  const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
  trunkMesh.castShadow = castShadow;
  trunkMesh.receiveShadow = true;
  group.add(trunkMesh);

  // Forked primary limbs + layered leaf clusters at branch tips
  const branchCount = 4;
  for (let b = 0; b < branchCount; b++) {
    const angle = (b / branchCount) * Math.PI * 2 + rnd() * 0.65;
    const startT = 0.62 + (b % 2) * 0.16;
    const pStart = trunkCurve.getPoint(startT);
    const reach = (1.9 + rnd() * 1.3) * scale;
    const tipY = pStart.y + (1.4 + rnd() * 1.2) * scale;
    const pMid = new THREE.Vector3(
      pStart.x + Math.cos(angle) * reach * 0.55,
      pStart.y + (tipY - pStart.y) * 0.58,
      pStart.z + Math.sin(angle) * reach * 0.55
    );
    const pEnd = new THREE.Vector3(
      pStart.x + Math.cos(angle) * reach,
      tipY,
      pStart.z + Math.sin(angle) * reach
    );

    const bCurve = new THREE.CatmullRomCurve3([pStart, pMid, pEnd]);
    const bGeo = new THREE.TubeGeometry(bCurve, 5, 0.16 * scale, 5, false);
    const bMesh = new THREE.Mesh(bGeo, barkMat);
    bMesh.castShadow = castShadow;
    group.add(bMesh);

    // Volumetric layered foliage cards hugging branch tip
    const cluster = new THREE.Mesh(cardGeo, leafMat);
    const cs = (3.4 + rnd() * 1.25) * scale;
    cluster.position.copy(pEnd).add(new THREE.Vector3(0, -0.35 * scale, 0));
    cluster.scale.set(cs, cs * 0.86, cs);
    cluster.rotation.y = rnd() * Math.PI * 2;
    cluster.castShadow = castShadow;
    cluster.receiveShadow = true;
    group.add(cluster);
  }

  // Lush sunlit crown canopy card cluster at top
  const crown = new THREE.Mesh(cardGeo, leafMat);
  const crownScale = (4.4 + rnd() * 1.2) * scale;
  crown.position.set(leanX, trunkH + 0.55 * scale, leanZ);
  crown.scale.set(crownScale, crownScale * 0.82, crownScale);
  crown.rotation.y = rnd() * Math.PI * 2;
  crown.castShadow = castShadow;
  crown.receiveShadow = true;
  group.add(crown);

  return group;
}

/**
 * Builds curved panoramic mountain ridge bands around the far valley perimeter
 * using smooth multi-frequency ridge ribbons (ZERO ConeGeometry triangles!).
 */
function buildPanoramicMountainRidges(): THREE.Group {
  const group = new THREE.Group();

  const buildRidgeBand = (
    radius: number,
    baseHeight: number,
    ampA: number,
    ampB: number,
    colorTop: number,
    colorBase: number,
    seedOffset: number
  ) => {
    const segs = 128;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const cTop = new THREE.Color(colorTop);
    const cBase = new THREE.Color(colorBase);

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const ang = t * Math.PI * 2;
      const x = 14 + Math.cos(ang) * radius;
      const z = -8 + Math.sin(ang) * radius;

      // Sculpted organic mountain silhouette (smooth rolling alpine peaks + passes)
      const ridge =
        baseHeight +
        Math.sin(ang * 4 + seedOffset) * ampA +
        Math.cos(ang * 7 - seedOffset * 1.4) * ampB +
        Math.sin(ang * 13 + seedOffset * 0.7) * (ampB * 0.42) +
        Math.max(0, Math.sin(ang * 3 + 1.1)) * (ampA * 0.65);

      // Bottom skirt tucked below valley floor
      positions.push(x, -10, z);
      colors.push(cBase.r, cBase.g, cBase.b);

      // Crest vertex
      positions.push(x, Math.max(8, ridge), z);
      colors.push(cTop.r, cTop.g, cTop.b);

      if (i < segs) {
        const b = i * 2;
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      fog: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = -1;
    group.add(mesh);
  };

  // Far misty azure alpine range
  buildRidgeBand(340, 48, 22, 11, 0x6ca4d9, 0x9bd2f2, 0.4);
  // Mid-distance emerald-teal rolling hills
  buildRidgeBand(275, 29, 13, 6.5, 0x3b8a6b, 0x74b887, 2.3);
  // Near sunlit lush green foothills framing the valley
  buildRidgeBand(218, 16, 7.5, 3.8, 0x3f9642, 0x62b84a, 4.1);

  return group;
}

export function buildTrackWorld(
  track: TrackData,
  textures: GameTextureSet,
  quality: GraphicsQuality
): WorldDynamicHandles {
  const root = new THREE.Group();
  const windTimeUniform = { value: 0 };
  const animatedSpinners: Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }> = [];
  const animatedBalloons: Array<{ obj: THREE.Object3D; baseY: number; phase: number; radius: number; cx: number; cz: number }> = [];
  const animatedFlags: Array<{ obj: THREE.Object3D; phase: number }> = [];
  const spectatorFans: Array<{ obj: THREE.Object3D; baseY: number; phase: number }> = [];
  const gantryLightMats: THREE.MeshStandardMaterial[] = [];

  const isLow = quality === 'low';
  const isHigh = quality === 'high';
  const castEnvShadows = quality !== 'low';

  // --- 1. ARTIST-PAINTED SUMMER CUMULUS SKY DOME + PANORAMIC MOUNTAIN RIDGES ---
  const skyMat = createMasterpieceSkyMaterial(textures.skyPanorama);
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 20), skyMat);
  root.add(skyDome);
  root.add(buildPanoramicMountainRidges());

  // --- 2. CUSTOM MULTI-LAYER SPLAT TERRAIN (Meadow Grass + Cliff Rock + Riverbank + Track Shoulder) ---
  const terrainRes = isLow ? 78 : isHigh ? 128 : 104;
  const terrainSize = 440;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainRes, terrainRes);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const splatArray = new Float32Array(posAttr.count * 4);

  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i) + 16;
    const vz = posAttr.getZ(i) - 6;
    posAttr.setX(i, vx);
    posAttr.setZ(i, vz);

    const h = terrainHeightAt(track, vx, vz);
    posAttr.setY(i, h);

    const proj = projectPointToTrack(track, vx, vz);
    const edgeDist = Math.abs(proj.lateralOffset) - proj.halfWidth;
    const roadShoulder = edgeDist >= -1.2 && edgeDist < 3.6 ? Math.max(0, 1 - Math.abs(edgeDist - 0.8) / 2.8) : 0;

    let riverbed = 0;
    if (vz > -92 && vz < 48) {
      const cx = creekCenterX(vz);
      const dc = Math.abs(vx - cx);
      if (dc < 13.5) {
        riverbed = Math.max(0, 1 - dc / 13.5);
      }
    }

    const meadowSunTint = 0.5 + 0.5 * Math.sin(vx * 0.035 + vz * 0.025);
    const distCastle = Math.hypot(vx - 14, vz + 104);
    const castleRock = distCastle < 34 ? Math.max(0, 1 - distCastle / 34) * 0.75 : 0;

    splatArray[i * 4] = roadShoulder;
    splatArray[i * 4 + 1] = riverbed;
    splatArray[i * 4 + 2] = meadowSunTint;
    splatArray[i * 4 + 3] = castleRock;
  }

  terrainGeo.setAttribute('aSplat', new THREE.BufferAttribute(splatArray, 4));
  terrainGeo.computeVertexNormals();

  const terrainMat = createMultiLayerTerrainMaterial(
    textures.meadowGrassMap,
    textures.cliffRockMap,
    textures.castleStoneMap
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // --- 3. SHARED CRAFTED MATERIALS ---
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    roughness: 0.76,
    metalness: 0.06,
  });
  const woodPlankMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    roughness: 0.72,
    metalness: 0.04,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.curbMap,
    roughness: 0.56,
    metalness: 0.04,
  });
  const castleStoneMat = new THREE.MeshStandardMaterial({
    map: textures.castleStoneMap,
    roughness: 0.84,
    metalness: 0.04,
  });
  const cliffRockMat = new THREE.MeshStandardMaterial({
    map: textures.cliffRockMap,
    roughness: 0.88,
    metalness: 0.04,
  });
  const roofTileMat = new THREE.MeshStandardMaterial({
    map: textures.roofTilesMap,
    roughness: 0.52,
    metalness: 0.08,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    map: textures.treeBarkMap,
    roughness: 0.9,
    metalness: 0.02,
  });
  const timberDarkMat = new THREE.MeshStandardMaterial({
    color: 0x6b3f1d,
    roughness: 0.82,
  });
  const timberWarmMat = new THREE.MeshStandardMaterial({
    color: 0xa16228,
    roughness: 0.74,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.82,
    roughness: 0.24,
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffaa22,
    emissiveIntensity: 1.55,
    roughness: 0.25,
  });
  const flagMat = new THREE.MeshStandardMaterial({
    map: textures.lightningFlagMap,
    side: THREE.DoubleSide,
    roughness: 0.55,
  });

  // --- 4. TRACK ROAD RIBBON, BRIDGES, BANKED SKYWAY BOWL, CURBS & FENCES ---
  buildRoadRibbonAndCurbs(
    root,
    track,
    asphaltMat,
    woodPlankMat,
    curbMat,
    timberWarmMat,
    timberDarkMat,
    castleStoneMat,
    textures
  );

  // --- 5. BOOST PADS (WITH LIVING WINDMILL SURGE PAD) & JUMP RAMPS ---
  const windmillSurgeMats: THREE.MeshStandardMaterial[] = [];
  const boostMatNormal = new THREE.MeshStandardMaterial({
    map: textures.boostPadMap,
    emissive: 0x0ea5e9,
    emissiveMap: textures.boostPadMap,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const boostMatGold = new THREE.MeshStandardMaterial({
    map: textures.goldBoostPadMap,
    emissive: 0xf59e0b,
    emissiveMap: textures.goldBoostPadMap,
    emissiveIntensity: 1.05,
    roughness: 0.22,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const boostMatWindmill = new THREE.MeshStandardMaterial({
    map: textures.boostPadMap,
    emissive: 0xfacc15,
    emissiveMap: textures.boostPadMap,
    emissiveIntensity: 1.25,
    roughness: 0.2,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  windmillSurgeMats.push(boostMatWindmill);

  for (const pad of track.boostPads) {
    const s = sampleTrackAtU(track, pad.u);
    const lat = pad.lateralOffset * (s.width * 0.5);
    const padMat = pad.isWindmillPowered
      ? boostMatWindmill
      : pad.variant === 'gold'
      ? boostMatGold
      : boostMatNormal;
    const padMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(pad.width, pad.length),
      padMat
    );
    const px = s.pos.x + s.right.x * lat;
    const py = s.pos.y + lat * s.right.y + 0.08;
    const pz = s.pos.z + s.right.z * lat;
    padMesh.position.set(px, py, pz);
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(s.right.x, s.right.y, s.right.z),
      new THREE.Vector3(s.up.x, s.up.y, s.up.z),
      new THREE.Vector3(-s.tangent.x, -s.tangent.y, -s.tangent.z)
    );
    padMesh.quaternion.setFromRotationMatrix(m);
    padMesh.rotateX(-Math.PI / 2);
    root.add(padMesh);

    // Living Circuit: Overhead Windmill-Powered Surge Gate!
    if (pad.isWindmillPowered) {
      const gateGroup = new THREE.Group();
      gateGroup.position.set(s.pos.x, s.pos.y, s.pos.z);
      gateGroup.quaternion.setFromRotationMatrix(m);

      const hw = s.width * 0.5 + 1.1;
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.65, 5.8, 0.65), timberDarkMat);
        post.position.set(side * hw, 2.9, 0);
        post.castShadow = castEnvShadows;
        gateGroup.add(post);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 + 1.2, 0.8, 0.75), timberWarmMat);
      beam.position.set(0, 5.9, 0);
      gateGroup.add(beam);

      const surgeOrbMat = new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      });
      windmillSurgeMats.push(surgeOrbMat);

      const strip = new THREE.Mesh(new THREE.BoxGeometry(hw * 1.75, 0.35, 0.85), surgeOrbMat);
      strip.position.set(0, 5.42, 0);
      gateGroup.add(strip);

      const turbineRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.16, 8, 16), goldTrimMat);
      turbineRing.position.set(0, 7.1, 0);
      gateGroup.add(turbineRing);
      animatedSpinners.push({ obj: turbineRing, axis: 'z', speed: 2.8 });
      root.add(gateGroup);
    }
  }

  // Handcrafted Timber Jump Ramps
  const rampTopMat = new THREE.MeshStandardMaterial({
    map: textures.jumpRampMap,
    roughness: 0.42,
  });
  for (const ramp of track.jumpRamps) {
    const s = sampleTrackAtU(track, ramp.u);
    const lat = ramp.lateralOffset * (s.width * 0.5);
    const wedge = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(-ramp.length * 0.5, 0);
    shape.lineTo(ramp.length * 0.5, 0);
    shape.lineTo(ramp.length * 0.5, ramp.height);
    shape.closePath();

    const sideGeo = new THREE.ExtrudeGeometry(shape, { depth: ramp.width, bevelEnabled: false });
    sideGeo.translate(0, 0, -ramp.width * 0.5);
    sideGeo.rotateY(Math.PI / 2);
    const sideMesh = new THREE.Mesh(sideGeo, woodPlankMat);
    sideMesh.castShadow = castEnvShadows;
    sideMesh.receiveShadow = true;
    wedge.add(sideMesh);

    const hyp = Math.hypot(ramp.length, ramp.height);
    const slopeAng = Math.atan2(ramp.height, ramp.length);
    const topPlane = new THREE.Mesh(new THREE.PlaneGeometry(ramp.width - 0.14, hyp), rampTopMat);
    topPlane.position.set(0, ramp.height * 0.5 + 0.05, 0);
    topPlane.rotation.x = -Math.PI / 2 + slopeAng;
    wedge.add(topPlane);

    wedge.position.set(
      s.pos.x + s.right.x * lat,
      s.pos.y + lat * s.right.y,
      s.pos.z + s.right.z * lat
    );
    const m = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(s.right.x, s.right.y, s.right.z),
      new THREE.Vector3(s.up.x, s.up.y, s.up.z),
      new THREE.Vector3(-s.tangent.x, -s.tangent.y, -s.tangent.z)
    );
    wedge.quaternion.setFromRotationMatrix(m);
    root.add(wedge);
  }

  // --- 6. RACING FESTIVAL: START ARCH, GRANDSTAND, OVERPASS BRIDGE, PADDOCK TENTS ---
  buildChampionshipGantry(
    root,
    track,
    textures,
    timberDarkMat,
    goldTrimMat,
    gantryLightMats,
    flagMat,
    animatedFlags,
    castEnvShadows
  );
  buildWoodenOverpassBridge(
    root,
    track,
    0.046,
    textures,
    woodPlankMat,
    timberDarkMat,
    lanternGlowMat,
    castEnvShadows
  );
  buildGrandstandAndFans(
    root,
    track,
    textures,
    woodPlankMat,
    timberDarkMat,
    lanternGlowMat,
    spectatorFans,
    castEnvShadows
  );
  buildFestivalPaddockAndProps(
    root,
    track,
    textures,
    woodPlankMat,
    timberDarkMat,
    animatedSpinners,
    castEnvShadows
  );

  // --- 7. GRAND TREEHOUSE (COLOSSAL GNARLED ANCIENT OAK + TREEHOUSE + SWING) ---
  const oakLeafMat = createFoliageCardMaterial(textures.oakLeafCard, 0.14, windTimeUniform);
  const mapleLeafMat = createFoliageCardMaterial(textures.mapleLeafCard, 0.15, windTimeUniform);
  const cypressLeafMat = createFoliageCardMaterial(textures.cypressLeafCard, 0.11, windTimeUniform);
  const leafCardGeo = createCrossedCardGeometry(1, 1, -0.15);

  const treehouseSwing = buildGrandTreehouse(
    root,
    track,
    barkMat,
    oakLeafMat,
    leafCardGeo,
    woodPlankMat,
    timberDarkMat,
    roofTileMat,
    lanternGlowMat,
    castEnvShadows
  );

  // --- 8. CRYSTAL CREEK, WATERFALL, WATERMILL, RUBBER DUCK & BOULDERS ---
  const waterMat = createCrystalWaterMaterial();
  const waterfallMat = createWaterfallMaterial();
  const watermillWheel = buildCrystalCreekAndWatermill(
    root,
    track,
    waterMat,
    waterfallMat,
    woodPlankMat,
    timberDarkMat,
    roofTileMat,
    cliffRockMat,
    castEnvShadows
  );
  animatedSpinners.push({ obj: watermillWheel, axis: 'x', speed: 1.35 });

  // --- 9. CASTLE SUMMIT (CARVED STONE KEEP + 5 TILED TURRETS + GOLDEN FINIALS) ---
  buildCastleSummit(
    root,
    track,
    castleStoneMat,
    roofTileMat,
    goldTrimMat,
    lanternGlowMat,
    flagMat,
    animatedFlags,
    castEnvShadows
  );

  // --- 10. WINDMILL MEADOWS + FARMHOUSE + STONE ROCK TUNNEL ---
  const windmillBlades = buildWindmillAndFarmhouse(
    root,
    track,
    castleStoneMat,
    roofTileMat,
    woodPlankMat,
    timberDarkMat,
    lanternGlowMat,
    castEnvShadows
  );
  animatedSpinners.push({ obj: windmillBlades, axis: 'z', speed: -1.1 });

  buildStoneRockTunnel(
    root,
    track,
    cliffRockMat,
    castleStoneMat,
    lanternGlowMat,
    textures.chevronSignMap,
    castEnvShadows
  );

  // --- 11. THE LIVING CIRCUIT: MINIATURE STEAM TRAIN EXPRESS & GARDEN SPRINKLERS ---
  const trainSystem = buildMiniatureSteamTrain(
    root,
    track,
    timberDarkMat,
    goldTrimMat,
    castEnvShadows
  );
  const sprinklerRig = buildGardenSprinklers(root, track, goldTrimMat);

  // --- 12. ORGANIC BRANCHING FOREST & LUSH INSTANCED WILDFLOWER/GRASS MEADOWS ---
  populateOrganicForestAndMeadows(
    root,
    track,
    barkMat,
    oakLeafMat,
    mapleLeafMat,
    cypressLeafMat,
    leafCardGeo,
    textures,
    windTimeUniform,
    quality,
    castEnvShadows
  );

  // --- 13. FLOATING HOT AIR BALLOONS IN THE SUMMER SKY ---
  const balloonSpecs = [
    { x: -16, y: 42, z: -76, colorA: 0xe11d48, colorB: 0xfef08a, radius: 7.0, phase: 0.4 },
    { x: 74, y: 46, z: -98, colorA: 0x0284c7, colorB: 0xfacc15, radius: 5.5, phase: 2.6 },
  ];
  for (const bs of balloonSpecs) {
    const bGroup = new THREE.Group();
    const envGeo = new THREE.SphereGeometry(4.4, 20, 14);
    envGeo.scale(1, 1.18, 1);
    const envMesh = new THREE.Mesh(
      envGeo,
      new THREE.MeshStandardMaterial({ color: bs.colorA, roughness: 0.5 })
    );
    bGroup.add(envMesh);

    const stripeRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.15, 0.42, 8, 24),
      new THREE.MeshStandardMaterial({ color: bs.colorB, roughness: 0.42 })
    );
    stripeRing.rotation.x = Math.PI / 2;
    bGroup.add(stripeRing);

    const basket = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.35, 1.7), timberWarmMat);
    basket.position.y = -6.8;
    bGroup.add(basket);
    bGroup.position.set(bs.x, bs.y, bs.z);
    root.add(bGroup);
    animatedBalloons.push({
      obj: bGroup,
      baseY: bs.y,
      phase: bs.phase,
      radius: bs.radius,
      cx: bs.x,
      cz: bs.z,
    });
  }

  // --- 14. LIVING PLAYGROUND CONTRAPTIONS, LOOP, SANDCASTLE ARCH, TREEHOUSE RAMPS & STARS ---
  const playground = buildLivingPlayground(
    track,
    textures,
    woodPlankMat,
    timberDarkMat,
    goldTrimMat,
    cliffRockMat,
    castEnvShadows
  );
  root.add(playground.group);

  // --- LIVING CIRCUIT STATE HELPERS ---
  const computeWindmillSurge = (timeSec: number): boolean => Math.sin(timeSec * 0.68) > 0.12;

  const getLivingCircuitFrame = (
    timeSec: number,
    isFreeDrive = false
  ): LivingCircuitFrame => {
    const windmillSurgeActive = computeWindmillSurge(timeSec);
    const trainBoxCenter = trainSystem.getActiveRoadHazard(timeSec);
    return playground.applyToLivingFrame(
      {
        windmillSurgeActive,
        drawbridgeLowered: playground.drawbridgeLowered(),
        dominoesCleared: playground.dominoesCleared(),
        skywayFinalLapOpen: playground.skywayFinalLapOpen(),
        trainBoxCenter,
      },
      isFreeDrive
    );
  };

  const isTrainCrossingSoon = (timeSec: number): boolean => trainSystem.isWarningActive(timeSec);

  const setSunsetMode = (enabled: boolean): void => {
    skyMat.uniforms.uSunsetMix.value = enabled ? 1.0 : 0.0;
    terrainMat.uniforms.uSunsetMix.value = enabled ? 1.0 : 0.0;
    terrainMat.uniforms.uFogColor.value.setHex(enabled ? 0xf6a26d : 0xb8e2ff);
    const sunDir = enabled
      ? new THREE.Vector3(0.32, 0.16, -0.93).normalize()
      : new THREE.Vector3(0.54, 0.48, -0.68).normalize();
    skyMat.uniforms.uSunDir.value.copy(sunDir);
    terrainMat.uniforms.uSunDir.value.copy(sunDir);
    waterMat.uniforms.uSunDir.value.copy(sunDir);
    playground.setSunsetMode(enabled);
  };

  return {
    root,
    gantryLightMats,
    playground,
    setSunsetMode,
    update: (timeSec: number, dt: number) => {
      skyMat.uniforms.uTime.value = timeSec;
      waterMat.uniforms.uTime.value = timeSec;
      waterfallMat.uniforms.uTime.value = timeSec;
      windTimeUniform.value = timeSec;

      for (const s of animatedSpinners) {
        s.obj.rotation[s.axis] += s.speed * dt;
      }

      // Windmill surge glow pulsing
      const surgeOn = computeWindmillSurge(timeSec);
      const pulse = surgeOn ? 1.45 + Math.sin(timeSec * 8) * 0.45 : 0.25;
      for (const m of windmillSurgeMats) {
        m.emissiveIntensity = pulse;
        m.emissive.setHex(surgeOn ? 0xfacc15 : 0x0284c7);
      }

      // Treehouse tire swing gentle breeze
      if (treehouseSwing) {
        treehouseSwing.rotation.z = Math.sin(timeSec * 1.45) * 0.16;
      }

      // Hot air balloons bobbing & drifting across the sunny valley
      for (const b of animatedBalloons) {
        b.obj.position.y = b.baseY + Math.sin(timeSec * 0.55 + b.phase) * 2.1;
        b.obj.position.x = b.cx + Math.cos(timeSec * 0.14 + b.phase) * b.radius;
        b.obj.position.z = b.cz + Math.sin(timeSec * 0.14 + b.phase) * b.radius;
        b.obj.rotation.y = timeSec * 0.15;
      }

      // Waving Castle & Festival flags
      for (const f of animatedFlags) {
        f.obj.rotation.y = Math.sin(timeSec * 4.4 + f.phase) * 0.28;
      }

      // Cheering Battery Mascots in the Grandstand
      for (const fan of spectatorFans) {
        fan.obj.position.y = fan.baseY + Math.abs(Math.sin(timeSec * 5.2 + fan.phase)) * 0.32;
      }

      // Living Circuit: Steam Train Express, Rotating Garden Sprinklers & Living Playground
      trainSystem.update(timeSec);
      sprinklerRig.update(timeSec, dt);
      playground.update(timeSec, dt);
    },
    getLivingCircuitFrame,
    isTrainCrossingSoon,
    dispose: () => {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}

// =============================================================================
// ROAD SURFACE, CURBS, WOODEN BRIDGES, BANKED SKYWAY BOWL & RAILS
// =============================================================================
function buildRoadRibbonAndCurbs(
  root: THREE.Group,
  track: TrackData,
  asphaltMat: THREE.Material,
  woodPlankMat: THREE.Material,
  curbMat: THREE.Material,
  timberWarmMat: THREE.Material,
  timberDarkMat: THREE.Material,
  castleStoneMat: THREE.Material,
  textures: GameTextureSet
): void {
  const samples = track.samples;
  const n = samples.length;

  const asphaltPos: number[] = [];
  const asphaltUv: number[] = [];
  const asphaltIdx: number[] = [];

  const woodPos: number[] = [];
  const woodUv: number[] = [];
  const woodIdx: number[] = [];

  const curbPos: number[] = [];
  const curbUv: number[] = [];
  const curbIdx: number[] = [];

  let aVert = 0;
  let wVert = 0;
  let cVert = 0;

  for (let i = 0; i < n; i++) {
    const s0 = samples[i];
    const s1 = samples[(i + 1) % n];
    const isWood =
      s0.surface === 'wood_bridge' || s0.surface === 'banked_wood';
    const hw0 = s0.width * 0.5;
    const hw1 = s1.width * 0.5;

    const p0L = [
      s0.pos.x - s0.right.x * hw0,
      s0.pos.y - s0.right.y * hw0 + 0.04,
      s0.pos.z - s0.right.z * hw0,
    ];
    const p0R = [
      s0.pos.x + s0.right.x * hw0,
      s0.pos.y + s0.right.y * hw0 + 0.04,
      s0.pos.z + s0.right.z * hw0,
    ];
    const p1L = [
      s1.pos.x - s1.right.x * hw1,
      s1.pos.y - s1.right.y * hw1 + 0.04,
      s1.pos.z - s1.right.z * hw1,
    ];
    const p1R = [
      s1.pos.x + s1.right.x * hw1,
      s1.pos.y + s1.right.y * hw1 + 0.04,
      s1.pos.z + s1.right.z * hw1,
    ];

    const v0 = s0.dist * 0.11;
    const v1 = (i === n - 1 ? track.totalLength : s1.dist) * 0.11;

    if (isWood) {
      woodPos.push(...p0L, ...p0R, ...p1L, ...p1R);
      woodUv.push(0, v0, 2, v0, 0, v1, 2, v1);
      woodIdx.push(wVert, wVert + 1, wVert + 2, wVert + 1, wVert + 3, wVert + 2);
      wVert += 4;
    } else {
      asphaltPos.push(...p0L, ...p0R, ...p1L, ...p1R);
      asphaltUv.push(0, v0, 1.5, v0, 0, v1, 1.5, v1);
      asphaltIdx.push(aVert, aVert + 1, aVert + 2, aVert + 1, aVert + 3, aVert + 2);
      aVert += 4;
    }

    // Painted Red & Cream Curbs along both edges (slightly raised)
    const cw = 0.85;
    for (const side of [-1, 1]) {
      const inner0 = hw0 - 0.1;
      const outer0 = hw0 + cw;
      const inner1 = hw1 - 0.1;
      const outer1 = hw1 + cw;
      const a0 = side === -1 ? outer0 : inner0;
      const b0 = side === -1 ? inner0 : outer0;
      const a1 = side === -1 ? outer1 : inner1;
      const b1 = side === -1 ? inner1 : outer1;
      const sgn = side;

      const q0A = [
        s0.pos.x + s0.right.x * sgn * a0,
        s0.pos.y + s0.right.y * sgn * a0 + 0.09,
        s0.pos.z + s0.right.z * sgn * a0,
      ];
      const q0B = [
        s0.pos.x + s0.right.x * sgn * b0,
        s0.pos.y + s0.right.y * sgn * b0 + 0.09,
        s0.pos.z + s0.right.z * sgn * b0,
      ];
      const q1A = [
        s1.pos.x + s1.right.x * sgn * a1,
        s1.pos.y + s1.right.y * sgn * a1 + 0.09,
        s1.pos.z + s1.right.z * sgn * a1,
      ];
      const q1B = [
        s1.pos.x + s1.right.x * sgn * b1,
        s1.pos.y + s1.right.y * sgn * b1 + 0.09,
        s1.pos.z + s1.right.z * sgn * b1,
      ];

      const cv0 = s0.dist * 0.25;
      const cv1 = (i === n - 1 ? track.totalLength : s1.dist) * 0.25;
      curbPos.push(...q0A, ...q0B, ...q1A, ...q1B);
      curbUv.push(0, cv0, 1, cv0, 0, cv1, 1, cv1);
      curbIdx.push(cVert, cVert + 1, cVert + 2, cVert + 1, cVert + 3, cVert + 2);
      cVert += 4;
    }
  }

  const finishMesh = (pos: number[], uv: number[], idx: number[], mat: THREE.Material) => {
    if (pos.length === 0) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    root.add(m);
  };

  finishMesh(asphaltPos, asphaltUv, asphaltIdx, asphaltMat);
  finishMesh(woodPos, woodUv, woodIdx, woodPlankMat);
  finishMesh(curbPos, curbUv, curbIdx, curbMat);

  // Checkered Start/Finish Line Strip lying flush on asphalt right at u=0
  const s0 = sampleTrackAtU(track, 0);
  const sfPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(s0.width - 0.25, 3.0),
    new THREE.MeshStandardMaterial({
      map: textures.startFinishMap,
      roughness: 0.48,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      side: THREE.DoubleSide,
    })
  );
  sfPlane.position.set(s0.pos.x, s0.pos.y + 0.045, s0.pos.z);
  sfPlane.rotation.order = 'YXZ';
  sfPlane.rotation.y = Math.atan2(s0.tangent.x, s0.tangent.z);
  sfPlane.rotation.x = -Math.PI / 2;
  sfPlane.receiveShadow = true;
  root.add(sfPlane);

  // Instanced Wooden Trackside Fence Posts, Bridge Railings, Castle Viaduct Arches & Banked Skyway Walls
  const postGeo = new THREE.BoxGeometry(0.26, 1.35, 0.26);
  const railGeo = new THREE.BoxGeometry(0.14, 0.18, 3.5);
  const postMatrices: THREE.Matrix4[] = [];
  const railMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const chevronMat = new THREE.MeshStandardMaterial({
    map: textures.chevronSignMap,
    emissive: 0xfacc15,
    emissiveMap: textures.chevronSignMap,
    emissiveIntensity: 0.38,
    roughness: 0.35,
  });

  for (let i = 0; i < n; i += 3) {
    const s = samples[i];
    const hw = s.width * 0.5;
    const isBridge = s.surface === 'wood_bridge';
    const isBanked = s.surface === 'banked_wood';
    const isTunnel = s.surface === 'stone_tunnel';
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);

    if (isTunnel) continue;

    for (const side of [-1, 1]) {
      const distOut = isBridge ? hw + 0.55 : hw + 1.55;
      const px = s.pos.x + s.right.x * side * distOut;
      const pz = s.pos.z + s.right.z * side * distOut;
      const py = s.pos.y + s.right.y * side * distOut;

      // Leave a clean open entrance for the Picnic Table Ramp & Treehouse Canopy!
      if (px < -3 && px > -13 && pz > 17 && pz < 27) continue;

      dummy.position.set(px, py + 0.65, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, isBridge || isBanked ? 1.4 : 1.0, 1);
      dummy.updateMatrix();
      postMatrices.push(dummy.matrix.clone());

      dummy.position.set(px, py + (isBridge ? 1.15 : 0.92), pz);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      railMatrices.push(dummy.matrix.clone());
    }

    // Bridge Timber Support Piers dipping into Crystal Creek
    if (isBridge && i % 9 === 0) {
      for (const side of [-1, 1]) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.52, 8.5, 8), timberDarkMat);
        pier.position.set(
          s.pos.x + s.right.x * side * (hw - 0.5),
          s.pos.y - 4.3,
          s.pos.z + s.right.z * side * (hw - 0.5)
        );
        root.add(pier);
      }
    }

    // Castle Summit Stone Viaduct Pillars
    if (s.u > 0.44 && s.u < 0.59 && i % 12 === 0) {
      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(s.width * 0.92, 9.5, 2.2),
        castleStoneMat
      );
      pillar.position.set(s.pos.x, s.pos.y - 4.9, s.pos.z);
      pillar.rotation.y = yaw;
      root.add(pillar);
    }

    // Banked Timber Skyway Outer Wall & Glowing Corner Chevrons
    if (isBanked && i % 6 === 0) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.5, 5.2), woodPlankMat);
      const px = s.pos.x + s.right.x * (hw + 0.9);
      const py = s.pos.y + s.right.y * (hw + 0.9) + 1.15;
      const pz = s.pos.z + s.right.z * (hw + 0.9);
      wall.position.set(px, py, pz);
      wall.rotation.y = yaw;
      root.add(wall);

      if (i % 12 === 0) {
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.5), chevronMat);
        sign.position.set(
          s.pos.x + s.right.x * (hw + 0.62),
          py + 0.15,
          s.pos.z + s.right.z * (hw + 0.62)
        );
        sign.rotation.y = yaw - Math.PI / 2;
        root.add(sign);
      }
    }

    // High-Curvature Corner Direction Chevron Signs
    if (!isBanked && !isBridge && Math.abs(s.curvature) > 0.022 && i % 12 === 0) {
      const outSide = s.curvature > 0 ? -1 : 1;
      const sx = s.pos.x + s.right.x * outSide * (hw + 2.2);
      const sy = s.pos.y + s.right.y * outSide * (hw + 2.2) + 1.45;
      const sz = s.pos.z + s.right.z * outSide * (hw + 2.2);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.25, 0.18), chevronMat);
      sign.position.set(sx, sy, sz);
      sign.rotation.y = yaw + (outSide === 1 ? -Math.PI * 0.42 : Math.PI * 0.42);
      root.add(sign);
    }
  }

  const postInst = new THREE.InstancedMesh(postGeo, timberDarkMat, postMatrices.length);
  postMatrices.forEach((m, idx) => postInst.setMatrixAt(idx, m));
  root.add(postInst);

  const railInst = new THREE.InstancedMesh(railGeo, timberWarmMat, railMatrices.length);
  railMatrices.forEach((m, idx) => railInst.setMatrixAt(idx, m));
  root.add(railInst);
}

// =============================================================================
// CHAMPIONSHIP START ARCH, WOODEN OVERPASS BRIDGE, GRANDSTAND & PADDOCK TENTS
// =============================================================================
function buildChampionshipGantry(
  root: THREE.Group,
  track: TrackData,
  textures: GameTextureSet,
  timberDarkMat: THREE.Material,
  goldTrimMat: THREE.Material,
  gantryLightMats: THREE.MeshStandardMaterial[],
  flagMat: THREE.Material,
  animatedFlags: Array<{ obj: THREE.Object3D; phase: number }>,
  castShadow: boolean
): void {
  const s = sampleTrackAtU(track, 0.004);
  const g = new THREE.Group();
  g.position.set(s.pos.x, s.pos.y, s.pos.z);
  const yaw = Math.atan2(s.tangent.x, s.tangent.z);
  g.rotation.y = yaw;

  const span = s.width + 3.2;
  const hw = span * 0.5;
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.42, metalness: 0.3 });

  for (const side of [-1, 1]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.4, 2.3), pillarMat);
    base.position.set(side * hw, 0.7, 0);
    base.castShadow = castShadow;
    g.add(base);

    const post = new THREE.Mesh(new THREE.BoxGeometry(1.35, 8.8, 1.45), timberDarkMat);
    post.position.set(side * hw, 4.9, 0);
    post.castShadow = castShadow;
    g.add(post);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.8, 1.6), goldTrimMat);
    trim.position.set(side * hw, 5.2, 0);
    g.add(trim);

    // Waving pennants crowning gantry pillars
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 6), goldTrimMat);
    pole.position.set(side * (hw - 0.2), 10.6, 0);
    g.add(pole);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.15), flagMat);
    flag.position.set(side * (hw - 0.2) + 1.1, 11.4, 0);
    g.add(flag);
    animatedFlags.push({ obj: flag, phase: side * 1.4 });
  }

  // Main overhead championship beam & painted banner (visible from both sides!)
  const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 1.8, 2.4, 1.3), pillarMat);
  beam.position.set(0, 8.8, 0);
  beam.castShadow = castShadow;
  g.add(beam);

  const bannerMat = new THREE.MeshStandardMaterial({
    map: textures.gantryBannerMap,
    roughness: 0.32,
  });
  const frontBanner = new THREE.Mesh(new THREE.PlaneGeometry(span * 0.88, 2.15), bannerMat);
  frontBanner.position.set(0, 8.8, -0.68);
  frontBanner.rotation.y = Math.PI;
  g.add(frontBanner);

  const rearBanner = new THREE.Mesh(new THREE.PlaneGeometry(span * 0.88, 2.15), bannerMat);
  rearBanner.position.set(0, 8.8, 0.68);
  g.add(rearBanner);

  // Golden Championship Trophy crowning center of the arch!
  const cupBase = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 0.7, 12), goldTrimMat);
  cupBase.position.set(0, 10.35, 0);
  g.add(cupBase);
  const cupBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 0.55, 1.7, 14), goldTrimMat);
  cupBowl.position.set(0, 11.45, 0);
  g.add(cupBowl);
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.13, 8, 14), goldTrimMat);
    handle.position.set(side * 1.25, 11.55, 0);
    g.add(handle);
  }

  // 4-Lamp Countdown Starting Signal Housing
  const lightBox = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.25, 1.05),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
  );
  lightBox.position.set(0, 6.85, 0);
  g.add(lightBox);

  for (let i = 0; i < 4; i++) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x222222,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.25,
    });
    gantryLightMats.push(lMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), lMat);
    bulb.position.set(-1.8 + i * 1.2, 6.85, -0.42);
    g.add(bulb);
    const bulbRear = bulb.clone();
    bulbRear.position.z = 0.42;
    g.add(bulbRear);
  }

  root.add(g);
}

function buildWoodenOverpassBridge(
  root: THREE.Group,
  track: TrackData,
  uPos: number,
  textures: GameTextureSet,
  woodPlankMat: THREE.Material,
  timberDarkMat: THREE.Material,
  lanternGlowMat: THREE.Material,
  castShadow: boolean
): void {
  const s = sampleTrackAtU(track, uPos);
  const g = new THREE.Group();
  g.position.set(s.pos.x, s.pos.y, s.pos.z);
  g.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);

  const span = s.width + 4.8;
  const hw = span * 0.5;

  // Curved Arch Timber Span
  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs - 0.5;
    const t1 = (i + 1) / segs - 0.5;
    const tm = (t0 + t1) * 0.5;
    const x = tm * span;
    const archY = 5.4 + Math.cos(tm * Math.PI) * 2.1;
    const segLen = span / segs + 0.22;
    const slope = -Math.sin(tm * Math.PI) * 0.28;

    const deck = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.55, 3.2), woodPlankMat);
    deck.position.set(x, archY, 0);
    deck.rotation.z = slope;
    deck.castShadow = castShadow;
    g.add(deck);

    for (const zSide of [-1.45, 1.45]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.28, 0.26), timberDarkMat);
      rail.position.set(x, archY + 1.05, zSide);
      rail.rotation.z = slope;
      g.add(rail);
    }
  }

  // Timber Abutment Legs & Warm Hanging Lanterns
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5.8, 3.1), timberDarkMat);
    leg.position.set(side * hw, 2.9, 0);
    leg.castShadow = castShadow;
    g.add(leg);

    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.72, 6), lanternGlowMat);
    lantern.position.set(side * (hw - 1.5), 4.65, -1.35);
    g.add(lantern);
  }

  // Iconic "TOYBOX RC RUSH" Overpass Banner
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(span * 0.62, 1.55),
    new THREE.MeshStandardMaterial({ map: textures.bridgeBannerMap, roughness: 0.35 })
  );
  banner.position.set(0, 7.65, -1.64);
  banner.rotation.y = Math.PI;
  g.add(banner);
  const bannerRear = banner.clone();
  bannerRear.position.z = 1.64;
  bannerRear.rotation.y = 0;
  g.add(bannerRear);

  root.add(g);
}

function buildGrandstandAndFans(
  root: THREE.Group,
  track: TrackData,
  textures: GameTextureSet,
  woodPlankMat: THREE.Material,
  timberDarkMat: THREE.Material,
  lanternGlowMat: THREE.Material,
  spectatorFans: Array<{ obj: THREE.Object3D; baseY: number; phase: number }>,
  castShadow: boolean
): void {
  const s = sampleTrackAtU(track, 0.025);
  const g = new THREE.Group();
  const side = -1; // Left side of Start Straight!
  const distOut = s.width * 0.5 + 5.8;
  g.position.set(
    s.pos.x + s.right.x * side * distOut,
    s.pos.y,
    s.pos.z + s.right.z * side * distOut
  );
  g.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) + Math.PI / 2;

  // Base platform + 3 tiered timber seating bleachers
  const base = new THREE.Mesh(new THREE.BoxGeometry(16.5, 2.1, 6.4), woodPlankMat);
  base.position.set(0, 1.05, 0);
  base.castShadow = castShadow;
  base.receiveShadow = true;
  g.add(base);

  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(16.2, 2.0),
    new THREE.MeshStandardMaterial({ map: textures.grandstandApronMap, roughness: 0.45 })
  );
  apron.position.set(0, 1.05, 3.24);
  g.add(apron);

  for (let row = 0; row < 3; row++) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.65, 1.55), timberDarkMat);
    bench.position.set(0, 2.3 + row * 0.9, 1.6 - row * 1.75);
    g.add(bench);
  }

  // Timber Support Columns & Striped Festival Canopy Roof
  for (const x of [-7.6, 0, 7.6]) {
    const colFront = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.4, 0.45), timberDarkMat);
    colFront.position.set(x, 4.7, 2.8);
    g.add(colFront);
    const colBack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 6.2, 0.45), timberDarkMat);
    colBack.position.set(x, 5.1, -2.8);
    g.add(colBack);
  }

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(17.8, 0.42, 7.6),
    new THREE.MeshStandardMaterial({ map: textures.festivalTentMap, roughness: 0.55 })
  );
  roof.position.set(0, 7.75, 0);
  roof.rotation.x = 0.14;
  roof.castShadow = castShadow;
  g.add(roof);

  // Warm hanging festival bulbs along the grandstand eaves
  for (let i = -3; i <= 3; i++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lanternGlowMat);
    bulb.position.set(i * 2.3, 6.95, 3.25);
    g.add(bulb);
  }

  // Cheering Miniature Battery Mascot Spectators!
  const fanColors = [0xfacc15, 0x38bdf8, 0xf43f5e, 0x84cc16, 0xf97316, 0xa855f7];
  const visorMat = new THREE.MeshStandardMaterial({
    map: textures.batteryFaceMap,
    emissive: 0x22d3ee,
    emissiveMap: textures.batteryFaceMap,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      const fan = new THREE.Group();
      const col = fanColors[(i + row * 3) % fanColors.length];
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.44, 1.05, 10),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
      );
      body.position.y = 0.55;
      fan.add(body);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.42), visorMat);
      face.position.set(0, 0.64, 0.44);
      fan.add(face);
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.2, 0.18, 8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.25 })
      );
      cap.position.y = 1.15;
      fan.add(cap);

      const baseY = 2.62 + row * 0.9;
      fan.position.set(-5.8 + i * 2.3, baseY, 1.55 - row * 1.75);
      g.add(fan);
      spectatorFans.push({ obj: fan, baseY, phase: i * 0.9 + row * 2.1 });
    }
  }

  root.add(g);
}

function buildFestivalPaddockAndProps(
  root: THREE.Group,
  track: TrackData,
  textures: GameTextureSet,
  woodPlankMat: THREE.Material,
  timberDarkMat: THREE.Material,
  animatedSpinners: Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }>,
  castShadow: boolean
): void {
  const tentCanopyMat = new THREE.MeshStandardMaterial({
    map: textures.festivalTentMap,
    roughness: 0.55,
  });

  // Striped Festival Paddock Tents & Pit Garages near Start Straight & Final Turn
  const tentSpots = [
    { x: 16.5, z: 42, scale: 1.05 },
    { x: 18.5, z: 24, scale: 0.92 },
    { x: -19, z: 54, scale: 0.95 },
    { x: 16, z: -26, scale: 1.0 },
  ];
  for (const sp of tentSpots) {
    const ty = terrainHeightAt(track, sp.x, sp.z);
    const tent = new THREE.Group();
    tent.position.set(sp.x, ty, sp.z);
    tent.scale.setScalar(sp.scale);

    for (const [px, pz] of [
      [-2.3, -2.3],
      [2.3, -2.3],
      [-2.3, 2.3],
      [2.3, 2.3],
    ]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.1, 6), timberDarkMat);
      pole.position.set(px, 1.55, pz);
      tent.add(pole);
    }

    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.85, 2.3, 4), tentCanopyMat);
    roof.position.y = 4.2;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = castShadow;
    tent.add(roof);

    const table = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 1.3), woodPlankMat);
    table.position.set(0, 0.45, 0);
    tent.add(table);
    root.add(tent);
  }

  // Trackside Tire Stacks & Colorful Pinwheel Toy Props (Subtle Miniature RC Scale Storytelling!)
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const yellowTireMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.65 });
  const tireUs = [0.06, 0.14, 0.28, 0.49, 0.66, 0.87, 0.95];
  for (let i = 0; i < tireUs.length; i++) {
    const s = sampleTrackAtU(track, tireUs[i]);
    const side = i % 2 === 0 ? 1 : -1;
    const dist = s.width * 0.5 + 2.4;
    const tx = s.pos.x + s.right.x * side * dist;
    const tz = s.pos.z + s.right.z * side * dist;
    const ty = terrainHeightAt(track, tx, tz);

    for (let stack = 0; stack < 3; stack++) {
      const tire = new THREE.Mesh(
        new THREE.TorusGeometry(0.65, 0.26, 8, 16),
        stack === 1 && i % 3 === 0 ? yellowTireMat : tireMat
      );
      tire.rotation.x = Math.PI / 2;
      tire.position.set(tx, ty + 0.26 + stack * 0.48, tz);
      root.add(tire);
    }
  }

  // Spinning Giant Garden Pinwheel near Final Turn
  const px = 15.5;
  const pz = 60;
  const py = terrainHeightAt(track, px, pz);
  const pinGroup = new THREE.Group();
  pinGroup.position.set(px, py, pz);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 4.6, 8), timberDarkMat);
  stick.position.y = 2.3;
  pinGroup.add(stick);
  const wheel = new THREE.Group();
  wheel.position.set(0, 4.3, 0.22);
  const bladeCols = [0xef4444, 0xfacc15, 0x3b82f6, 0x22c55e, 0xa855f7, 0xf97316];
  for (let b = 0; b < 6; b++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 1.85, 0.08),
      new THREE.MeshStandardMaterial({ color: bladeCols[b], roughness: 0.35 })
    );
    const a = (b / 6) * Math.PI * 2;
    blade.position.set(Math.cos(a) * 0.88, Math.sin(a) * 0.88, 0);
    blade.rotation.z = a - 0.5;
    wheel.add(blade);
  }
  pinGroup.add(wheel);
  animatedSpinners.push({ obj: wheel, axis: 'z', speed: 2.2 });
  root.add(pinGroup);
}

// =============================================================================
// GRAND TREEHOUSE (COLOSSAL GNARLED ANCIENT OAK + CABIN + TIRE SWING)
// =============================================================================
function buildGrandTreehouse(
  root: THREE.Group,
  track: TrackData,
  barkMat: THREE.Material,
  oakLeafMat: THREE.Material,
  leafCardGeo: THREE.BufferGeometry,
  woodPlankMat: THREE.Material,
  timberDarkMat: THREE.Material,
  roofTileMat: THREE.Material,
  lanternGlowMat: THREE.Material,
  castShadow: boolean
): THREE.Group {
  const gx = -24;
  const gz = 24;
  const gy = terrainHeightAt(track, gx, gz);
  const g = new THREE.Group();
  g.position.set(gx, gy - 0.5, gz);

  // Colossal Curved Gnarled Ancient Oak Trunk (TubeGeometry + Taper)
  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.6, 5.5, 0.4),
    new THREE.Vector3(0.5, 11.5, -0.5),
    new THREE.Vector3(0.2, 16.5, 0),
  ]);
  const trunkGeo = new THREE.TubeGeometry(mainCurve, 14, 2.6, 10, false);
  const pAttr = trunkGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pAttr.count; i++) {
    const y = pAttr.getY(i);
    const t = Math.max(0, Math.min(1, y / 16.5));
    const c = mainCurve.getPoint(t);
    const flare = t < 0.25 ? 1.55 - t * 2.2 : 1.0 - (t - 0.25) * 0.42;
    pAttr.setX(i, c.x + (pAttr.getX(i) - c.x) * flare);
    pAttr.setZ(i, c.z + (pAttr.getZ(i) - c.z) * flare);
  }
  trunkGeo.computeVertexNormals();
  const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
  trunkMesh.castShadow = castShadow;
  trunkMesh.receiveShadow = true;
  g.add(trunkMesh);

  // Exposed Ancient Buttress Roots gripping the hillside
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + 0.3;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(a) * 1.4, 3.2, Math.sin(a) * 1.4),
      new THREE.Vector3(Math.cos(a) * 4.2, 1.1, Math.sin(a) * 4.2),
      new THREE.Vector3(Math.cos(a) * 6.8, -0.8, Math.sin(a) * 6.8),
    ]);
    const rMesh = new THREE.Mesh(new THREE.TubeGeometry(rootCurve, 6, 0.82, 6, false), barkMat);
    g.add(rMesh);
  }

  // Sweeping Ancient Limbs & Massive Sunlit Leaf Canopy (Alpha-Cutout Botanical Cards!)
  const limbAngles = [0.2, 1.35, 2.5, 3.7, 4.9, 5.75];
  for (let i = 0; i < limbAngles.length; i++) {
    const a = limbAngles[i];
    const startY = 10.5 + (i % 3) * 2.2;
    const reach = 7.8 + (i % 2) * 3.2;
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, startY, 0),
      new THREE.Vector3(Math.cos(a) * reach * 0.55, startY + 2.8, Math.sin(a) * reach * 0.55),
      new THREE.Vector3(Math.cos(a) * reach, startY + 4.4, Math.sin(a) * reach),
    ]);
    const limb = new THREE.Mesh(new THREE.TubeGeometry(bCurve, 7, 0.72, 6, false), barkMat);
    limb.castShadow = castShadow;
    g.add(limb);

    const tip = bCurve.getPoint(1);
    const leafCluster = new THREE.Mesh(leafCardGeo, oakLeafMat);
    leafCluster.position.copy(tip).add(new THREE.Vector3(0, 0.4, 0));
    leafCluster.scale.set(10.5, 8.6, 10.5);
    leafCluster.rotation.y = a;
    leafCluster.castShadow = castShadow;
    g.add(leafCluster);
  }
  const topCrown = new THREE.Mesh(leafCardGeo, oakLeafMat);
  topCrown.position.set(0, 18.8, 0);
  topCrown.scale.set(13.5, 9.8, 13.5);
  g.add(topCrown);

  // Handcrafted Wraparound Wooden Treehouse Cabin
  const deck = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.5, 7.6), woodPlankMat);
  deck.position.set(2.4, 9.6, 1.2);
  deck.castShadow = castShadow;
  g.add(deck);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(5.8, 4.2, 5.2), woodPlankMat);
  cabin.position.set(2.4, 11.9, 1.0);
  cabin.castShadow = castShadow;
  g.add(cabin);

  // Pitched Crimson Shingle Roof (Artist-Painted roofTilesMap!)
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.1, 3.2, 4), roofTileMat);
  roof.position.set(2.4, 15.5, 1.0);
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = castShadow;
  g.add(roof);

  // Warm Glowing Cabin Windows & Festoon Fairy Lights
  const winFront = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.3), lanternGlowMat);
  winFront.position.set(5.34, 12.1, 1.0);
  winFront.rotation.y = Math.PI / 2;
  g.add(winFront);

  const winSide = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.3), lanternGlowMat);
  winSide.position.set(2.4, 12.1, 3.64);
  g.add(winSide);

  for (let i = 0; i < 8; i++) {
    const ang = -0.6 + (i / 7) * 2.2;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), lanternGlowMat);
    bulb.position.set(2.4 + Math.cos(ang) * 4.5, 9.2 - Math.sin((i / 7) * Math.PI) * 0.8, 1.2 + Math.sin(ang) * 4.2);
    g.add(bulb);
  }

  // Rope Ladder descending from deck
  for (let r = 0; r < 8; r++) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 1.3), timberDarkMat);
    rung.position.set(6.4, 1.6 + r * 1.05, 1.2);
    g.add(rung);
  }

  // Gently Swinging Tire Swing hanging from eastern oak branch
  const swingPivot = new THREE.Group();
  swingPivot.position.set(7.6, 13.4, 2.2);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 7.2, 5), timberDarkMat);
  rope.position.y = -3.6;
  swingPivot.add(rope);
  const tire = new THREE.Mesh(
    new THREE.TorusGeometry(0.88, 0.3, 10, 18),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
  );
  tire.position.y = -7.6;
  swingPivot.add(tire);
  g.add(swingPivot);

  root.add(g);
  return swingPivot;
}

// =============================================================================
// CRYSTAL CREEK, CASCADING WATERFALL, WOODEN WATERMILL & RUBBER DUCK
// =============================================================================
function buildCrystalCreekAndWatermill(
  root: THREE.Group,
  track: TrackData,
  waterMat: THREE.ShaderMaterial,
  waterfallMat: THREE.ShaderMaterial,
  woodPlankMat: THREE.Material,
  timberDarkMat: THREE.Material,
  roofTileMat: THREE.Material,
  cliffRockMat: THREE.Material,
  castShadow: boolean
): THREE.Group {
  // Curved Reflective Crystal Creek Ribbon
  const creekSegs = 64;
  const zStart = -88;
  const zEnd = 42;
  const waterPos: number[] = [];
  const waterUv: number[] = [];
  const waterIdx: number[] = [];

  for (let i = 0; i <= creekSegs; i++) {
    const t = i / creekSegs;
    const z = zStart + t * (zEnd - zStart);
    const cx = creekCenterX(z);
    const halfW = 7.4 + Math.sin(t * Math.PI * 3) * 1.5;
    const y = -0.58;
    waterPos.push(cx - halfW, y, z, cx + halfW, y, z);
    waterUv.push(0, t * 8, 1, t * 8);
    if (i < creekSegs) {
      const b = i * 2;
      waterIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const waterGeo = new THREE.BufferGeometry();
  waterGeo.setAttribute('position', new THREE.Float32BufferAttribute(waterPos, 3));
  waterGeo.setAttribute('uv', new THREE.Float32BufferAttribute(waterUv, 2));
  waterGeo.setIndex(waterIdx);
  waterGeo.computeVertexNormals();
  const creekMesh = new THREE.Mesh(waterGeo, waterMat);
  root.add(creekMesh);

  // Sculpted Mossy Boulders & Lily Pads lining Crystal Creek
  const rnd = makeSeededRng(771);
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x2ea836, roughness: 0.55 });
  for (let i = 0; i < 28; i++) {
    const z = zStart + 8 + rnd() * (zEnd - zStart - 16);
    const cx = creekCenterX(z);
    const side = i % 2 === 0 ? 1 : -1;
    const rx = cx + side * (6.8 + rnd() * 3.8);
    const ry = terrainHeightAt(track, rx, z);
    const boulder = new THREE.Mesh(rockGeo, cliffRockMat);
    boulder.position.set(rx, ry + 0.25, z);
    boulder.scale.set(1.2 + rnd() * 1.8, 0.8 + rnd() * 1.0, 1.1 + rnd() * 1.7);
    boulder.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    boulder.receiveShadow = true;
    root.add(boulder);

    if (i % 2 === 0) {
      const lily = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 12), lilyMat);
      lily.position.set(cx + (rnd() - 0.5) * 6.5, -0.5, z);
      root.add(lily);
    }
  }

  // Cheerful Bright-Yellow Rubber Duck floating near the Wooden Bridge!
  const duck = new THREE.Group();
  const duckZ = -34;
  const duckX = creekCenterX(duckZ) + 1.2;
  duck.position.set(duckX, -0.1, duckZ);
  duck.rotation.y = 0.65;
  const duckMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
  const dBody = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 12), duckMat);
  dBody.scale.set(1, 0.78, 1.25);
  duck.add(dBody);
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 10), duckMat);
  dHead.position.set(0, 0.95, 0.75);
  duck.add(dHead);
  const dBeak = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.65, 8), beakMat);
  dBeak.rotation.x = Math.PI / 2;
  dBeak.position.set(0, 0.9, 1.48);
  duck.add(dBeak);
  root.add(duck);

  // Cascading 3D Waterfall plunging down Castle Cliff into Crystal Creek!
  const wfX = 6;
  const wfZ = -86;
  const wf = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 14.5), waterfallMat);
  wf.position.set(wfX, 6.2, wfZ);
  wf.rotation.x = -0.18;
  wf.rotation.y = -0.15;
  root.add(wf);

  // Rocky cliff boulders flanking the waterfall
  for (const side of [-5.2, 5.2]) {
    const cliff = new THREE.Mesh(rockGeo, cliffRockMat);
    cliff.position.set(wfX + side, 5.0, wfZ - 1.5);
    cliff.scale.set(4.5, 7.2, 4.2);
    root.add(cliff);
  }

  // Charming Wooden Watermill perched beside Crystal Creek
  const millX = creekCenterX(-20) + 9.2;
  const millZ = -20;
  const millY = terrainHeightAt(track, millX, millZ);
  const millGroup = new THREE.Group();
  millGroup.position.set(millX, millY, millZ);
  millGroup.rotation.y = -0.35;

  const millHouse = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.6, 5.2), woodPlankMat);
  millHouse.position.y = 2.3;
  millHouse.castShadow = castShadow;
  millGroup.add(millHouse);

  const millRoof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 3.0, 4), roofTileMat);
  millRoof.position.y = 6.1;
  millRoof.rotation.y = Math.PI / 4;
  millRoof.castShadow = castShadow;
  millGroup.add(millRoof);

  // Spinning Timber Paddle Wheel dipping into Crystal Creek
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(-3.15, 2.0, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.18, 8, 18), timberDarkMat);
  rim.rotation.y = Math.PI / 2;
  wheelPivot.add(rim);
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.72), woodPlankMat);
    paddle.position.set(0, Math.cos(a) * 2.2, Math.sin(a) * 2.2);
    paddle.rotation.x = -a;
    wheelPivot.add(paddle);
  }
  millGroup.add(wheelPivot);
  root.add(millGroup);
  return wheelPivot;
}

// =============================================================================
// CASTLE SUMMIT (CARVED STONE KEEP + 5 TILED TURRETS + GOLDEN FINIALS)
// =============================================================================
function buildCastleSummit(
  root: THREE.Group,
  track: TrackData,
  castleStoneMat: THREE.Material,
  roofTileMat: THREE.Material,
  goldTrimMat: THREE.Material,
  lanternGlowMat: THREE.Material,
  flagMat: THREE.Material,
  animatedFlags: Array<{ obj: THREE.Object3D; phase: number }>,
  castShadow: boolean
): void {
  const cx = 14;
  const cz = -104;
  const cy = terrainHeightAt(track, cx, cz);
  const g = new THREE.Group();
  g.position.set(cx, cy - 1.5, cz);

  // Curtain Wall & Central Grand Keep
  const wall = new THREE.Mesh(new THREE.BoxGeometry(26, 9.5, 16), castleStoneMat);
  wall.position.y = 4.75;
  wall.castShadow = castShadow;
  wall.receiveShadow = true;
  g.add(wall);

  const keep = new THREE.Mesh(new THREE.BoxGeometry(13, 15.5, 11.5), castleStoneMat);
  keep.position.set(0, 10.5, -1.5);
  keep.castShadow = castShadow;
  g.add(keep);

  // Golden Lightning Heraldic Crest Shield facing the Valley!
  const shield = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 4.2, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
  );
  shield.position.set(0, 12.2, 4.35);
  g.add(shield);
  const bolt = new THREE.Mesh(new THREE.OctahedronGeometry(1.15, 0), goldTrimMat);
  bolt.scale.set(0.65, 1.35, 0.3);
  bolt.position.set(0, 12.2, 4.68);
  g.add(bolt);

  // 5 Fairytale Stone Turrets with Crimson Scalloped Conical Roofs & Waving Flags
  const turrets = [
    { x: 0, z: -1.5, r: 3.4, h: 21.5, spireH: 7.4 },
    { x: -12.5, z: 7.5, r: 2.6, h: 13.5, spireH: 5.2 },
    { x: 12.5, z: 7.5, r: 2.6, h: 13.5, spireH: 5.2 },
    { x: -12.5, z: -7.5, r: 2.4, h: 14.5, spireH: 5.2 },
    { x: 12.5, z: -7.5, r: 2.4, h: 14.5, spireH: 5.2 },
  ];

  turrets.forEach((t, idx) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r * 1.08, t.h, 14), castleStoneMat);
    tower.position.set(t.x, t.h * 0.5, t.z);
    tower.castShadow = castShadow;
    g.add(tower);

    const roof = new THREE.Mesh(new THREE.ConeGeometry(t.r * 1.24, t.spireH, 14), roofTileMat);
    roof.position.set(t.x, t.h + t.spireH * 0.5 - 0.2, t.z);
    roof.castShadow = castShadow;
    g.add(roof);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6), goldTrimMat);
    pole.position.set(t.x, t.h + t.spireH + 1.2, t.z);
    g.add(pole);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), flagMat);
    flag.position.set(t.x + 1.3, t.h + t.spireH + 2.1, t.z);
    g.add(flag);
    animatedFlags.push({ obj: flag, phase: idx * 1.1 });

    // Warm stained-glass turret window
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.85, 0.3), lanternGlowMat);
    win.position.set(t.x, t.h * 0.72, t.z + t.r * 0.95);
    g.add(win);
  });

  root.add(g);
}

// =============================================================================
// WINDMILL MEADOWS + FARMHOUSE + STONE ROCK TUNNEL
// =============================================================================
function buildWindmillAndFarmhouse(
  root: THREE.Group,
  track: TrackData,
  castleStoneMat: THREE.Material,
  roofTileMat: THREE.Material,
  woodPlankMat: THREE.Material,
  timberDarkMat: THREE.Material,
  lanternGlowMat: THREE.Material,
  castShadow: boolean
): THREE.Group {
  const wx = 104;
  const wz = -56;
  const wy = terrainHeightAt(track, wx, wz);
  const g = new THREE.Group();
  g.position.set(wx, wy - 0.8, wz);
  g.rotation.y = -0.82;

  const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 4.4, 15.5, 12), castleStoneMat);
  tower.position.y = 7.75;
  tower.castShadow = castShadow;
  g.add(tower);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.8, 12), roofTileMat);
  cap.position.y = 17.2;
  g.add(cap);

  const hub = new THREE.Group();
  hub.position.set(0, 14.0, 2.95);
  const hubBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.9, 10), timberDarkMat);
  hubBoss.rotation.x = Math.PI / 2;
  hub.add(hubBoss);

  const sailMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
  for (let b = 0; b < 4; b++) {
    const a = (b / 4) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.rotation.z = a;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 9.6, 0.22), timberDarkMat);
    spar.position.y = 4.8;
    arm.add(spar);
    const sail = new THREE.Mesh(new THREE.BoxGeometry(1.75, 7.6, 0.08), sailMat);
    sail.position.set(0.95, 5.4, 0.05);
    arm.add(sail);
    hub.add(arm);
  }
  g.add(hub);
  root.add(g);

  // Cozy Red-Roofed Countryside Farmhouse beside Windmill
  const fx = 116;
  const fz = -38;
  const fy = terrainHeightAt(track, fx, fz);
  const farm = new THREE.Group();
  farm.position.set(fx, fy - 0.3, fz);
  farm.rotation.y = -1.1;
  const houseBody = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.6, 5.4), woodPlankMat);
  houseBody.position.y = 2.3;
  farm.add(houseBody);
  const houseRoof = new THREE.Mesh(new THREE.ConeGeometry(5.8, 3.2, 4), roofTileMat);
  houseRoof.position.y = 6.2;
  houseRoof.rotation.y = Math.PI / 4;
  farm.add(houseRoof);
  const houseWin = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.3), lanternGlowMat);
  houseWin.position.set(0, 2.4, 2.74);
  farm.add(houseWin);
  root.add(farm);

  return hub;
}

function buildStoneRockTunnel(
  root: THREE.Group,
  track: TrackData,
  cliffRockMat: THREE.Material,
  castleStoneMat: THREE.Material,
  lanternGlowMat: THREE.Material,
  chevronMap: THREE.Texture,
  castShadow: boolean
): void {
  const [uStart, uEnd] = track.tunnelRange;
  const steps = 14;
  const chevronMat = new THREE.MeshStandardMaterial({
    map: chevronMap,
    emissive: 0xfacc15,
    emissiveMap: chevronMap,
    emissiveIntensity: 0.9,
    roughness: 0.35,
  });

  for (let i = 0; i <= steps; i++) {
    const u = uStart + (i / steps) * (uEnd - uStart);
    const s = sampleTrackAtU(track, u);
    const hw = s.width * 0.5 + 1.25;

    const archGroup = new THREE.Group();
    archGroup.position.set(s.pos.x, s.pos.y, s.pos.z);
    archGroup.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);

    // Stone vaulted tunnel arch ring
    const archGeo = new THREE.TorusGeometry(hw, 1.55, 8, 16, Math.PI);
    const arch = new THREE.Mesh(archGeo, i === 0 || i === steps ? castleStoneMat : cliffRockMat);
    arch.scale.set(1, 0.88, 1.75);
    arch.castShadow = castShadow;
    arch.receiveShadow = true;
    archGroup.add(arch);

    // Timber portal frame beams at tunnel entrance & exit (like Toybox concept art!)
    if (i === 0 || i === steps) {
      const timberPortalMat = new THREE.MeshStandardMaterial({
        color: 0x6b4226,
        roughness: 0.72,
      });
      for (const side of [-hw + 0.9, hw - 0.9]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.9, hw * 0.72, 0.9), timberPortalMat);
        post.position.set(side, hw * 0.36, 0);
        archGroup.add(post);
      }
      const header = new THREE.Mesh(
        new THREE.BoxGeometry((hw - 0.5) * 2, 0.85, 0.95),
        timberPortalMat
      );
      header.position.set(0, hw * 0.72, 0);
      archGroup.add(header);
    }

    // Warm golden Edison hanging string fairy lights & inner guide chevrons
    if (i % 2 === 0) {
      const bulbCount = 5;
      for (let b = 0; b < bulbCount; b++) {
        const t = b / (bulbCount - 1);
        const bx = (t - 0.5) * (hw * 1.45);
        const sag = Math.sin(t * Math.PI) * 1.25;
        const by = hw * 0.74 - sag;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lanternGlowMat);
        bulb.position.set(bx, by, 0);
        archGroup.add(bulb);
      }
    }

    if (i > 0 && i < steps && i % 3 === 0) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.95), chevronMat);
      sign.position.set(-hw + 1.65, 2.2, 0);
      sign.rotation.y = Math.PI / 2;
      archGroup.add(sign);
    }

    root.add(archGroup);
  }
}

// =============================================================================
// THE LIVING CIRCUIT: MINIATURE STEAM TRAIN EXPRESS & GARDEN SPRINKLERS
// =============================================================================
function buildMiniatureSteamTrain(
  root: THREE.Group,
  track: TrackData,
  timberDarkMat: THREE.Material,
  goldTrimMat: THREE.Material,
  castShadow: boolean
): {
  update: (timeSec: number) => void;
  getActiveRoadHazard: (timeSec: number) => { x: number; z: number; radius: number } | undefined;
  isWarningActive: (timeSec: number) => boolean;
} {
  const s = sampleTrackAtU(track, track.trainCrossingU);
  const crossCenter = new THREE.Vector3(s.pos.x, s.pos.y, s.pos.z);
  const crossDir = new THREE.Vector3(s.right.x, 0, s.right.z).normalize();
  const roadDir = new THREE.Vector3(s.tangent.x, 0, s.tangent.z).normalize();

  // Wooden railway ties & brass rails crossing perpendicular to the road!
  const railSpan = 74;
  const railGroup = new THREE.Group();
  railGroup.position.copy(crossCenter);
  railGroup.rotation.y = Math.atan2(crossDir.x, crossDir.z);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.28 });
  for (const xOff of [-0.75, 0.75]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, railSpan), railMat);
    rail.position.set(xOff, 0.08, 0);
    railGroup.add(rail);
  }
  for (let z = -railSpan * 0.5; z <= railSpan * 0.5; z += 1.45) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.36), timberDarkMat);
    tie.position.set(0, 0.03, z);
    railGroup.add(tie);
  }
  root.add(railGroup);

  // Flashing Red Crossing Warning Lamps on both sides of the track
  const warnLightMat = new THREE.MeshStandardMaterial({
    color: 0x450a0a,
    emissive: 0xef4444,
    emissiveIntensity: 0,
    roughness: 0.2,
  });
  for (const side of [-1, 1]) {
    const post = new THREE.Group();
    post.position
      .copy(crossCenter)
      .addScaledVector(crossDir, side * (s.width * 0.5 + 1.8))
      .addScaledVector(roadDir, -2.2);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 8), timberDarkMat);
    pole.position.y = 1.8;
    post.add(pole);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), warnLightMat);
    lamp.position.y = 3.55;
    post.add(lamp);
    root.add(post);
  }

  // Handcrafted Miniature Crimson & Brass Steam Locomotive + 2 Timber Freight Cars!
  const trainGroup = new THREE.Group();
  const locoRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.2 });
  const locoBlackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.4 });

  // Locomotive boiler, cab, brass funnel & cowcatcher
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 3.6, 12), locoBlackMat);
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 1.35, 1.2);
  boiler.castShadow = castShadow;
  trainGroup.add(boiler);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.35, 1.9), locoRedMat);
  cab.position.set(0, 1.65, -1.2);
  cab.castShadow = castShadow;
  trainGroup.add(cab);

  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.26, 1.25, 10), goldTrimMat);
  funnel.position.set(0, 2.55, 2.2);
  trainGroup.add(funnel);

  const steamPuff = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 })
  );
  steamPuff.position.set(0, 3.5, 2.1);
  trainGroup.add(steamPuff);

  // 2 trailing timber carriages
  const carColors = [0x0284c7, 0x16a34a];
  for (let c = 0; c < 2; c++) {
    const car = new THREE.Mesh(
      new THREE.BoxGeometry(1.95, 1.7, 3.3),
      new THREE.MeshStandardMaterial({ color: carColors[c], roughness: 0.42 })
    );
    car.position.set(0, 1.25, -4.4 - c * 3.9);
    car.castShadow = castShadow;
    trainGroup.add(car);
  }

  trainGroup.rotation.y = Math.atan2(crossDir.x, crossDir.z);
  root.add(trainGroup);

  const CYCLE = 18.0; // Train crosses once every 18 seconds smoothly!
  const getTravelOffset = (timeSec: number): number => {
    const phase = (timeSec % CYCLE) / CYCLE;
    return -35 + phase * 74;
  };

  return {
    update: (timeSec: number) => {
      const dist = getTravelOffset(timeSec);
      const pos = crossCenter.clone().addScaledVector(crossDir, dist);
      trainGroup.position.set(pos.x, crossCenter.y, pos.z);
      // Puff of white steam pulsing above the brass funnel
      const puffCycle = (timeSec * 3.2) % 1;
      steamPuff.position.y = 3.2 + puffCycle * 2.2;
      steamPuff.scale.setScalar(0.5 + puffCycle * 1.1);

      // Flash red crossing signal when train is approaching or on the road
      const warn = dist > -22 && dist < 16;
      warnLightMat.emissiveIntensity = warn ? (Math.sin(timeSec * 14) > 0 ? 2.4 : 0.2) : 0;
    },
    getActiveRoadHazard: (timeSec: number) => {
      const dist = getTravelOffset(timeSec);
      // Train spans roughly dist-8 to dist+3 along crossDir; road halfWidth is ~7m
      if (dist > -11 && dist < 13) {
        const pos = crossCenter.clone().addScaledVector(crossDir, dist - 2.0);
        return { x: pos.x, z: pos.z, radius: 2.8 };
      }
      return undefined;
    },
    isWarningActive: (timeSec: number) => {
      const dist = getTravelOffset(timeSec);
      return dist > -22 && dist < 14;
    },
  };
}

function buildGardenSprinklers(
  root: THREE.Group,
  track: TrackData,
  goldTrimMat: THREE.Material
): { update: (timeSec: number, dt: number) => void } {
  const [uA, uB] = track.sprinklerRange;
  const heads: THREE.Group[] = [];
  const sprayMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });

  for (let i = 0; i < 3; i++) {
    const u = uA + ((i + 0.5) / 3) * (uB - uA);
    const s = sampleTrackAtU(track, u);
    const side = i % 2 === 0 ? -1 : 1;
    const dist = s.width * 0.5 + 1.85;
    const base = new THREE.Group();
    base.position.set(
      s.pos.x + s.right.x * side * dist,
      s.pos.y + s.right.y * side * dist,
      s.pos.z + s.right.z * side * dist
    );

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.85, 8), goldTrimMat);
    stem.position.y = 0.42;
    base.add(stem);

    const head = new THREE.Group();
    head.position.y = 0.88;
    const nozzleBar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.14), goldTrimMat);
    head.add(nozzleBar);

    // Shimmering translucent water jet cones arching over the wet track
    for (const dir of [-1, 1]) {
      const jet = new THREE.Mesh(new THREE.ConeGeometry(1.1, 6.2, 8, 1, true), sprayMat);
      jet.position.set(dir * 3.1, 0.9, 0);
      jet.rotation.z = dir * -1.25;
      head.add(jet);
    }

    base.add(head);
    heads.push(head);
    root.add(base);
  }

  return {
    update: (_timeSec: number, dt: number) => {
      for (let i = 0; i < heads.length; i++) {
        heads[i].rotation.y += (2.8 + i * 0.4) * dt;
      }
    },
  };
}

// =============================================================================
// ORGANIC BRANCHING FOREST & LUSH INSTANCED WILDFLOWER/GRASS MEADOWS
// =============================================================================
function populateOrganicForestAndMeadows(
  root: THREE.Group,
  track: TrackData,
  barkMat: THREE.Material,
  oakLeafMat: THREE.Material,
  mapleLeafMat: THREE.Material,
  cypressLeafMat: THREE.Material,
  leafCardGeo: THREE.BufferGeometry,
  textures: GameTextureSet,
  windTimeUniform: { value: number },
  quality: GraphicsQuality,
  castShadow: boolean
): void {
  const rnd = makeSeededRng(2026);
  const treeCount = quality === 'low' ? 32 : quality === 'high' ? 68 : 48;
  const leafMats = [oakLeafMat, mapleLeafMat, cypressLeafMat];

  let placedTrees = 0;
  for (let tries = 0; tries < treeCount * 6 && placedTrees < treeCount; tries++) {
    const ang = rnd() * Math.PI * 2;
    const dist = 26 + rnd() * 116;
    const x = 16 + Math.cos(ang) * dist;
    const z = -6 + Math.sin(ang) * dist;

    // Keep clear of road, Crystal Creek, Grand Treehouse, Castle Summit & Windmill
    const proj = projectPointToTrack(track, x, z);
    if (Math.abs(proj.lateralOffset) < proj.halfWidth + 7.5) continue;
    if (z > -88 && z < 44 && Math.abs(x - creekCenterX(z)) < 11.5) continue;
    if (Math.hypot(x + 24, z - 24) < 16) continue;
    if (Math.hypot(x - 14, z + 104) < 22) continue;
    if (Math.hypot(x - 104, z + 56) < 15) continue;

    const y = terrainHeightAt(track, x, z);
    const scale = 0.85 + rnd() * 0.72;
    const tree = buildOrganicTree(
      barkMat,
      leafMats[placedTrees % leafMats.length],
      leafCardGeo,
      scale,
      placedTrees * 97 + 13,
      castShadow && placedTrees < 26
    );
    tree.position.set(x, y - 0.15, z);
    tree.rotation.y = rnd() * Math.PI * 2;
    root.add(tree);
    placedTrees++;
  }

  // Dense GPU-Instanced Botanical Wildflowers, Sunflowers, Ferns & Grass Tufts!
  const floraMult = quality === 'low' ? 0.45 : quality === 'high' ? 1.15 : 0.82;
  const grassMat = createFoliageCardMaterial(textures.grassTuftCard, 0.16, windTimeUniform);
  const sunflowerMat = createFoliageCardMaterial(textures.sunflowerCard, 0.12, windTimeUniform);
  const purpleMat = createFoliageCardMaterial(textures.wildflowerPurpleCard, 0.14, windTimeUniform);
  const pinkMat = createFoliageCardMaterial(textures.wildflowerPinkCard, 0.14, windTimeUniform);
  const fernMat = createFoliageCardMaterial(textures.fernCard, 0.12, windTimeUniform);

  const cardGeo = createCrossedCardGeometry(1.75, 1.55, 0);

  const scatterInstancedFlora = (
    mat: THREE.Material,
    count: number,
    minScale: number,
    maxScale: number,
    hugRoadEdges: boolean
  ) => {
    const matrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count * 3 && matrices.length < count; i++) {
      let x = 0;
      let z = 0;

      if (hugRoadEdges && i % 2 === 0) {
        const s = sampleTrackAtU(track, rnd());
        if (s.surface === 'wood_bridge' || s.surface === 'stone_tunnel') continue;
        const side = rnd() > 0.5 ? 1 : -1;
        const out = s.width * 0.5 + 1.85 + rnd() * 9.5;
        x = s.pos.x + s.right.x * side * out;
        z = s.pos.z + s.right.z * side * out;
      } else {
        const a = rnd() * Math.PI * 2;
        const r = 14 + rnd() * 110;
        x = 16 + Math.cos(a) * r;
        z = -6 + Math.sin(a) * r;
      }

      const proj = projectPointToTrack(track, x, z);
      if (Math.abs(proj.lateralOffset) < proj.halfWidth + 1.65) continue;
      if (z > -88 && z < 44 && Math.abs(x - creekCenterX(z)) < 8.5) continue;

      const y = terrainHeightAt(track, x, z);
      const sc = minScale + rnd() * (maxScale - minScale);
      dummy.position.set(x, y - 0.08, z);
      dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
      dummy.scale.set(sc, sc * (0.85 + rnd() * 0.35), sc);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());
    }

    if (matrices.length === 0) return;
    const inst = new THREE.InstancedMesh(cardGeo, mat, matrices.length);
    matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.receiveShadow = true;
    root.add(inst);
  };

  scatterInstancedFlora(grassMat, Math.round(340 * floraMult), 0.72, 1.35, true);
  scatterInstancedFlora(purpleMat, Math.round(170 * floraMult), 0.78, 1.4, true);
  scatterInstancedFlora(pinkMat, Math.round(145 * floraMult), 0.75, 1.32, true);
  scatterInstancedFlora(sunflowerMat, Math.round(125 * floraMult), 1.0, 1.75, true);
  scatterInstancedFlora(fernMat, Math.round(110 * floraMult), 0.85, 1.45, false);
}
