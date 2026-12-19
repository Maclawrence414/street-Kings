import { Flag, Lock, Play, Swords } from 'lucide-react';
import { AI_RIVALS, GAME_MODES } from '../game/data/progression';
import { TRACKS } from '../game/data/tracks';
import { getLevelFromXp } from '../game/storage';
import { buildTrackSpline } from '../game/trackMath';
import { GameModeId, PlayerSaveData, TrackDef } from '../game/types';
import { ModalFrame } from './ModalFrame';

interface RaceSetupModalProps {
  save: PlayerSaveData;
  selectedMode: GameModeId;
  selectedTrackId: string;
  selectedRivalId: string;
  onSelectMode: (mode: GameModeId) => void;
  onSelectTrack: (trackId: string) => void;
  onSelectRival: (rivalId: string) => void;
  onStartRace: () => void;
  onClose: () => void;
}

function TrackMiniOutline({ track }: { track: TrackDef }) {
  const built = buildTrackSpline(track, 10);
  const w = Math.max(1, built.maxX - built.minX);
  const h = Math.max(1, built.maxY - built.minY);
  const pts = built.samples
    .filter((_, idx) => idx % 2 === 0)
    .map((s) => `${(((s.x - built.minX) / w) * 80 + 10).toFixed(1)},${(((s.y - built.minY) / h) * 50 + 10).toFixed(1)}`)
    .join(' ');

  return (
    <svg viewBox="0 0 100 70" className="w-24 h-16 shrink-0 rounded bg-slate-950/90 border border-slate-800">
      <polygon points={pts} fill="none" stroke={track.accentColor} strokeWidth="3.5" strokeLinejoin="round" />
    </svg>
  );
}

export function RaceSetupModal({
  save,
  selectedMode,
  selectedTrackId,
  selectedRivalId,
  onSelectMode,
  onSelectTrack,
  onSelectRival,
  onStartRace,
  onClose,
}: RaceSetupModalProps) {
  const playerLevel = getLevelFromXp(save.xp).level;
  const activeMode = GAME_MODES.find((m) => m.id === selectedMode) ?? GAME_MODES[0];
  const activeTrack = TRACKS.find((t) => t.id === selectedTrackId) ?? TRACKS[0];

  return (
    <ModalFrame
      title="Event & Track Select"
      subtitle="Choose your game mode, racing circuit, and rival target"
      cash={save.cash}
      onClose={onClose}
      maxWidthClass="max-w-6xl"
    >
      <div className="space-y-6">
        {/* 7 Game Modes */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
            1. Select Game Mode
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {GAME_MODES.map((m) => {
              const locked = playerLevel < m.unlockLevel;
              const selected = m.id === selectedMode;
              return (
                <button
                  key={m.id}
                  disabled={locked}
                  onClick={() => onSelectMode(m.id)}
                  className={`p-3 rounded-lg border text-left transition-colors ${
                    locked
                      ? 'bg-slate-900/40 border-slate-800/60 text-slate-500 cursor-not-allowed'
                      : selected
                        ? 'bg-amber-500/15 border-amber-400 text-white cursor-pointer'
                        : 'bg-slate-900/80 border-slate-800 hover:border-slate-600 text-slate-200 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-lg leading-tight">{m.name}</span>
                    {locked ? (
                      <span className="text-[11px] flex items-center gap-1 text-slate-500">
                        <Lock className="w-3 h-3" /> Lv.{m.unlockLevel}
                      </span>
                    ) : (
                      <span className="font-mono-num text-[11px] font-bold text-amber-400">
                        {m.rewardMultiplier.toFixed(1)}x
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{m.tagline}</div>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-300 mt-2">{activeMode.description}</p>
        </div>

        {/* Rival Selection (when Rival Challenge is active) */}
        {selectedMode === 'rivalChallenge' && (
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center gap-1.5">
              <Swords className="w-3.5 h-3.5 text-rose-400" /> Choose Rival Boss
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {AI_RIVALS.map((r) => (
                <button
                  key={r.id}
                  onClick={() => onSelectRival(r.id)}
                  className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                    selectedRivalId === r.id
                      ? 'bg-rose-500/15 border-rose-400 text-white'
                      : 'bg-slate-900/80 border-slate-800 hover:border-slate-600 text-slate-200'
                  }`}
                >
                  <div className="font-display font-bold text-lg">{r.name}</div>
                  <div className="text-[11px] text-slate-400">{r.title}</div>
                  <div className="font-mono-num text-xs font-bold text-amber-400 mt-1">
                    Bounty: +${r.bountyCash.toLocaleString()}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 8 Racing Tracks */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
            2. Select Environment & Track ({activeTrack.name})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TRACKS.map((t) => {
              const locked = playerLevel < t.unlockLevel;
              const selected = t.id === selectedTrackId;
              const best = save.bestTrackTimes[t.id];

              return (
                <button
                  key={t.id}
                  disabled={locked}
                  onClick={() => onSelectTrack(t.id)}
                  className={`p-3 rounded-xl border flex items-center gap-3.5 text-left transition-colors ${
                    locked
                      ? 'bg-slate-900/40 border-slate-800/60 opacity-65 cursor-not-allowed'
                      : selected
                        ? 'bg-slate-800/95 border-amber-400 cursor-pointer'
                        : 'bg-slate-900/80 border-slate-800 hover:border-slate-600 cursor-pointer'
                  }`}
                >
                  <TrackMiniOutline track={t} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-xl text-white leading-tight">
                        {t.name}
                      </span>
                      {locked && (
                        <span className="text-xs text-amber-400 font-semibold flex items-center gap-1">
                          <Lock className="w-3.5 h-3.5" /> Lv.{t.unlockLevel}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">{t.subtitle}</p>
                    <div className="flex items-center gap-2 text-[11px] text-slate-300 mt-1.5 font-mono-num">
                      <span>{t.laps} Laps</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.isNight ? 'Night' : 'Day'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Grip {Math.round(t.gripMultiplier * 100)}%</span>
                      {best && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-400">Best {best.toFixed(1)}s</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-800">
          <div className="text-xs text-slate-300 flex items-center gap-2">
            <Flag className="w-4 h-4 text-amber-400" />
            <span>
              Ready: <strong className="text-white">{activeMode.name}</strong> on{' '}
              <strong className="text-white">{activeTrack.name}</strong>
            </span>
          </div>
          <button
            onClick={onStartRace}
            className="px-7 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold italic text-xl tracking-wide flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-slate-950" />
            START EVENT
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}
