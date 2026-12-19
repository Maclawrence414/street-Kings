import test from 'node:test';
import assert from 'node:assert/strict';
import { CARS } from './data/cars';
import { DRIVERS } from './data/drivers';
import {
  applyRaceResultToSave,
  calculateRaceRewards,
  createInitialSaveData,
  evaluateSeriesRound,
  getEffectiveCarStats,
  getLevelFromXp,
  getUpgradeCost,
  sanitizeSaveData,
} from './storage';

test('tournament knockout eliminates below cutoff and awards Grand Final cup on 1st place', () => {
  const ko = evaluateSeriesRound({
    mode: 'tournament',
    roundIndex: 0,
    playerPosition: 5,
    eliminatedOut: false,
    prevPlayerPoints: 0,
    prevAiPoints: {},
    standings: [],
  });
  assert.equal(ko.seriesFinished, true);
  assert.equal(ko.seriesWon, false);

  const advance = evaluateSeriesRound({
    mode: 'tournament',
    roundIndex: 1,
    playerPosition: 2,
    eliminatedOut: false,
    prevPlayerPoints: 10,
    prevAiPoints: {},
    standings: [],
  });
  assert.equal(advance.seriesFinished, false);

  const cupWin = evaluateSeriesRound({
    mode: 'tournament',
    roundIndex: 2,
    playerPosition: 1,
    eliminatedOut: false,
    prevPlayerPoints: 17,
    prevAiPoints: {},
    standings: [],
  });
  assert.equal(cupWin.seriesFinished, true);
  assert.equal(cupWin.seriesWon, true);
  assert.equal(cupWin.bonusCash, 24000);
});

test('content counts meet specifications', () => {
  assert.ok(CARS.length >= 20, 'Should have at least 20 cars');
  assert.ok(DRIVERS.length >= 12, 'Should have at least 12 drivers');
  const male = DRIVERS.filter((d) => d.gender === 'male').length;
  const female = DRIVERS.filter((d) => d.gender === 'female').length;
  assert.ok(male >= 5 && female >= 5, 'Should include both male and female drivers');
});

test('corrupted save data recovers safely to valid defaults', () => {
  const recovered = sanitizeSaveData({
    cash: -500,
    ownedCarIds: ['non_existent_car'],
    selectedCarId: 'invalid',
    upgrades: { apex_civic_r: { engine: 99, turbo: -3 } },
  });
  assert.equal(recovered.cash, 2500);
  assert.deepEqual(recovered.ownedCarIds, [CARS[0].id]);
  assert.equal(recovered.selectedCarId, CARS[0].id);
  assert.equal(recovered.upgrades[CARS[0].id].engine, 5);
  assert.equal(recovered.upgrades[CARS[0].id].turbo, 0);
});

test('upgrades measurably improve effective car stats and cost increases per level', () => {
  const base = getEffectiveCarStats(CARS[0].id);
  const upgraded = getEffectiveCarStats(CARS[0].id, {
    engine: 3,
    turbo: 2,
    tires: 2,
    brakes: 2,
    transmission: 3,
    handling: 2,
    nitro: 3,
  });
  assert.ok(upgraded.topSpeed > base.topSpeed);
  assert.ok(upgraded.acceleration > base.acceleration);
  assert.ok(upgraded.handling > base.handling);
  assert.ok(upgraded.braking > base.braking);
  assert.ok(upgraded.nitro > base.nitro);
  assert.ok(getUpgradeCost('engine', 1) > getUpgradeCost('engine', 0));
});

test('race rewards, XP leveling, and save persistence calculate accurately', () => {
  const rewards = calculateRaceRewards({
    modeId: 'quickRace',
    position: 1,
    totalRacers: 6,
    coinsCollected: 10,
    crashes: 0,
    eliminatedOut: false,
    bountyCash: 0,
    driverId: DRIVERS[0].id,
  });
  assert.equal(rewards.baseRewardCash, 5000);
  assert.equal(rewards.coinBonusCash, 900);
  assert.equal(rewards.cleanBonusCash, 1000);
  assert.equal(rewards.totalCashEarned, 6900);

  const initial = createInitialSaveData();
  const { updated, leveledUpFrom, leveledUpTo } = applyRaceResultToSave(initial, {
    won: true,
    position: 1,
    totalRacers: 6,
    modeId: 'quickRace',
    trackId: 'neon_city',
    raceTimeSec: 72.4,
    topSpeedKmh: 245,
    coinsCollected: 10,
    crashes: 0,
    baseRewardCash: rewards.baseRewardCash,
    coinBonusCash: rewards.coinBonusCash,
    cleanBonusCash: rewards.cleanBonusCash,
    bountyCash: 0,
    totalCashEarned: rewards.totalCashEarned,
    xpEarned: rewards.xpEarned,
    standings: [],
    eliminatedOut: false,
  });

  assert.equal(leveledUpFrom, 1);
  assert.ok(leveledUpTo >= 2);
  assert.equal(updated.cash, initial.cash + rewards.totalCashEarned);
  assert.equal(updated.counters.wins, 1);
  assert.equal(updated.bestTrackTimes.neon_city, 72.4);
  assert.equal(getLevelFromXp(updated.xp).level, leveledUpTo);
});
