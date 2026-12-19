export type CarRarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';

export type CarBodyType =
  | 'coupe'
  | 'muscle'
  | 'gt'
  | 'midengine'
  | 'hyperwedge'
  | 'prototype'
  | 'trackgt'
  | 'speedster';

export interface CarStats {
  topSpeed: number; // 1-100 scale
  acceleration: number; // 1-100 scale
  handling: number; // 1-100 scale
  braking: number; // 1-100 scale
  nitro: number; // 1-100 scale
}

export interface CarDef {
  id: string;
  brand: string;
  name: string;
  inspiredBy: string;
  rarity: CarRarity;
  bodyType: CarBodyType;
  defaultColor: string;
  accentColor: string;
  price: number;
  unlockLevel: number;
  stats: CarStats;
  description: string;
}

export type StripeStyle = 'none' | 'dual' | 'center' | 'side' | 'chevron';
export type RimStyle = 'sport' | 'mesh' | 'fiveSpoke' | 'turbofan' | 'deepDish';
export type SpoilerStyle = 'none' | 'lip' | 'street' | 'gtWing' | 'swanNeck';
export type DecalStyle = 'none' | 'number01' | 'apex' | 'flames' | 'thunder' | 'crown';
export type HeadlightColor = 'white' | 'amber' | 'ice' | 'crimson' | 'gold';
export type ExhaustColor = 'orange' | 'blue' | 'violet' | 'emerald' | 'gold';

export interface CarCustomization {
  paintColor: string;
  metallic: boolean;
  stripeStyle: StripeStyle;
  stripeColor: string;
  rimStyle: RimStyle;
  rimColor: string;
  spoilerStyle: SpoilerStyle;
  decalStyle: DecalStyle;
  headlightColor: HeadlightColor;
  exhaustColor: ExhaustColor;
}

export type UpgradeKey =
  | 'engine'
  | 'turbo'
  | 'tires'
  | 'brakes'
  | 'transmission'
  | 'handling'
  | 'nitro';

export type CarUpgrades = Record<UpgradeKey, number>; // 0..5 per part

export type DriverGender = 'male' | 'female';
export type HairStyle =
  | 'spiky'
  | 'fade'
  | 'pompadour'
  | 'undercut'
  | 'buzz'
  | 'swept'
  | 'ponytail'
  | 'bob'
  | 'braids'
  | 'pixie'
  | 'waves'
  | 'bun';

export type HelmetOption = 'none' | 'openFace' | 'fullVisor' | 'carbonAero';

export interface DriverDef {
  id: string;
  name: string;
  nickname: string;
  gender: DriverGender;
  personality: string;
  bio: string;
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  suitPrimary: string;
  suitSecondary: string;
  defaultHelmet: HelmetOption;
  visorColor: string;
  price: number;
  unlockLevel: number;
  bonusLabel: string;
}

export type TrackTheme =
  | 'neonCity'
  | 'desertHighway'
  | 'coastalDrive'
  | 'mountainPass'
  | 'snowValley'
  | 'forestCircuit'
  | 'industrialZone'
  | 'downtownGP';

export type ObstacleKind = 'cone' | 'barrier' | 'oil' | 'ice' | 'crate' | 'rock';

export interface Vec2 {
  x: number;
  y: number;
}

export interface TrackDef {
  id: string;
  name: string;
  theme: TrackTheme;
  subtitle: string;
  laps: number;
  roadWidth: number;
  gripMultiplier: number; // e.g., 1.0 normal, 0.78 snow/ice
  isNight: boolean;
  unlockLevel: number;
  skyBg: string;
  terrainBg: string;
  roadColor: string;
  roadShoulderA: string;
  roadShoulderB: string;
  accentColor: string;
  waypoints: Vec2[];
  obstacleKinds: ObstacleKind[];
  obstacleCount: number;
  coinCount: number;
  parTimeSec: number;
}

export type GameModeId =
  | 'quickRace'
  | 'championship'
  | 'timeTrial'
  | 'elimination'
  | 'coinRush'
  | 'rivalChallenge'
  | 'tournament';

export interface GameModeDef {
  id: GameModeId;
  name: string;
  tagline: string;
  description: string;
  unlockLevel: number;
  opponents: number;
  rewardMultiplier: number;
}

