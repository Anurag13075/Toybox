import * as THREE from 'three';
import { GameTextureSet } from './textures';
import {
  AntennaTopper,
  BoostTrailStyle,
  DecalStyle,
  LIVERY_PRESETS,
  RimFinish,
  SpoilerStyle,
  SpringStyle,
  TireStyle,
  VehicleCustomization,
  VehicleId,
} from './types';

export interface RcVehicleRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  wheelMeshes: THREE.Object3D[];
  frontSteerPivots: THREE.Group[];
  antennaPivot: THREE.Group;
  driverHead: THREE.Group;
  boostFlameGroup: THREE.Group;
  contactShadow: THREE.Mesh;
  paintMaterials: THREE.MeshPhysicalMaterial[];
  accentMaterials: THREE.MeshStandardMaterial[];
  rimMaterials: THREE.MeshStandardMaterial[];
  springMaterials: THREE.MeshStandardMaterial[];
  tireRingMaterials: THREE.MeshStandardMaterial[];
  spoilerMainMat: THREE.MeshStandardMaterial;
  spoilerAccentMat: THREE.MeshStandardMaterial;
  boostHaloMat: THREE.MeshBasicMaterial;
  boostOuterMat: THREE.MeshBasicMaterial;
  brakeLightMat: THREE.MeshStandardMaterial;
  antennaTipMat: THREE.MeshStandardMaterial;
  topperSlot: THREE.Group;
  decalGroup: THREE.Group;
}

function getSpringParams(style: SpringStyle): { color: number; emissive: number; emissiveIntensity: number } {
  switch (style) {
    case 'crimson':
      return { color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.2 };
    case 'cyan_glow':
      return { color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.85 };
    default:
      return { color: 0xfacc15, emissive: 0x713f12, emissiveIntensity: 0.14 };
  }
}

function getSpoilerParams(style: SpoilerStyle): { main: number; accent: number; emissive: number; emissiveIntensity: number } {
  switch (style) {
    case 'racing_red':
      return { main: 0xdc2626, accent: 0xfef08a, emissive: 0x000000, emissiveIntensity: 0 };
    case 'holo_cyan':
      return { main: 0x0ea5e9, accent: 0xf472b6, emissive: 0x06b6d4, emissiveIntensity: 0.48 };
    default:
      return { main: 0x1e293b, accent: 0xfacc15, emissive: 0x000000, emissiveIntensity: 0 };
  }
}

function getBoostTrailColors(style: BoostTrailStyle): { halo: number; outer: number } {
  switch (style) {
    case 'solar_gold':
      return { halo: 0xd97706, outer: 0xfde047 };
    case 'hyper_pink':
      return { halo: 0xdb2777, outer: 0xf472b6 };
    default:
      return { halo: 0x0284c7, outer: 0x38bdf8 };
  }
}

function getTireRingParams(style: TireStyle): { color: number; emissive: number; emissiveIntensity: number; visible: boolean } {
  switch (style) {
    case 'redline':
      return { color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.25, visible: true };
    case 'neon_cyan':
      return { color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 1.15, visible: true };
    default:
      return { color: 0x262d3a, emissive: 0x000000, emissiveIntensity: 0, visible: false };
  }
}

function getRimParams(finish: RimFinish): { color: number; metalness: number; roughness: number } {
  switch (finish) {
    case 'gold':
      return { color: 0xf5b922, metalness: 0.9, roughness: 0.2 };
    case 'matte_black':
      return { color: 0x1c2433, metalness: 0.35, roughness: 0.58 };
    case 'cyan_alloy':
      return { color: 0x22d3ee, metalness: 0.82, roughness: 0.22 };
    default:
      return { color: 0xe2e8f0, metalness: 0.94, roughness: 0.14 };
  }
}

/**
 * Generates a true 3D helical coilover spring using TubeGeometry along a spiral curve!
 */
let cachedCoilGeo: THREE.BufferGeometry | null = null;
function getHelicalSpringGeo(): THREE.BufferGeometry {
  if (cachedCoilGeo) return cachedCoilGeo;
  const pts: THREE.Vector3[] = [];
  const turns = 5.5;
  const steps = 54;
  const r = 0.088;
  const h = 0.38;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * r, (t - 0.5) * h, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  cachedCoilGeo = new THREE.TubeGeometry(curve, 52, 0.02, 6, false);
  return cachedCoilGeo;
}

/**
 * Generates a contoured pneumatic RC tire using LatheGeometry with rounded shoulders & sidewall bead!
 */
function buildContouredTireGeometry(radius: number, width: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const rInner = radius * 0.56;
  const rShoulder = radius * 0.94;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(rInner, -hw * 0.88),
    new THREE.Vector2(rShoulder, -hw),
    new THREE.Vector2(radius, -hw * 0.72),
    new THREE.Vector2(radius, hw * 0.72),
    new THREE.Vector2(rShoulder, hw),
    new THREE.Vector2(rInner, hw * 0.88),
  ];
  const geo = new THREE.LatheGeometry(pts, 24);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

