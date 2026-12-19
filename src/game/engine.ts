import { audioEngine } from './audio';
import { drawTopDownCar } from './carRenderer';
import { CARS } from './data/cars';
import { DRIVERS } from './data/drivers';
import { AI_RIVALS } from './data/progression';
import { TRACKS } from './data/tracks';
import { createDefaultCustomization, getEffectiveCarStats } from './storage';
import {
  BuiltTrack,
  buildTrackSpline,
  computeGridSlot,
  projectOntoTrack,
  updateLapProgress,
} from './trackMath';
import {
  AIBehavior,
  CarCustomization,
  CarDef,
  CarUpgrades,
  GameModeId,
  ObstacleKind,
  RaceHudSnapshot,
  RaceStandingsEntry,
  RivalDef,
  TrackDef,
} from './types';

export interface RaceLaunchConfig {
  modeId: GameModeId;
  trackId: string;
  playerCarId: string;
  playerCustomization: CarCustomization;
  playerUpgrades: CarUpgrades;
  playerDriverId: string;
  playerName: string;
  rivalDef?: RivalDef;
  highQualityFx: boolean;
  attractMode?: boolean;
}

interface RacerState {
  id: string;
  name: string;
  driverId: string;
  carDef: CarDef;
  custom: CarCustomization;
  isPlayer: boolean;
  behavior: AIBehavior;
  skill: number;

  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  steerAngle: number;
  wheelSpin: number;

  topSpeedPx: number;
  accelPx: number;
  handlingStat: number;
  brakingStat: number;
  nitroPowerStat: number;
  nitroCapacity: number;
  nitro: number;
  nitroActive: boolean;

  sampleIndex: number;
  lap: number;
  furthestGate: number;
  t: number;
  totalProgress: number;
  finished: boolean;
  finishTimeSec: number;
  eliminated: boolean;
  coinsCollected: number;
  crashes: number;
  maxSpeedKmh: number;
  hitFlash: number;
  slipTimer: number;

  // AI state
  aiTargetOffset: number;
  aiOffsetTimer: number;
  aiNitroCooldown: number;
  slipstreamTimer: number;
}

interface CoinPickup {
  x: number;
  y: number;
  active: boolean;
  respawnTimer: number;
  phase: number;
}

interface TrackObstacle {
  x: number;
  y: number;
  radius: number;
  kind: ObstacleKind;
  angle: number;
  hitCooldown: number;
}

