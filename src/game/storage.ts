import { CARS } from './data/cars';
import { DRIVERS } from './data/drivers';
import { ACHIEVEMENTS, MISSIONS, UPGRADES } from './data/progression';
import {
  CarCustomization,
  CarStats,
  CarUpgrades,
  GameModeId,
  PlayerSaveData,
  RaceResultSummary,
  UpgradeKey,
} from './types';

const STORAGE_KEY = 'street_kings_2d_save_v1';

export function createDefaultCustomization(carId: string): CarCustomization {
  const car = CARS.find((c) => c.id === carId) ?? CARS[0];
  return {
    paintColor: car.defaultColor,
    metallic: true,
    stripeStyle: 'none',
    stripeColor: car.accentColor,
    rimStyle: 'sport',
    rimColor: '#e2e8f0',
    spoilerStyle: car.rarity === 'Common' ? 'lip' : 'gtWing',
    decalStyle: 'none',
    headlightColor: 'white',
    exhaustColor: 'orange',
  };
}

export function createDefaultUpgrades(): CarUpgrades {
  return {
    engine: 0,
    turbo: 0,
    tires: 0,
    brakes: 0,
    transmission: 0,
    handling: 0,
    nitro: 0,
  };
}

export function createInitialSaveData(): PlayerSaveData {
  const starterCar = CARS[0];
  const starterDriver = DRIVERS[0];
  return {
    version: 1,
    playerName: 'Rookie King',
    cash: 2500,
    xp: 0,
    ownedCarIds: [starterCar.id],
    selectedCarId: starterCar.id,
    customizations: {
      [starterCar.id]: createDefaultCustomization(starterCar.id),
    },
    upgrades: {
      [starterCar.id]: createDefaultUpgrades(),
    },
    unlockedDriverIds: [starterDriver.id, DRIVERS[1].id],
    selectedDriverId: starterDriver.id,
    selectedHelmet: starterDriver.defaultHelmet,
    counters: {
      wins: 0,
      racesCompleted: 0,
      coins: 0,
      cleanRaces: 0,
      topSpeedKmh: 0,
      legendaryRivalsBeat: 0,
      championshipsWon: 0,
      tournamentsWon: 0,
      upgradesBought: 0,
    },
    claimedMissionIds: [],
    claimedAchievementIds: [],
    dailyRewardStreak: 0,
    lastDailyClaimDate: null,
    bestTrackTimes: {},
    completedChampionships: 0,
    completedTournaments: 0,
    settings: {
      sfxEnabled: true,
      musicEnabled: true,
      touchControls: 'auto',
      highQualityFx: true,
    },
  };
}

