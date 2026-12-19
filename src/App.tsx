import { useCallback, useEffect, useRef, useState } from 'react';
import { DealershipModal } from './components/DealershipModal';
import { DriverPortrait } from './components/DriverPortrait';
import { DriversModal } from './components/DriversModal';
import { GarageModal } from './components/GarageModal';
import { MissionsAndDailyModal } from './components/MissionsAndDailyModal';
import { ProfileModal, SettingsModal } from './components/ProfileAndSettingsModal';
import { RaceHUD } from './components/RaceHUD';
import { PauseModal, RaceResultModal } from './components/RaceModals';
import { RaceSetupModal } from './components/RaceSetupModal';
import { TitleMenu } from './components/TitleMenu';
import { UpgradesModal } from './components/UpgradesModal';
import { audioEngine } from './game/audio';
import { CARS } from './game/data/cars';
import { DRIVERS } from './game/data/drivers';
import { AI_RIVALS, DAILY_REWARDS } from './game/data/progression';
import { TRACKS } from './game/data/tracks';
import { StreetKingsEngine } from './game/engine';
import {
  applyRaceResultToSave,
  calculateRaceRewards,
  canClaimDailyReward,
  createDefaultCustomization,
  createDefaultUpgrades,
  createInitialSaveData,
  evaluateSeriesRound,
  getLevelFromXp,
  getTodayIsoDate,
  getUpgradeCost,
  loadSaveData,
  persistSaveData,
} from './game/storage';
import {
  AppScreenState,
  CarCustomization,
  CarDef,
  DriverDef,
  GameModeId,
  GameSettings,
  HelmetOption,
  PlayerSaveData,
  RaceHudSnapshot,
  RaceResultSummary,
  SeriesProgress,
  SubModal,
  UpgradeKey,
} from './game/types';