/**
 * Builds an organic, aerodynamic curved polycarbonate body shell from a sculpted side-profile Bezier shape!
 */
function buildSculptedBodyShell(
  vehicleId: VehicleId,
  width: number
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  if (vehicleId === 'velocity_x') {
    // Low needle-nose Formula-RC aerodynamic monocoque
    s.moveTo(-1.18, 0.02);
    s.lineTo(1.32, 0.02);
    s.quadraticCurveTo(1.42, 0.08, 1.24, 0.17);
    s.quadraticCurveTo(0.68, 0.24, 0.25, 0.34);
    s.quadraticCurveTo(-0.22, 0.44, -0.62, 0.4);
    s.quadraticCurveTo(-1.05, 0.32, -1.24, 0.2);
    s.closePath();
  } else if (vehicleId === 'drift_fox') {
    // Sleek widebody rally fastback coupe silhouette
    s.moveTo(-1.22, 0.0);
    s.lineTo(1.26, 0.0);
    s.quadraticCurveTo(1.36, 0.16, 1.15, 0.28);
    s.lineTo(0.55, 0.35);
    s.quadraticCurveTo(0.24, 0.62, -0.22, 0.62);
    s.quadraticCurveTo(-0.75, 0.58, -1.16, 0.34);
    s.lineTo(-1.28, 0.14);
    s.closePath();
  } else if (vehicleId === 'mud_monster') {
    // Muscular Baja desert trophy truck body with sculpted wheel arches
    s.moveTo(-1.26, 0.06);
    s.lineTo(1.28, 0.06);
    s.quadraticCurveTo(1.36, 0.22, 1.24, 0.4);
    s.lineTo(0.56, 0.46);
    s.quadraticCurveTo(0.32, 0.72, -0.15, 0.72);
    s.lineTo(-0.55, 0.48);
    s.lineTo(-1.24, 0.44);
    s.closePath();
  } else {
    // THUNDER BUGGY — Classic 1/8th scale competition off-road RC buggy silhouette!
    s.moveTo(-1.12, 0.0);
    s.lineTo(1.22, 0.0);
    s.quadraticCurveTo(1.3, 0.1, 1.14, 0.2);
    s.quadraticCurveTo(0.56, 0.34, 0.16, 0.52);
    s.quadraticCurveTo(-0.22, 0.58, -0.58, 0.44);
    s.quadraticCurveTo(-0.92, 0.34, -1.16, 0.24);
    s.closePath();
  }

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.09,
    bevelThickness: 0.09,
  });
  // Extrude is in XY with depth along Z -> rotate so side profile is along +Z forward and width is centered on X
  geo.translate(0, 0, -width * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildTopperMesh(topper: AntennaTopper, tipMat: THREE.MeshStandardMaterial): THREE.Group {
  const g = new THREE.Group();
  if (topper === 'flag') {
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.025), tipMat);
    flag.position.set(0.17, 0, 0);
    g.add(flag);
  } else if (topper === 'bolt') {
    const bolt = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), tipMat);
    bolt.scale.set(0.65, 1.5, 0.65);
    g.add(bolt);
  } else if (topper === 'star') {
    const s1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), tipMat);
    const s2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), tipMat);
    s2.rotation.y = Math.PI / 4;
    g.add(s1, s2);
  } else {
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 16), tipMat));
  }
  return g;
}

function populateDecalGroup(
  group: THREE.Group,
  style: DecalStyle,
  accentMat: THREE.MeshStandardMaterial
): void {
  group.clear();
  if (style === 'stripes') {
    const sGeo = new THREE.BoxGeometry(0.13, 0.025, 0.92);
    const l = new THREE.Mesh(sGeo, accentMat);
    l.position.x = -0.11;
    const r = new THREE.Mesh(sGeo, accentMat);
    r.position.x = 0.11;
    group.add(l, r);
  } else if (style === 'checkers') {
    const cGeo = new THREE.BoxGeometry(0.14, 0.025, 0.14);
    for (let x = -1; x <= 1; x++) {
      for (let z = 0; z < 2; z++) {
        if ((x + z) % 2 === 0) {
          const m = new THREE.Mesh(cGeo, accentMat);
          m.position.set(x * 0.15, 0, z * 0.15 - 0.08);
          group.add(m);
        }
      }
    }
  } else if (style === 'rally') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.42), accentMat);
    group.add(plate);
  } else {
    // Crisp sculpted lightning emblem
    const shape = new THREE.Shape();
    shape.moveTo(0.06, 0.28);
    shape.lineTo(-0.15, -0.02);
    shape.lineTo(0.01, -0.02);
    shape.lineTo(-0.08, -0.28);
    shape.lineTo(0.16, 0.04);
    shape.lineTo(0.0, 0.04);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    group.add(new THREE.Mesh(geo, accentMat));
  }
}