export function sanitizeSaveData(raw: unknown): PlayerSaveData {
  const fallback = createInitialSaveData();
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as Partial<PlayerSaveData>;

  const validCarIds = new Set(CARS.map((c) => c.id));
  const validDriverIds = new Set(DRIVERS.map((d) => d.id));

  const ownedCarIds = Array.isArray(obj.ownedCarIds)
    ? Array.from(new Set(obj.ownedCarIds.filter((id) => typeof id === 'string' && validCarIds.has(id))))
    : fallback.ownedCarIds;
  if (ownedCarIds.length === 0) ownedCarIds.push(CARS[0].id);

  const selectedCarId =
    typeof obj.selectedCarId === 'string' && ownedCarIds.includes(obj.selectedCarId)
      ? obj.selectedCarId
      : ownedCarIds[0];

  const unlockedDriverIds = Array.isArray(obj.unlockedDriverIds)
    ? Array.from(new Set(obj.unlockedDriverIds.filter((id) => typeof id === 'string' && validDriverIds.has(id))))
    : fallback.unlockedDriverIds;
  if (unlockedDriverIds.length === 0) unlockedDriverIds.push(DRIVERS[0].id);

  const selectedDriverId =
    typeof obj.selectedDriverId === 'string' && unlockedDriverIds.includes(obj.selectedDriverId)
      ? obj.selectedDriverId
      : unlockedDriverIds[0];

  const customizations: Record<string, CarCustomization> = {};
  for (const cid of ownedCarIds) {
    const existing = obj.customizations?.[cid];
    customizations[cid] = existing
      ? { ...createDefaultCustomization(cid), ...existing }
      : createDefaultCustomization(cid);
  }

  const upgrades: Record<string, CarUpgrades> = {};
  for (const cid of ownedCarIds) {
    const existing = obj.upgrades?.[cid];
    const base = createDefaultUpgrades();
    if (existing) {
      for (const key of Object.keys(base) as UpgradeKey[]) {
        const val = Number(existing[key]);
        base[key] = Number.isFinite(val) ? Math.max(0, Math.min(5, Math.floor(val))) : 0;
      }
    }
    upgrades[cid] = base;
  }

  return {
    version: 1,
    playerName:
      typeof obj.playerName === 'string' && obj.playerName.trim().length > 0
        ? obj.playerName.trim().slice(0, 22)
        : fallback.playerName,
    cash: typeof obj.cash === 'number' && Number.isFinite(obj.cash) && obj.cash >= 0 ? Math.floor(obj.cash) : fallback.cash,
    xp: typeof obj.xp === 'number' && Number.isFinite(obj.xp) && obj.xp >= 0 ? Math.floor(obj.xp) : fallback.xp,
    ownedCarIds,
    selectedCarId,
    customizations,
    upgrades,
    unlockedDriverIds,
    selectedDriverId,
    selectedHelmet:
      obj.selectedHelmet === 'none' ||
      obj.selectedHelmet === 'openFace' ||
      obj.selectedHelmet === 'fullVisor' ||
      obj.selectedHelmet === 'carbonAero'
        ? obj.selectedHelmet
        : fallback.selectedHelmet,
    counters: {
      ...fallback.counters,
      ...(obj.counters && typeof obj.counters === 'object' ? obj.counters : {}),
    },
    claimedMissionIds: Array.isArray(obj.claimedMissionIds)
      ? obj.claimedMissionIds.filter((s) => typeof s === 'string')
      : [],
    claimedAchievementIds: Array.isArray(obj.claimedAchievementIds)
      ? obj.claimedAchievementIds.filter((s) => typeof s === 'string')
      : [],
    dailyRewardStreak:
      typeof obj.dailyRewardStreak === 'number' && Number.isFinite(obj.dailyRewardStreak)
        ? Math.max(0, Math.min(7, Math.floor(obj.dailyRewardStreak)))
        : 0,
    lastDailyClaimDate: typeof obj.lastDailyClaimDate === 'string' ? obj.lastDailyClaimDate : null,
    bestTrackTimes:
      obj.bestTrackTimes && typeof obj.bestTrackTimes === 'object' ? obj.bestTrackTimes : {},
    completedChampionships:
      typeof obj.completedChampionships === 'number' && Number.isFinite(obj.completedChampionships)
        ? Math.max(0, Math.floor(obj.completedChampionships))
        : 0,
    completedTournaments:
      typeof obj.completedTournaments === 'number' && Number.isFinite(obj.completedTournaments)
        ? Math.max(0, Math.floor(obj.completedTournaments))
        : 0,
    settings: {
      ...fallback.settings,
      ...(obj.settings && typeof obj.settings === 'object' ? obj.settings : {}),
    },
  };
}

export function loadSaveData(): PlayerSaveData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialSaveData();
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSaveData();
    return sanitizeSaveData(JSON.parse(raw));
  } catch {
    return createInitialSaveData();
  }
}

export function persistSaveData(data: PlayerSaveData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota/private mode errors safely
  }
}

export function getLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  let needed = 250;

  while (remaining >= needed && level < 50) {
    remaining -= needed;
    level += 1;
    needed = Math.round(250 + (level - 1) * 140);
  }

  return {
    level,
    currentLevelXp: remaining,
    nextLevelXp: needed,
    progressPct: Math.min(100, Math.round((remaining / needed) * 100)),
  };
}

