import assert from 'node:assert/strict';
import test from 'node:test';
import { createVehicleState, stepVehiclePhysics } from './physics';
import {
  computeLicenseRank,
  computeRaceBoltsReward,
  computeVehicleLevel,
  evaluateRaceMedal,
  formatExploreTime,
  formatHudTimer,
  formatRaceTime,
  getEffectiveVehicleStats,
  getGarageBreakdown,
  getLapEvolutionLabel,
  getUpgradeCost,
  parseSaveProfile,
  parseSettings,
} from './rules';
import {
  buildTrackData,
  getZoneNameAtU,
  projectPointToTrack,
  sampleElevatedDeckHeight,
  sampleLoopTransform,
} from './trackMath';
import { DEFAULT_SAVE, VEHICLE_SPECS } from './types';

test('formatRaceTime formats valid times and handles null gracefully', () => {
  assert.equal(formatRaceTime(null), '--:--.---');
  assert.equal(formatRaceTime(46.298), '00:46.298');
  assert.equal(formatRaceTime(125.005), '02:05.005');
});

test('evaluateRaceMedal and Driver License Rank progress cleanly', () => {
  assert.equal(evaluateRaceMedal('grand_prix', 1, 95), 'gold');
  assert.equal(evaluateRaceMedal('grand_prix', 2, 95), 'silver');
  assert.equal(evaluateRaceMedal('train_duel', 1, 55), 'gold');
  assert.equal(evaluateRaceMedal('rival_showdown', 1, 58), 'gold');

  const rookie = computeLicenseRank(DEFAULT_SAVE);
  assert.equal(rookie.rank, 'Rookie');

  const master = computeLicenseRank({
    ...DEFAULT_SAVE,
    trophies: 12,
    collectedStars: ['a', 'b', 'c', 'd'],
    discoveredLandmarks: ['x', 'y'],
    rivalsDefeated: ['ai_bolt', 'ai_pixel'],
    trainDuelWins: 2,
  });
  assert.equal(master.rank, 'Toybox Legend');
});

test('evolving lap labels progress across Lap 1, Lap 2, and Final Lap', () => {
  assert.match(getLapEvolutionLabel(1, 'grand_prix'), /LAP 1/);
  assert.match(getLapEvolutionLabel(2, 'grand_prix'), /SANDCASTLE|LOOP/);
  assert.match(getLapEvolutionLabel(3, 'grand_prix'), /SKYWAY/);
});

test('parseSaveProfile and parseSettings fall back cleanly on corrupted data', () => {
  const save = parseSaveProfile('{broken');
  assert.equal(save.selectedVehicle, 'thunder_buggy');
  assert.equal(save.collectedStars.length, 0);

  const settings = parseSettings('{"cameraPreset":"legacy_hood"}');
  assert.equal(settings.cameraPreset, 'hero');
});

test('trackMath projects start point cleanly and names all valley zones', () => {
  const track = buildTrackData('sunshine_gp');
  assert.ok(track.totalLength > 300);
  const proj = projectPointToTrack(track, track.samples[0].pos.x, track.samples[0].pos.z);
  assert.equal(proj.onRoad, true);
  assert.equal(getZoneNameAtU(0.02), 'Racing Festival');
  assert.equal(getZoneNameAtU(0.52), 'Castle Summit Viaduct');
});

test('Living Playground pressure plate triggers mechanical drawbridge and awards Flow', () => {
  const track = buildTrackData('sunshine_gp');
  const car = createVehicleState('player', 'thunder_buggy', track, 0.23, 0);
  car.vx = 0;
  car.vz = -18;
  car.speed = 18;

  stepVehiclePhysics(
    car,
    { throttle: 1, brake: 0, steer: 0, drift: false, boost: false },
    track,
    0.03,
    5.0,
    3,
    true,
    {
      windmillSurgeActive: false,
      drawbridgeLowered: false,
      dominoesCleared: false,
      skywayFinalLapOpen: false,
      pressurePlatePos: { x: car.x, z: car.z, radius: 3.4 },
    }
  );

  assert.equal(car.justTriggeredDrawbridge, true);
  assert.ok(car.totalFlowScore >= 220);
});

test('Airborne 360 spin awards Air Trick points and landing bonus', () => {
  const track = buildTrackData('sunshine_gp');
  const car = createVehicleState('player', 'thunder_buggy', track, 0.11, 0);
  car.grounded = false;
  car.y += 4.5;
  car.vy = 2.0;
  car.airTime = 0.2;

  for (let i = 0; i < 35; i++) {
    stepVehiclePhysics(
      car,
      { throttle: 1, brake: 0, steer: 1, drift: false, boost: false },
      track,
      0.035,
      6.0 + i * 0.035,
      3,
      true
    );
  }
  assert.ok(car.totalFlowScore >= 280, 'Completed airborne spin should award Flow points');
});

test('wall-scraping blocks Flow energy gain and drift boosting (bug fix regression test)', () => {
  const track = buildTrackData('sunshine_gp');
  const car = createVehicleState('player', 'thunder_buggy', track, 0.02, 0);
  car.x += 22;
  car.vx = 25;
  car.vz = -25;
  car.flowEnergy = 40;

  stepVehiclePhysics(
    car,
    { throttle: 1, brake: 0, steer: 1, drift: true, boost: true },
    track,
    0.03,
    1.0,
    3,
    true
  );

  assert.ok(car.wallContactTimer > 0, 'wallContactTimer should activate on barrier contact');
  assert.equal(car.isDrifting, false, 'drifting must not charge against walls');
  assert.equal(car.totalFlowScore, 0, 'wall scraping must not grant Flow score');
});

