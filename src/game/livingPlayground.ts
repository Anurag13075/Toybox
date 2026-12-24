import * as THREE from 'three';
import { LivingCircuitFrame } from './physics';
import { GameTextureSet } from './textures';
import { creekCenterX, sampleTrackAtU, terrainHeightAt, TrackData } from './trackMath';
import { VALLEY_STAR_CORES } from './types';

export interface LivingPlaygroundHandle {
  group: THREE.Group;
  drawbridgeLowered: () => boolean;
  dominoesCleared: () => boolean;
  skywayFinalLapOpen: () => boolean;
  triggerDrawbridge: () => void;
  triggerDominoes: () => void;
  setEvolutionLap: (lap: number) => void;
  setSunsetMode: (enabled: boolean) => void;
  syncCollectedStars: (collectedIds: string[]) => void;
  resetForRace: () => void;
  getTriggerGeometry: () => {
    pressurePlatePos: { x: number; z: number; radius: number };
    dominoTriggerPos: { x: number; z: number; radius: number };
    waterfallGeyserPos: { x: number; z: number; radius: number };
    skywayBoostRampPos: { x: number; z: number; radius: number };
  };
  applyToLivingFrame: (base: LivingCircuitFrame, isFreeDrive: boolean) => LivingCircuitFrame;
  update: (timeSec: number, dt: number) => void;
}

function createFivePointStarGeo(outerR = 1.05, innerR = 0.46, depth = 0.34): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/**
 * Builds the signature "Living Playground" interactive mechanical contraptions,
 * driveable Wooden 360° Loop-de-Loop, drive-through Sandcastle Archway & Sandbox,
 * climbable Treehouse Canopy wooden plank ramps, Sunset Showdown bistro lights & frog pond,
 * 5-pointed golden Star Cores, fluttering meadow butterflies, and sailboats.
 */