export function getEffectiveCarStats(
  carId: string,
  upgrades?: CarUpgrades,
  driverId?: string
): CarStats {
  const car = CARS.find((c) => c.id === carId) ?? CARS[0];
  const u = upgrades ?? createDefaultUpgrades();
  const driverBonus = driverId === 'aria_sterling' ? 3 : 0;

  const topSpeed = Math.min(
    115,
    car.stats.topSpeed + u.transmission * 3 + u.turbo * 1.5 + (driverId === 'chloe_laurent' ? 2 : 0) + driverBonus
  );
  const acceleration = Math.min(
    115,
    car.stats.acceleration + u.engine * 3.2 + u.turbo * 2 + (driverId === 'marcus_cole' ? 2 : 0) + driverBonus
  );
  const handling = Math.min(
    115,
    car.stats.handling + u.handling * 3 + u.tires * 2.2 + (driverId === 'kai_tanaka' ? 2 : 0) + driverBonus
  );
  const braking = Math.min(
    115,
    car.stats.braking + u.brakes * 4 + u.tires * 1 + (driverId === 'lucas_silva' ? 3 : 0) + driverBonus
  );
  const nitro = Math.min(
    115,
    car.stats.nitro + u.nitro * 4.5 + u.turbo * 1 + (driverId === 'devon_knox' ? 4 : 0) + driverBonus
  );

  return {
    topSpeed: Math.round(topSpeed),
    acceleration: Math.round(acceleration),
    handling: Math.round(handling),
    braking: Math.round(braking),
    nitro: Math.round(nitro),
  };
}

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  const def = UPGRADES.find((u) => u.key === key) ?? UPGRADES[0];
  return Math.round(def.basePrice * Math.pow(1.65, currentLevel));
}

export function calculateRaceRewards(params: {
  modeId: GameModeId;
  position: number;
  totalRacers: number;
  coinsCollected: number;
  crashes: number;
  eliminatedOut: boolean;
  bountyCash: number;
  driverId: string;
  parTimeBeaten?: boolean;
}): {
  baseRewardCash: number;
  coinBonusCash: number;
  cleanBonusCash: number;
  bountyCash: number;
  totalCashEarned: number;
  xpEarned: number;
} {
  const { modeId, position, coinsCollected, crashes, eliminatedOut, bountyCash, driverId, parTimeBeaten } = params;

  let baseRewardCash = 600;
  let xpEarned = 75;

  if (modeId === 'timeTrial') {
    baseRewardCash = parTimeBeaten ? 4500 : 1600;
    xpEarned = parTimeBeaten ? 240 : 110;
  } else if (modeId === 'coinRush') {
    baseRewardCash = position === 1 ? 3200 : position === 2 ? 2000 : 1200;
    xpEarned = position === 1 ? 220 : 130;
  } else if (eliminatedOut) {
    baseRewardCash = Math.max(500, (params.totalRacers - position + 1) * 450);
    xpEarned = 85;
  } else {
    const posTable = [5000, 3100, 2000, 1300, 900, 650];
    baseRewardCash = posTable[Math.max(0, Math.min(posTable.length - 1, position - 1))];
    const xpTable = [280, 200, 150, 110, 90, 75];
    xpEarned = xpTable[Math.max(0, Math.min(xpTable.length - 1, position - 1))];
  }

  const modeMult =
    modeId === 'tournament'
      ? 1.4
      : modeId === 'championship'
        ? 1.25
        : modeId === 'elimination'
          ? 1.2
          : modeId === 'rivalChallenge'
            ? 1.15
            : 1.0;

  baseRewardCash = Math.round(baseRewardCash * modeMult);

  const coinValue = modeId === 'coinRush' ? 140 : 90;
  const coinBonusCash = coinsCollected * coinValue;
  const cleanBonusCash = crashes === 0 && !eliminatedOut ? 1000 : 0;
  const actualBounty = position === 1 ? bountyCash : 0;
  const driverCashMult = driverId === 'zara_mensah' ? 1.05 : 1.0;

  const totalCashEarned = Math.round(
    (baseRewardCash + coinBonusCash + cleanBonusCash + actualBounty) * driverCashMult
  );

  return {
    baseRewardCash,
    coinBonusCash,
    cleanBonusCash,
    bountyCash: actualBounty,
    totalCashEarned,
    xpEarned: Math.round(xpEarned * modeMult),
  };
}

