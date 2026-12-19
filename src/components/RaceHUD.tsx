import { Flame, Pause, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TRACKS } from '../game/data/tracks';
import { buildTrackSpline } from '../game/trackMath';
import { GameModeId, RaceHudSnapshot } from '../game/types';

interface RaceHUDProps {
  hud: RaceHudSnapshot;
  trackId: string;
  modeId: GameModeId;
  sfxEnabled: boolean;
  touchMode: 'auto' | 'always' | 'off';
  onTouchInput: (key: 'up' | 'down' | 'left' | 'right' | 'nitro', pressed: boolean) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
}

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec * 10) % 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

function ordinalSuffix(n: number): string {
  if (n === 1) return 'ST';
  if (n === 2) return 'ND';
  if (n === 3) return 'RD';
  return 'TH';
}

export function RaceHUD({
  hud,
  trackId,
  modeId,
  sfxEnabled,
  touchMode,
  onTouchInput,
  onToggleMute,
  onPause,
  onRestart,
}: RaceHUDProps) {
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      setIsTouchDevice(coarse || window.innerWidth < 860);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const showTouch = touchMode === 'always' || (touchMode === 'auto' && isTouchDevice);
  const track = TRACKS.find((t) => t.id === trackId) ?? TRACKS[0];
  const built = buildTrackSpline(track, 10);
  const spanX = Math.max(1, built.maxX - built.minX);
  const spanY = Math.max(1, built.maxY - built.minY);
  const trackPath = built.samples
    .filter((_, idx) => idx % 2 === 0)
    .map(
      (s) =>
        `${(((s.x - built.minX) / spanX) * 90 + 10).toFixed(1)},${(((s.y - built.minY) / spanY) * 60 + 10).toFixed(1)}`
    )
    .join(' ');

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-2.5 sm:p-5">
      {/* Top Row: Left Standings/Lap, Center Mode Timer, Right Coins & Utility */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Cluster */}
        <div className="flex items-center gap-2 sm:gap-3 px-2.5 sm:px-4 py-1.5 sm:py-2.5 rounded-xl bg-slate-950/85 border border-slate-700/70 shrink-0">
          <div className="pr-2 sm:pr-3 border-r border-slate-800">
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400">Pos</div>
            <div className="font-display font-extrabold text-xl sm:text-3xl text-amber-400 leading-none">
              {hud.position}
              <span className="text-[11px] sm:text-sm text-amber-300 ml-0.5">{ordinalSuffix(hud.position)}</span>
              <span className="text-[11px] sm:text-sm text-slate-400 font-normal">/{hud.totalRacers}</span>
            </div>
          </div>

          {modeId !== 'coinRush' && (
            <div className="pr-2 sm:pr-3 border-r border-slate-800">
              <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400">Lap</div>
              <div className="font-mono-num text-sm sm:text-xl font-bold text-white leading-tight">
                {hud.lap}
                <span className="text-[10px] sm:text-xs text-slate-400">/{hud.totalLaps}</span>
              </div>
            </div>
          )}

          <div>
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400">Time</div>
            <div className="font-mono-num text-xs sm:text-lg font-bold text-slate-100 leading-tight">
              {formatTimer(hud.elapsedSec)}
            </div>
          </div>
        </div>

        {/* Top-Center Mode Status (desktop inline, mobile hidden unless active) */}
        <div className="hidden sm:flex flex-col items-center gap-1.5">
          {hud.eliminationCountdownSec !== null && (
            <div className="px-4 py-1.5 rounded-lg bg-rose-950/90 border border-rose-500/60 text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                Next Elimination
              </div>
              <div className="font-mono-num text-lg font-extrabold text-white">
                {hud.eliminationCountdownSec}s
              </div>
            </div>
          )}
          {hud.timeTrialRemainingSec !== null && (
            <div className="px-4 py-1.5 rounded-lg bg-slate-950/85 border border-amber-500/50 text-center">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                {modeId === 'coinRush' ? 'Time Left' : 'Par Target Left'}
              </div>
              <div className="font-mono-num text-lg font-extrabold text-white">
                {hud.timeTrialRemainingSec}s
              </div>
            </div>
          )}
          {hud.wrongWay && (
            <div className="px-4 py-1 rounded bg-rose-600 text-white font-display font-extrabold text-lg tracking-wider animate-pulse">
              WRONG WAY
            </div>
          )}
        </div>

        {/* Top-Right Cluster: Coins & Utility Icon Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
          <div className="px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-slate-950/85 border border-amber-500/40 flex items-center gap-1 sm:gap-2">
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-amber-300">$</span>
            <span className="font-mono-num text-xs sm:text-base font-bold text-amber-400">
              {hud.coinsCollected}
            </span>
          </div>

          <button
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={sfxEnabled ? 'Mute Audio' : 'Unmute Audio'}
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-slate-700/80 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            {sfxEnabled ? <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-500" />}
          </button>

          <button
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            aria-label="Restart Race"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-slate-700/80 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>

          <button
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pause Race"
            className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-slate-950/85 hover:bg-slate-800 border border-slate-700/80 text-slate-200 flex items-center justify-center cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          </button>
        </div>
      </div>

      {/* Center Countdown Banner */}
      {hud.countdownText && (
        <div className="self-center my-auto text-center">
          <div
            className={`font-display font-extrabold italic leading-none drop-shadow-[0_6px_24px_rgba(0,0,0,0.9)] ${
              hud.countdownText === 'GO!'
                ? 'text-7xl sm:text-8xl text-emerald-400'
                : 'text-7xl sm:text-8xl text-amber-400'
            }`}
          >
            {hud.countdownText}
          </div>
        </div>
      )}

      {/* Bottom Row: Desktop Minimap + Telemetry OR Mobile Telemetry + Touch Controls */}
      <div className="flex flex-col gap-2">
        {showTouch ? (
          <>
            {/* Compact Speed & Nitro Telemetry Bar centered above touch pedals */}
            <div className="self-end px-3 py-2 rounded-xl bg-slate-950/85 border border-slate-700/70 flex items-center gap-3">
              <div className="flex items-baseline gap-1">
                <span className="font-mono-num text-xl font-extrabold text-white leading-none">
                  {hud.speedKmh}
                </span>
                <span className="text-[10px] font-bold text-slate-400 uppercase">km/h</span>
              </div>
              <div className="w-24">
                <div className="flex justify-between text-[9px] font-bold uppercase text-sky-400 mb-0.5">
                  <span>Nitro</span>
                  <span className="font-mono-num text-slate-300">{hud.nitroPct}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${hud.nitroActive ? 'bg-orange-400' : 'bg-sky-400'}`}
                    style={{ width: `${hud.nitroPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Touch Controls Row — comfortably fits inside 390px */}
            <div className="flex items-end justify-between gap-2 pointer-events-auto">
              <div className="flex items-center gap-2">
                <TouchPadBtn
                  label="◀"
                  ariaLabel="Steer Left"
                  onPress={(v) => onTouchInput('left', v)}
                />
                <TouchPadBtn
                  label="▶"
                  ariaLabel="Steer Right"
                  onPress={(v) => onTouchInput('right', v)}
                />
              </div>

              <div className="flex items-center gap-1.5">
                <TouchPadBtn
                  label="NITRO"
                  ariaLabel="Nitro Boost"
                  variant="nitro"
                  onPress={(v) => onTouchInput('nitro', v)}
                />
                <TouchPadBtn
                  label="BRK"
                  ariaLabel="Brake"
                  variant="brake"
                  onPress={(v) => onTouchInput('down', v)}
                />
                <TouchPadBtn
                  label="GAS"
                  ariaLabel="Accelerate"
                  variant="gas"
                  onPress={(v) => onTouchInput('up', v)}
                />
              </div>
            </div>
          </>
        ) : (
          <div className="flex items-end justify-between gap-4">
            {/* Desktop Minimap */}
            <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-700/70">
              <svg viewBox="0 0 110 80" className="w-28 h-20">
                <polygon
                  points={trackPath}
                  fill="none"
                  stroke="rgba(148,163,184,0.45)"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                {hud.racerMinimapDots.map((dot, idx) =>
                  dot.eliminated ? null : (
                    <circle
                      key={idx}
                      cx={dot.x * 90 + 10}
                      cy={dot.y * 60 + 10}
                      r={dot.isPlayer ? 4.2 : 2.8}
                      fill={dot.color}
                      stroke="#090d16"
                      strokeWidth="1"
                    />
                  )
                )}
              </svg>
            </div>

            {/* Desktop Speedometer & Nitro */}
            <div className="px-4 py-3 rounded-xl bg-slate-950/85 border border-slate-700/70 min-w-[168px]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-mono-num text-3xl font-extrabold text-white leading-none">
                  {hud.speedKmh}
                </span>
                <span className="text-[11px] font-bold text-slate-400 uppercase">km/h</span>
              </div>

              <div className="mt-2.5">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider mb-1">
                  <span className={hud.nitroActive ? 'text-orange-400 flex items-center gap-1' : 'text-sky-400 flex items-center gap-1'}>
                    <Flame className="w-3 h-3" /> Nitro [Space]
                  </span>
                  <span className="font-mono-num text-slate-300">{hud.nitroPct}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-75 ${
                      hud.nitroActive ? 'bg-orange-400' : 'bg-sky-400'
                    }`}
                    style={{ width: `${hud.nitroPct}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TouchPadBtn({
  label,
  ariaLabel,
  variant = 'steer',
  onPress,
}: {
  label: string;
  ariaLabel: string;
  variant?: 'steer' | 'gas' | 'brake' | 'nitro';
  onPress: (pressed: boolean) => void;
}) {
  const colorMap = {
    steer: 'bg-slate-900/90 border-slate-600 text-white active:bg-slate-700 w-13 h-13 text-base',
    gas: 'bg-emerald-500/90 border-emerald-300 text-slate-950 active:bg-emerald-400 w-14 h-14 text-xs font-extrabold',
    brake: 'bg-rose-600/90 border-rose-400 text-white active:bg-rose-500 w-12 h-13 text-[11px] font-bold',
    nitro: 'bg-amber-500/90 border-amber-300 text-slate-950 active:bg-amber-400 w-12 h-13 text-[11px] font-extrabold',
  };

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        e.preventDefault();
        onPress(true);
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        onPress(false);
      }}
      onPointerLeave={() => onPress(false)}
      onPointerCancel={() => onPress(false)}
      className={`rounded-xl border-2 flex items-center justify-center select-none touch-none ${colorMap[variant]}`}
    >
      {label}
    </button>
  );
}
