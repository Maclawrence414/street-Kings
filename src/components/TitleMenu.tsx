import {
  Award,
  Car,
  Flame,
  Gift,
  Play,
  Settings,
  ShoppingBag,
  Sliders,
  Trophy,
  User,
  Users,
  Wrench,
} from 'lucide-react';
import { CARS } from '../game/data/cars';
import { DRIVERS } from '../game/data/drivers';
import { GAME_MODES } from '../game/data/progression';
import { TRACKS } from '../game/data/tracks';
import { countUnclaimedRewards, getLevelFromXp } from '../game/storage';
import { GameModeId, PlayerSaveData, SubModal } from '../game/types';
import { CarPreviewCanvas } from './CarPreviewCanvas';
import { DriverPortrait } from './DriverPortrait';

interface TitleMenuProps {
  save: PlayerSaveData;
  selectedMode: GameModeId;
  selectedTrackId: string;
  onQuickPlay: () => void;
  onOpenModal: (modal: SubModal) => void;
}

export function TitleMenu({
  save,
  selectedMode,
  selectedTrackId,
  onQuickPlay,
  onOpenModal,
}: TitleMenuProps) {
  const levelInfo = getLevelFromXp(save.xp);
  const currentCar = CARS.find((c) => c.id === save.selectedCarId) ?? CARS[0];
  const currentCustom = save.customizations[currentCar.id];
  const currentDriver = DRIVERS.find((d) => d.id === save.selectedDriverId) ?? DRIVERS[0];
  const currentMode = GAME_MODES.find((m) => m.id === selectedMode) ?? GAME_MODES[0];
  const currentTrack = TRACKS.find((t) => t.id === selectedTrackId) ?? TRACKS[0];
  const unclaimedCount = countUnclaimedRewards(save);

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between pointer-events-none">
      {/* Asymmetric dark scrim protecting left/top legibility while letting the live animated race shine on the right */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(95deg, rgba(8,11,18,0.92) 0%, rgba(8,11,18,0.74) 44%, rgba(8,11,18,0.22) 100%)',
        }}
      />

      {/* Top Status Strip */}
      <div className="relative z-10 flex items-center justify-between px-3 sm:px-8 pt-3 sm:pt-4 pb-2 gap-2 sm:gap-4 pointer-events-auto">
        <button
          onClick={() => onOpenModal('profile')}
          className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg bg-slate-900/85 border border-slate-700/70 hover:border-amber-400/70 transition-colors text-left min-w-0"
        >
          <DriverPortrait driver={currentDriver} helmet={save.selectedHelmet} size={38} />
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-white leading-tight truncate">{save.playerName}</div>
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-300 mt-0.5">
              <span className="font-mono-num text-amber-400 font-semibold shrink-0">Lv.{levelInfo.level}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[78px] sm:max-w-[110px]">{currentDriver.name}</span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <div className="px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-slate-900/90 border border-amber-500/40 flex items-center gap-1.5 sm:gap-2">
            <span className="hidden sm:inline text-xs font-semibold tracking-wider text-slate-400 uppercase">Cash</span>
            <span className="font-mono-num text-sm sm:text-lg font-bold text-amber-400">
              ${save.cash.toLocaleString()}
            </span>
          </div>
          <button
            onClick={() => onOpenModal('settings')}
            aria-label="Settings"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-slate-900/85 border border-slate-700/70 hover:border-slate-500 flex items-center justify-center text-slate-200 transition-colors shrink-0"
          >
            <Settings className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="relative z-10 flex-1 flex flex-col lg:flex-row items-start lg:items-center justify-between px-5 sm:px-8 py-4 gap-6 overflow-y-auto custom-scroll">
        {/* Left Hero Column: Emblem, Primary Play CTA, Mode/Track selector, Navigation */}
        <div className="w-full max-w-xl flex flex-col gap-5 pointer-events-auto">
          {/* Bespoke SVG Game Emblem Lockup */}
          <div>
            <svg
              viewBox="0 0 460 92"
              className="w-full max-w-[420px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.75)]"
              role="img"
              aria-label="Street Kings 2D"
            >
              <defs>
                <linearGradient id="sk-gold" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fde047" />
                  <stop offset="50%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#ea580c" />
                </linearGradient>
              </defs>
              {/* Crown + Checkered Wing Mark */}
              <path d="M8 22 L18 8 L28 19 L38 6 L48 19 L58 8 L68 22 L62 34 L14 34 Z" fill="url(#sk-gold)" />
              <rect x="14" y="37" width="48" height="4" rx="2" fill="#f8fafc" />
              {/* Title Typography */}
              <text
                x="82"
                y="46"
                fill="#f8fafc"
                fontFamily="'Barlow Condensed', sans-serif"
                fontWeight="800"
                fontStyle="italic"
                fontSize="46"
                letterSpacing="1.5"
              >
                STREET KINGS
              </text>
              <rect x="348" y="14" width="66" height="34" rx="5" fill="#e11d48" />
              <text
                x="381"
                y="40"
                textAnchor="middle"
                fill="#ffffff"
                fontFamily="'Barlow Condensed', sans-serif"
                fontWeight="800"
                fontStyle="italic"
                fontSize="26"
              >
                2D
              </text>
              <text
                x="84"
                y="72"
                fill="#94a3b8"
                fontFamily="'Plus Jakarta Sans', sans-serif"
                fontWeight="600"
                fontSize="13.5"
                letterSpacing="2.2"
              >
                ARCADE ASPHALT CHAMPIONSHIP
              </text>
            </svg>
          </div>

          {/* Primary Action Row */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              data-start="true"
              onClick={onQuickPlay}
              className="px-8 py-4 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-slate-950 font-display font-extrabold italic text-2xl tracking-wide flex items-center gap-3 shadow-[0_8px_24px_rgba(245,158,11,0.35)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-6 h-6 fill-slate-950" />
              PLAY RACE
            </button>

            <button
              onClick={() => onOpenModal('raceSetup')}
              className="px-5 py-4 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-600/80 hover:border-amber-400/70 text-slate-100 font-semibold text-sm flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>
                {currentMode.name} · {currentTrack.name}
              </span>
            </button>
          </div>

          {/* Menu Navigation Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <MenuTile
              icon={<Sliders className="w-5 h-5 text-sky-400" />}
              label="Garage"
              sub="Paint & Aero"
              onClick={() => onOpenModal('garage')}
            />
            <MenuTile
              icon={<ShoppingBag className="w-5 h-5 text-amber-400" />}
              label="Dealership"
              sub="22 Supercars"
              onClick={() => onOpenModal('dealership')}
            />
            <MenuTile
              icon={<Wrench className="w-5 h-5 text-emerald-400" />}
              label="Upgrades"
              sub="7 Tuning Parts"
              onClick={() => onOpenModal('upgrades')}
            />
            <MenuTile
              icon={<Users className="w-5 h-5 text-rose-400" />}
              label="Drivers"
              sub="12 Racers"
              onClick={() => onOpenModal('drivers')}
            />
            <MenuTile
              icon={<Gift className="w-5 h-5 text-amber-300" />}
              label="Daily Rewards"
              sub="Login Bonus"
              badge={unclaimedCount > 0 ? String(unclaimedCount) : undefined}
              onClick={() => onOpenModal('daily')}
            />
            <MenuTile
              icon={<Award className="w-5 h-5 text-purple-400" />}
              label="Missions"
              sub="Tasks & Badges"
              onClick={() => onOpenModal('missions')}
            />
            <MenuTile
              icon={<User className="w-5 h-5 text-cyan-400" />}
              label="Profile"
              sub={`Level ${levelInfo.level}`}
              onClick={() => onOpenModal('profile')}
            />
            <MenuTile
              icon={<Flame className="w-5 h-5 text-orange-400" />}
              label="Events"
              sub="7 Game Modes"
              onClick={() => onOpenModal('raceSetup')}
            />
          </div>
        </div>

        {/* Right Showcase Card: Current Equipped Ride */}
        <div className="hidden lg:flex flex-col w-80 rounded-xl bg-slate-950/85 border border-slate-700/70 p-4 pointer-events-auto shadow-2xl">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span className="font-semibold text-amber-400">{currentCar.rarity}</span>
            <span>{currentCar.brand}</span>
          </div>
          <div className="font-display font-bold text-2xl text-white tracking-wide leading-tight mb-2">
            {currentCar.name}
          </div>
          <div className="rounded-lg bg-slate-900/90 border border-slate-800 py-1 mb-3">
            <CarPreviewCanvas
              bodyType={currentCar.bodyType}
              custom={currentCustom}
              width={260}
              height={130}
              showNitro={false}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <Car className="w-3.5 h-3.5 text-slate-400" />
              Owned: <strong className="font-mono-num text-white">{save.ownedCarIds.length}/{CARS.length}</strong>
            </span>
            <button
              onClick={() => onOpenModal('garage')}
              className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
            >
              Customize →
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Safe-Margin Control Hint */}
      <div className="relative z-10 px-5 sm:px-8 pb-3 pt-1 flex items-center justify-between text-xs text-slate-400 pointer-events-none">
        <span>Controls: W/A/S/D or Arrows Drive · Space Nitro Boost · Esc Pause</span>
        <span className="hidden sm:inline font-mono-num">
          Wins: {save.counters.wins} · Best Top Speed: {save.counters.topSpeedKmh} km/h
        </span>
      </div>
    </div>
  );
}

interface MenuTileProps {
  icon: React.ReactNode;
  label: string;
  sub: string;
  badge?: string;
  onClick: () => void;
}

function MenuTile({ icon, label, sub, badge, onClick }: MenuTileProps) {
  return (
    <button
      onClick={onClick}
      className="relative flex flex-col items-start p-3 rounded-lg bg-slate-900/85 hover:bg-slate-800/95 border border-slate-700/75 hover:border-amber-400/60 transition-colors text-left cursor-pointer"
    >
      <div className="flex items-center justify-between w-full mb-1.5">
        {icon}
        {badge && (
          <span className="px-1.5 py-0.5 text-[11px] font-mono-num font-bold rounded bg-amber-500 text-slate-950">
            {badge}
          </span>
        )}
      </div>
      <div className="text-sm font-semibold text-white leading-tight whitespace-nowrap">{label}</div>
      <div className="text-[11px] text-slate-400 mt-0.5 whitespace-nowrap">{sub}</div>
    </button>
  );
}