export function evaluateSeriesRound(params: {
  mode: 'championship' | 'tournament';
  roundIndex: number;
  playerPosition: number;
  eliminatedOut: boolean;
  prevPlayerPoints: number;
  prevAiPoints: Record<string, number>;
  standings: Array<{ id: string; isPlayer: boolean; position: number; eliminated: boolean }>;
}): {
  playerPoints: number;
  aiPoints: Record<string, number>;
  seriesFinished: boolean;
  seriesWon: boolean;
  bonusCash: number;
  statusText: string;
} {
  const { mode, roundIndex, playerPosition, eliminatedOut, prevPlayerPoints, prevAiPoints, standings } = params;
  const ptsTable = [10, 7, 5, 3, 2, 1];
  const earnedPts = eliminatedOut ? 0 : ptsTable[Math.min(ptsTable.length - 1, playerPosition - 1)];
  const nextAiPoints = { ...prevAiPoints };

  for (const st of standings) {
    if (!st.isPlayer) {
      const p = st.eliminated ? 0 : ptsTable[Math.min(ptsTable.length - 1, st.position - 1)];
      nextAiPoints[st.id] = (nextAiPoints[st.id] ?? 0) + p;
    }
  }

  const playerPoints = prevPlayerPoints + earnedPts;

  if (mode === 'tournament') {
    const requiredTop = roundIndex === 0 ? 4 : roundIndex === 1 ? 3 : 1;
    const roundName = roundIndex === 0 ? 'Quarterfinal' : roundIndex === 1 ? 'Semifinal' : 'Grand Final';
    const qualified = !eliminatedOut && playerPosition <= requiredTop;

    if (!qualified) {
      return {
        playerPoints,
        aiPoints: nextAiPoints,
        seriesFinished: true,
        seriesWon: false,
        bonusCash: 0,
        statusText: `Knocked out in ${roundName} (Top ${requiredTop} required)`,
      };
    }

    if (roundIndex >= 2) {
      return {
        playerPoints,
        aiPoints: nextAiPoints,
        seriesFinished: true,
        seriesWon: true,
        bonusCash: 24000,
        statusText: 'TOURNAMENT CHAMPION! +$24,000 Cup Bonus',
      };
    }

    return {
      playerPoints,
      aiPoints: nextAiPoints,
      seriesFinished: false,
      seriesWon: false,
      bonusCash: 0,
      statusText: `Qualified from ${roundName}!`,
    };
  }

  // Championship (3-race points series)
  if (roundIndex >= 2) {
    const maxAiPts = Math.max(0, ...Object.values(nextAiPoints));
    const won = playerPoints >= maxAiPts;
    return {
      playerPoints,
      aiPoints: nextAiPoints,
      seriesFinished: true,
      seriesWon: won,
      bonusCash: won ? 18000 : 0,
      statusText: won ? 'CHAMPION! +$18,000 Bonus' : 'Championship Complete',
    };
  }

  return {
    playerPoints,
    aiPoints: nextAiPoints,
    seriesFinished: false,
    seriesWon: false,
    bonusCash: 0,
    statusText: `Round ${roundIndex + 1}/3 Complete`,
  };
}

