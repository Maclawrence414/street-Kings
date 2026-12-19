import { Check, Lock, Shield } from 'lucide-react';
import { useState } from 'react';
import { DRIVERS } from '../game/data/drivers';
import { getLevelFromXp } from '../game/storage';
import { DriverDef, HelmetOption, PlayerSaveData } from '../game/types';
import { DriverPortrait } from './DriverPortrait';
import { ModalFrame } from './ModalFrame';

interface DriversModalProps {
  save: PlayerSaveData;
  onUnlockDriver: (driver: DriverDef) => void;
  onSelectDriver: (driverId: string, helmet: HelmetOption) => void;
  onChangeHelmet: (helmet: HelmetOption) => void;
  onClose: () => void;
}

const HELMET_OPTIONS: Array<{ id: HelmetOption; label: string }> = [
  { id: 'none', label: 'No Helmet' },
  { id: 'openFace', label: 'Open-Face Jet' },
  { id: 'fullVisor', label: 'Full Visor GT' },
  { id: 'carbonAero', label: 'Carbon Aero' },
];

export function DriversModal({
  save,
  onUnlockDriver,
  onSelectDriver,
  onChangeHelmet,
  onClose,
}: DriversModalProps) {
  const [genderFilter, setGenderFilter] = useState<'all' | 'male' | 'female'>('all');
  const [inspectedId, setInspectedId] = useState<string>(save.selectedDriverId);
  const playerLevel = getLevelFromXp(save.xp).level;

  const list =
    genderFilter === 'all' ? DRIVERS : DRIVERS.filter((d) => d.gender === genderFilter);
  const inspected = DRIVERS.find((d) => d.id === inspectedId) ?? DRIVERS[0];
  const isUnlocked = save.unlockedDriverIds.includes(inspected.id);
  const isEquipped = save.selectedDriverId === inspected.id;
  const levelLocked = playerLevel < inspected.unlockLevel && !isUnlocked;
  const canAfford = save.cash >= inspected.price;

  return (
    <ModalFrame
      title="Racing Drivers"
      subtitle={`${save.unlockedDriverIds.length} of ${DRIVERS.length} drivers unlocked · Customize helmet & equip driver bonuses`}
      cash={save.cash}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
    >
      <div className="flex items-center gap-2 mb-4">
        {(['all', 'male', 'female'] as const).map((g) => (
          <button
            key={g}
            onClick={() => setGenderFilter(g)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer ${
              genderFilter === g
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {g === 'all' ? 'All Drivers (12)' : `${g} Racers`}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[56vh] overflow-y-auto custom-scroll pr-1">
          {list.map((d) => {
            const unlocked = save.unlockedDriverIds.includes(d.id);
            const equipped = save.selectedDriverId === d.id;
            const selected = d.id === inspected.id;

            return (
              <button
                key={d.id}
                onClick={() => setInspectedId(d.id)}
                className={`p-3 rounded-xl border flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  selected
                    ? 'bg-slate-800/95 border-amber-400'
                    : 'bg-slate-900/75 border-slate-800 hover:border-slate-600'
                }`}
              >
                <DriverPortrait
                  driver={d}
                  helmet={equipped ? save.selectedHelmet : d.defaultHelmet}
                  size={56}
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold text-lg text-white leading-tight truncate">
                    {d.name}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{d.nickname}</div>
                  <div className="mt-1 text-xs font-semibold">
                    {equipped ? (
                      <span className="text-emerald-400 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Active
                      </span>
                    ) : unlocked ? (
                      <span className="text-sky-400">Unlocked</span>
                    ) : (
                      <span className="font-mono-num text-amber-400">${d.price.toLocaleString()}</span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Driver Showcase */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-xl bg-slate-900/90 border border-slate-800 p-5">
          <div>
            <div className="flex items-center gap-4 mb-4">
              <DriverPortrait
                driver={inspected}
                helmet={isEquipped ? save.selectedHelmet : inspected.defaultHelmet}
                size={96}
              />
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  {inspected.nickname}
                </div>
                <h3 className="font-display font-extrabold text-3xl text-white leading-tight">
                  {inspected.name}
                </h3>
                <div className="text-xs text-emerald-400 font-semibold mt-1">{inspected.bonusLabel}</div>
              </div>
            </div>

            <div className="text-xs text-slate-300 mb-2">
              <strong className="text-white">Personality:</strong> {inspected.personality}
            </div>
            <p className="text-xs text-slate-400 leading-relaxed mb-5">{inspected.bio}</p>

            {isEquipped && (
              <div className="rounded-lg bg-slate-950/75 border border-slate-800 p-3.5 mb-4">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-amber-400" /> Helmet Gear
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {HELMET_OPTIONS.map((h) => (
                    <button
                      key={h.id}
                      onClick={() => onChangeHelmet(h.id)}
                      className={`px-3 py-2 rounded text-xs font-semibold transition-colors cursor-pointer ${
                        save.selectedHelmet === h.id
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-800">
            {isEquipped ? (
              <div className="w-full py-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-semibold text-sm text-center">
                Currently Driving
              </div>
            ) : isUnlocked ? (
              <button
                onClick={() => onSelectDriver(inspected.id, inspected.defaultHelmet)}
                className="w-full py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              >
                Select {inspected.name}
              </button>
            ) : levelLocked ? (
              <div className="w-full py-3 rounded-lg bg-slate-800 text-slate-400 font-semibold text-sm flex items-center justify-center gap-2">
                <Lock className="w-4 h-4" /> Unlocks at Level {inspected.unlockLevel}
              </div>
            ) : (
              <button
                onClick={() => onUnlockDriver(inspected)}
                disabled={!canAfford}
                className={`w-full py-3 rounded-lg font-bold text-sm transition-colors ${
                  canAfford
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                {canAfford
                  ? `Recruit for $${inspected.price.toLocaleString()}`
                  : `Need $${(inspected.price - save.cash).toLocaleString()} more Cash`}
              </button>
            )}
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}