/**
 * Builds one of the 4 handcrafted miniature RC competition vehicles with:
 * - Smooth beveled sculpted polycarbonate body shells
 * - Woven carbon-fiber chassis pan & CNC-style shock towers
 * - Genuine 3D helical coil-over springs & hydraulic shock bodies
 * - Dual upper/lower suspension A-arms & articulated wheel knuckles
 * - Contoured knobby pneumatic tires & deep-dish 5-spoke concave alloy rims
 * - Tubular roll-cage, multi-plane racing wing, LED light bars, & sleek Battery Racer!
 */
export function buildRcVehicleRig(
  vehicleId: VehicleId,
  custom: VehicleCustomization,
  textures: GameTextureSet,
  options?: { isGhost?: boolean; castShadow?: boolean }
): RcVehicleRig {
  const isGhost = options?.isGhost ?? false;
  const castShadow = options?.castShadow ?? !isGhost;

  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  const liveryPreset = LIVERY_PRESETS.find((l) => l.id === custom.liveryId);
  const liveryTex = custom.liveryId ? textures.liveryMaps[custom.liveryId] : null;
  const useLiveryMap = Boolean(
    liveryTex &&
      !isGhost &&
      liveryPreset &&
      liveryPreset.paintHex.toLowerCase() === custom.paintHex.toLowerCase()
  );

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: isGhost ? 0x38bdf8 : useLiveryMap ? 0xffffff : new THREE.Color(custom.paintHex),
    map: useLiveryMap ? liveryTex : null,
    roughness: 0.18,
    metalness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    transparent: isGhost,
    opacity: isGhost ? 0.38 : 1,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: isGhost ? 0xbae6fd : new THREE.Color(custom.accentHex),
    roughness: 0.26,
    metalness: 0.36,
    transparent: isGhost,
    opacity: isGhost ? 0.45 : 1,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.carbonFiberMap,
    roughness: 0.46,
    metalness: 0.35,
    transparent: isGhost,
    opacity: isGhost ? 0.32 : 1,
  });

  const darkPolymerMat = new THREE.MeshStandardMaterial({
    color: 0x161c28,
    roughness: 0.68,
    metalness: 0.22,
    transparent: isGhost,
    opacity: isGhost ? 0.32 : 1,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4f0,
    metalness: 0.92,
    roughness: 0.16,
    transparent: isGhost,
    opacity: isGhost ? 0.35 : 1,
  });

  const springP = getSpringParams(custom.springStyle ?? 'gold');
  const springMat = new THREE.MeshStandardMaterial({
    color: springP.color,
    emissive: springP.emissive,
    emissiveIntensity: springP.emissiveIntensity,
    metalness: 0.68,
    roughness: 0.24,
    transparent: isGhost,
    opacity: isGhost ? 0.4 : 1,
  });

  const spoilerP = getSpoilerParams(custom.spoilerStyle ?? 'carbon');
  const spoilerMainMat = new THREE.MeshStandardMaterial({
    color: isGhost ? 0x38bdf8 : spoilerP.main,
    emissive: spoilerP.emissive,
    emissiveIntensity: spoilerP.emissiveIntensity,
    roughness: 0.26,
    metalness: 0.4,
    transparent: isGhost,
    opacity: isGhost ? 0.42 : 1,
  });
  const spoilerAccentMat = new THREE.MeshStandardMaterial({
    color: isGhost ? 0xbae6fd : spoilerP.accent,
    roughness: 0.24,
    metalness: 0.36,
    transparent: isGhost,
    opacity: isGhost ? 0.45 : 1,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e26,
    roughness: 0.88,
    metalness: 0.04,
    bumpMap: textures.tireTreadBump,
    bumpScale: 0.075,
    transparent: isGhost,
    opacity: isGhost ? 0.32 : 1,
  });

  const tireRingP = getTireRingParams(custom.tireStyle ?? 'knobby');
  const tireRingMat = new THREE.MeshStandardMaterial({
    color: tireRingP.color,
    emissive: tireRingP.emissive,
    emissiveIntensity: tireRingP.emissiveIntensity,
    roughness: 0.3,
    metalness: 0.35,
    visible: tireRingP.visible,
  });

  const rimParams = getRimParams(custom.rimFinish);
  const rimMat = new THREE.MeshStandardMaterial({
    color: isGhost ? 0x7dd3fc : rimParams.color,
    metalness: rimParams.metalness,
    roughness: rimParams.roughness,
    transparent: isGhost,
    opacity: isGhost ? 0.45 : 1,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef3c7,
    emissiveIntensity: 1.8,
    roughness: 0.12,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2238,
    emissive: 0xff1629,
    emissiveIntensity: 1.4,
    roughness: 0.18,
  });

  const antennaColorHex = liveryPreset?.antennaHex ?? '#f472b6';
  const antennaTipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(antennaColorHex),
    emissive: new THREE.Color(antennaColorHex),
    emissiveIntensity: 0.65,
    roughness: 0.16,
  });

  const isMonster = vehicleId === 'mud_monster';
  const isAero = vehicleId === 'velocity_x';
  const isDrift = vehicleId === 'drift_fox';

  const wheelRadius = isMonster ? 0.62 : isAero ? 0.4 : isDrift ? 0.43 : 0.47;
  const wheelWidth = isMonster ? 0.52 : isDrift ? 0.42 : 0.4;
  const trackHalfW = isMonster ? 1.06 : isDrift ? 0.96 : 0.92;
  const wheelbaseHalf = isAero ? 1.12 : isMonster ? 1.04 : 0.98;
  const chassisLift = isMonster ? 0.62 : isAero ? 0.28 : isDrift ? 0.34 : 0.42;
  const shellWidth = isDrift ? 1.18 : isMonster ? 1.14 : isAero ? 0.72 : 0.88;

  // 1. Carbon-Fiber Lower Structural Chassis Plate + Front Skid & Rear Diffuser
  const chassisPan = new THREE.Mesh(
    new THREE.BoxGeometry(shellWidth + 0.18, 0.12, wheelbaseHalf * 2.15),
    carbonMat
  );
  chassisPan.position.set(0, chassisLift, 0);
  chassisPan.castShadow = castShadow;
  chassisGroup.add(chassisPan);

  // Rear aerodynamic diffuser fins
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.34), darkPolymerMat);
  diffuser.position.set(0, chassisLift + 0.04, -wheelbaseHalf - 0.14);
  diffuser.rotation.x = 0.22;
  chassisGroup.add(diffuser);
  for (const fx of [-0.34, -0.12, 0.12, 0.34]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.36), carbonMat);
    fin.position.set(fx, chassisLift + 0.02, -wheelbaseHalf - 0.16);
    chassisGroup.add(fin);
  }

  // Front & Rear tubular curved crash bumpers
  const bumperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.56, chassisLift + 0.05, wheelbaseHalf + 0.16),
    new THREE.Vector3(-0.38, chassisLift + 0.14, wheelbaseHalf + 0.42),
    new THREE.Vector3(0.38, chassisLift + 0.14, wheelbaseHalf + 0.42),
    new THREE.Vector3(0.56, chassisLift + 0.05, wheelbaseHalf + 0.16),
  ]);
  const frontBumper = new THREE.Mesh(
    new THREE.TubeGeometry(bumperCurve, 18, 0.052, 8, false),
    isMonster ? alloyMat : accentMat
  );
  const frontBumperLow = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.05, 0.08),
    isMonster ? alloyMat : accentMat
  );
  frontBumperLow.position.set(0, chassisLift + 0.04, wheelbaseHalf + 0.36);

  const rearBumperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.52, chassisLift + 0.06, -wheelbaseHalf - 0.14),
    new THREE.Vector3(-0.34, chassisLift + 0.16, -wheelbaseHalf - 0.32),
    new THREE.Vector3(0.34, chassisLift + 0.16, -wheelbaseHalf - 0.32),
    new THREE.Vector3(0.52, chassisLift + 0.06, -wheelbaseHalf - 0.14),
  ]);
  const rearBumper = new THREE.Mesh(
    new THREE.TubeGeometry(rearBumperCurve, 16, 0.046, 8, false),
    isMonster ? alloyMat : accentMat
  );
  chassisGroup.add(frontBumper, frontBumperLow, rearBumper);

  // 2. Sculpted Beveled Aerodynamic Polycarbonate Body Shell!
  const bodyShell = new THREE.Mesh(buildSculptedBodyShell(vehicleId, shellWidth), paintMat);
  bodyShell.position.set(0, chassisLift + 0.06, 0);
  bodyShell.castShadow = castShadow;
  bodyShell.receiveShadow = castShadow;
  chassisGroup.add(bodyShell);

  // Sculpted sidepods & archetype signature details
  if (isAero) {
    // Sculpted Formula-RC sidepods & multi-element front wing
    const podShape = new THREE.Shape();
    podShape.moveTo(-0.7, 0);
    podShape.lineTo(0.55, 0);
    podShape.quadraticCurveTo(0.65, 0.22, 0.42, 0.28);
    podShape.quadraticCurveTo(-0.2, 0.3, -0.75, 0.12);
    podShape.closePath();
    const podGeo = new THREE.ExtrudeGeometry(podShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    });
    podGeo.translate(0, 0, -0.14);
    podGeo.rotateY(-Math.PI / 2);
    for (const sx of [-0.56, 0.56]) {
      const pod = new THREE.Mesh(podGeo, paintMat);
      pod.position.set(sx, chassisLift + 0.08, -0.05);
      pod.castShadow = castShadow;
      chassisGroup.add(pod);
    }
    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.06, 0.32), carbonMat);
    frontWing.position.set(0, chassisLift + 0.02, wheelbaseHalf + 0.36);
    const wingTipL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.36), accentMat);
    wingTipL.position.set(-0.8, chassisLift + 0.1, wheelbaseHalf + 0.36);
    const wingTipR = wingTipL.clone();
    wingTipR.position.x = 0.8;
    chassisGroup.add(frontWing, wingTipL, wingTipR);
  } else if (isDrift) {
    // Widebody flared fender arches & chin splitter
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.05, 0.38), carbonMat);
    splitter.position.set(0, chassisLift - 0.01, wheelbaseHalf + 0.28);
    chassisGroup.add(splitter);
    const archGeo = new THREE.TorusGeometry(0.5, 0.08, 8, 16, Math.PI);
    archGeo.rotateY(Math.PI / 2);
    for (const [fx, fz] of [
      [-0.72, wheelbaseHalf],
      [0.72, wheelbaseHalf],
      [-0.72, -wheelbaseHalf],
      [0.72, -wheelbaseHalf],
    ]) {
      const flare = new THREE.Mesh(archGeo, darkPolymerMat);
      flare.position.set(fx, chassisLift + 0.08, fz);
      chassisGroup.add(flare);
    }
  } else if (isMonster) {
    // Roof LED light bar + rear bed spare tire + tubular exo-cage!
    const ledHousing = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.12), darkPolymerMat);
    ledHousing.position.set(0, chassisLift + 0.88, 0.28);
    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.06, 0.06), headlightMat);
    ledStrip.position.set(0, chassisLift + 0.88, 0.35);
    chassisGroup.add(ledHousing, ledStrip);

    // Spare knobby wheel angled in the trophy truck bed
    const spareTire = new THREE.Mesh(buildContouredTireGeometry(0.38, 0.28), tireMat);
    spareTire.rotation.z = Math.PI / 2;
    spareTire.rotation.x = 0.48;
    spareTire.position.set(0, chassisLift + 0.62, -0.78);
    chassisGroup.add(spareTire);
  }

  // Tubular Roll-Cage framing the open cockpit
  for (const sx of [-0.32, 0.32]) {
    const cageCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, chassisLift + 0.36, 0.42),
      new THREE.Vector3(sx * 0.92, chassisLift + 0.84, 0.12),
      new THREE.Vector3(sx * 0.92, chassisLift + 0.82, -0.45),
      new THREE.Vector3(sx, chassisLift + 0.38, -0.88),
    ]);
    const bar = new THREE.Mesh(
      new THREE.TubeGeometry(cageCurve, 16, 0.032, 7, false),
      darkPolymerMat
    );
    chassisGroup.add(bar);
  }
  const crossCage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.6, 8),
    darkPolymerMat
  );
  crossCage.rotation.z = Math.PI / 2;
  crossCage.position.set(0, chassisLift + 0.83, -0.35);
  chassisGroup.add(crossCage);

  // 3. Multi-Plane Sculpted Rear Racing Wing (with swappable spoiler style & carbon endplates)
  const wingY = chassisLift + (isMonster ? 0.86 : 0.82);
  const wingZ = -wheelbaseHalf - 0.1;
  const mainPlane = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.065, 0.34), spoilerMainMat);
  mainPlane.position.set(0, wingY, wingZ);
  mainPlane.rotation.x = -0.14;
  mainPlane.castShadow = castShadow;
  const upperFlap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.18), spoilerAccentMat);
  upperFlap.position.set(0, wingY + 0.1, wingZ - 0.12);
  upperFlap.rotation.x = -0.32;
  chassisGroup.add(mainPlane, upperFlap);

  const epShape = new THREE.Shape();
  epShape.moveTo(-0.24, -0.16);
  epShape.lineTo(0.24, -0.12);
  epShape.lineTo(0.2, 0.22);
  epShape.lineTo(-0.22, 0.18);
  epShape.closePath();
  const epGeo = new THREE.ExtrudeGeometry(epShape, { depth: 0.045, bevelEnabled: false });
  epGeo.rotateY(Math.PI / 2);
  for (const ex of [-0.76, 0.72]) {
    const ep = new THREE.Mesh(epGeo, carbonMat);
    ep.position.set(ex, wingY + 0.02, wingZ);
    chassisGroup.add(ep);
  }
  for (const sx of [-0.32, 0.32]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.16), carbonMat);
    strut.position.set(sx, wingY - 0.24, wingZ + 0.06);
    strut.rotation.x = -0.18;
    chassisGroup.add(strut);
  }

  // 4. Hood Racing Decal
  const decalGroup = new THREE.Group();
  decalGroup.position.set(0, chassisLift + (isMonster ? 0.56 : 0.42), 0.72);
  decalGroup.rotation.x = 0.22;
  populateDecalGroup(decalGroup, custom.decalStyle, accentMat);
  chassisGroup.add(decalGroup);

  // 5. Recessed LED Headlights + Glowing Rear Brake Light Bar
  const bezelGeo = new THREE.BoxGeometry(0.32, 0.13, 0.1);
  const lensGeo = new THREE.BoxGeometry(0.26, 0.08, 0.04);
  for (const hx of [-0.34, 0.34]) {
    const bezel = new THREE.Mesh(bezelGeo, darkPolymerMat);
    bezel.position.set(hx, chassisLift + 0.22, wheelbaseHalf + 0.18);
    const lens = new THREE.Mesh(lensGeo, headlightMat);
    lens.position.set(hx, chassisLift + 0.22, wheelbaseHalf + 0.23);
    chassisGroup.add(bezel, lens);
  }
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.08, 0.08), brakeLightMat);
  tailBar.position.set(0, chassisLift + 0.24, -wheelbaseHalf - 0.14);
  chassisGroup.add(tailBar);

  // 6. CNC Shock Towers + True 3D Helical Coil-Over Shocks + Dual Wishbone A-Arms!
  const towerGeo = new THREE.BoxGeometry(0.98, 0.34, 0.09);
  const frontTower = new THREE.Mesh(towerGeo, carbonMat);
  frontTower.position.set(0, chassisLift + 0.34, wheelbaseHalf - 0.04);
  const rearTower = new THREE.Mesh(towerGeo, carbonMat);
  rearTower.position.set(0, chassisLift + 0.38, -wheelbaseHalf + 0.04);
  chassisGroup.add(frontTower, rearTower);

  const springGeo = getHelicalSpringGeo();
  const shockShaftGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.58, 10);
  const shockCapGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.09, 10);
  const armGeo = new THREE.BoxGeometry(0.56, 0.06, 0.2);
  const tieRodGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.58, 6);
  tieRodGeo.rotateZ(Math.PI / 2);

  const corners: Array<[number, number]> = [
    [-0.56, wheelbaseHalf - 0.04],
    [0.56, wheelbaseHalf - 0.04],
    [-0.56, -wheelbaseHalf + 0.04],
    [0.56, -wheelbaseHalf + 0.04],
  ];

  for (const [sx, sz] of corners) {
    const sign = Math.sign(sx);
    // Angled hydraulic shock absorber with true helical coil spring!
    const shockGroup = new THREE.Group();
    shockGroup.position.set(sx, chassisLift + 0.24, sz);
    shockGroup.rotation.z = sign * 0.42;

    const shaft = new THREE.Mesh(shockShaftGeo, alloyMat);
    const coil = new THREE.Mesh(springGeo, springMat);
    const capTop = new THREE.Mesh(shockCapGeo, paintMat);
    capTop.position.y = 0.25;
    shockGroup.add(shaft, coil, capTop);
    chassisGroup.add(shockGroup);

    // Lower wishbone suspension A-arm + upper steel camber link
    const lowerArm = new THREE.Mesh(armGeo, darkPolymerMat);
    lowerArm.position.set(sx + sign * 0.14, chassisLift - 0.02, sz);
    const upperLink = new THREE.Mesh(tieRodGeo, alloyMat);
    upperLink.position.set(sx + sign * 0.12, chassisLift + 0.16, sz);
    upperLink.rotation.z = -sign * 0.15;
    chassisGroup.add(lowerArm, upperLink);
  }

  // 7. Redesigned Sleek Miniature Battery Mascot Driver gripping an RC Steering Wheel
  const driverSeat = new THREE.Group();
  driverSeat.position.set(0, chassisLift + (isMonster ? 0.52 : 0.36), -0.1);
  chassisGroup.add(driverSeat);

  // Miniature steering wheel inside cockpit
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 14), darkPolymerMat);
  wheelRim.position.set(0, 0.28, 0.36);
  wheelRim.rotation.x = 0.45;
  driverSeat.add(wheelRim);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.16, 6, 12), darkPolymerMat);
  torso.position.y = 0.14;
  driverSeat.add(torso);

  const driverHead = new THREE.Group();
  driverHead.position.set(0, 0.42, 0.02);
  driverSeat.add(driverHead);

  const batteryYellowMat = new THREE.MeshPhysicalMaterial({
    color: isGhost ? 0x38bdf8 : 0xfacc15,
    roughness: 0.2,
    metalness: 0.15,
    clearcoat: 0.9,
    transparent: isGhost,
    opacity: isGhost ? 0.4 : 1,
  });

  const headBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.26, 0.44, 20),
    batteryYellowMat
  );
  headBody.castShadow = castShadow;
  driverHead.add(headBody);

  const capRing = new THREE.Mesh(new THREE.CylinderGeometry(0.275, 0.275, 0.065, 20), alloyMat);
  capRing.position.y = 0.22;
  const terminal = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.075, 14), alloyMat);
  terminal.position.y = 0.28;
  driverHead.add(capRing, terminal);

  const faceMat = new THREE.MeshStandardMaterial({
    map: textures.batteryFaceMap,
    emissive: 0x22d3ee,
    emissiveMap: textures.batteryFaceMap,
    emissiveIntensity: 0.9,
    roughness: 0.12,
  });
  const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.24), faceMat);
  frontFace.position.set(0, 0.01, 0.266);
  const backFace = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.24), faceMat);
  backFace.position.set(0, 0.01, -0.266);
  backFace.rotation.y = Math.PI;
  driverHead.add(frontFace, backFace);

  // 8. Flexible Whip Antenna
  const antennaPivot = new THREE.Group();
  antennaPivot.position.set(-0.42, chassisLift + 0.42, -0.56);
  chassisGroup.add(antennaPivot);

  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.028, 1.18, 6), darkPolymerMat);
  whip.position.y = 0.58;
  antennaPivot.add(whip);

  const topperSlot = new THREE.Group();
  topperSlot.position.y = 1.18;
  topperSlot.add(buildTopperMesh(custom.antennaTopper, antennaTipMat));
  antennaPivot.add(topperSlot);

  // 9. Twin Sculpted Chrome Exhaust Pipes & Layered Electric-Blue Nitro Jet Flames
  const exhaustInnerMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.7,
    metalness: 0.2,
  });
  for (const fx of [-0.26, 0.26]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.095, 0.36, 12), alloyMat);
    pipe.rotation.x = Math.PI / 2 - 0.14;
    pipe.position.set(fx, chassisLift + 0.12, -wheelbaseHalf - 0.12);
    pipe.castShadow = castShadow;

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.016, 8, 16), alloyMat);
    rim.position.set(fx, chassisLift + 0.145, -wheelbaseHalf - 0.29);

    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.04, 10), exhaustInnerMat);
    bore.rotation.x = Math.PI / 2 - 0.14;
    bore.position.set(fx, chassisLift + 0.142, -wheelbaseHalf - 0.28);
    chassisGroup.add(pipe, rim, bore);
  }

  const boostFlameGroup = new THREE.Group();
  boostFlameGroup.visible = false;
  chassisGroup.add(boostFlameGroup);
  const boostColors = getBoostTrailColors(custom.boostTrail ?? 'electric_blue');
  const flameHalo = new THREE.MeshBasicMaterial({
    color: boostColors.halo,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const flameOuter = new THREE.MeshBasicMaterial({
    color: boostColors.outer,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const flameCore = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });
  for (const fx of [-0.26, 0.26]) {
    const halo = new THREE.Mesh(new THREE.ConeGeometry(0.21, 1.38, 10), flameHalo);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(fx, chassisLift + 0.14, -wheelbaseHalf - 0.92);

    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.08, 10), flameOuter);
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(fx, chassisLift + 0.14, -wheelbaseHalf - 0.78);

    const core = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.68, 8), flameCore);
    core.rotation.x = -Math.PI / 2;
    core.position.set(fx, chassisLift + 0.14, -wheelbaseHalf - 0.58);
    boostFlameGroup.add(halo, outer, core);
  }

  // 10. Four Independent Contoured Knobby RC Wheels with Deep-Dish 5-Spoke Concave Alloy Rims!
  const wheelMeshes: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const tireGeo = buildContouredTireGeometry(wheelRadius, wheelWidth);
  const barrelGeo = new THREE.CylinderGeometry(wheelRadius * 0.57, wheelRadius * 0.57, wheelWidth * 0.86, 18);
  barrelGeo.rotateZ(Math.PI / 2);
  const lipGeo = new THREE.TorusGeometry(wheelRadius * 0.56, 0.032, 8, 20);
  lipGeo.rotateY(Math.PI / 2);
  const hubNutGeo = new THREE.CylinderGeometry(wheelRadius * 0.16, wheelRadius * 0.18, wheelWidth * 0.95, 6);
  hubNutGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.055, wheelRadius * 0.52, 0.085);

  const wheelCoords: Array<[number, number, boolean]> = [
    [-trackHalfW, wheelbaseHalf, true],
    [trackHalfW, wheelbaseHalf, true],
    [-trackHalfW, -wheelbaseHalf, false],
    [trackHalfW, -wheelbaseHalf, false],
  ];

  const sidewallRingGeo = new THREE.TorusGeometry(wheelRadius * 0.72, 0.026, 8, 22);
  sidewallRingGeo.rotateY(Math.PI / 2);

  for (const [wx, wz, isFront] of wheelCoords) {
    const sign = Math.sign(wx);
    const pivot = new THREE.Group();
    pivot.position.set(wx, wheelRadius, wz);
    root.add(pivot);
    if (isFront) frontSteerPivots.push(pivot);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = castShadow;
    const barrel = new THREE.Mesh(barrelGeo, darkPolymerMat);
    const outerLip = new THREE.Mesh(lipGeo, rimMat);
    outerLip.position.x = sign * (wheelWidth * 0.4);
    const sidewallRing = new THREE.Mesh(sidewallRingGeo, tireRingMat);
    sidewallRing.position.x = sign * (wheelWidth * 0.46);
    const nut = new THREE.Mesh(hubNutGeo, alloyMat);
    spinGroup.add(tire, barrel, outerLip, sidewallRing, nut);

    // 5 crisp sculpted alloy spokes radiating from concave center hub
    for (let sp = 0; sp < 5; sp++) {
      const a = (sp / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(
        sign * (wheelWidth * 0.34),
        Math.cos(a) * wheelRadius * 0.28,
        Math.sin(a) * wheelRadius * 0.28
      );
      spoke.rotation.x = a;
      spinGroup.add(spoke);
    }

    pivot.add(spinGroup);
    wheelMeshes.push(spinGroup);
  }

  // 11. Soft Ground Contact Shadow
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: isGhost ? 0.14 : 0.72,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 3.45), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.03;
  root.add(contactShadow);

  return {
    root,
    chassisGroup,
    wheelMeshes,
    frontSteerPivots,
    antennaPivot,
    driverHead,
    boostFlameGroup,
    contactShadow,
    paintMaterials: [paintMat],
    accentMaterials: [accentMat],
    rimMaterials: [rimMat],
    springMaterials: [springMat],
    tireRingMaterials: [tireRingMat],
    spoilerMainMat,
    spoilerAccentMat,
    boostHaloMat: flameHalo,
    boostOuterMat: flameOuter,
    brakeLightMat,
    antennaTipMat,
    topperSlot,
    decalGroup,
  };
}

