import { ArrowUpCircle } from 'lucide-react';
import { CARS } from '../game/data/cars';
import { UPGRADES } from '../game/data/progression';
import { createDefaultUpgrades, getEffectiveCarStats, getUpgradeCost } from '../game/storage';
import { PlayerSaveData, UpgradeKey } from '../game/types';
import { ModalFrame } from './ModalFrame';

interface UpgradesModalProps {
  save: PlayerSaveData;
  onSelectCar: (carId: string) => void;
  onBuyUpgrade: (carId: string, key: UpgradeKey) => void;
  onClose: () => void;
}

export function UpgradesModal({
  save,
  onSelectCar,
  onBuyUpgrade,
  onClose,
}: UpgradesModalProps) {
  const ownedCars = CARS.filter((c) => save.ownedCarIds.includes(c.id));
  const activeCar = CARS.find((c) => c.id === save.selectedCarId) ?? ownedCars[0];
  const carUpgrades = save.upgrades[activeCar.id] ?? createDefaultUpgrades();
  const effectiveStats = getEffectiveCarStats(activeCar.id, carUpgrades, save.selectedDriverId);

  return (
    <ModalFrame
      title="Performance Tuning Shop"
      subtitle="Upgrades apply directly to your vehicle's race acceleration, top speed, cornering grip, brakes, and nitro"
      cash={save.cash}
      onClose={onClose}
      maxWidthClass="max-w-5xl"
    >
      {/* Owned Car Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto custom-scroll pb-3 mb-4 border-b border-slate-800">
        {ownedCars.map((c) => (
          <button
            key={c.id}
            onClick={() => onSelectCar(c.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              c.id === activeCar.id
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 border border-slate-800 hover:border-slate-600'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* Live Effective Stats Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-5 p-4 rounded-xl bg-slate-900/90 border border-slate-800">
        <SummaryStat label="Top Speed" base={activeCar.stats.topSpeed} effective={effectiveStats.topSpeed} />
        <SummaryStat label="Acceleration" base={activeCar.stats.acceleration} effective={effectiveStats.acceleration} />
        <SummaryStat label="Handling" base={activeCar.stats.handling} effective={effectiveStats.handling} />
        <SummaryStat label="Braking" base={activeCar.stats.braking} effective={effectiveStats.braking} />
        <SummaryStat label="Nitro" base={activeCar.stats.nitro} effective={effectiveStats.nitro} />
      </div>

      {/* 7 Upgrade Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {UPGRADES.map((u) => {
          const level = carUpgrades[u.key] ?? 0;
          const isMax = level >= u.maxLevel;
          const cost = getUpgradeCost(u.key, level);
          const canAfford = save.cash >= cost;

          return (
            <div
              key={u.key}
              className="flex items-center justify-between gap-4 p-4 rounded-xl bg-slate-900/80 border border-slate-800"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-display font-bold text-xl text-white tracking-wide">{u.name}</h4>
                  <span className="font-mono-num text-xs font-bold text-amber-400">
                    Lv {level}/{u.maxLevel}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5 mb-2.5">{u.effect}</p>
                <div className="flex gap-1.5">
                  {Array.from({ length: u.maxLevel }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`h-2 flex-1 rounded-sm ${
                        idx < level ? 'bg-emerald-400' : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <button
                onClick={() => onBuyUpgrade(activeCar.id, u.key)}
                disabled={isMax || !canAfford}
                className={`px-4 py-2.5 rounded-lg text-xs font-bold flex items-center gap-1.5 shrink-0 transition-colors ${
                  isMax
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 cursor-default'
                    : canAfford
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <ArrowUpCircle className="w-4 h-4" />
                {isMax ? 'MAXED' : `$${cost.toLocaleString()}`}
              </button>
            </div>
          );
        })}
      </div>
    </ModalFrame>
  );
}

function SummaryStat({ label, base, effective }: { label: string; base: number; effective: number }) {
  const delta = effective - base;
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-slate-400">{label}</div>
      <div className="flex items-baseline gap-1.5 mt-0.5">
        <span className="font-mono-num text-xl font-bold text-white">{effective}</span>
        {delta > 0 && <span className="font-mono-num text-xs font-bold text-emerald-400">+{delta}</span>}
      </div>
    </div>
  );
}