const INITIAL_HUD: RaceHudSnapshot = {
  countdownText: '3',
  position: 1,
  totalRacers: 6,
  lap: 1,
  totalLaps: 3,
  elapsedSec: 0,
  speedKmh: 0,
  nitroPct: 100,
  nitroActive: false,
  coinsCollected: 0,
  eliminationCountdownSec: null,
  timeTrialRemainingSec: null,
  wrongWay: false,
  racerMinimapDots: [],
};

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StreetKingsEngine | null>(null);

  const [save, setSave] = useState<PlayerSaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<AppScreenState>('title');
  const [activeModal, setActiveModal] = useState<SubModal>(null);
  const [selectedMode, setSelectedMode] = useState<GameModeId>('quickRace');
  const [selectedTrackId, setSelectedTrackId] = useState<string>('neon_city');
  const [selectedRivalId, setSelectedRivalId] = useState<string>(AI_RIVALS[0].id);
  const [hud, setHud] = useState<RaceHudSnapshot>(INITIAL_HUD);
  const [raceResult, setRaceResult] = useState<RaceResultSummary | null>(null);
  const [series, setSeries] = useState<SeriesProgress | null>(null);

  // Refs for stable callbacks inside RAF loop
  const saveRef = useRef(save);
  saveRef.current = save;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const modalRef = useRef(activeModal);
  modalRef.current = activeModal;
  const modeRef = useRef(selectedMode);
  modeRef.current = selectedMode;
  const trackRef = useRef(selectedTrackId);
  trackRef.current = selectedTrackId;
  const rivalRef = useRef(selectedRivalId);
  rivalRef.current = selectedRivalId;
  const seriesRef = useRef(series);
  seriesRef.current = series;
  const raceResultRef = useRef(raceResult);
  raceResultRef.current = raceResult;

  // Sync audio configuration
  useEffect(() => {
    audioEngine.configure(save.settings.sfxEnabled, save.settings.musicEnabled);
  }, [save.settings.sfxEnabled, save.settings.musicEnabled]);

  // Sync body dataset state for accessibility & automated checks
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  const updateSave = useCallback((updater: (prev: PlayerSaveData) => PlayerSaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      persistSaveData(next);
      return next;
    });
  }, []);

  const launchAttractDemo = useCallback((s: PlayerSaveData, trackId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.start({
      modeId: 'quickRace',
      trackId,
      playerCarId: s.selectedCarId,
      playerCustomization: s.customizations[s.selectedCarId] ?? createDefaultCustomization(s.selectedCarId),
      playerUpgrades: s.upgrades[s.selectedCarId] ?? createDefaultUpgrades(),
      playerDriverId: s.selectedDriverId,
      playerName: s.playerName,
      highQualityFx: s.settings.highQualityFx,
      attractMode: true,
    });
  }, []);

  const startRaceEvent = useCallback(
    (overrideMode?: GameModeId, overrideTrackId?: string, activeSeries?: SeriesProgress | null) => {
      const engine = engineRef.current;
      if (!engine) return;

      const s = saveRef.current;
      const modeId = overrideMode ?? modeRef.current;
      let trackId = overrideTrackId ?? trackRef.current;

      // Setup 3-round series if launching Championship or Tournament fresh
      let nextSeries: SeriesProgress | null = activeSeries ?? null;
      if ((modeId === 'championship' || modeId === 'tournament') && !nextSeries) {
        const playerLevel = getLevelFromXp(s.xp).level;
        const availableTracks = TRACKS.filter((t) => t.unlockLevel <= playerLevel);
        const pool = availableTracks.length >= 3 ? availableTracks : TRACKS.slice(0, 3);
        const roundTracks = [
          trackId,
          pool[(pool.findIndex((t) => t.id === trackId) + 1) % pool.length].id,
          pool[(pool.findIndex((t) => t.id === trackId) + 2) % pool.length].id,
        ];
        nextSeries = {
          mode: modeId,
          roundIndex: 0,
          trackIds: roundTracks,
          playerPoints: 0,
          aiPoints: {},
        };
        trackId = roundTracks[0];
      }

      setSeries(nextSeries);
      seriesRef.current = nextSeries;
      setSelectedMode(modeId);
      setSelectedTrackId(trackId);

      // Clear any focused DOM button and held inputs
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      engine.input = { up: false, down: false, left: false, right: false, nitro: false };

      setActiveModal(null);
      setRaceResult(null);
      setHud(INITIAL_HUD);
      setScreen('playing');
      document.body.dataset.state = 'playing';

      const rival =
        modeId === 'rivalChallenge'
          ? AI_RIVALS.find((r) => r.id === rivalRef.current) ?? AI_RIVALS[0]
          : undefined;

      engine.start({
        modeId,
        trackId,
        playerCarId: s.selectedCarId,
        playerCustomization: s.customizations[s.selectedCarId] ?? createDefaultCustomization(s.selectedCarId),
        playerUpgrades: s.upgrades[s.selectedCarId] ?? createDefaultUpgrades(),
        playerDriverId: s.selectedDriverId,
        playerName: s.playerName,
        rivalDef: rival,
        highQualityFx: s.settings.highQualityFx,
        attractMode: false,
      });
    },
    []
  );

  // Ref for finish callback
  const handleRaceFinish = useCallback(
    (payload: {
      standings: RaceResultSummary['standings'];
      raceTimeSec: number;
      topSpeedKmh: number;
      coinsCollected: number;
      crashes: number;
      eliminatedOut: boolean;
      parTimeBeaten: boolean;
    }) => {
      const s = saveRef.current;
      const modeId = modeRef.current;
      const trackId = trackRef.current;
      const pEntry = payload.standings.find((e) => e.isPlayer);
      const pos = pEntry?.position ?? 1;

      const rival =
        modeId === 'rivalChallenge'
          ? AI_RIVALS.find((r) => r.id === rivalRef.current) ?? AI_RIVALS[0]
          : undefined;

      const won =
        modeId === 'timeTrial'
          ? payload.parTimeBeaten
          : !payload.eliminatedOut && pos === 1;

      const rewards = calculateRaceRewards({
        modeId,
        position: pos,
        totalRacers: payload.standings.length,
        coinsCollected: payload.coinsCollected,
        crashes: payload.crashes,
        eliminatedOut: payload.eliminatedOut,
        bountyCash: rival?.bountyCash ?? 0,
        driverId: s.selectedDriverId,
        parTimeBeaten: payload.parTimeBeaten,
      });

      // Handle Championship / Tournament series scoring & knockout rules
      const curSeries = seriesRef.current;
      let seriesFinished = false;
      let seriesWon = false;
      let seriesPlayerPoints = 0;
      let bonusSeriesCash = 0;
      let seriesStatusText: string | undefined;

      if (curSeries) {
        const evalRes = evaluateSeriesRound({
          mode: curSeries.mode,
          roundIndex: curSeries.roundIndex,
          playerPosition: pos,
          eliminatedOut: payload.eliminatedOut,
          prevPlayerPoints: curSeries.playerPoints,
          prevAiPoints: curSeries.aiPoints,
          standings: payload.standings,
        });
        seriesPlayerPoints = evalRes.playerPoints;
        seriesFinished = evalRes.seriesFinished;
        seriesWon = evalRes.seriesWon;
        bonusSeriesCash = evalRes.bonusCash;
        seriesStatusText = evalRes.statusText;

        const nextSeriesObj: SeriesProgress = {
          ...curSeries,
          playerPoints: evalRes.playerPoints,
          aiPoints: evalRes.aiPoints,
        };
        setSeries(nextSeriesObj);
        seriesRef.current = nextSeriesObj;
      }

      const totalCashEarned = rewards.totalCashEarned + bonusSeriesCash;
      const summaryBase = {
        won,
        position: pos,
        totalRacers: payload.standings.length,
        modeId,
        trackId,
        raceTimeSec: payload.raceTimeSec,
        topSpeedKmh: payload.topSpeedKmh,
        coinsCollected: payload.coinsCollected,
        crashes: payload.crashes,
        baseRewardCash: rewards.baseRewardCash + bonusSeriesCash,
        coinBonusCash: rewards.coinBonusCash,
        cleanBonusCash: rewards.cleanBonusCash,
        bountyCash: rewards.bountyCash,
        totalCashEarned,
        xpEarned: rewards.xpEarned,
        standings: payload.standings,
        eliminatedOut: payload.eliminatedOut,
        seriesFinished,
        seriesWon,
        seriesPlayerPoints,
        seriesStatusText,
      };

      const { updated, leveledUpFrom, leveledUpTo } = applyRaceResultToSave(s, summaryBase);
      setSave(updated);
      setRaceResult({ ...summaryBase, leveledUpFrom, leveledUpTo });
      setScreen('gameover');
      document.body.dataset.state = 'gameover';
    },
    []
  );

  // Mount canvas & engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new StreetKingsEngine(canvas, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onRaceFinish: (payload) => handleRaceFinish(payload),
    });
    engineRef.current = engine;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      startRaceEvent();
    } else {
      launchAttractDemo(saveRef.current, trackRef.current);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleRaceFinish, launchAttractDemo, startRaceEvent]);

  // Unified Keyboard Input & Focus-loss Hygiene
  useEffect(() => {
    const clearInputs = () => {
      if (engineRef.current) {
        engineRef.current.input = { up: false, down: false, left: false, right: false, nitro: false };
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      const curScreen = screenRef.current;
      const code = e.code;

      if (curScreen === 'title') {
        if (modalRef.current && code === 'Escape') {
          setActiveModal(null);
          return;
        }
        if (!modalRef.current && (code === 'Enter' || code === 'Space')) {
          e.preventDefault();
          startRaceEvent();
        }
        return;
      }

      if (curScreen === 'gameover' && (code === 'Enter' || code === 'Space')) {
        e.preventDefault();
        const curSeries = seriesRef.current;
        if (curSeries && !raceResultRef.current?.seriesFinished && curSeries.roundIndex < 2) {
          const nextRound = curSeries.roundIndex + 1;
          const nextTrack = curSeries.trackIds[nextRound] ?? trackRef.current;
          startRaceEvent(curSeries.mode, nextTrack, { ...curSeries, roundIndex: nextRound });
        } else {
          startRaceEvent(modeRef.current, trackRef.current, null);
        }
        return;
      }

      if (curScreen === 'playing' || curScreen === 'paused') {
        if (code === 'Escape' || code === 'KeyP') {
          e.preventDefault();
          const nextPaused = curScreen === 'playing';
          engineRef.current?.setPaused(nextPaused);
          clearInputs();
          setScreen(nextPaused ? 'paused' : 'playing');
          return;
        }
        if (code === 'KeyM') {
          updateSave((prev) => ({
            ...prev,
            settings: { ...prev.settings, sfxEnabled: !prev.settings.sfxEnabled },
          }));
          return;
        }
        if (code === 'KeyR' && curScreen === 'playing') {
          startRaceEvent(modeRef.current, trackRef.current, seriesRef.current);
          return;
        }
      }

      if (curScreen !== 'playing' || !engineRef.current) return;

      if (code === 'KeyW' || code === 'ArrowUp') {
        e.preventDefault();
        engineRef.current.input.up = true;
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        e.preventDefault();
        engineRef.current.input.down = true;
      } else if (code === 'KeyA' || code === 'ArrowLeft') {
        e.preventDefault();
        engineRef.current.input.left = true;
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        e.preventDefault();
        engineRef.current.input.right = true;
      } else if (code === 'Space') {
        e.preventDefault();
        engineRef.current.input.nitro = true;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!engineRef.current) return;
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') engineRef.current.input.up = false;
      else if (code === 'KeyS' || code === 'ArrowDown') engineRef.current.input.down = false;
      else if (code === 'KeyA' || code === 'ArrowLeft') engineRef.current.input.left = false;
      else if (code === 'KeyD' || code === 'ArrowRight') engineRef.current.input.right = false;
      else if (code === 'Space') engineRef.current.input.nitro = false;
    };

    const onVisibility = () => {
      if (document.hidden) clearInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearInputs);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [startRaceEvent, updateSave]);

  // Economy & Garage Handlers
  const handleBuyCar = (car: CarDef) => {
    updateSave((prev) => {
      if (prev.ownedCarIds.includes(car.id) || prev.cash < car.price) return prev;
      return {
        ...prev,
        cash: prev.cash - car.price,
        ownedCarIds: [...prev.ownedCarIds, car.id],
        selectedCarId: car.id,
        customizations: {
          ...prev.customizations,
          [car.id]: prev.customizations[car.id] ?? createDefaultCustomization(car.id),
        },
        upgrades: {
          ...prev.upgrades,
          [car.id]: prev.upgrades[car.id] ?? createDefaultUpgrades(),
        },
      };
    });
  };

  const handleSelectCar = (carId: string) => {
    updateSave((prev) => (prev.ownedCarIds.includes(carId) ? { ...prev, selectedCarId: carId } : prev));
  };

  const handleUpdateCustomization = (carId: string, custom: CarCustomization) => {
    updateSave((prev) => ({
      ...prev,
      customizations: { ...prev.customizations, [carId]: custom },
    }));
  };

  const handleBuyUpgrade = (carId: string, key: UpgradeKey) => {
    updateSave((prev) => {
      const carUp = prev.upgrades[carId] ?? createDefaultUpgrades();
      const lvl = carUp[key] ?? 0;
      if (lvl >= 5) return prev;
      const cost = getUpgradeCost(key, lvl);
      if (prev.cash < cost) return prev;
      return {
        ...prev,
        cash: prev.cash - cost,
        upgrades: {
          ...prev.upgrades,
          [carId]: { ...carUp, [key]: lvl + 1 },
        },
        counters: {
          ...prev.counters,
          upgradesBought: prev.counters.upgradesBought + 1,
        },
      };
    });
  };

  const handleUnlockDriver = (driver: DriverDef) => {
    updateSave((prev) => {
      if (prev.unlockedDriverIds.includes(driver.id) || prev.cash < driver.price) return prev;
      return {
        ...prev,
        cash: prev.cash - driver.price,
        unlockedDriverIds: [...prev.unlockedDriverIds, driver.id],
        selectedDriverId: driver.id,
        selectedHelmet: driver.defaultHelmet,
      };
    });
  };

  const handleClaimDaily = () => {
    const today = getTodayIsoDate();
    updateSave((prev) => {
      if (!canClaimDailyReward(prev, today)) return prev;
      const nextDayIdx = prev.dailyRewardStreak % 7;
      const reward = DAILY_REWARDS[nextDayIdx];
      return {
        ...prev,
        cash: prev.cash + reward.cash,
        dailyRewardStreak: prev.dailyRewardStreak + 1,
        lastDailyClaimDate: today,
      };
    });
  };

  const handleClaimMission = (id: string, cash: number, xp: number) => {
    updateSave((prev) => {
      if (prev.claimedMissionIds.includes(id)) return prev;
      return {
        ...prev,
        cash: prev.cash + cash,
        xp: prev.xp + xp,
        claimedMissionIds: [...prev.claimedMissionIds, id],
      };
    });
  };

  const handleClaimAchievement = (id: string, cash: number, xp: number) => {
    updateSave((prev) => {
      if (prev.claimedAchievementIds.includes(id)) return prev;
      return {
        ...prev,
        cash: prev.cash + cash,
        xp: prev.xp + xp,
        claimedAchievementIds: [...prev.claimedAchievementIds, id],
      };
    });
  };

  const handleNextSeriesRace = () => {
    if (!series) return;
    const nextRound = series.roundIndex + 1;
    const nextTrack = series.trackIds[nextRound] ?? selectedTrackId;
    const updatedSeries: SeriesProgress = { ...series, roundIndex: nextRound };
    startRaceEvent(series.mode, nextTrack, updatedSeries);
  };

  const handleReturnToMenu = () => {
    audioEngine.stopAll();
    setSeries(null);
    setRaceResult(null);
    setScreen('title');
    document.body.dataset.state = 'title';
    launchAttractDemo(saveRef.current, selectedTrackId);
  };

  const activeDriver = DRIVERS.find((d) => d.id === save.selectedDriverId) ?? DRIVERS[0];
  const activeCar = CARS.find((c) => c.id === save.selectedCarId) ?? CARS[0];

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#0a0d14]">
      {/* Isolated Full-Viewport Race Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="race-canvas"
        className="fixed inset-0 w-full h-full block"
      />

      {/* Main Menu Overlay */}
      {screen === 'title' && (
        <TitleMenu
          save={save}
          selectedMode={selectedMode}
          selectedTrackId={selectedTrackId}
          onQuickPlay={() => startRaceEvent()}
          onOpenModal={(m) => setActiveModal(m)}
        />
      )}

      {/* Active Race HUD + Pre-race Driver Banner */}
      {(screen === 'playing' || screen === 'paused') && (
        <>
          <RaceHUD
            hud={hud}
            trackId={selectedTrackId}
            modeId={selectedMode}
            sfxEnabled={save.settings.sfxEnabled}
            touchMode={save.settings.touchControls}
            onTouchInput={(key, pressed) => {
              if (engineRef.current) engineRef.current.input[key] = pressed;
            }}
            onToggleMute={() =>
              updateSave((prev) => ({
                ...prev,
                settings: { ...prev.settings, sfxEnabled: !prev.settings.sfxEnabled },
              }))
            }
            onPause={() => {
              engineRef.current?.setPaused(true);
              setScreen('paused');
            }}
            onRestart={() => startRaceEvent(selectedMode, selectedTrackId, series)}
          />

          {/* Brief Race Intro Driver Card during 3-2-1 Countdown */}
          {hud.countdownText && hud.countdownText !== 'GO!' && screen === 'playing' && (
            <div className="fixed top-16 sm:top-auto sm:bottom-28 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex items-center gap-3 px-4 py-2 rounded-xl bg-slate-950/90 border border-amber-500/45 shadow-xl max-w-[94vw]">
              <DriverPortrait driver={activeDriver} helmet={save.selectedHelmet} size={40} />
              <div className="min-w-0">
                <div className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-amber-400 truncate">
                  {activeDriver.name} · {activeDriver.bonusLabel}
                </div>
                <div className="font-display font-bold text-base sm:text-lg text-white leading-tight truncate">
                  {activeCar.name}
                </div>
              </div>
              {selectedMode === 'rivalChallenge' && (() => {
                const rv = AI_RIVALS.find((r) => r.id === selectedRivalId) ?? AI_RIVALS[0];
                const rvDriver = DRIVERS.find((d) => d.id === rv.driverId) ?? DRIVERS[2];
                return (
                  <div className="flex items-center gap-2.5 pl-3 border-l border-slate-700">
                    <span className="font-display font-extrabold italic text-rose-400 text-sm">VS</span>
                    <DriverPortrait driver={rvDriver} size={36} />
                    <div className="hidden sm:block text-left">
                      <div className="text-[10px] font-bold uppercase text-rose-400">{rv.name}</div>
                      <div className="text-[11px] font-mono-num text-amber-300">+${rv.bountyCash.toLocaleString()} Bounty</div>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </>
      )}

      {/* Pause Modal */}
      {screen === 'paused' && (
        <PauseModal
          onResume={() => {
            engineRef.current?.setPaused(false);
            setScreen('playing');
          }}
          onRestart={() => startRaceEvent(selectedMode, selectedTrackId, series)}
          onQuitToMenu={handleReturnToMenu}
        />
      )}

      {/* Victory / Defeat Podium Modal */}
      {screen === 'gameover' && raceResult && (
        <RaceResultModal
          result={raceResult}
          series={series}
          onPlayAgain={() => startRaceEvent(selectedMode, selectedTrackId, null)}
          onNextSeriesRace={handleNextSeriesRace}
          onMainMenu={handleReturnToMenu}
        />
      )}

      {/* Menu Sub-Modals */}
      {screen === 'title' && activeModal === 'raceSetup' && (
        <RaceSetupModal
          save={save}
          selectedMode={selectedMode}
          selectedTrackId={selectedTrackId}
          selectedRivalId={selectedRivalId}
          onSelectMode={setSelectedMode}
          onSelectTrack={setSelectedTrackId}
          onSelectRival={setSelectedRivalId}
          onStartRace={() => startRaceEvent()}
          onClose={() => setActiveModal(null)}
        />
      )}

      {screen === 'title' && activeModal === 'dealership' && (
        <DealershipModal
          save={save}
          onBuyCar={handleBuyCar}
          onSelectCar={handleSelectCar}
          onClose={() => setActiveModal(null)}
        />
      )}

      {screen === 'title' && activeModal === 'garage' && (
        <GarageModal
          save={save}
          onSelectCar={handleSelectCar}
          onUpdateCustomization={handleUpdateCustomization}
          onClose={() => setActiveModal(null)}
        />
      )}

      {screen === 'title' && activeModal === 'upgrades' && (
        <UpgradesModal
          save={save}
          onSelectCar={handleSelectCar}
          onBuyUpgrade={handleBuyUpgrade}
          onClose={() => setActiveModal(null)}
        />
      )}

      {screen === 'title' && activeModal === 'drivers' && (
        <DriversModal
          save={save}
          onUnlockDriver={handleUnlockDriver}
          onSelectDriver={(driverId, helmet: HelmetOption) =>
            updateSave((prev) => ({ ...prev, selectedDriverId: driverId, selectedHelmet: helmet }))
          }
          onChangeHelmet={(helmet) =>
            updateSave((prev) => ({ ...prev, selectedHelmet: helmet }))
          }
          onClose={() => setActiveModal(null)}
        />
      )}

      {screen === 'title' && (activeModal === 'daily' || activeModal === 'missions') && (
        <MissionsAndDailyModal
          save={save}
          initialTab={activeModal}
          onClaimDaily={handleClaimDaily}
          onClaimMission={handleClaimMission}
          onClaimAchievement={handleClaimAchievement}
          onClose={() => setActiveModal(null)}
        />
      )}

      {screen === 'title' && activeModal === 'profile' && (
        <ProfileModal
          save={save}
          onRename={(playerName) => updateSave((prev) => ({ ...prev, playerName }))}
          onClose={() => setActiveModal(null)}
        />
      )}

      {screen === 'title' && activeModal === 'settings' && (
        <SettingsModal
          save={save}
          onUpdateSettings={(settings: GameSettings) =>
            updateSave((prev) => ({ ...prev, settings }))
          }
          onResetProgress={() => {
            const fresh = createInitialSaveData();
            persistSaveData(fresh);
            setSave(fresh);
          }}
          onClose={() => setActiveModal(null)}
        />
      )}
    </main>
  );
}
