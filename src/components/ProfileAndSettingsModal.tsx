import { Music, RotateCcw, Smartphone, Sparkles, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { CARS } from '../game/data/cars';
import { DRIVERS } from '../game/data/drivers';
import { TRACKS } from '../game/data/tracks';
import { getLevelFromXp } from '../game/storage';
import { GameSettings, PlayerSaveData } from '../game/types';
import { DriverPortrait } from './DriverPortrait';
import { ModalFrame } from './ModalFrame';

interface ProfileModalProps {
  save: PlayerSaveData;
  onRename: (name: string) => void;
  onClose: () => void;
}

export function ProfileModal({ save, onRename, onClose }: ProfileModalProps) {
  const [nameInput, setNameInput] = useState(save.playerName);
  const levelInfo = getLevelFromXp(save.xp);
  const driver = DRIVERS.find((d) => d.id === save.selectedDriverId) ?? DRIVERS[0];

  return (
    <ModalFrame
      title="Driver Profile"
      subtitle="Career statistics, level progression, and personal lap records"
      cash={save.cash}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center gap-4">
            <DriverPortrait driver={driver} helmet={save.selectedHelmet} size={84} />
            <div>
              <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                Level {levelInfo.level} Street Racer
              </div>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="text"
                  value={nameInput}
                  maxLength={22}
                  onChange={(e) => setNameInput(e.target.value)}
                  aria-label="Player Name"
                  className="px-3 py-1.5 rounded-md bg-slate-950 border border-slate-700 text-white font-display font-bold text-xl focus:outline-none focus:border-amber-400"
                />
                <button
                  onClick={() => onRename(nameInput.trim() || 'Rookie King')}
                  className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Save
                </button>
              </div>
              <div className="text-xs text-slate-400 mt-1.5">
                Active Driver: <strong className="text-slate-200">{driver.name}</strong> ({driver.bonusLabel})
              </div>
            </div>
          </div>

          <div className="w-full sm:w-56">
            <div className="flex justify-between text-xs text-slate-300 mb-1">
              <span>XP Progress</span>
              <span className="font-mono-num">
                {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
              <div className="h-full bg-amber-400" style={{ width: `${levelInfo.progressPct}%` }} />
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatTile label="Race Wins" value={String(save.counters.wins)} />
          <StatTile label="Races Finished" value={String(save.counters.racesCompleted)} />
          <StatTile label="Top Speed" value={`${save.counters.topSpeedKmh} km/h`} />
          <StatTile label="Coins Collected" value={String(save.counters.coins)} />
          <StatTile label="Cars Owned" value={`${save.ownedCarIds.length}/${CARS.length}`} />
          <StatTile label="Drivers Unlocked" value={`${save.unlockedDriverIds.length}/${DRIVERS.length}`} />
          <StatTile label="Championships" value={String(save.completedChampionships)} />
          <StatTile label="Tournaments" value={String(save.completedTournaments)} />
        </div>

        {/* Track Records */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
            Track Lap Records
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {TRACKS.map((t) => {
              const best = save.bestTrackTimes[t.id];
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-slate-900/75 border border-slate-800 text-xs"
                >
                  <span className="font-semibold text-white">{t.name}</span>
                  <span className="font-mono-num text-amber-400 font-bold">
                    {best ? `${best.toFixed(2)}s` : 'No record yet'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3.5 rounded-lg bg-slate-900/80 border border-slate-800">
      <div className="text-[11px] uppercase tracking-wider text-slate-400">{label}</div>
      <div className="font-mono-num text-xl font-bold text-white mt-1">{value}</div>
    </div>
  );
}

interface SettingsModalProps {
  save: PlayerSaveData;
  onUpdateSettings: (settings: GameSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  save,
  onUpdateSettings,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const s = save.settings;

  const toggle = (key: 'sfxEnabled' | 'musicEnabled' | 'highQualityFx') => {
    onUpdateSettings({ ...s, [key]: !s[key] });
  };

  return (
    <ModalFrame
      title="Game Settings"
      subtitle="Audio, controls, and graphics options"
      cash={save.cash}
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        <SettingRow
          icon={<Volume2 className="w-5 h-5 text-amber-400" />}
          title="Sound Effects"
          desc="Engine roar, tire screeches, nitro, countdown, and collisions"
          enabled={s.sfxEnabled}
          onToggle={() => toggle('sfxEnabled')}
        />
        <SettingRow
          icon={<Music className="w-5 h-5 text-sky-400" />}
          title="Arcade Racing Music"
          desc="Synthesized synthwave race soundtrack"
          enabled={s.musicEnabled}
          onToggle={() => toggle('musicEnabled')}
        />
        <SettingRow
          icon={<Sparkles className="w-5 h-5 text-emerald-400" />}
          title="High-Quality Particles & Drift Smoke"
          desc="Tire smoke clouds, sparks, and nitro embers"
          enabled={s.highQualityFx}
          onToggle={() => toggle('highQualityFx')}
        />

        <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Smartphone className="w-5 h-5 text-purple-400 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-white">Touch Controls Overlay</div>
              <div className="text-xs text-slate-400">On-screen pedals & steering buttons</div>
            </div>
          </div>
          <div className="flex gap-1">
            {(['auto', 'always', 'off'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => onUpdateSettings({ ...s, touchControls: mode })}
                className={`px-2.5 py-1.5 rounded text-xs font-semibold capitalize cursor-pointer ${
                  s.touchControls === mode
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
          <div className="text-xs text-slate-400">Local Save Storage Active</div>
          {!confirmReset ? (
            <button
              onClick={() => setConfirmReset(true)}
              className="px-3.5 py-2 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Save Data
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded bg-slate-800 text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer"
              >
                Confirm Reset
              </button>
            </div>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}

function SettingRow({
  icon,
  title,
  desc,
  enabled,
  onToggle,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        {icon}
        <div>
          <div className="text-sm font-semibold text-white">{title}</div>
          <div className="text-xs text-slate-400">{desc}</div>
        </div>
      </div>
      <button
        onClick={onToggle}
        className={`px-4 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
          enabled
            ? 'bg-emerald-500 text-slate-950'
            : 'bg-slate-800 text-slate-400'
        }`}
      >
        {enabled ? 'ON' : 'OFF'}
      </button>
    </div>
  );
}
