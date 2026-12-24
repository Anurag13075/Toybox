import * as THREE from 'three';
import { GameTextureSet } from './textures';

export interface GarageWorkshopDiorama {
  root: THREE.Group;
  turntable: THREE.Group;
  carAnchor: THREE.Group;
  stageOrigin: THREE.Vector3;
  update: (timeSec: number, dt: number, manualYawOffset: number) => void;
  dispose: () => void;
}

/**
 * Builds the sunlit 3D wooden shed workbench diorama for the interactive RC Garage showcase:
 * - Weathered plank timber workbench with round beveled wooden turntable
 * - Sunlit shed back & side walls with framed backyard window & warm sunlight shaft
 * - RC pistol-grip transmitter on the left; LiPo battery packs (XT60 plugs), wrench, spare knobby tires & coil spring on the right
 * - Back wall pegboard/shelf with hobby paint cans, parts boxes, and RC blueprints
 */
export function buildGarageWorkshopDiorama(textures: GameTextureSet): GarageWorkshopDiorama {
  const stageOrigin = new THREE.Vector3(0, -120, 0);
  const root = new THREE.Group();
  root.position.copy(stageOrigin);
  root.visible = false;

  const benchWoodMat = new THREE.MeshStandardMaterial({
    map: textures.workbenchWoodMap,
    roughness: 0.72,
    metalness: 0.05,
  });
  const wallWoodMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    color: 0xa47148,
    roughness: 0.84,
    metalness: 0.04,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankMap,
    color: 0x6b4423,
    roughness: 0.86,
  });
  const turntableMat = new THREE.MeshStandardMaterial({
    map: textures.workbenchWoodMap,
    color: 0xc28a56,
    roughness: 0.56,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9a036,
    metalness: 0.82,
    roughness: 0.28,
  });
  const matteBlackMat = new THREE.MeshStandardMaterial({
    color: 0x181e28,
    roughness: 0.62,
    metalness: 0.22,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4f0,
    metalness: 0.9,
    roughness: 0.18,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1a1f28,
    roughness: 0.9,
    bumpMap: textures.tireTreadBump,
    bumpScale: 0.07,
  });
  const yellowSpringMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.58,
    roughness: 0.26,
  });

  // 1. Main Wooden Workbench Tabletop
  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(16, 0.6, 10), benchWoodMat);
  benchTop.position.set(0, -0.3, 0);
  benchTop.receiveShadow = true;
  root.add(benchTop);

  // Front beveled workbench fascia
  const benchEdge = new THREE.Mesh(new THREE.BoxGeometry(16.1, 0.72, 0.25), darkTimberMat);
  benchEdge.position.set(0, -0.36, 4.95);
  root.add(benchEdge);

  // 2. Round Beveled Wooden Turntable Platform
  const turntable = new THREE.Group();
  turntable.position.set(0, 0, 0);
  root.add(turntable);

  const tableBase = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.52, 0.16, 44), darkTimberMat);
  tableBase.position.y = 0.08;
  tableBase.receiveShadow = true;
  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(2.26, 2.34, 0.1, 44), turntableMat);
  tableTop.position.y = 0.19;
  tableTop.receiveShadow = true;
  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(2.28, 0.032, 10, 48), brassMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.23;
  turntable.add(tableBase, tableTop, trimRing);

  const carAnchor = new THREE.Group();
  carAnchor.position.set(0, 0.24, 0);
  turntable.add(carAnchor);

  // 3. Sunlit Wooden Shed Walls & Framed Backyard Window
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(18, 9.5, 0.4), wallWoodMat);
  backWall.position.set(0, 4.2, -4.6);
  backWall.receiveShadow = true;
  root.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9.5, 11), wallWoodMat);
  leftWall.position.set(-7.8, 4.2, 0.4);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 9.5, 11), wallWoodMat);
  rightWall.position.set(7.8, 4.2, 0.4);
  root.add(leftWall, rightWall);

  // Framed sunlit window on the back-left looking out to golden backyard light
  const winGroup = new THREE.Group();
  winGroup.position.set(-3.1, 3.2, -4.34);
  const winGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 2.7),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4 })
  );
  const winSky = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 1.3),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd })
  );
  winSky.position.set(0, 0.65, 0.01);
  const winGarden = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 1.25),
    new THREE.MeshBasicMaterial({ color: 0x7bc943 })
  );
  winGarden.position.set(0, -0.65, 0.01);
  winGroup.add(winGlow, winSky, winGarden);

  // Window mullions & wooden trim
  for (const [bx, by, bw, bh] of [
    [0, 1.4, 3.9, 0.18],
    [0, -1.4, 3.9, 0.18],
    [-1.86, 0, 0.18, 2.9],
    [1.86, 0, 0.18, 2.9],
    [0, 0, 3.6, 0.1],
    [0, 0, 0.1, 2.7],
  ]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.16), darkTimberMat);
    bar.position.set(bx, by, 0.06);
    winGroup.add(bar);
  }
  root.add(winGroup);

  // Soft volumetric sunbeam plane streaming from window onto turntable
  const sunbeam = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 6.2),
    new THREE.MeshBasicMaterial({
      color: 0xffe9a6,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  sunbeam.position.set(-1.3, 2.0, -2.0);
  sunbeam.rotation.set(-0.35, 0.45, -0.25);
  root.add(sunbeam);

  // 4. Back Wall Shelf, Paint Cans, Blueprint & Tool Pegboard (Right of Window)
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 0.85), darkTimberMat);
  shelf.position.set(2.9, 3.1, -4.05);
  root.add(shelf);
  for (const sx of [0.8, 5.0]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.72), matteBlackMat);
    bracket.position.set(sx, 2.78, -4.1);
    root.add(bracket);
  }

  // Hobby spray paint cans & jars on the shelf
  const canColors = [0x84cc16, 0xef4444, 0xfacc15, 0x0ea5e9, 0xf97316, 0xa855f7];
  canColors.forEach((col, i) => {
    const can = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.52 + (i % 2) * 0.14, 14),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.28, metalness: 0.35 })
    );
    can.position.set(0.8 + i * 0.44, 3.45, -4.0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.13, 0.12, 12), matteBlackMat);
    cap.position.set(0.8 + i * 0.44, 3.77 + (i % 2) * 0.07, -4.0);
    root.add(can, cap);
  });

  // Cardboard spare parts box on shelf
  const partsBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.75, 0.65),
    new THREE.MeshStandardMaterial({ color: 0xc89a64, roughness: 0.88 })
  );
  partsBox.position.set(4.5, 3.55, -4.02);
  root.add(partsBox);

  // Pinned RC Blueprint sheet on back wall below shelf
  const bpFrame = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 1.45),
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.7 })
  );
  bpFrame.position.set(2.5, 1.65, -4.36);
  const bpGrid = new THREE.Mesh(
    new THREE.PlaneGeometry(2.26, 1.22),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
  );
  bpGrid.position.set(2.5, 1.65, -4.34);
  root.add(bpFrame, bpGrid);

  // 5. Left Workbench Props: RC Pistol-Grip Transmitter + Screwdrivers
  const txGroup = new THREE.Group();
  txGroup.position.set(-3.25, 0.0, 1.35);
  txGroup.rotation.y = 0.52;
  const txBase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.95), matteBlackMat);
  txBase.position.y = 0.08;
  const txGrip = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.88, 0.34), matteBlackMat);
  txGrip.position.set(0, 0.5, 0.12);
  txGrip.rotation.x = -0.18;
  const txHead = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.52, 0.98), matteBlackMat);
  txHead.position.set(0, 1.06, -0.02);
  const txScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.48, 0.24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  txScreen.position.set(0, 1.15, 0.48);
  const txWheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 20), rubberMat);
  txWheelHub.rotation.z = Math.PI / 2;
  txWheelHub.position.set(0.44, 1.02, 0.08);
  const txWheelRim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 16), yellowSpringMat);
  txWheelRim.rotation.z = Math.PI / 2;
  txWheelRim.position.set(0.44, 1.02, 0.08);
  const txAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.65, 10), matteBlackMat);
  txAnt.position.set(-0.22, 1.56, -0.32);
  txGroup.add(txBase, txGrip, txHead, txScreen, txWheelHub, txWheelRim, txAnt);
  root.add(txGroup);

  // Red & Yellow Screwdrivers near left foreground
  const sdHandle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.08, 0.46, 12),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.35 })
  );
  sdHandle.rotation.z = Math.PI / 2;
  sdHandle.rotation.y = 0.38;
  sdHandle.position.set(-2.35, 0.09, 2.38);
  const sdShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 8), alloyMat);
  sdShaft.rotation.z = Math.PI / 2;
  sdShaft.rotation.y = 0.38;
  sdShaft.position.set(-1.82, 0.09, 2.58);
  root.add(sdHandle, sdShaft);

  // 6. Right Workbench Props: LiPo Battery Packs with XT60 Plugs + Wrench + Spare Knobby Tires + Yellow Coil Spring
  const redWireMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const xt60Mat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 });
  for (let b = 0; b < 2; b++) {
    const lipo = new THREE.Group();
    lipo.position.set(2.95 + b * 0.45, 0.2 + b * 0.36, 0.65 - b * 0.35);
    lipo.rotation.y = -0.32 + b * 0.25;
    const pack = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 0.56), matteBlackMat);
    const label = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, 0.02, 0.38),
      new THREE.MeshStandardMaterial({ color: b === 0 ? 0xfacc15 : 0x38bdf8, roughness: 0.35 })
    );
    label.position.y = 0.18;
    const wireR = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.46, 8), redWireMat);
    wireR.rotation.z = Math.PI / 2;
    wireR.position.set(-0.74, 0.02, 0.08);
    const plug = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.16), xt60Mat);
    plug.position.set(-0.98, 0.02, 0.05);
    lipo.add(pack, label, wireR, plug);
    root.add(lipo);
  }

  // Open-end Metal Wrench on workbench
  const wrench = new THREE.Group();
  wrench.position.set(2.45, 0.04, 1.95);
  wrench.rotation.y = 0.48;
  const wBar = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.16), alloyMat);
  const wHead1 = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.055, 8, 16, Math.PI * 1.4), alloyMat);
  wHead1.rotation.x = Math.PI / 2;
  wHead1.position.x = -0.66;
  const wHead2 = wHead1.clone();
  wHead2.position.x = 0.66;
  wHead2.rotation.z = Math.PI;
  wrench.add(wBar, wHead1, wHead2);
  root.add(wrench);

  // Spare Knobby RC Tires resting on right side of bench
  const spareTireGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.44, 24);
  const spareRimGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.46, 16);
  for (let t = 0; t < 2; t++) {
    const spare = new THREE.Group();
    spare.add(new THREE.Mesh(spareTireGeo, rubberMat), new THREE.Mesh(spareRimGeo, matteBlackMat));
    if (t === 0) {
      spare.position.set(3.85, 0.22, 1.85);
    } else {
      spare.position.set(4.15, 0.65, 1.55);
      spare.rotation.set(0.32, 0.4, 0.48);
    }
    root.add(spare);
  }

  // Spare Yellow Helical Coilover Spring resting next to the tires
  const coilPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const a = t * 5 * Math.PI * 2;
    coilPts.push(new THREE.Vector3(Math.cos(a) * 0.16, (t - 0.5) * 0.72, Math.sin(a) * 0.16));
  }
  const spareSpring = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coilPts), 46, 0.038, 8, false),
    yellowSpringMat
  );
  spareSpring.position.set(3.15, 0.2, 2.25);
  spareSpring.rotation.set(Math.PI / 2, 0.3, 0.6);
  root.add(spareSpring);

  // 7. Dedicated Warm Sunlit Workshop Lighting (Active inside Garage stage)
  const keyLight = new THREE.PointLight(0xffebc2, 42, 24, 1.4);
  keyLight.position.set(-2.8, 4.6, 2.4);
  const fillLight = new THREE.PointLight(0xdbeafe, 18, 22, 1.5);
  fillLight.position.set(4.2, 3.2, 3.8);
  const rimLight = new THREE.PointLight(0xfde68a, 24, 20, 1.4);
  rimLight.position.set(0.4, 3.6, -2.6);
  root.add(keyLight, fillLight, rimLight);

  let spinAngle = -0.58;

  return {
    root,
    turntable,
    carAnchor,
    stageOrigin,
    update: (_timeSec: number, dt: number, manualYawOffset: number) => {
      spinAngle += dt * 0.34;
      turntable.rotation.y = spinAngle + manualYawOffset;
    },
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