export type AIBehavior =
  | 'aggressive'
  | 'cornerMaster'
  | 'drafter'
  | 'sprinter'
  | 'blocker'
  | 'legend';

export interface RivalDef {
  id: string;
  name: string;
  title: string;
  carId: string;
  driverId: string;
  behavior: AIBehavior;
  skill: number; // 0.72..1.05
  paintColor: string;
  bountyCash: number;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  metric:
    | 'wins'
    | 'coins'
    | 'cleanRaces'
    | 'topSpeedKmh'
    | 'legendaryRivalsBeat'
    | 'championshipsWon'
    | 'legendaryCarsOwned'
    | 'racesCompleted';
  target: number;
  rewardCash: number;
  rewardXp: number;
  isDaily: boolean;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  metric: MissionDef['metric'] | 'carsOwned' | 'driversOwned' | 'upgradesBought';
  target: number;
  rewardCash: number;
  rewardXp: number;
}

export interface PlayerProgressCounters {
  wins: number;
  racesCompleted: number;
  coins: number;
  cleanRaces: number;
  topSpeedKmh: number;
  legendaryRivalsBeat: number;
  championshipsWon: number;
  tournamentsWon: number;
  upgradesBought: number;
}

export interface GameSettings {
  sfxEnabled: boolean;
  musicEnabled: boolean;
  touchControls: 'auto' | 'always' | 'off';
  highQualityFx: boolean;
}

export interface SeriesProgress {
  mode: 'championship' | 'tournament';
  roundIndex: number; // 0, 1, 2
  trackIds: string[];
  playerPoints: number;
  aiPoints: Record<string, number>;
}

export interface PlayerSaveData {
  version: number;
  playerName: string;
  cash: number;
  xp: number;
  ownedCarIds: string[];
  selectedCarId: string;
  customizations: Record<string, CarCustomization>;
  upgrades: Record<string, CarUpgrades>;
  unlockedDriverIds: string[];
  selectedDriverId: string;
  selectedHelmet: HelmetOption;
  counters: PlayerProgressCounters;
  claimedMissionIds: string[];
  claimedAchievementIds: string[];
  dailyRewardStreak: number;
  lastDailyClaimDate: string | null; // YYYY-MM-DD
  bestTrackTimes: Record<string, number>;
  completedChampionships: number;
  completedTournaments: number;
  settings: GameSettings;
}

export type AppScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type SubModal =
  | null
  | 'raceSetup'
  | 'dealership'
  | 'garage'
  | 'upgrades'
  | 'drivers'
  | 'missions'
  | 'daily'
  | 'profile'
  | 'settings';

export interface RaceStandingsEntry {
  id: string;
  name: string;
  driverId: string;
  carId: string;
  isPlayer: boolean;
  position: number;
  finished: boolean;
  eliminated: boolean;
  finishTimeSec: number;
  lap: number;
  totalProgress: number;
  coinsCollected: number;
}

export interface RaceResultSummary {
  won: boolean;
  position: number;
  totalRacers: number;
  modeId: GameModeId;
  trackId: string;
  raceTimeSec: number;
  topSpeedKmh: number;
  coinsCollected: number;
  crashes: number;
  baseRewardCash: number;
  coinBonusCash: number;
  cleanBonusCash: number;
  bountyCash: number;
  totalCashEarned: number;
  xpEarned: number;
  leveledUpFrom: number;
  leveledUpTo: number;
  standings: RaceStandingsEntry[];
  eliminatedOut: boolean;
  seriesFinished?: boolean;
  seriesWon?: boolean;
  seriesPlayerPoints?: number;
  seriesStatusText?: string;
}

export interface RaceHudSnapshot {
  countdownText: string; // '3', '2', '1', 'GO!', ''
  position: number;
  totalRacers: number;
  lap: number;
  totalLaps: number;
  elapsedSec: number;
  speedKmh: number;
  nitroPct: number;
  nitroActive: boolean;
  coinsCollected: number;
  eliminationCountdownSec: number | null;
  timeTrialRemainingSec: number | null;
  wrongWay: boolean;
  racerMinimapDots: Array<{ x: number; y: number; isPlayer: boolean; color: string; eliminated: boolean }>;
}