export function getMetricValue(save: PlayerSaveData, metric: string): number {
  switch (metric) {
    case 'wins':
      return save.counters.wins;
    case 'racesCompleted':
      return save.counters.racesCompleted;
    case 'coins':
      return save.counters.coins;
    case 'cleanRaces':
      return save.counters.cleanRaces;
    case 'topSpeedKmh':
      return save.counters.topSpeedKmh;
    case 'legendaryRivalsBeat':
      return save.counters.legendaryRivalsBeat;
    case 'championshipsWon':
      return save.counters.championshipsWon;
    case 'upgradesBought':
      return save.counters.upgradesBought;
    case 'carsOwned':
      return save.ownedCarIds.length;
    case 'driversOwned':
      return save.unlockedDriverIds.length;
    case 'legendaryCarsOwned':
      return save.ownedCarIds.filter((id) => {
        const c = CARS.find((car) => car.id === id);
        return c && (c.rarity === 'Legendary' || c.rarity === 'Mythic');
      }).length;
    default:
      return 0;
  }
}

export function canClaimDailyReward(save: PlayerSaveData, todayStr: string): boolean {
  return save.lastDailyClaimDate !== todayStr;
}

export function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function countUnclaimedRewards(save: PlayerSaveData): number {
  let count = 0;
  for (const m of MISSIONS) {
    if (!save.claimedMissionIds.includes(m.id) && getMetricValue(save, m.metric) >= m.target) {
      count++;
    }
  }
  for (const a of ACHIEVEMENTS) {
    if (!save.claimedAchievementIds.includes(a.id) && getMetricValue(save, a.metric) >= a.target) {
      count++;
    }
  }
  if (canClaimDailyReward(save, getTodayIsoDate())) {
    count++;
  }
  return count;
}

export function applyRaceResultToSave(
  save: PlayerSaveData,
  result: Omit<RaceResultSummary, 'leveledUpFrom' | 'leveledUpTo'>
): { updated: PlayerSaveData; leveledUpFrom: number; leveledUpTo: number } {
  const prevLevel = getLevelFromXp(save.xp).level;
  const nextXp = save.xp + result.xpEarned;
  const nextLevel = getLevelFromXp(nextXp).level;

  const prevBest = save.bestTrackTimes[result.trackId];
  const nextBestTrackTimes = { ...save.bestTrackTimes };
  if (!result.eliminatedOut && (!prevBest || result.raceTimeSec < prevBest)) {
    nextBestTrackTimes[result.trackId] = Number(result.raceTimeSec.toFixed(2));
  }

  const updated: PlayerSaveData = {
    ...save,
    cash: save.cash + result.totalCashEarned,
    xp: nextXp,
    bestTrackTimes: nextBestTrackTimes,
    completedChampionships:
      save.completedChampionships + (result.seriesFinished && result.seriesWon && result.modeId === 'championship' ? 1 : 0),
    completedTournaments:
      save.completedTournaments + (result.seriesFinished && result.seriesWon && result.modeId === 'tournament' ? 1 : 0),
    counters: {
      ...save.counters,
      wins: save.counters.wins + (result.won ? 1 : 0),
      racesCompleted: save.counters.racesCompleted + 1,
      coins: save.counters.coins + result.coinsCollected,
      cleanRaces: save.counters.cleanRaces + (result.crashes === 0 && !result.eliminatedOut ? 1 : 0),
      topSpeedKmh: Math.max(save.counters.topSpeedKmh, Math.round(result.topSpeedKmh)),
      legendaryRivalsBeat:
        save.counters.legendaryRivalsBeat + (result.modeId === 'rivalChallenge' && result.won ? 1 : 0),
      championshipsWon:
        save.counters.championshipsWon +
        (result.seriesFinished && result.seriesWon && result.modeId === 'championship' ? 1 : 0),
      tournamentsWon:
        save.counters.tournamentsWon +
        (result.seriesFinished && result.seriesWon && result.modeId === 'tournament' ? 1 : 0),
    },
  };

  persistSaveData(updated);
  return { updated, leveledUpFrom: prevLevel, leveledUpTo: nextLevel };
}