export function buildLivingPlayground(
  track: TrackData,
  textures: GameTextureSet,
  woodPlankMat: THREE.Material,
  timberDarkMat: THREE.Material,
  goldTrimMat: THREE.Material,
  cliffRockMat: THREE.Material,
  castShadow: boolean
): LivingPlaygroundHandle {
  const group = new THREE.Group();

  let drawbridgeTriggered = false;
  let drawbridgeAngle = 1.02; // Raised (~58 deg) until pressure plate hit or Lap 2!
  let dominoesTriggered = false;
  let dominoTime = 0;
  let skywayOpen = false;
  let skywayLift = 0;

  // =========================================================================
  // 1. BRASS PRESSURE PLATE & ENORMOUS MECHANICAL DRAWBRIDGE (u = 0.235 -> shortcut!)
  // =========================================================================
  const sPlate = sampleTrackAtU(track, 0.232);
  const plateLat = sPlate.width * 0.3;
  const platePos = new THREE.Vector3(
    sPlate.pos.x + sPlate.right.x * plateLat,
    sPlate.pos.y + sPlate.right.y * plateLat + 0.09,
    sPlate.pos.z + sPlate.right.z * plateLat
  );

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    metalness: 0.72,
    roughness: 0.26,
  });
  const plateMesh = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.55, 0.24, 16), plateMat);
  plateMesh.position.copy(platePos);
  group.add(plateMesh);

  const plateRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.14, 8, 24), timberDarkMat);
  plateRing.rotation.x = Math.PI / 2;
  plateRing.position.copy(platePos).add(new THREE.Vector3(0, 0.06, 0));
  group.add(plateRing);

  // Mechanical Drawbridge Tower & Articulated Span at the Wildflower Hairpin Shortcut
  const dbX = -34;
  const dbZ = -32;
  const dbY = terrainHeightAt(track, dbX, dbZ) + 0.6;
  const dbGroup = new THREE.Group();
  dbGroup.position.set(dbX, dbY, dbZ);
  dbGroup.rotation.y = 0.68;

  for (const side of [-4.2, 4.2]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1.4, 7.6, 1.4), timberDarkMat);
    tower.position.set(side, 3.8, -6.2);
    tower.castShadow = castShadow;
    dbGroup.add(tower);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.95, 1.3), timberDarkMat);
  topBeam.position.set(0, 7.4, -6.2);
  dbGroup.add(topBeam);

  // Rotating Brass Mechanism Gears on the Drawbridge Tower
  const dbGears: THREE.Mesh[] = [];
  for (const side of [-5.1, 5.1]) {
    const gear = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.22, 8, 12), goldTrimMat);
    gear.rotation.y = Math.PI / 2;
    gear.position.set(side, 4.4, -6.2);
    dbGroup.add(gear);
    dbGears.push(gear);
  }

  // Hinged Drawbridge Deck Pivot
  const dbPivot = new THREE.Group();
  dbPivot.position.set(0, 0.6, -5.8);
  const dbDeck = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.55, 13.5), woodPlankMat);
  dbDeck.position.set(0, 0, 6.75);
  dbDeck.castShadow = castShadow;
  dbDeck.receiveShadow = true;
  dbPivot.add(dbDeck);

  // Golden side rails & directional chevron arrow on drawbridge deck
  for (const side of [-3.65, 3.65]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 13.5), goldTrimMat);
    rail.position.set(side, 0.5, 6.75);
    dbPivot.add(rail);
  }
  dbPivot.rotation.x = -drawbridgeAngle;
  dbGroup.add(dbPivot);

  // Iron suspension chains running from A-frame top beam toward drawbridge deck
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.35 });
  for (const side of [-3.85, 3.85]) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 9.6, 8), chainMat);
    chain.position.set(side, 4.4, -1.6);
    chain.rotation.x = 0.78;
    dbGroup.add(chain);
  }
  group.add(dbGroup);

  // =========================================================================
  // 1B. DRIVEABLE WOODEN 360° LOOP-DE-LOOP ALIGNED DIRECTLY ON THE CIRCUIT!
  // =========================================================================
  const sLoop = sampleTrackAtU(track, track.loopDef.u);
  const loopGroup = new THREE.Group();
  loopGroup.position.set(sLoop.pos.x, sLoop.pos.y, sLoop.pos.z);
  loopGroup.rotation.y = Math.atan2(sLoop.tangent.x, sLoop.tangent.z);

  const loopRadius = track.loopDef.radius;
  const loopSegs = 28;
  const fairyGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });

  // Helical wooden plank 360° track ribbon with raised timber guardrails
  for (let i = 0; i < loopSegs; i++) {
    const p0 = i / loopSegs;
    const p1 = (i + 1) / loopSegs;
    const pm = (p0 + p1) * 0.5;
    const theta = pm * Math.PI * 2;
    const segLen = (Math.PI * 2 * loopRadius) / loopSegs + 0.16;
    const localZ = Math.sin(theta) * loopRadius;
    const localY = (1 - Math.cos(theta)) * loopRadius;
    const localX = (pm - 0.5) * track.loopDef.lateralShift;

    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(track.loopDef.width, 0.36, segLen),
      woodPlankMat
    );
    plank.position.set(localX, localY, localZ);
    plank.rotation.x = -theta;
    plank.castShadow = castShadow;
    plank.receiveShadow = true;
    loopGroup.add(plank);

    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.45, segLen),
        i % 2 === 0 ? goldTrimMat : timberDarkMat
      );
      curb.position.set(
        localX + side * (track.loopDef.width * 0.5 + 0.14),
        localY + Math.cos(theta) * 0.26,
        localZ - Math.sin(theta) * 0.26
      );
      curb.rotation.x = -theta;
      loopGroup.add(curb);
    }

    if (i % 2 === 0) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), fairyGlowMat);
      bulb.position.set(
        localX + track.loopDef.width * 0.54,
        localY + Math.cos(theta) * 0.55,
        localZ - Math.sin(theta) * 0.55
      );
      loopGroup.add(bulb);
    }
  }

  // Sturdy wooden A-frame supports grounding the loop cleanly
  for (const sz of [-5.8, 5.8]) {
    for (const sx of [-4.2, 4.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.7, 9.6, 0.7), timberDarkMat);
      leg.position.set(sx, 4.6, sz);
      leg.rotation.x = sz > 0 ? -0.32 : 0.32;
      leg.castShadow = castShadow;
      loopGroup.add(leg);
    }
  }
  group.add(loopGroup);

  // =========================================================================
  // 1C. CASTLE PLAYGROUND SANDBOX: DRIVE-THROUGH SANDCASTLE ARCHWAY,
  //     MINI SANDCASTLES, TOY BLOCKS, BUCKET/SHOVEL & INFLATABLE KIDDIE POOL!
  // =========================================================================
  const blockMatRed = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.38 });
  const blockMatBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.38 });
  const blockMatYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38 });
  const blockMatGreen = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.38 });
  const sandMat = new THREE.MeshStandardMaterial({
    map: textures.sandSurfaceMap,
    color: 0xf0cf8e,
    roughness: 0.92,
  });

  const sSand = sampleTrackAtU(track, 0.136);
  const sandArchGroup = new THREE.Group();
  sandArchGroup.position.set(sSand.pos.x, sSand.pos.y, sSand.pos.z);
  sandArchGroup.rotation.y = Math.atan2(sSand.tangent.x, sSand.tangent.z);

  // Wide golden sandbox base carpet straddling the Sandbox track sector
  const sandFloor = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 19.5, 0.18, 28), sandMat);
  sandFloor.position.set(0, -0.02, 0);
  sandFloor.receiveShadow = true;
  sandArchGroup.add(sandFloor);

  // Grand Drive-Through Sandcastle Archway spanning the full track width!
  const archHalf = sSand.width * 0.5 + 1.8;
  for (const side of [-1, 1]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3.0, 9.4, 14), sandMat);
    tower.position.set(side * archHalf, 4.7, 0);
    tower.castShadow = castShadow;
    tower.receiveShadow = true;
    sandArchGroup.add(tower);

    // Crenellated turret battlements
    for (let m = 0; m < 6; m++) {
      const a = (m / 6) * Math.PI * 2;
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), sandMat);
      merlon.position.set(side * archHalf + Math.cos(a) * 2.2, 9.7, Math.sin(a) * 2.2);
      sandArchGroup.add(merlon);
    }

    // Conical sand spire + colorful triangular toy flag on top
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.1, 3.4, 12), sandMat);
    spire.position.set(side * archHalf, 11.4, 0);
    sandArchGroup.add(spire);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 6), timberDarkMat);
    pole.position.set(side * archHalf, 13.8, 0);
    const pennant = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 1.8, 3),
      side < 0 ? blockMatRed : blockMatBlue
    );
    pennant.rotation.z = -Math.PI / 2;
    pennant.position.set(side * archHalf + 0.9, 14.5, 0);
    sandArchGroup.add(pole, pennant);
  }

  // Sculpted Sand Arch Bridge connecting the two Sandcastle towers overhead
  const sandSpan = new THREE.Mesh(new THREE.BoxGeometry(archHalf * 2 + 1.2, 2.6, 4.4), sandMat);
  sandSpan.position.set(0, 7.6, 0);
  sandSpan.castShadow = castShadow;
  sandArchGroup.add(sandSpan);
  for (let b = -4; b <= 4; b++) {
    const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 1.0), sandMat);
    merlon.position.set(b * 2.0, 9.2, 1.7);
    const merlonBack = merlon.clone();
    merlonBack.position.z = -1.7;
    sandArchGroup.add(merlon, merlonBack);
  }
  // Curved arched doorway silhouette underneath the bridge
  const archVault = new THREE.Mesh(
    new THREE.TorusGeometry(archHalf - 1.8, 1.35, 8, 18, Math.PI),
    sandMat
  );
  archVault.position.set(0, 1.2, 0);
  archVault.scale.set(1, 0.65, 1.65);
  sandArchGroup.add(archVault);

  // Smaller flanking multi-turret sandcastle, giant red bucket & blue shovel
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.12, 2.5, 16), blockMatRed);
  bucket.position.set(archHalf + 4.8, 1.25, 3.2);
  bucket.castShadow = castShadow;
  const shovelShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.6, 8), blockMatBlue);
  shovelShaft.position.set(archHalf + 6.4, 1.9, 2.4);
  shovelShaft.rotation.z = -0.35;
  const shovelScoop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 1.35), blockMatBlue);
  shovelScoop.position.set(archHalf + 7.1, 0.35, 2.4);
  sandArchGroup.add(bucket, shovelShaft, shovelScoop);
  group.add(sandArchGroup);

  // Turquoise Inflatable Kiddie Pool + Orange Watering Can + Beach Ball right beside the Sandbox!
  const poolX = 13.5;
  const poolZ = 10.5;
  const poolY = terrainHeightAt(track, poolX, poolZ);
  const poolGroup = new THREE.Group();
  poolGroup.position.set(poolX, poolY + 0.08, poolZ);
  const inflatableMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.24, metalness: 0.08 });
  const poolWaterMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0891b2,
    emissiveIntensity: 0.35,
    roughness: 0.12,
  });
  for (const ry of [0.42, 1.05]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(6.0, 0.56, 10, 24), inflatableMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = ry;
    poolGroup.add(rim);
  }
  const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(5.7, 5.7, 0.72, 24), poolWaterMat);
  poolWater.position.y = 0.45;
  poolGroup.add(poolWater);
  const canMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 });
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 1.9, 12), canMat);
  canBody.position.set(-4.6, 1.75, 1.2);
  const beachBall = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.22 })
  );
  beachBall.position.set(1.8, 1.25, -1.4);
  const ballStripe = new THREE.Mesh(
    new THREE.TorusGeometry(1.13, 0.14, 6, 18),
    blockMatRed
  );
  ballStripe.position.copy(beachBall.position);
  poolGroup.add(canBody, beachBall, ballStripe);
  group.add(poolGroup);

  // Oversized Primary-Colored Wooden Toy Building Blocks framing the Sandbox & Festival!
  const blockClusters: Array<[number, number, number]> = [
    [13.5, 36, 0.25],
    [-16.5, 34, -0.4],
    [16, -4, 0.6],
    [-26, -12, -0.2],
  ];
  for (const [bx, bz, rot] of blockClusters) {
    const by = terrainHeightAt(track, bx, bz);
    const bg = new THREE.Group();
    bg.position.set(bx, by, bz);
    bg.rotation.y = rot;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), blockMatRed);
    b1.position.set(-1.5, 1.3, 0);
    b1.castShadow = castShadow;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), blockMatBlue);
    b2.position.set(1.5, 1.3, 0.2);
    b2.castShadow = castShadow;
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), blockMatYellow);
    b3.position.set(0, 3.8, 0.1);
    b3.rotation.y = 0.22;
    b3.castShadow = castShadow;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.2, 4), blockMatGreen);
    roof.position.set(0, 6.0, 0.1);
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = castShadow;
    bg.add(b1, b2, b3, roof);
    group.add(bg);
  }

  // =========================================================================
  // 1D. CLIMBABLE MULTI-TIER TREEHOUSE CANOPY RAMPS & PICNIC TABLE RAMP PARK
  // =========================================================================
  const railMats = [blockMatRed, blockMatYellow, blockMatBlue, blockMatGreen];
  const cardboardMat = new THREE.MeshStandardMaterial({ color: 0xc5955c, roughness: 0.9 });

  track.elevatedDecks.forEach((deck, idx) => {
    const dx = deck.x1 - deck.x0;
    const dy = deck.y1 - deck.y0;
    const dz = deck.z1 - deck.z0;
    const horizLen = Math.hypot(dx, dz);
    const fullLen = Math.hypot(dx, dy, dz);
    const midX = (deck.x0 + deck.x1) * 0.5;
    const midY = (deck.y0 + deck.y1) * 0.5;
    const midZ = (deck.z0 + deck.z1) * 0.5;

    const deckGroup = new THREE.Group();
    deckGroup.position.set(midX, midY, midZ);
    deckGroup.rotation.y = Math.atan2(dx, dz);

    const pitch = -Math.atan2(dy, Math.max(0.01, horizLen));
    const plank = new THREE.Mesh(
      new THREE.BoxGeometry(deck.halfWidth * 2, 0.36, fullLen + 0.3),
      woodPlankMat
    );
    plank.rotation.x = pitch;
    plank.position.y = -0.18;
    plank.castShadow = castShadow;
    plank.receiveShadow = true;
    deckGroup.add(plank);

    // Colorful toy guide rails along elevated Treehouse ramps (matching Target Image 3!)
    const railMat = railMats[idx % railMats.length];
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.34, fullLen + 0.2),
        railMat
      );
      rail.rotation.x = pitch;
      rail.position.set(side * (deck.halfWidth - 0.14), 0.16, 0);
      deckGroup.add(rail);
    }

    // Wooden support stilts grounded cleanly down into the meadow
    for (const endT of [-0.42, 0.42]) {
      const sx = midX + dx * endT;
      const sz = midZ + dz * endT;
      const sy = midY + dy * endT;
      const groundY = terrainHeightAt(track, sx, sz);
      const stiltH = Math.max(0.6, sy - groundY);
      const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, stiltH, 8), timberDarkMat);
      stilt.position.set(sx, groundY + stiltH * 0.5, sz);
      group.add(stilt);
    }

    group.add(deckGroup);
  });

  // Picnic Table Giant Party Cups & Cardboard Box Tunnel Bridge on the Treehouse Canopy!
  const cupRed = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.48, 1.45, 14), blockMatRed);
  cupRed.position.set(-14.2, 3.65, 24.4);
  const cupBlue = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.48, 1.45, 14), blockMatBlue);
  cupBlue.position.set(-11.2, 3.65, 19.6);
  group.add(cupRed, cupBlue);

  // Cardboard Box Tunnel arch sitting right on the Treehouse Canopy Deck!
  const boxArch = new THREE.Group();
  boxArch.position.set(-22.8, 7.3, 12.5);
  for (const sz of [-2.4, 2.4]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.8, 0.28), cardboardMat);
    wall.position.set(0, 1.4, sz);
    boxArch.add(wall);
  }
  const boxRoof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.28, 5.1), cardboardMat);
  boxRoof.position.set(0, 2.8, 0);
  boxArch.add(boxRoof);
  // Warm fairy string bulbs hanging under the Treehouse Canopy tunnel
  for (let b = -2; b <= 2; b++) {
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), fairyGlowMat);
    bulb.position.set(b * 0.9, 2.6, 2.2);
    boxArch.add(bulb);
  }
  group.add(boxArch);

  // Curved Bright-Blue Plastic Spiral Playground Slide descending from Treehouse Canopy!
  const slidePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const a = t * Math.PI * 2.4;
    slidePts.push(
      new THREE.Vector3(-19.5 + Math.cos(a) * 2.2, 7.2 - t * 6.4, 15.8 + Math.sin(a) * 2.2)
    );
  }
  const spiralSlide = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(slidePts), 28, 0.65, 10, false),
    blockMatBlue
  );
  spiralSlide.castShadow = castShadow;
  group.add(spiralSlide);

  // =========================================================================
  // 1E. SUNSET SHOWDOWN 1v1 DUEL SET DRESSING (Bistro String Lights, Neon Arch,
  //     Backyard Privacy Fence, Garden Post Lamps & Frog Lily-Pad Pond!)
  // =========================================================================
  const sunsetShowdownGroup = new THREE.Group();
  sunsetShowdownGroup.visible = false;

  const bistroBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffb703,
    emissiveIntensity: 2.6,
    roughness: 0.12,
  });
  const neonPinkMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xec4899,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const neonCyanMat = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });

  // Overhead Bistro String Lights on Wooden Poles zig-zagging along the Opening Straight!
  const stringUs = [0.012, 0.032, 0.052, 0.072, 0.095, 0.12];
  const poleTopsL: THREE.Vector3[] = [];
  const poleTopsR: THREE.Vector3[] = [];
  for (const su of stringUs) {
    const s = sampleTrackAtU(track, su);
    const out = s.width * 0.5 + 2.2;
    for (const side of [-1, 1]) {
      const px = s.pos.x + s.right.x * side * out;
      const pz = s.pos.z + s.right.z * side * out;
      const py = terrainHeightAt(track, px, pz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 8.2, 8), timberDarkMat);
      pole.position.set(px, py + 4.1, pz);
      sunsetShowdownGroup.add(pole);

      // Garden post lantern halfway up the wooden post
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), bistroBulbMat);
      lamp.position.set(px - s.right.x * side * 0.45, py + 3.2, pz - s.right.z * side * 0.45);
      sunsetShowdownGroup.add(lamp);

      const top = new THREE.Vector3(px, py + 7.9, pz);
      if (side < 0) poleTopsL.push(top);
      else poleTopsR.push(top);
    }
  }

  // Draped catenary string lights crisscrossing overhead between poles
  for (let i = 0; i < poleTopsL.length; i++) {
    const a = poleTopsL[i];
    const b = poleTopsR[i];
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 1.35;
    const curve = new THREE.CatmullRomCurve3([a, mid, b]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.04, 5, false), wireMat);
    sunsetShowdownGroup.add(cord);
    for (let k = 1; k < 8; k++) {
      const pt = curve.getPoint(k / 8);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), bistroBulbMat);
      bulb.position.copy(pt).add(new THREE.Vector3(0, -0.18, 0));
      sunsetShowdownGroup.add(bulb);
    }
  }

  // Glowing Neon Magenta/Cyan "TOYBOX RC RUSH" Arch right ahead of the Twin Boost Pads!
  const sArch = sampleTrackAtU(track, 0.048);
  const neonArch = new THREE.Group();
  neonArch.position.set(sArch.pos.x, sArch.pos.y, sArch.pos.z);
  neonArch.rotation.y = Math.atan2(sArch.tangent.x, sArch.tangent.z);
  const nSpan = sArch.width + 3.2;
  const nHalf = nSpan * 0.5;
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 7.6, 0.9), timberDarkMat);
    pillar.position.set(side * nHalf, 3.8, 0);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.8, 0.96), side < 0 ? neonPinkMat : neonCyanMat);
    strip.position.set(side * (nHalf - 0.36), 3.8, 0);
    neonArch.add(pillar, strip);
  }
  const signBox = new THREE.Mesh(new THREE.BoxGeometry(nSpan + 0.8, 2.1, 0.72), timberDarkMat);
  signBox.position.set(0, 7.4, 0);
  const signFace = new THREE.Mesh(
    new THREE.PlaneGeometry(nSpan + 0.2, 1.85),
    new THREE.MeshBasicMaterial({ map: textures.neonArchBannerMap })
  );
  signFace.position.set(0, 7.4, -0.38);
  signFace.rotation.y = Math.PI;
  const signFaceBack = signFace.clone();
  signFaceBack.position.z = 0.38;
  signFaceBack.rotation.y = 0;
  const topNeon = new THREE.Mesh(new THREE.BoxGeometry(nSpan + 1.0, 0.18, 0.8), neonPinkMat);
  topNeon.position.set(0, 8.5, 0);
  const botNeon = new THREE.Mesh(new THREE.BoxGeometry(nSpan + 1.0, 0.18, 0.8), neonCyanMat);
  botNeon.position.set(0, 6.3, 0);
  neonArch.add(signBox, signFace, signFaceBack, topNeon, botNeon);
  sunsetShowdownGroup.add(neonArch);

  // Cute Backyard Lily-Pad Frog Pond beside the Sunset Opening Straight!
  const pondX = 11.8;
  const pondZ = 44.5;
  const pondY = terrainHeightAt(track, pondX, pondZ);
  const pondGroup = new THREE.Group();
  pondGroup.position.set(pondX, pondY + 0.08, pondZ);
  const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.4, 0.14, 20),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.1, metalness: 0.25 })
  );
  pondGroup.add(pondWater);
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 });
  for (const [lx, lz, lr] of [
    [-1.4, 0.8, 0.85],
    [1.2, -1.0, 0.95],
    [0.2, 1.5, 0.72],
  ]) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr, 0.06, 12), lilyMat);
    pad.position.set(lx, 0.1, lz);
    pondGroup.add(pad);
  }
  // Sculpted cute green garden frog sitting on a stepping stone
  const stone = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 0.45, 10), cliffRockMat);
  stone.position.set(-1.6, 0.22, -0.8);
  const frogMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.35 });
  const frogBody = new THREE.Mesh(new THREE.SphereGeometry(0.62, 12, 10), frogMat);
  frogBody.scale.set(1.1, 0.82, 1.0);
  frogBody.position.set(-1.6, 0.85, -0.8);
  const frogEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  frogEyeL.position.set(-1.92, 1.32, -0.42);
  const frogEyeR = frogEyeL.clone();
  frogEyeR.position.x = -1.28;
  pondGroup.add(stone, frogBody, frogEyeL, frogEyeR);
  sunsetShowdownGroup.add(pondGroup);

  group.add(sunsetShowdownGroup);

  // =========================================================================
  // 2. GIANT WOODEN DOMINO CASCADE SHORTCUT (Castle Quarry Cut, x ≈ 16, z ≈ -64)
  // =========================================================================
  const dominoBaseX = 16;
  const dominoBaseZ = -64;
  const dominoTriggerPos = { x: dominoBaseX, z: dominoBaseZ, radius: 5.2 };
  const dominoPivots: THREE.Group[] = [];
  const dominoPalette = [0xfacc15, 0xef4444, 0x3b82f6, 0x22c55e, 0xf97316, 0xa855f7, 0x06b6d4];

  for (let i = 0; i < 7; i++) {
    const px = dominoBaseX + i * 2.15;
    const pz = dominoBaseZ - i * 1.15;
    const py = terrainHeightAt(track, px, pz);
    const pivot = new THREE.Group();
    pivot.position.set(px, py, pz);
    pivot.rotation.y = 0.48;

    const isLead = i === 0;
    const dMat = new THREE.MeshStandardMaterial({
      color: dominoPalette[i % dominoPalette.length],
      emissive: isLead ? 0xf59e0b : 0x000000,
      emissiveIntensity: isLead ? 0.55 : 0,
      roughness: 0.4,
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.8, 0.48), dMat);
    slab.position.y = 1.9;
    slab.castShadow = castShadow;
    pivot.add(slab);

    // Classic ivory domino pips
    const pipMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const pyOff of [1.1, 2.7]) {
      const pip = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.54, 10), pipMat);
      pip.rotation.x = Math.PI / 2;
      pip.position.set(0, pyOff, 0);
      pivot.add(pip);
    }

    group.add(pivot);
    dominoPivots.push(pivot);
  }

  // =========================================================================
  // 3. SECRET WATERFALL CRYSTAL GROTTO CAVE & WATER GEYSER LAUNCH PAD!
  // =========================================================================
  const caveX = 6;
  const caveZ = -88;
  const caveY = Math.max(-0.3, terrainHeightAt(track, caveX, caveZ));
  const caveGroup = new THREE.Group();
  caveGroup.position.set(caveX, caveY, caveZ);

  // Sculpted stone grotto cavern arch behind the Castle Cliff waterfall
  const caveArch = new THREE.Mesh(new THREE.TorusGeometry(6.8, 2.1, 8, 14, Math.PI), cliffRockMat);
  caveArch.scale.set(1.15, 0.95, 1.9);
  caveGroup.add(caveArch);

  // Bioluminescent Turquoise Crystal Clusters lighting the secret grotto!
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.45,
    roughness: 0.18,
    metalness: 0.3,
  });
  const crystalCoords: Array<[number, number, number, number]> = [
    [-4.8, 1.4, -1.5, 1.3],
    [4.6, 1.2, -1.2, 1.4],
    [-2.5, 2.0, -4.2, 1.6],
    [2.8, 1.7, -4.0, 1.25],
    [0, 1.6, -5.2, 1.8],
  ];
  for (const [cx, cy, cz, sc] of crystalCoords) {
    const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.85 * sc, 0), crystalMat);
    crys.scale.set(0.55, 1.8, 0.55);
    crys.position.set(cx, cy, cz);
    crys.rotation.set(0.18, cx, -cx * 0.08);
    caveGroup.add(crys);
  }

  // Swirling Crystal Geyser Launch Pad inside the Waterfall Cave!
  const geyserRing = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.22, 10, 24), crystalMat);
  geyserRing.rotation.x = Math.PI / 2;
  geyserRing.position.set(0, 0.35, -1.2);
  caveGroup.add(geyserRing);

  const geyserCore = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 2.2, 3.8, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
    })
  );
  geyserCore.position.set(0, 2.0, -1.2);
  caveGroup.add(geyserCore);
  group.add(caveGroup);

  const waterfallGeyserPos = { x: caveX, z: caveZ - 1.2, radius: 4.5 };

  // =========================================================================
  // 4. LAP-3 EVOLVING CHAMPIONSHIP SKYWAY STUNT LAUNCH BRIDGE (u = 0.70)
  // =========================================================================
  const sSky = sampleTrackAtU(track, 0.7);
  const skyGroup = new THREE.Group();
  skyGroup.position.set(sSky.pos.x, sSky.pos.y, sSky.pos.z);
  const skyMatBasis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(sSky.right.x, sSky.right.y, sSky.right.z),
    new THREE.Vector3(sSky.up.x, sSky.up.y, sSky.up.z),
    new THREE.Vector3(sSky.tangent.x, sSky.tangent.y, sSky.tangent.z)
  );
  skyGroup.quaternion.setFromRotationMatrix(skyMatBasis);

  const skyRampMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xfacc15,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    metalness: 0.55,
  });
  const skyRampPivot = new THREE.Group();
  skyRampPivot.position.set(0, -1.6, 0); // Hidden below deck until Lap 3!
  const skyWedge = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 9.2), skyRampMat);
  skyWedge.rotation.x = -0.24;
  skyWedge.position.set(0, 1.15, 0);
  skyRampPivot.add(skyWedge);

  for (const side of [-3.6, 3.6]) {
    const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), goldTrimMat);
    beacon.position.set(side, 2.8, 3.6);
    skyRampPivot.add(beacon);
  }
  skyGroup.add(skyRampPivot);
  group.add(skyGroup);

  const skywayBoostRampPos = { x: sSky.pos.x, z: sSky.pos.z, radius: 5.5 };

  // =========================================================================
  // 5. 8 COLLECTIBLE 5-POINTED GOLDEN 3D STARS ACROSS SUNSHINE VALLEY
  // =========================================================================
  const starEntries: Array<{ id: string; obj: THREE.Group; baseY: number }> = [];
  const starGeo = createFivePointStarGeo(1.05, 0.48, 0.32);
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.35,
    metalness: 0.82,
    roughness: 0.14,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });

  for (const sc of VALLEY_STAR_CORES) {
    const stGroup = new THREE.Group();
    const ground = Math.max(0, terrainHeightAt(track, sc.x, sc.z));
    const baseY = sc.elevatedY !== undefined ? sc.elevatedY + sc.yOffset : ground + sc.yOffset;
    stGroup.position.set(sc.x, baseY, sc.z);

    const core = new THREE.Mesh(starGeo, starMat);
    stGroup.add(core);

    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.45, 0.08, 6, 22), haloMat);
    stGroup.add(halo);

    group.add(stGroup);
    starEntries.push({ id: sc.id, obj: stGroup, baseY });
  }

  // =========================================================================
  // 6. LIVING MINIATURE CIVILIZATION: BUTTERFLIES & CRYSTAL CREEK SAILBOATS
  // =========================================================================
  const butterflies: Array<{
    pivot: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    cx: number;
    cy: number;
    cz: number;
    radius: number;
    phase: number;
    speed: number;
  }> = [];

  const bfColors = [0xfacc15, 0x38bdf8, 0xf472b6, 0xfb923c, 0xa855f7];
  const wingGeo = new THREE.PlaneGeometry(0.38, 0.28);
  for (let i = 0; i < 20; i++) {
    const s = sampleTrackAtU(track, (i / 20 + 0.03) % 1);
    const side = i % 2 === 0 ? 1 : -1;
    const out = s.width * 0.5 + 4.5 + (i % 4) * 2.5;
    const cx = s.pos.x + s.right.x * side * out;
    const cz = s.pos.z + s.right.z * side * out;
    const cy = Math.max(1.2, terrainHeightAt(track, cx, cz) + 2.0);

    const bfMat = new THREE.MeshBasicMaterial({
      color: bfColors[i % bfColors.length],
      side: THREE.DoubleSide,
    });
    const pivot = new THREE.Group();
    const lw = new THREE.Mesh(wingGeo, bfMat);
    lw.position.x = -0.19;
    const rw = new THREE.Mesh(wingGeo, bfMat);
    rw.position.x = 0.19;
    pivot.add(lw, rw);
    pivot.position.set(cx, cy, cz);
    group.add(pivot);

    butterflies.push({
      pivot,
      leftWing: lw,
      rightWing: rw,
      cx,
      cy,
      cz,
      radius: 2.2 + (i % 3) * 1.1,
      phase: i * 1.37,
      speed: 0.75 + (i % 4) * 0.22,
    });
  }

  // 3 Tiny Wooden Toy Sailboats bobbing along Crystal Creek!
  const sailboats: Array<{ obj: THREE.Group; baseZ: number; phase: number }> = [];
  const sailColors = [0xef4444, 0x38bdf8, 0xfacc15];
  for (let i = 0; i < 3; i++) {
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.48, 2.2), woodPlankMat);
    hull.position.y = 0.15;
    boat.add(hull);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.1, 6), timberDarkMat);
    mast.position.y = 1.25;
    boat.add(mast);
    const sail = new THREE.Mesh(
      new THREE.ConeGeometry(0.85, 1.75, 3),
      new THREE.MeshStandardMaterial({ color: sailColors[i], roughness: 0.45 })
    );
    sail.position.set(0, 1.4, 0.18);
    sail.rotation.y = Math.PI / 2;
    boat.add(sail);

    const baseZ = -62 + i * 34;
    boat.position.set(creekCenterX(baseZ), -0.45, baseZ);
    group.add(boat);
    sailboats.push({ obj: boat, baseZ, phase: i * 2.1 });
  }

  return {
    group,
    drawbridgeLowered: () => drawbridgeTriggered,
    dominoesCleared: () => dominoesTriggered,
    skywayFinalLapOpen: () => skywayOpen,
    triggerDrawbridge: () => {
      drawbridgeTriggered = true;
    },
    triggerDominoes: () => {
      dominoesTriggered = true;
    },
    setEvolutionLap: (lap: number) => {
      if (lap >= 2) drawbridgeTriggered = true;
      if (lap >= 3) skywayOpen = true;
    },
    setSunsetMode: (enabled: boolean) => {
      sunsetShowdownGroup.visible = enabled;
    },
    syncCollectedStars: (collectedIds: string[]) => {
      const set = new Set(collectedIds);
      for (const st of starEntries) {
        st.obj.visible = !set.has(st.id);
      }
    },
    resetForRace: () => {
      drawbridgeTriggered = false;
      drawbridgeAngle = 1.02;
      dominoesTriggered = false;
      dominoTime = 0;
      skywayOpen = false;
      skywayLift = 0;
      dbPivot.rotation.x = -drawbridgeAngle;
      for (const d of dominoPivots) d.rotation.z = 0;
      skyRampPivot.position.y = -1.6;
      skyRampPivot.visible = false;
    },
    getTriggerGeometry: () => ({
      pressurePlatePos: { x: platePos.x, z: platePos.z, radius: 3.4 },
      dominoTriggerPos,
      waterfallGeyserPos,
      skywayBoostRampPos,
    }),
    applyToLivingFrame: (base: LivingCircuitFrame, isFreeDrive: boolean) => ({
      ...base,
      drawbridgeLowered: drawbridgeTriggered,
      dominoesCleared: dominoesTriggered,
      skywayFinalLapOpen: skywayOpen,
      isFreeDrive,
      pressurePlatePos: { x: platePos.x, z: platePos.z, radius: 3.4 },
      dominoTriggerPos,
      waterfallGeyserPos,
      skywayBoostRampPos,
    }),
    update: (timeSec: number, dt: number) => {
      // 1. Pressure plate glow & mechanical drawbridge lowering animation
      plateMat.emissiveIntensity = drawbridgeTriggered ? 0.2 : 0.9 + Math.sin(timeSec * 6) * 0.45;
      const targetAngle = drawbridgeTriggered ? 0 : 1.02;
      const prevAngle = drawbridgeAngle;
      drawbridgeAngle += (targetAngle - drawbridgeAngle) * Math.min(1, dt * 2.8);
      dbPivot.rotation.x = -drawbridgeAngle;
      const gearDelta = (prevAngle - drawbridgeAngle) * 4.5;
      for (const g of dbGears) g.rotation.x += gearDelta;

      // 2. Domino Sequential Cascade Animation!
      if (dominoesTriggered) {
        dominoTime += dt;
        for (let i = 0; i < dominoPivots.length; i++) {
          const localT = Math.max(0, Math.min(1, (dominoTime - i * 0.14) * 3.4));
          const eased = 1 - Math.pow(1 - localT, 3);
          dominoPivots[i].rotation.z = -eased * 1.48;
        }
      }

      // 3. Waterfall Crystal Geyser swirl
      geyserRing.rotation.z = timeSec * 2.4;
      geyserCore.rotation.y = -timeSec * 3.2;
      geyserCore.scale.y = 0.88 + Math.sin(timeSec * 7.5) * 0.18;

      // 4. Lap-3 Evolving Skyway Stunt Bridge deployment!
      skyRampPivot.visible = skywayOpen || skywayLift > 0.05;
      const targetLift = skywayOpen ? 1 : 0;
      skywayLift += (targetLift - skywayLift) * Math.min(1, dt * 3.2);
      skyRampPivot.position.y = -1.6 + skywayLift * 1.65;
      skyRampMat.emissiveIntensity = skywayOpen ? 0.85 + Math.sin(timeSec * 8) * 0.35 : 0.1;

      // 5. Spinning Floating Golden Star Cores
      for (let i = 0; i < starEntries.length; i++) {
        const st = starEntries[i];
        if (!st.obj.visible) continue;
        st.obj.rotation.y = timeSec * 2.2 + i;
        st.obj.position.y = st.baseY + Math.sin(timeSec * 3.1 + i) * 0.32;
      }

      // 6. Fluttering Meadow Butterflies
      for (const bf of butterflies) {
        const a = timeSec * bf.speed + bf.phase;
        bf.pivot.position.set(
          bf.cx + Math.cos(a) * bf.radius,
          bf.cy + Math.sin(a * 2.1) * 0.65,
          bf.cz + Math.sin(a) * bf.radius
        );
        bf.pivot.rotation.y = -a;
        const flap = Math.sin(timeSec * 18 + bf.phase) * 0.72;
        bf.leftWing.rotation.y = flap;
        bf.rightWing.rotation.y = -flap;
      }

      // 7. Crystal Creek Miniature Sailboats gently bobbing & drifting
      for (const sb of sailboats) {
        const z = sb.baseZ + Math.sin(timeSec * 0.25 + sb.phase) * 7.5;
        sb.obj.position.set(creekCenterX(z) + Math.cos(sb.phase) * 2.2, -0.42 + Math.sin(timeSec * 2.4 + sb.phase) * 0.06, z);
        sb.obj.rotation.z = Math.sin(timeSec * 1.8 + sb.phase) * 0.08;
        sb.obj.rotation.y = Math.cos(timeSec * 0.25 + sb.phase) * 0.25;
      }
    },
  };
}