export function applyCustomizationToRig(
  rig: RcVehicleRig,
  custom: VehicleCustomization,
  textures?: GameTextureSet
): void {
  const liveryPreset = LIVERY_PRESETS.find((l) => l.id === custom.liveryId);
  const liveryTex = textures && custom.liveryId ? textures.liveryMaps[custom.liveryId] : null;
  const useLiveryMap = Boolean(
    liveryTex &&
      liveryPreset &&
      liveryPreset.paintHex.toLowerCase() === custom.paintHex.toLowerCase()
  );
  for (const m of rig.paintMaterials) {
    m.map = useLiveryMap ? liveryTex : null;
    m.color.set(useLiveryMap ? '#ffffff' : custom.paintHex);
    m.needsUpdate = true;
  }
  for (const m of rig.accentMaterials) m.color.set(custom.accentHex);

  const rim = getRimParams(custom.rimFinish);
  for (const m of rig.rimMaterials) {
    m.color.setHex(rim.color);
    m.metalness = rim.metalness;
    m.roughness = rim.roughness;
  }

  const sp = getSpringParams(custom.springStyle ?? 'gold');
  for (const m of rig.springMaterials) {
    m.color.setHex(sp.color);
    m.emissive.setHex(sp.emissive);
    m.emissiveIntensity = sp.emissiveIntensity;
  }

  const tr = getTireRingParams(custom.tireStyle ?? 'knobby');
  for (const m of rig.tireRingMaterials) {
    m.color.setHex(tr.color);
    m.emissive.setHex(tr.emissive);
    m.emissiveIntensity = tr.emissiveIntensity;
    m.visible = tr.visible;
  }

  const spl = getSpoilerParams(custom.spoilerStyle ?? 'carbon');
  rig.spoilerMainMat.color.setHex(spl.main);
  rig.spoilerMainMat.emissive.setHex(spl.emissive);
  rig.spoilerMainMat.emissiveIntensity = spl.emissiveIntensity;
  rig.spoilerAccentMat.color.setHex(spl.accent);

  const bt = getBoostTrailColors(custom.boostTrail ?? 'electric_blue');
  rig.boostHaloMat.color.setHex(bt.halo);
  rig.boostOuterMat.color.setHex(bt.outer);

  const antHex = liveryPreset?.antennaHex ?? '#f472b6';
  rig.antennaTipMat.color.set(antHex);
  rig.antennaTipMat.emissive.set(antHex);

  rig.topperSlot.clear();
  rig.topperSlot.add(buildTopperMesh(custom.antennaTopper, rig.antennaTipMat));
  populateDecalGroup(rig.decalGroup, custom.decalStyle, rig.accentMaterials[0]);
}