test('Garage tuning upgrade costs, Bolts rewards, and save clamping work deterministically', () => {
  assert.equal(getUpgradeCost(0), 120);
  assert.equal(getUpgradeCost(1), 260);
  assert.equal(getUpgradeCost(2), 480);
  assert.equal(getUpgradeCost(3), null);

  const firstPlaceBolts = computeRaceBoltsReward('grand_prix', 1, 900, 2);
  const fourthPlaceBolts = computeRaceBoltsReward('grand_prix', 4, 0, 0);
  assert.ok(firstPlaceBolts > fourthPlaceBolts);
  assert.equal(fourthPlaceBolts, 85);

  const stats = getEffectiveVehicleStats(VEHICLE_SPECS.thunder_buggy, {
    engine: 3,
    turbo: 2,
    handling: 1,
    suspension: 2,
  });
  assert.ok(stats.statSpeed > VEHICLE_SPECS.thunder_buggy.statSpeed);
  assert.ok(stats.statSpeed <= 100);

  const hydrated = parseSaveProfile(
    JSON.stringify({
      bolts: -50,
      upgrades: { thunder_buggy: { engine: 99, turbo: -3, handling: 2, suspension: 1.9 } },
    })
  );
  assert.equal(hydrated.bolts, 0);
  assert.equal(hydrated.upgrades.thunder_buggy.engine, 3);
  assert.equal(hydrated.upgrades.thunder_buggy.turbo, 0);
  assert.equal(hydrated.upgrades.thunder_buggy.handling, 2);
  assert.equal(hydrated.upgrades.thunder_buggy.suspension, 1);
});

test('Engine tuning upgrades measurably increase straight-line acceleration in physics', () => {
  const track = buildTrackData('sunshine_gp');
  const stock = createVehicleState('stock', 'thunder_buggy', track, 0.02, 0);
  const tuned = createVehicleState('tuned', 'thunder_buggy', track, 0.02, 0);

  for (let i = 0; i < 40; i++) {
    stepVehiclePhysics(
      stock,
      { throttle: 1, brake: 0, steer: 0, drift: false, boost: false },
      track,
      0.03,
      i * 0.03,
      3,
      true
    );
    stepVehiclePhysics(
      tuned,
      { throttle: 1, brake: 0, steer: 0, drift: false, boost: false },
      track,
      0.03,
      i * 0.03,
      3,
      true,
      undefined,
      { engine: 3, turbo: 0, handling: 0, suspension: 0 }
    );
  }
  assert.ok(tuned.speed > stock.speed + 2.0, 'Lv.3 engine upgrade should accelerate faster than stock');
});

test('Workshop Garage level/breakdown and HUD timers format accurately', () => {
  assert.equal(formatHudTimer(58.74), '00:58.7');
  assert.equal(formatExploreTime(272), '04:32');
  assert.equal(getLapEvolutionLabel(2, 'rival_showdown'), 'FINAL LAP • 1v1 DUEL!');

  assert.equal(computeVehicleLevel({ engine: 0, turbo: 0, handling: 0, suspension: 0 }), 1);
  assert.equal(computeVehicleLevel({ engine: 3, turbo: 3, handling: 3, suspension: 3 }), 10);

  const bd = getGarageBreakdown(VEHICLE_SPECS.thunder_buggy, {
    engine: 2,
    turbo: 2,
    handling: 1,
    suspension: 3,
  });
  assert.ok(bd.speed >= 70 && bd.speed <= 100);
  assert.ok(bd.airTricks >= 70 && bd.airTricks <= 100);
});

test('Wooden 360° Loop-de-Loop geometry and elevated Treehouse Canopy ramps work accurately', () => {
  const track = buildTrackData('sunshine_gp');
  const startT = sampleLoopTransform(track, 0);
  const apexT = sampleLoopTransform(track, 0.5);
  assert.ok(apexT.pos.y > startT.pos.y + track.loopDef.radius * 1.8, 'Loop apex should reach top of ring');
  assert.ok(Math.abs(apexT.pitchRad - Math.PI) < 0.01, 'Loop apex should be inverted 180 degrees');

  // Verify Picnic Table Ramp climbs smoothly and Treehouse Canopy deck supports the car at high elevation
  const treeDeck = track.elevatedDecks.find((d) => d.id === 'tree_canopy_deck');
  assert.ok(treeDeck, 'Treehouse canopy deck should exist');
  const midX = (treeDeck.x0 + treeDeck.x1) * 0.5;
  const midZ = (treeDeck.z0 + treeDeck.z1) * 0.5;
  const hit = sampleElevatedDeckHeight(track, midX, midZ, treeDeck.y0 + 0.5);
  assert.ok(hit && hit.y > 7.0, 'Treehouse canopy deck should elevate car above 7.0m');

  // Engage the Wooden Loop in physics and verify full 360° traversal completes with boost + score
  const car = createVehicleState('player', 'thunder_buggy', track, track.loopDef.u, 0);
  car.vx = Math.sin(car.yaw) * 30;
  car.vz = Math.cos(car.yaw) * 30;
  car.speed = 30;
  let enteredLoop = false;
  for (let i = 0; i < 85; i++) {
    stepVehiclePhysics(
      car,
      { throttle: 1, brake: 0, steer: 0, drift: false, boost: false },
      track,
      0.03,
      i * 0.03,
      3,
      true
    );
    if (car.inLoop) enteredLoop = true;
  }
  assert.equal(enteredLoop, true, 'Fast car driving onto wooden loop should enter 360 loop');
  assert.equal(car.inLoop, false, 'Car should cleanly exit wooden loop after full 360 rotation');
  assert.ok(car.totalFlowScore >= 450, 'Completing wooden loop should award loop stunt Flow score');
});