interface TrackProp {
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  kind: 'building' | 'tree' | 'palm' | 'rock' | 'cactus' | 'warehouse' | 'container' | 'grandstand' | 'snowbank';
  colorA: string;
  colorB: string;
}

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingPopup {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

interface SkidSegment {
  active: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  alpha: number;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  nitro: boolean;
}

export interface RaceEngineCallbacks {
  onHudUpdate: (hud: RaceHudSnapshot) => void;
  onRaceFinish: (payload: {
    standings: RaceStandingsEntry[];
    raceTimeSec: number;
    topSpeedKmh: number;
    coinsCollected: number;
    crashes: number;
    eliminatedOut: boolean;
    parTimeBeaten: boolean;
  }) => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class StreetKingsEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: RaceEngineCallbacks;

  private rafId: number | null = null;
  private lastTs = 0;
  private paused = false;
  private running = false;

  private config!: RaceLaunchConfig;
  private trackDef!: TrackDef;
  private builtTrack!: BuiltTrack;
  private racers: RacerState[] = [];
  private coins: CoinPickup[] = [];
  private obstacles: TrackObstacle[] = [];
  private props: TrackProp[] = [];

  // Zero-GC ring buffers
  private particles: Particle[] = [];
  private particleCursor = 0;
  private popups: FloatingPopup[] = [];
  private popupCursor = 0;
  private skids: SkidSegment[] = [];
  private skidCursor = 0;

  private countdownTimer = 3.2;
  private lastCountdownInt = 4;
  private raceStarted = false;
  private raceFinished = false;
  private postFinishTimer = 0;
  private raceElapsedSec = 0;
  private eliminationTimer = 18;
  private coinRushTimer = 60;
  private totalLaps = 3;

  private camX = 0;
  private camY = 0;
  private camZoom = 1;
  private trauma = 0;
  private hitstopTimer = 0;
  private hudThrottle = 0;
  private wrongWayTimer = 0;
  private animClock = 0;

  private trackCacheCanvas: HTMLCanvasElement | null = null;
  private trackCacheOriginX = 0;
  private trackCacheOriginY = 0;
  private trackCacheScale = 0.75;

  public input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    nitro: false,
  };

  constructor(canvas: HTMLCanvasElement, callbacks: RaceEngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Could not initialize 2D canvas context');
    this.ctx = context;
    this.callbacks = callbacks;

    for (let i = 0; i < 220; i++) {
      this.particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#fff' });
    }
    for (let i = 0; i < 24; i++) {
      this.popups.push({ active: false, x: 0, y: 0, vy: -35, life: 0, maxLife: 1, text: '', color: '#fbbf24' });
    }
    for (let i = 0; i < 260; i++) {
      this.skids.push({ active: false, x1: 0, y1: 0, x2: 0, y2: 0, alpha: 0 });
    }
  }

  public start(config: RaceLaunchConfig): void {
    this.config = config;
    this.trackDef = TRACKS.find((t) => t.id === config.trackId) ?? TRACKS[0];
    this.builtTrack = buildTrackSpline(this.trackDef, 28);

    this.totalLaps = config.modeId === 'coinRush' ? 99 : config.modeId === 'timeTrial' ? 2 : this.trackDef.laps;
    this.countdownTimer = config.attractMode ? 0 : 3.1;
    this.lastCountdownInt = 4;
    this.raceStarted = Boolean(config.attractMode);
    this.raceFinished = false;
    this.postFinishTimer = 0;
    this.paused = false;
    this.raceElapsedSec = 0;
    this.eliminationTimer = 18;
    this.coinRushTimer = 60;
    this.trauma = 0;
    this.hitstopTimer = 0;
    this.wrongWayTimer = 0;

    for (const p of this.particles) p.active = false;
    for (const pop of this.popups) pop.active = false;
    for (const s of this.skids) s.active = false;

    this.spawnRacers();
    this.populateTrackEntities();
    this.buildTrackCache();

    const focus = this.racers[0];
    this.camX = focus.x;
    this.camY = focus.y;
    this.camZoom = 1;

    if (!config.attractMode) {
      audioEngine.startRaceLoops();
    }

    if (!this.running || this.rafId === null) {
      this.running = true;
      this.lastTs = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      audioEngine.stopContinuousLoops();
    } else if (this.running) {
      if (!this.config?.attractMode) {
        audioEngine.startRaceLoops();
      }
      if (this.rafId === null) {
        this.lastTs = performance.now();
        this.rafId = requestAnimationFrame(this.loop);
      }
    }
  }

  public destroy(): void {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    audioEngine.stopAll();
  }

  private spawnRacers(): void {
    this.racers = [];
    const mode = this.config.modeId;
    const isAttract = Boolean(this.config.attractMode);

    let opponentCount = 5;
    if (mode === 'timeTrial') opponentCount = 0;
    else if (mode === 'rivalChallenge') opponentCount = 1;
    else if (mode === 'coinRush') opponentCount = 3;

    const totalRacers = 1 + opponentCount;

    // Player (or attract lead car)
    const playerCar = CARS.find((c) => c.id === this.config.playerCarId) ?? CARS[0];
    const pStats = getEffectiveCarStats(
      playerCar.id,
      this.config.playerUpgrades,
      this.config.playerDriverId
    );
    const pSlot = computeGridSlot(this.builtTrack, isAttract ? 0 : totalRacers - 1, totalRacers);

    const playerMaxNitro = 100 + pStats.nitro * 0.45;
    this.racers.push({
      id: 'player',
      name: this.config.playerName,
      driverId: this.config.playerDriverId,
      carDef: playerCar,
      custom: this.config.playerCustomization,
      isPlayer: !isAttract,
      behavior: 'legend',
      skill: 0.94,
      x: pSlot.x,
      y: pSlot.y,
      vx: 0,
      vy: 0,
      angle: pSlot.angle,
      steerAngle: 0,
      wheelSpin: 0,
      topSpeedPx: 370 + pStats.topSpeed * 2.85,
      accelPx: 230 + pStats.acceleration * 2.75,
      handlingStat: pStats.handling,
      brakingStat: pStats.braking,
      nitroPowerStat: pStats.nitro,
      nitroCapacity: playerMaxNitro,
      nitro: playerMaxNitro,
      nitroActive: false,
      sampleIndex: pSlot.sampleIndex,
      lap: 1,
      furthestGate: 0,
      t: this.builtTrack.samples[pSlot.sampleIndex].t,
      totalProgress: 0,
      finished: false,
      finishTimeSec: 0,
      eliminated: false,
      coinsCollected: 0,
      crashes: 0,
      maxSpeedKmh: 0,
      hitFlash: 0,
      slipTimer: 0,
      aiTargetOffset: 0,
      aiOffsetTimer: 1.5,
      aiNitroCooldown: 2,
      slipstreamTimer: 0,
    });

    // AI Opponents
    const rivalPool =
      mode === 'rivalChallenge' && this.config.rivalDef
        ? [this.config.rivalDef]
        : AI_RIVALS.slice(0, opponentCount);

    rivalPool.forEach((rival, idx) => {
      const slotIdx = isAttract ? idx + 1 : idx;
      const slot = computeGridSlot(this.builtTrack, slotIdx, totalRacers);
      const aiCar =
        CARS.find((c) => c.id === rival.carId) ??
        CARS[Math.min(CARS.length - 1, CARS.indexOf(playerCar) + (idx % 3))];

      // Balance AI pace smoothly around player's tier so races are exciting and winnable with good driving
      const speedMix = (pStats.topSpeed * 0.55 + aiCar.stats.topSpeed * 0.45) * (0.89 + rival.skill * 0.11);
      const accelMix = (pStats.acceleration * 0.55 + aiCar.stats.acceleration * 0.45) * (0.88 + rival.skill * 0.11);

      const baseCustom = createDefaultCustomization(aiCar.id);
      baseCustom.paintColor = rival.paintColor;
      baseCustom.stripeStyle = idx % 2 === 0 ? 'dual' : 'center';

      this.racers.push({
        id: rival.id,
        name: rival.name,
        driverId: rival.driverId || DRIVERS[idx % DRIVERS.length].id,
        carDef: aiCar,
        custom: baseCustom,
        isPlayer: false,
        behavior: rival.behavior,
        skill: rival.skill,
        x: slot.x,
        y: slot.y,
        vx: 0,
        vy: 0,
        angle: slot.angle,
        steerAngle: 0,
        wheelSpin: 0,
        topSpeedPx: 358 + speedMix * 2.75,
        accelPx: 222 + accelMix * 2.65,
        handlingStat: aiCar.stats.handling,
        brakingStat: aiCar.stats.braking,
        nitroPowerStat: aiCar.stats.nitro,
        nitroCapacity: 100,
        nitro: 100,
        nitroActive: false,
        sampleIndex: slot.sampleIndex,
        lap: 1,
        furthestGate: 0,
        t: this.builtTrack.samples[slot.sampleIndex].t,
        totalProgress: 0,
        finished: false,
        finishTimeSec: 0,
        eliminated: false,
        coinsCollected: 0,
        crashes: 0,
        maxSpeedKmh: 0,
        hitFlash: 0,
        slipTimer: 0,
        aiTargetOffset: (idx % 2 === 0 ? -1 : 1) * 28,
        aiOffsetTimer: 1 + idx * 0.5,
        aiNitroCooldown: 3 + idx * 0.8,
        slipstreamTimer: 0,
      });
    });
  }

  private populateTrackEntities(): void {
    const rand = seededRand(
      this.trackDef.id.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7)
    );
    const samples = this.builtTrack.samples;
    const n = samples.length;
    const roadHalf = this.trackDef.roadWidth * 0.5;

    // Coins
    this.coins = [];
    const coinTotal = this.config.modeId === 'coinRush' ? this.trackDef.coinCount * 2 : this.trackDef.coinCount;
    for (let i = 0; i < coinTotal; i++) {
      const idx = Math.floor(((i + 0.5) / coinTotal) * (n - 20) + 12) % n;
      const s = samples[idx];
      const lat = (rand() - 0.5) * roadHalf * 1.15;
      this.coins.push({
        x: s.x + s.nx * lat,
        y: s.y + s.ny * lat,
        active: true,
        respawnTimer: 0,
        phase: rand() * Math.PI * 2,
      });
    }

    // Obstacles (placed away from start grid t in [0.06..0.90] and off center lane)
    this.obstacles = [];
    if (!this.config.attractMode && this.config.modeId !== 'timeTrial') {
      for (let i = 0; i < this.trackDef.obstacleCount; i++) {
        const frac = 0.08 + (i / this.trackDef.obstacleCount) * 0.82;
        const idx = Math.floor(frac * n) % n;
        const s = samples[idx];
        const side = rand() > 0.5 ? 1 : -1;
        const lat = side * (roadHalf * (0.28 + rand() * 0.36));
        const kind = this.trackDef.obstacleKinds[i % this.trackDef.obstacleKinds.length];
        this.obstacles.push({
          x: s.x + s.nx * lat,
          y: s.y + s.ny * lat,
          radius: kind === 'oil' || kind === 'ice' ? 24 : kind === 'cone' ? 12 : 16,
          kind,
          angle: rand() * Math.PI * 2,
          hitCooldown: 0,
        });
      }
    }

    // Trackside scenery props placed safely outside road boundary
    this.props = [];
    const step = 4;
    for (let i = 0; i < n; i += step) {
      const s = samples[i];
      for (const side of [-1, 1]) {
        if (rand() < 0.25) continue;
        const dist = roadHalf + 72 + rand() * 145;
        const px = s.x + s.nx * side * dist;
        const py = s.y + s.ny * side * dist;

        // Make sure prop isn't overlapping any other part of the track loop
        let tooClose = false;
        for (let j = 0; j < n; j += 6) {
          const sj = samples[j];
          if (Math.hypot(px - sj.x, py - sj.y) < roadHalf + 46) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        const theme = this.trackDef.theme;
        if (theme === 'neonCity' || theme === 'downtownGP') {
          this.props.push({
            x: px,
            y: py,
            w: 62 + rand() * 58,
            h: 62 + rand() * 58,
            angle: Math.atan2(s.ty, s.tx),
            kind: i % 16 === 0 && theme === 'downtownGP' ? 'grandstand' : 'building',
            colorA: theme === 'neonCity' ? '#131d33' : '#182235',
            colorB: rand() > 0.5 ? '#22d3ee' : '#ec4899',
          });
        } else if (theme === 'desertHighway') {
          this.props.push({
            x: px,
            y: py,
            w: 24 + rand() * 34,
            h: 24 + rand() * 34,
            angle: rand() * Math.PI,
            kind: rand() > 0.4 ? 'rock' : 'cactus',
            colorA: '#92400e',
            colorB: '#15803d',
          });
        } else if (theme === 'coastalDrive') {
          this.props.push({
            x: px,
            y: py,
            w: 36 + rand() * 22,
            h: 36 + rand() * 22,
            angle: rand() * Math.PI,
            kind: side === 1 ? 'palm' : 'building',
            colorA: '#16a34a',
            colorB: '#f8fafc',
          });
        } else if (theme === 'mountainPass') {
          this.props.push({
            x: px,
            y: py,
            w: 34 + rand() * 30,
            h: 34 + rand() * 30,
            angle: rand() * Math.PI,
            kind: rand() > 0.35 ? 'tree' : 'rock',
            colorA: '#166534',
            colorB: '#64748b',
          });
        } else if (theme === 'snowValley') {
          this.props.push({
            x: px,
            y: py,
            w: 38 + rand() * 34,
            h: 38 + rand() * 34,
            angle: rand() * Math.PI,
            kind: rand() > 0.45 ? 'tree' : 'snowbank',
            colorA: '#0f766e',
            colorB: '#f1f5f9',
          });
        } else if (theme === 'forestCircuit') {
          this.props.push({
            x: px,
            y: py,
            w: 36 + rand() * 34,
            h: 36 + rand() * 34,
            angle: rand() * Math.PI,
            kind: 'tree',
            colorA: '#15803d',
            colorB: '#22c55e',
          });
        } else if (theme === 'industrialZone') {
          this.props.push({
            x: px,
            y: py,
            w: 68 + rand() * 52,
            h: 44 + rand() * 36,
            angle: Math.atan2(s.ty, s.tx),
            kind: rand() > 0.45 ? 'warehouse' : 'container',
            colorA: '#3f3f46',
            colorB: rand() > 0.5 ? '#d97706' : '#0284c7',
          });
        }
      }
    }
  }

  private emitParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    life: number,
    size: number,
    color: string
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.maxLife = life;
    p.size = size;
    p.color = color;
  }

  private emitPopup(x: number, y: number, text: string, color: string): void {
    const pop = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % this.popups.length;
    pop.active = true;
    pop.x = x;
    pop.y = y - 24;
    pop.vy = -42;
    pop.life = 0.85;
    pop.maxLife = 0.85;
    pop.text = text;
    pop.color = color;
  }

  private emitSkid(x1: number, y1: number, x2: number, y2: number, alpha: number): void {
    const s = this.skids[this.skidCursor];
    this.skidCursor = (this.skidCursor + 1) % this.skids.length;
    s.active = true;
    s.x1 = x1;
    s.y1 = y1;
    s.x2 = x2;
    s.y2 = y2;
    s.alpha = alpha;
  }

  private loop = (ts: number): void => {
    if (!this.running) {
      this.rafId = null;
      return;
    }
    if (this.paused) {
      this.render();
      this.rafId = null;
      return;
    }
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.animClock += dt;

    this.update(dt);
    this.render();

    if (this.raceFinished) {
      this.postFinishTimer += Math.min(Math.max(rawDt, 0.001), 0.25);
      if (this.postFinishTimer >= 0.5) {
        this.rafId = null;
        return;
      }
    }
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.9);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticles(dt);
      return;
    }

    // Countdown before race starts
    if (!this.raceStarted) {
      this.countdownTimer -= dt;
      const ceilVal = Math.ceil(this.countdownTimer);
      if (ceilVal < this.lastCountdownInt && ceilVal >= 1 && ceilVal <= 3) {
        this.lastCountdownInt = ceilVal;
        audioEngine.playCountdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.raceStarted = true;
        audioEngine.playCountdown(true);
      }
    } else if (!this.raceFinished && !this.config.attractMode) {
      this.raceElapsedSec += dt;

      // Mode timers
      if (this.config.modeId === 'elimination') {
        const activeCount = this.racers.filter((r) => !r.eliminated).length;
        if (activeCount > 1) {
          this.eliminationTimer -= dt;
          if (this.eliminationTimer <= 0) {
            this.eliminationTimer = 18;
            this.eliminateLastRacer();
          }
        }
      } else if (this.config.modeId === 'coinRush') {
        this.coinRushTimer -= dt;
        if (this.coinRushTimer <= 0) {
          this.coinRushTimer = 0;
          this.finishRace();
        }
      } else if (this.config.modeId === 'timeTrial') {
        // Time trial ends on lap completion or 2x par timeout
        if (this.raceElapsedSec > this.trackDef.parTimeSec * 2.2) {
          this.finishRace();
        }
      }
    }

    // Update coins
    for (const c of this.coins) {
      c.phase += dt * 4.2;
      if (!c.active && c.respawnTimer > 0) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) c.active = true;
      }
    }

    // Update obstacle cooldowns
    for (const obs of this.obstacles) {
      if (obs.hitCooldown > 0) obs.hitCooldown -= dt;
    }

    // Update racers
    for (const r of this.racers) {
      this.updateRacer(r, dt);
    }

    // Car-to-car collisions
    this.resolveCarCollisions();

    // Update particles
    this.updateParticles(dt);

    // Camera follow lead/player car
    const focus = this.racers[0];
    const leadX = focus.x + focus.vx * 0.24;
    const leadY = focus.y + focus.vy * 0.24;
    const lerp = 1 - Math.exp(-dt * 8.5);
    this.camX += (leadX - this.camX) * lerp;
    this.camY += (leadY - this.camY) * lerp;

    const speedMag = Math.hypot(focus.vx, focus.vy);
    const targetZoom = this.config.attractMode
      ? 0.92
      : Math.max(0.76, Math.min(1.04, 1.04 - (speedMag / 680) * 0.24));
    this.camZoom += (targetZoom - this.camZoom) * (1 - Math.exp(-dt * 4));

    // Audio telemetry
    if (!this.config.attractMode && !this.raceFinished) {
      const forwardX = Math.cos(focus.angle);
      const forwardY = Math.sin(focus.angle);
      const latSpeed = Math.abs(-forwardY * focus.vx + forwardX * focus.vy);
      const driftIntensity = speedMag > 90 ? Math.min(1, latSpeed / 165) : 0;
      audioEngine.updateTelemetry(Math.min(1, speedMag / focus.topSpeedPx), driftIntensity, focus.nitroActive);
    }

    // Throttled HUD snapshot
    this.hudThrottle += dt;
    if (!this.config.attractMode && this.hudThrottle >= 0.065) {
      this.hudThrottle = 0;
      this.pushHudSnapshot();
    }
  }

  private eliminateLastRacer(): void {
    const sorted = this.getSortedStandings();
    const active = sorted.filter((s) => !s.eliminated);
    if (active.length <= 1) return;
    const lastEntry = active[active.length - 1];
    const target = this.racers.find((r) => r.id === lastEntry.id);
    if (!target) return;

    target.eliminated = true;
    target.finishTimeSec = this.raceElapsedSec;
    audioEngine.playCollision(1.3);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      this.emitParticle(target.x, target.y, Math.cos(a) * 180, Math.sin(a) * 180, 0.7, 6, '#f43f5e');
    }

    if (target.isPlayer) {
      this.finishRace(true);
    } else {
      const remaining = this.racers.filter((r) => !r.eliminated);
      if (remaining.length === 1 && remaining[0].isPlayer) {
        remaining[0].finished = true;
        remaining[0].finishTimeSec = this.raceElapsedSec;
        this.finishRace(false);
      }
    }
  }

  private updateRacer(r: RacerState, dt: number): void {
    if (r.hitFlash > 0) r.hitFlash = Math.max(0, r.hitFlash - dt * 4);
    if (r.slipTimer > 0) r.slipTimer = Math.max(0, r.slipTimer - dt);

    if (r.eliminated) {
      r.vx *= Math.exp(-dt * 4);
      r.vy *= Math.exp(-dt * 4);
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      return;
    }

    let throttle = 0;
    let steerInput = 0;
    let wantNitro = false;

    if (!this.raceStarted) {
      // Allow subtle wheel rev anticipation on grid, no movement
      r.nitroActive = false;
      return;
    }

    if (r.isPlayer && !r.finished) {
      if (this.input.up) throttle += 1;
      if (this.input.down) throttle -= 0.75;
      if (this.input.left) steerInput -= 1;
      if (this.input.right) steerInput += 1;
      wantNitro = this.input.nitro;
    } else {
      // AI driving logic (also drives player car once finished for victory lap)
      const aiCtrl = this.computeAIControls(r, dt);
      throttle = aiCtrl.throttle;
      steerInput = aiCtrl.steer;
      wantNitro = aiCtrl.nitro;
    }

    // Nitro handling
    const wasNitro = r.nitroActive;
    if (wantNitro && r.nitro > 4 && throttle > 0) {
      r.nitroActive = true;
      r.nitro = Math.max(0, r.nitro - dt * 26);
      if (!wasNitro && r.isPlayer) {
        audioEngine.playNitroBurst();
      }
    } else {
      r.nitroActive = false;
      const rechargeRate = r.driverId === 'maya_vega' ? 9.5 : 7;
      r.nitro = Math.min(r.nitroCapacity, r.nitro + dt * rechargeRate);
    }

    const forwardX = Math.cos(r.angle);
    const forwardY = Math.sin(r.angle);
    const rightX = -forwardY;
    const rightY = forwardX;

    let forwardVel = r.vx * forwardX + r.vy * forwardY;
    let lateralVel = r.vx * rightX + r.vy * rightY;

    const prevX = r.x;
    const prevY = r.y;

    // Steering response scales smoothly with speed & handling stat
    const speedMag = Math.hypot(r.vx, r.vy);
    const speedRatio = Math.min(1, speedMag / 160);
    const turnRate = (2.4 + (r.handlingStat / 100) * 1.45) * (0.35 + 0.65 * speedRatio);
    const reverseSign = forwardVel >= -10 ? 1 : -1;
    const slipFactor = r.slipTimer > 0 ? 0.55 : 1;
    r.angle += steerInput * turnRate * reverseSign * slipFactor * dt;
    r.steerAngle += (steerInput * 0.42 - r.steerAngle) * Math.min(1, dt * 14);

    // Acceleration & braking + slipstream drafting check
    let drafting = false;
    if (r.slipstreamTimer > 0) r.slipstreamTimer = Math.max(0, r.slipstreamTimer - dt);
    if (forwardVel > 180) {
      for (const other of this.racers) {
        if (other === r || other.eliminated) continue;
        const dx = other.x - r.x;
        const dy = other.y - r.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 45 && dist < 155) {
          const align = (dx * forwardX + dy * forwardY) / dist;
          if (align > 0.88) {
            drafting = true;
            break;
          }
        }
      }
    }
    if (drafting && r.isPlayer && r.slipstreamTimer <= 0) {
      r.slipstreamTimer = 2.4;
      this.emitPopup(r.x, r.y, 'SLIPSTREAM!', '#38bdf8');
    }

    const draftMult = drafting ? (r.driverId === 'dante_rossi' ? 1.12 : 1.08) : 1;
    const nitroAccelBoost = r.nitroActive ? 1.42 + r.nitroPowerStat * 0.0025 : 1;
    const nitroTopBoost = r.nitroActive ? 1.24 + r.nitroPowerStat * 0.0018 : 1;
    const effectiveTopSpeed = r.topSpeedPx * nitroTopBoost * draftMult;

    if (throttle > 0) {
      const accelCurve = Math.max(0.28, 1 - Math.abs(forwardVel) / (effectiveTopSpeed * 1.12));
      forwardVel += throttle * r.accelPx * nitroAccelBoost * accelCurve * dt;
    } else if (throttle < 0) {
      if (forwardVel > 12) {
        // Active braking
        const brakePower = 420 + r.brakingStat * 4.2;
        forwardVel = Math.max(0, forwardVel - brakePower * dt);
      } else {
        // Reverse gear
        forwardVel = Math.max(-165, forwardVel + throttle * 240 * dt);
      }
    } else {
      // Natural rolling resistance
      forwardVel *= Math.exp(-dt * 0.95);
    }

    // Clamp top speed
    forwardVel = Math.min(effectiveTopSpeed, forwardVel);

    // Lateral tire grip (lower on Snow Valley / oil slicks -> exciting drift!)
    const baseGrip = (5.2 + (r.handlingStat / 100) * 4.4) * this.trackDef.gripMultiplier;
    const effectiveGrip = r.slipTimer > 0 ? baseGrip * 0.22 : baseGrip;
    lateralVel *= Math.exp(-dt * effectiveGrip);

    // Recombine velocity
    const nfx = Math.cos(r.angle);
    const nfy = Math.sin(r.angle);
    const nrx = -nfy;
    const nry = nfx;
    r.vx = nfx * forwardVel + nrx * lateralVel;
    r.vy = nfy * forwardVel + nry * lateralVel;

    r.x += r.vx * dt;
    r.y += r.vy * dt;
    r.wheelSpin += forwardVel * dt * 0.12;

    const kmh = Math.round((Math.hypot(r.vx, r.vy) / 520) * 285);
    if (kmh > r.maxSpeedKmh) r.maxSpeedKmh = kmh;

    // Emit drift skid marks, tire smoke, and bonus drift nitro charge
    const absLat = Math.abs(lateralVel);
    if (absLat > 65 && speedMag > 130) {
      r.nitro = Math.min(r.nitroCapacity, r.nitro + dt * 5.5);
      const rearX = r.x - nfx * 18;
      const rearY = r.y - nfy * 18;
      const prevRearX = prevX - nfx * 18;
      const prevRearY = prevY - nfy * 18;
      this.emitSkid(prevRearX + nrx * 9, prevRearY + nry * 9, rearX + nrx * 9, rearY + nry * 9, 0.35);
      this.emitSkid(prevRearX - nrx * 9, prevRearY - nry * 9, rearX - nrx * 9, rearY - nry * 9, 0.35);

      if (this.config.highQualityFx && Math.random() < 0.65) {
        const smokeColor = this.trackDef.theme === 'snowValley' ? 'rgba(241,245,249,0.55)' : 'rgba(203,213,225,0.42)';
        this.emitParticle(
          rearX + (Math.random() - 0.5) * 14,
          rearY + (Math.random() - 0.5) * 14,
          -r.vx * 0.12 + (Math.random() - 0.5) * 25,
          -r.vy * 0.12 + (Math.random() - 0.5) * 25,
          0.45,
          5 + Math.random() * 5,
          smokeColor
        );
      }
    }

    // Nitro exhaust spark particles
    if (r.nitroActive && this.config.highQualityFx && Math.random() < 0.75) {
      this.emitParticle(
        r.x - nfx * 28,
        r.y - nfy * 28,
        -nfx * 90 + (Math.random() - 0.5) * 40,
        -nfy * 90 + (Math.random() - 0.5) * 40,
        0.24,
        4,
        '#fb923c'
      );
    }

    // Track projection, road bounds, and lap checkpoints
    const prevT = r.t;
    const proj = projectOntoTrack(this.builtTrack, r.x, r.y, r.sampleIndex);
    r.sampleIndex = proj.sampleIndex;
    r.t = proj.t;

    const roadHalf = this.trackDef.roadWidth * 0.5;
    const barrierHalf = roadHalf + 14;

    if (proj.distFromCenter > roadHalf - 8) {
      // Off-road shoulder dust/snow
      if (this.config.highQualityFx && speedMag > 90 && Math.random() < 0.5) {
        const dustColor =
          this.trackDef.theme === 'desertHighway'
            ? 'rgba(217,119,6,0.55)'
            : this.trackDef.theme === 'snowValley'
              ? 'rgba(248,250,252,0.75)'
              : 'rgba(148,163,184,0.4)';
        this.emitParticle(r.x, r.y, (Math.random() - 0.5) * 35, (Math.random() - 0.5) * 35, 0.36, 5, dustColor);
      }
      // Slight off-track grass/gravel drag
      r.vx *= Math.exp(-dt * 1.4);
      r.vy *= Math.exp(-dt * 1.4);
    }

    if (proj.distFromCenter > barrierHalf) {
      // Push smoothly inside track barrier and scrub tangential velocity
      const sign = proj.lateralOffset >= 0 ? 1 : -1;
      r.x = proj.sample.x + proj.sample.nx * sign * barrierHalf;
      r.y = proj.sample.y + proj.sample.ny * sign * barrierHalf;

      // Remove outward normal velocity component
      const vDotN = r.vx * proj.sample.nx + r.vy * proj.sample.ny;
      if (vDotN * sign > 0) {
        r.vx -= proj.sample.nx * vDotN * 1.25;
        r.vy -= proj.sample.ny * vDotN * 1.25;
        r.vx *= 0.85;
        r.vy *= 0.85;
        if (Math.abs(vDotN) > 95 && r.isPlayer) {
          this.trauma = Math.min(1, this.trauma + 0.28);
          audioEngine.playCollision(0.75);
          for (let i = 0; i < 6; i++) {
            this.emitParticle(r.x, r.y, (Math.random() - 0.5) * 160, (Math.random() - 0.5) * 160, 0.28, 3, '#facc15');
          }
        }
      }
    }

    // Wrong way detection for player
    if (r.isPlayer) {
      const headingDot = Math.cos(r.angle) * proj.sample.tx + Math.sin(r.angle) * proj.sample.ty;
      if (headingDot < -0.35 && forwardVel > 60) {
        this.wrongWayTimer += dt;
      } else {
        this.wrongWayTimer = 0;
      }
    }

    // Update lap & progress
    const lapUpdate = updateLapProgress(prevT, r.t, r.lap, r.furthestGate);
    r.lap = lapUpdate.lap;
    r.furthestGate = lapUpdate.furthestGate;
    if (lapUpdate.crossedFinish && r.isPlayer && r.lap <= this.totalLaps) {
      this.emitPopup(r.x, r.y, `LAP ${r.lap}/${this.totalLaps}`, '#38bdf8');
    }

    // Continuous progress score for standings
    const effectiveT = r.furthestGate === 0 && r.t > 0.78 ? r.t - 1 : r.t;
    r.totalProgress = (r.lap - 1) + effectiveT;

    if (
      !this.config.attractMode &&
      !r.finished &&
      this.config.modeId !== 'coinRush' &&
      r.lap > this.totalLaps
    ) {
      r.finished = true;
      r.finishTimeSec = this.raceElapsedSec;
      if (r.isPlayer) {
        this.finishRace(false);
      }
    }

    // Coin pickups
    for (const c of this.coins) {
      if (!c.active) continue;
      if (Math.hypot(r.x - c.x, r.y - c.y) < 30) {
        c.active = false;
        c.respawnTimer = this.config.modeId === 'coinRush' ? 10 : 0;
        r.coinsCollected += 1;
        r.nitro = Math.min(r.nitroCapacity, r.nitro + 12);
        if (r.isPlayer) {
          audioEngine.playCoin();
          const cashVal = this.config.modeId === 'coinRush' ? 140 : 90;
          this.emitPopup(c.x, c.y, `+$${cashVal}`, '#fbbf24');
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            this.emitParticle(c.x, c.y, Math.cos(a) * 90, Math.sin(a) * 90, 0.35, 3.5, '#fbbf24');
          }
        }
      }
    }

    // Obstacle collisions
    for (const obs of this.obstacles) {
      if (obs.hitCooldown > 0) continue;
      const dist = Math.hypot(r.x - obs.x, r.y - obs.y);
      if (dist < obs.radius + 17) {
        obs.hitCooldown = 0.65;
        if (obs.kind === 'oil' || obs.kind === 'ice') {
          r.slipTimer = 0.85;
          r.crashes += 1;
          if (r.isPlayer) audioEngine.playCollision(0.5);
        } else if (obs.kind === 'cone') {
          r.vx *= 0.84;
          r.vy *= 0.84;
          r.crashes += 1;
          // Push cone aside
          obs.x += r.vx * 0.25;
          obs.y += r.vy * 0.25;
          if (r.isPlayer) {
            audioEngine.playCollision(0.6);
            this.trauma = Math.min(1, this.trauma + 0.16);
          }
        } else {
          // Solid barrier / crate / rock
          const nx = (r.x - obs.x) / (dist || 1);
          const ny = (r.y - obs.y) / (dist || 1);
          r.x = obs.x + nx * (obs.radius + 18);
          r.y = obs.y + ny * (obs.radius + 18);
          r.vx = r.vx * 0.45 + nx * 130;
          r.vy = r.vy * 0.45 + ny * 130;
          r.hitFlash = 0.8;
          r.crashes += 1;
          if (r.isPlayer) {
            this.hitstopTimer = 0.035;
            this.trauma = Math.min(1, this.trauma + 0.55);
            audioEngine.playCollision(1.1);
            for (let i = 0; i < 10; i++) {
              this.emitParticle(r.x, r.y, (Math.random() - 0.5) * 220, (Math.random() - 0.5) * 220, 0.35, 3.5, '#f97316');
            }
          }
        }
      }
    }
  }

  private computeAIControls(
    r: RacerState,
    dt: number
  ): { throttle: number; steer: number; nitro: boolean } {
    const samples = this.builtTrack.samples;
    const n = samples.length;

    r.aiOffsetTimer -= dt;
    r.aiNitroCooldown = Math.max(0, r.aiNitroCooldown - dt);

    if (r.aiOffsetTimer <= 0) {
      r.aiOffsetTimer = 1.1 + Math.random() * 1.4;
      const laneRange = this.trackDef.roadWidth * 0.28;
      if (r.behavior === 'cornerMaster') {
        r.aiTargetOffset = (Math.random() - 0.5) * laneRange * 0.6;
      } else {
        r.aiTargetOffset = (Math.random() - 0.5) * laneRange * 1.5;
      }
    }

    // Look ahead for obstacles & slower cars to overtake
    const aheadIdx = (r.sampleIndex + 10) % n;
    const aheadSample = samples[aheadIdx];
    let targetOffset = r.aiTargetOffset;

    for (const obs of this.obstacles) {
      const dx = obs.x - aheadSample.x;
      const dy = obs.y - aheadSample.y;
      if (Math.hypot(dx, dy) < 110) {
        const obsLat = dx * aheadSample.nx + dy * aheadSample.ny;
        if (Math.abs(obsLat - targetOffset) < 42) {
          targetOffset = obsLat > 0 ? -48 : 48;
        }
      }
    }

    for (const other of this.racers) {
      if (other === r || other.eliminated) continue;
      const dx = other.x - r.x;
      const dy = other.y - r.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 115) {
        const forwardDot = dx * Math.cos(r.angle) + dy * Math.sin(r.angle);
        if (forwardDot > 15) {
          // Overtake around car ahead
          const otherLat = (other.x - aheadSample.x) * aheadSample.nx + (other.y - aheadSample.y) * aheadSample.ny;
          targetOffset = otherLat > 0 ? -46 : 46;
        } else if (r.behavior === 'blocker' && forwardDot < -10 && dist < 90) {
          // Defensive line blocking
          const otherLat = (other.x - aheadSample.x) * aheadSample.nx + (other.y - aheadSample.y) * aheadSample.ny;
          targetOffset = otherLat * 0.7;
        }
      }
    }

    const lookDist = r.behavior === 'cornerMaster' ? 9 : 12;
    const targetSample = samples[(r.sampleIndex + lookDist) % n];
    const farSample = samples[(r.sampleIndex + 22) % n];
    const tx = targetSample.x + targetSample.nx * targetOffset;
    const ty = targetSample.y + targetSample.ny * targetOffset;

    const desiredAngle = Math.atan2(ty - r.y, tx - r.x);
    let angleDiff = desiredAngle - r.angle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    const steer = Math.max(-1, Math.min(1, angleDiff * 2.1));

    // Corner speed control
    const upcomingCurve = Math.max(targetSample.curvature, farSample.curvature);
    const speedMag = Math.hypot(r.vx, r.vy);
    let throttle = 1;
    if (upcomingCurve > 0.14 && speedMag > r.topSpeedPx * 0.72) {
      throttle = r.behavior === 'aggressive' ? 0.45 : -0.25;
    } else if (Math.abs(angleDiff) > 0.65 && speedMag > 210) {
      throttle = 0.25;
    }

    // Straightaway nitro
    const useNitro =
      r.aiNitroCooldown <= 0 &&
      r.nitro > 35 &&
      upcomingCurve < 0.06 &&
      Math.abs(angleDiff) < 0.22 &&
      (r.behavior === 'sprinter' || r.behavior === 'aggressive' || r.behavior === 'legend' || Math.random() < 0.3);

    if (useNitro) {
      r.aiNitroCooldown = 4.2;
    }

    // Subtle rubber-banding so packs stay competitive without feeling rigged
    const player = this.racers[0];
    if (!this.config.attractMode && player && !player.finished) {
      const gap = player.totalProgress - r.totalProgress;
      if (gap > 0.18) {
        throttle = Math.min(1.08, throttle + 0.08);
      } else if (gap < -0.25 && r.skill < 0.98) {
        throttle *= 0.93;
      }
    }

    return { throttle, steer, nitro: useNitro };
  }

  private resolveCarCollisions(): void {
    const minDist = 34;
    for (let i = 0; i < this.racers.length; i++) {
      const a = this.racers[i];
      if (a.eliminated) continue;
      for (let j = i + 1; j < this.racers.length; j++) {
        const b = this.racers[j];
        if (b.eliminated) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.52;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const relVx = b.vx - a.vx;
          const relVy = b.vy - a.vy;
          const sepVel = relVx * nx + relVy * ny;
          if (sepVel < 0) {
            const impulse = -sepVel * 0.72;
            a.vx -= nx * impulse;
            a.vy -= ny * impulse;
            b.vx += nx * impulse;
            b.vy += ny * impulse;

            if (Math.abs(sepVel) > 95 && (a.isPlayer || b.isPlayer)) {
              a.hitFlash = 0.5;
              b.hitFlash = 0.5;
              this.trauma = Math.min(1, this.trauma + 0.3);
              audioEngine.playCollision(0.85);
              const mx = (a.x + b.x) * 0.5;
              const my = (a.y + b.y) * 0.5;
              for (let k = 0; k < 7; k++) {
                this.emitParticle(mx, my, (Math.random() - 0.5) * 190, (Math.random() - 0.5) * 190, 0.28, 3, '#fde047');
              }
            }
          }
        }
      }
    }
  }

  private getSortedStandings(): RaceStandingsEntry[] {
    const list = [...this.racers].sort((a, b) => {
      if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
      if (a.finished && b.finished) return a.finishTimeSec - b.finishTimeSec;
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (this.config.modeId === 'coinRush') {
        if (b.coinsCollected !== a.coinsCollected) return b.coinsCollected - a.coinsCollected;
      }
      return b.totalProgress - a.totalProgress;
    });

    return list.map((r, idx) => ({
      id: r.id,
      name: r.name,
      driverId: r.driverId,
      carId: r.carDef.id,
      isPlayer: r.isPlayer,
      position: idx + 1,
      finished: r.finished,
      eliminated: r.eliminated,
      finishTimeSec: r.finishTimeSec || this.raceElapsedSec,
      lap: Math.min(r.lap, this.totalLaps),
      totalProgress: r.totalProgress,
      coinsCollected: r.coinsCollected,
    }));
  }

  private pushHudSnapshot(): void {
    const player = this.racers[0];
    if (!player) return;

    const standings = this.getSortedStandings();
    const pStanding = standings.find((s) => s.isPlayer);
    const speedKmh = Math.round((Math.hypot(player.vx, player.vy) / 520) * 285);

    let countdownText = '';
    if (!this.raceStarted) {
      const c = Math.ceil(this.countdownTimer);
      countdownText = c >= 1 ? String(c) : 'GO!';
    } else if (this.raceElapsedSec < 0.85) {
      countdownText = 'GO!';
    }

    const spanX = Math.max(1, this.builtTrack.maxX - this.builtTrack.minX);
    const spanY = Math.max(1, this.builtTrack.maxY - this.builtTrack.minY);

    this.callbacks.onHudUpdate({
      countdownText,
      position: pStanding?.position ?? 1,
      totalRacers: this.racers.length,
      lap: Math.min(player.lap, this.totalLaps),
      totalLaps: this.totalLaps,
      elapsedSec: this.raceElapsedSec,
      speedKmh,
      nitroPct: Math.round((player.nitro / player.nitroCapacity) * 100),
      nitroActive: player.nitroActive,
      coinsCollected: player.coinsCollected,
      eliminationCountdownSec:
        this.config.modeId === 'elimination' ? Math.max(0, Math.ceil(this.eliminationTimer)) : null,
      timeTrialRemainingSec:
        this.config.modeId === 'coinRush'
          ? Math.max(0, Math.ceil(this.coinRushTimer))
          : this.config.modeId === 'timeTrial'
            ? Math.max(0, Number((this.trackDef.parTimeSec - this.raceElapsedSec).toFixed(1)))
            : null,
      wrongWay: this.wrongWayTimer > 0.65,
      racerMinimapDots: this.racers.map((r) => ({
        x: (r.x - this.builtTrack.minX) / spanX,
        y: (r.y - this.builtTrack.minY) / spanY,
        isPlayer: r.isPlayer,
        color: r.isPlayer ? '#fbbf24' : r.custom.paintColor,
        eliminated: r.eliminated,
      })),
    });
  }

  private finishRace(eliminatedOut = false): void {
    if (this.raceFinished) return;
    this.raceFinished = true;
    audioEngine.stopContinuousLoops();
    this.pushHudSnapshot();

    const player = this.racers[0];
    const standings = this.getSortedStandings();
    const pEntry = standings.find((s) => s.isPlayer);
    const pos = pEntry?.position ?? 1;
    const parTimeBeaten =
      this.config.modeId === 'timeTrial' && !eliminatedOut && this.raceElapsedSec <= this.trackDef.parTimeSec;
    const won =
      this.config.modeId === 'timeTrial' ? parTimeBeaten : !eliminatedOut && pos === 1;

    audioEngine.playFinish(won);

    // Celebratory confetti burst
    if (won) {
      const palette = ['#fbbf24', '#38bdf8', '#f43f5e', '#34d399', '#a855f7'];
      for (let i = 0; i < 45; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 220;
        this.emitParticle(
          player.x,
          player.y,
          Math.cos(a) * spd,
          Math.sin(a) * spd,
          1.4,
          6,
          palette[i % palette.length]
        );
      }
    }

    this.callbacks.onRaceFinish({
      standings,
      raceTimeSec: this.raceElapsedSec,
      topSpeedKmh: player.maxSpeedKmh,
      coinsCollected: player.coinsCollected,
      crashes: player.crashes,
      eliminatedOut,
      parTimeBeaten,
    });
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-dt * 2.5);
      p.vy *= Math.exp(-dt * 2.5);
    }
    for (const pop of this.popups) {
      if (!pop.active) continue;
      pop.life -= dt;
      if (pop.life <= 0) {
        pop.active = false;
        continue;
      }
      pop.y += pop.vy * dt;
    }
  }

  private buildTrackCache(): void {
    const pad = 340;
    const minX = this.builtTrack.minX - pad;
    const minY = this.builtTrack.minY - pad;
    const worldW = this.builtTrack.maxX - this.builtTrack.minX + pad * 2;
    const worldH = this.builtTrack.maxY - this.builtTrack.minY + pad * 2;

    const scale = 0.65;
    const cw = Math.ceil(worldW * scale);
    const ch = Math.ceil(worldH * scale);

    const off = document.createElement('canvas');
    off.width = cw;
    off.height = ch;
    const octx = off.getContext('2d');
    if (!octx) return;

    octx.save();
    octx.scale(scale, scale);
    octx.translate(-minX, -minY);

    this.renderTrackSurface(octx);
    this.renderStartFinishLine(octx);
    this.renderAllProps(octx);

    octx.restore();

    this.trackCacheCanvas = off;
    this.trackCacheOriginX = minX;
    this.trackCacheOriginY = minY;
    this.trackCacheScale = scale;
  }

  private render(): void {
    const ctx = this.ctx;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;

    if (width === 0 || height === 0) return;
    if (this.canvas.width !== Math.floor(width * dpr) || this.canvas.height !== Math.floor(height * dpr)) {
      this.canvas.width = Math.floor(width * dpr);
      this.canvas.height = Math.floor(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Terrain backdrop
    ctx.fillStyle = this.trackDef.terrainBg;
    ctx.fillRect(0, 0, width, height);

    // Subtle coastal ocean waves or grid pattern
    this.renderEnvironmentOverlay(ctx, width, height);

    // Camera transform + trauma screen shake
    const shakeMag = this.trauma * this.trauma * 14;
    const shakeX = (Math.random() * 2 - 1) * shakeMag;
    const shakeY = (Math.random() * 2 - 1) * shakeMag;

    ctx.save();
    ctx.translate(width * 0.5 + shakeX, height * 0.5 + shakeY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    if (this.trackCacheCanvas) {
      const worldW = this.trackCacheCanvas.width / this.trackCacheScale;
      const worldH = this.trackCacheCanvas.height / this.trackCacheScale;
      ctx.drawImage(this.trackCacheCanvas, this.trackCacheOriginX, this.trackCacheOriginY, worldW, worldH);
    } else {
      this.renderTrackSurface(ctx);
      this.renderStartFinishLine(ctx);
      this.renderAllProps(ctx);
    }

    this.renderSkids(ctx);
    this.renderObstacles(ctx);
    this.renderCoins(ctx);
    this.renderRacers(ctx);
    this.renderParticles(ctx);
    this.renderPopups(ctx);

    ctx.restore();

    // Snow Valley ambient snowfall overlay
    if (this.trackDef.theme === 'snowValley') {
      this.renderSnowfall(ctx, width, height);
    }

    // High-speed wind lines around viewport edges (only when actually moving fast)
    const focus = this.racers[0];
    if (focus) {
      const spd = Math.hypot(focus.vx, focus.vy);
      if (spd > 235 && (focus.nitroActive || spd > focus.topSpeedPx * 0.84)) {
        this.renderSpeedLines(ctx, width, height, focus.nitroActive ? 1 : 0.45);
      }
    }

    ctx.restore();
  }

  private renderEnvironmentOverlay(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const theme = this.trackDef.theme;
    if (theme === 'coastalDrive') {
      // Shimmering ocean band on right edge in world-parallax
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      for (let i = 0; i < 6; i++) {
        const y = ((i * 150 - this.camY * 0.35) % (h + 100) + h + 100) % (h + 100) - 50;
        ctx.fillRect(0, y, w, 18);
      }
    } else if (theme === 'neonCity' || theme === 'downtownGP') {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.05)';
      ctx.lineWidth = 1;
      const step = 90;
      const ox = ((-this.camX * this.camZoom) % step + step) % step;
      const oy = ((-this.camY * this.camZoom) % step + step) % step;
      for (let x = ox; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = oy; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }
  }

  private renderTrackSurface(ctx: CanvasRenderingContext2D): void {
    const samples = this.builtTrack.samples;
    const roadW = this.trackDef.roadWidth;

    // Signature track terrain landmarks beneath the road
    if (this.trackDef.theme === 'coastalDrive') {
      // Golden sandy beach belt flanking the track over the deep ocean
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(samples[0].x, samples[0].y);
      for (let i = 1; i < samples.length; i++) ctx.lineTo(samples[i].x, samples[i].y);
      ctx.closePath();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#eab308';
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = roadW + 240;
      ctx.stroke();
      ctx.restore();
    } else if (this.trackDef.theme === 'forestCircuit') {
      // River winding across the countryside below the timber bridge
      ctx.save();
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 170;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(240, -1400);
      ctx.bezierCurveTo(420, -400, 120, 400, 380, 1400);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
      ctx.lineWidth = 130;
      ctx.stroke();
      ctx.restore();
    }

    const traceSpline = () => {
      ctx.beginPath();
      ctx.moveTo(samples[0].x, samples[0].y);
      for (let i = 1; i < samples.length; i++) {
        ctx.lineTo(samples[i].x, samples[i].y);
      }
      ctx.closePath();
    };

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Outer shoulder / barrier base
    traceSpline();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = roadW + 34;
    ctx.stroke();

    // Alternating rumble curb stripes
    traceSpline();
    ctx.strokeStyle = this.trackDef.roadShoulderA;
    ctx.lineWidth = roadW + 22;
    ctx.stroke();

    ctx.save();
    traceSpline();
    ctx.strokeStyle = this.trackDef.roadShoulderB;
    ctx.lineWidth = roadW + 22;
    ctx.setLineDash([28, 28]);
    ctx.stroke();
    ctx.restore();

    // Main asphalt surface
    traceSpline();
    ctx.strokeStyle = this.trackDef.roadColor;
    ctx.lineWidth = roadW;
    ctx.stroke();

    // Subtle inner track wear line
    traceSpline();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = roadW * 0.62;
    ctx.stroke();

    // Center dashed lane divider
    ctx.save();
    traceSpline();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.34)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([24, 28]);
    ctx.stroke();
    ctx.restore();
  }

  private renderStartFinishLine(ctx: CanvasRenderingContext2D): void {
    const s = this.builtTrack.samples[0];
    const angle = Math.atan2(s.ty, s.tx);
    const halfW = this.trackDef.roadWidth * 0.5;

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(angle);

    // Checkered line
    const sq = 12;
    const cols = 2;
    const rows = Math.floor(this.trackDef.roadWidth / sq);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
        ctx.fillRect(-sq + c * sq, -halfW + r * sq, sq, sq);
      }
    }

    // Overhead race gantry truss shadow & beam
    ctx.fillStyle = '#090d16';
    ctx.fillRect(-6, -halfW - 18, 12, this.trackDef.roadWidth + 36);
    ctx.fillStyle = this.trackDef.accentColor;
    ctx.fillRect(-3, -halfW - 14, 6, this.trackDef.roadWidth + 28);

    ctx.restore();
  }

  private renderSkids(ctx: CanvasRenderingContext2D): void {
    ctx.lineWidth = 3.2;
    for (const s of this.skids) {
      if (!s.active) continue;
      ctx.strokeStyle = `rgba(10, 12, 18, ${s.alpha})`;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
  }

  private renderObstacles(ctx: CanvasRenderingContext2D): void {
    for (const obs of this.obstacles) {
      ctx.save();
      ctx.translate(obs.x, obs.y);
      ctx.rotate(obs.angle);

      if (obs.kind === 'cone') {
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.arc(0, 0, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (obs.kind === 'oil') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 24, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (obs.kind === 'ice') {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (obs.kind === 'barrier') {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-16, -7, 32, 14);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-8, -7, 8, 14);
        ctx.fillRect(8, -7, 8, 14);
      } else if (obs.kind === 'crate') {
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-14, -14, 28, 28);
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2;
        ctx.strokeRect(-14, -14, 28, 28);
      } else {
        // rock
        ctx.fillStyle = '#57534e';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78716c';
        ctx.beginPath();
        ctx.arc(-3, -3, 8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private renderCoins(ctx: CanvasRenderingContext2D): void {
    for (const c of this.coins) {
      if (!c.active) continue;
      const pulse = 1 + Math.sin(c.phase) * 0.14;
      const spinWidth = Math.max(0.32, Math.abs(Math.cos(c.phase)));

      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(spinWidth * pulse, pulse);

      ctx.fillStyle = 'rgba(251, 191, 36, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#92400e';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', 0, 0.5);

      ctx.restore();
    }
  }

  private renderAllProps(ctx: CanvasRenderingContext2D): void {
    for (const pr of this.props) {

      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.angle);

      if (pr.kind === 'building' || pr.kind === 'warehouse' || pr.kind === 'grandstand') {
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.fillRect(-pr.w / 2 + 7, -pr.h / 2 + 9, pr.w, pr.h);
        ctx.fillStyle = pr.colorA;
        ctx.fillRect(-pr.w / 2, -pr.h / 2, pr.w, pr.h);
        ctx.strokeStyle = pr.colorB;
        ctx.lineWidth = 2;
        ctx.strokeRect(-pr.w / 2 + 3, -pr.h / 2 + 3, pr.w - 6, pr.h - 6);
        // Rooftop AC/window grid detail
        ctx.fillStyle = 'rgba(248, 250, 252, 0.08)';
        ctx.fillRect(-pr.w * 0.28, -pr.h * 0.28, pr.w * 0.56, pr.h * 0.56);
        ctx.fillStyle = pr.colorB;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(-pr.w * 0.22, -pr.h * 0.22, 10, 10);
        ctx.globalAlpha = 1;
      } else if (pr.kind === 'container') {
        ctx.fillStyle = pr.colorB;
        ctx.fillRect(-pr.w / 2, -pr.h / 2, pr.w, pr.h);
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        for (let x = -pr.w / 2 + 8; x < pr.w / 2; x += 10) {
          ctx.beginPath();
          ctx.moveTo(x, -pr.h / 2);
          ctx.lineTo(x, pr.h / 2);
          ctx.stroke();
        }
      } else if (pr.kind === 'tree' || pr.kind === 'palm') {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.beginPath();
        ctx.arc(5, 6, pr.w * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pr.colorA;
        ctx.beginPath();
        ctx.arc(0, 0, pr.w * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pr.colorB;
        ctx.beginPath();
        ctx.arc(-4, -4, pr.w * 0.25, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'cactus') {
        ctx.fillStyle = pr.colorB;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-16, -4, 32, 8);
      } else if (pr.kind === 'snowbank') {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.ellipse(0, 0, pr.w * 0.5, pr.h * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pr.colorA;
        ctx.beginPath();
        ctx.arc(0, 0, pr.w * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private renderRacers(ctx: CanvasRenderingContext2D): void {
    for (const r of this.racers) {
      drawTopDownCar(ctx, {
        x: r.x,
        y: r.y,
        angle: r.angle,
        steerAngle: r.steerAngle,
        wheelSpin: r.wheelSpin,
        bodyType: r.carDef.bodyType,
        custom: r.custom,
        braking: !r.isPlayer ? false : this.input.down,
        nitroActive: r.nitroActive,
        isNight: this.trackDef.isNight,
        hitFlash: r.hitFlash,
        eliminated: r.eliminated,
      });

      // Subtle floating tag above AI racers or player indicator
      if (!this.config.attractMode) {
        ctx.save();
        ctx.translate(r.x, r.y - 34);
        ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        const label = r.isPlayer ? 'YOU' : r.name.split(' ')[0];
        ctx.fillStyle = 'rgba(9, 13, 22, 0.72)';
        const w = ctx.measureText(label).width + 12;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -9, w, 16, 4);
        ctx.fill();
        ctx.fillStyle = r.isPlayer ? '#fbbf24' : '#e2e8f0';
        ctx.fillText(label, 0, 3);
        ctx.restore();
      }
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + alpha * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  private renderPopups(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.font = '800 15px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    for (const pop of this.popups) {
      if (!pop.active) continue;
      const alpha = Math.max(0, pop.life / pop.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#090d16';
      ctx.fillText(pop.text, pop.x + 1.5, pop.y + 1.5);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  private renderSnowfall(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 173 + this.animClock * (40 + (i % 5) * 12)) % (w + 40)) - 20;
      const sy = ((i * 97 + this.animClock * (65 + (i % 4) * 18)) % (h + 40)) - 20;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderSpeedLines(ctx: CanvasRenderingContext2D, w: number, h: number, intensity: number): void {
    ctx.save();
    ctx.strokeStyle = `rgba(248, 250, 252, ${0.14 * intensity})`;
    ctx.lineWidth = 2;
    const cx = w / 2;
    const cy = h / 2;
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + this.animClock * 3.5;
      const r1 = Math.min(w, h) * (0.36 + (i % 3) * 0.05);
      const r2 = Math.max(w, h) * 0.75;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
