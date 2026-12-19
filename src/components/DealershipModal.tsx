import { Check, Lock, ShoppingCart } from 'lucide-react';
import { useState } from 'react';
import { CARS, RARITY_COLORS } from '../game/data/cars';
import { createDefaultCustomization, getLevelFromXp } from '../game/storage';
import { CarDef, CarRarity, PlayerSaveData } from '../game/types';
import { CarPreviewCanvas } from './CarPreviewCanvas';
import { ModalFrame } from './ModalFrame';

interface DealershipModalProps {
  save: PlayerSaveData;
  onBuyCar: (car: CarDef) => void;
  onSelectCar: (carId: string) => void;
  onClose: () => void;
}

const RARITY_FILTERS: Array<'All' | CarRarity> = [
  'All',
  'Common',
  'Uncommon',
  'Rare',
  'Epic',
  'Legendary',
  'Mythic',
];

export function DealershipModal({
  save,
  onBuyCar,
  onSelectCar,
  onClose,
}: DealershipModalProps) {
  const [filter, setFilter] = useState<'All' | CarRarity>('All');
  const [inspectedId, setInspectedId] = useState<string>(save.selectedCarId);
  const playerLevel = getLevelFromXp(save.xp).level;

  const filteredCars = filter === 'All' ? CARS : CARS.filter((c) => c.rarity === filter);
  const inspectedCar = CARS.find((c) => c.id === inspectedId) ?? CARS[0];
  const isOwned = save.ownedCarIds.includes(inspectedCar.id);
  const isEquipped = save.selectedCarId === inspectedCar.id;
  const levelLocked = playerLevel < inspectedCar.unlockLevel && !isOwned;
  const canAfford = save.cash >= inspectedCar.price;
  const custom = save.customizations[inspectedCar.id] ?? createDefaultCustomization(inspectedCar.id);
  const rarityStyle = RARITY_COLORS[inspectedCar.rarity];

  return (
    <ModalFrame
      title="Supercar Dealership"
      subtitle={`${save.ownedCarIds.length} of ${CARS.length} vehicles owned · Earn Cash in races to unlock Mythic hypercars`}
      cash={save.cash}
      onClose={onClose}
      maxWidthClass="max-w-6xl"
    >
      {/* Rarity Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 mb-5">
        {RARITY_FILTERS.map((r) => (
          <button
            key={r}
            onClick={() => setFilter(r)}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              filter === r
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {r}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Car Grid */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[58vh] overflow-y-auto custom-scroll pr-1">
          {filteredCars.map((car) => {
            const owned = save.ownedCarIds.includes(car.id);
            const equipped = save.selectedCarId === car.id;
            const selected = inspectedCar.id === car.id;
            const rCol = RARITY_COLORS[car.rarity];

            return (
              <button
                key={car.id}
                onClick={() => setInspectedId(car.id)}
                className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                  selected
                    ? 'bg-slate-800/95 border-amber-400'
                    : 'bg-slate-900/75 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span style={{ color: rCol.text }} className="font-bold">
                    {car.rarity}
                  </span>
                  <span className="text-slate-400">{car.brand}</span>
                </div>
                <div className="font-display font-bold text-lg text-white leading-tight truncate">
                  {car.name}
                </div>
                <div className="my-1">
                  <CarPreviewCanvas
                    bodyType={car.bodyType}
                    custom={save.customizations[car.id] ?? createDefaultCustomization(car.id)}
                    width={170}
                    height={76}
                    animateSpin={false}
                    scale={1.6}
                  />
                </div>
                <div className="flex items-center justify-between text-xs mt-1">
                  {equipped ? (
                    <span className="text-emerald-400 font-semibold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Equipped
                    </span>
                  ) : owned ? (
                    <span className="text-sky-400 font-semibold">Owned</span>
                  ) : (
                    <span className="font-mono-num font-bold text-amber-400">
                      ${car.price.toLocaleString()}
                    </span>
                  )}
                  <span className="text-slate-400 font-mono-num">
                    SPD {car.stats.topSpeed}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Inspected Vehicle Showroom */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-xl bg-slate-900/90 border border-slate-800 p-5">
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span style={{ color: rarityStyle.text }} className="font-bold uppercase tracking-wider">
                {inspectedCar.rarity} · {inspectedCar.brand}
              </span>
              <span className="text-slate-400">Inspired by {inspectedCar.inspiredBy}</span>
            </div>
            <h3 className="font-display font-extrabold text-3xl text-white tracking-wide">
              {inspectedCar.name}
            </h3>
            <p className="text-xs text-slate-400 mt-1 mb-3 leading-relaxed">
              {inspectedCar.description}
            </p>

            <div className="rounded-lg bg-slate-950/90 border border-slate-800 py-2 mb-4">
              <CarPreviewCanvas
                bodyType={inspectedCar.bodyType}
                custom={custom}
                width={280}
                height={130}
                animateSpin={true}
                scale={2.35}
              />
            </div>

            <div className="space-y-2.5 mb-5">
              <StatBar label="Top Speed" value={inspectedCar.stats.topSpeed} color="bg-amber-400" />
              <StatBar label="Acceleration" value={inspectedCar.stats.acceleration} color="bg-sky-400" />
              <StatBar label="Handling" value={inspectedCar.stats.handling} color="bg-emerald-400" />
              <StatBar label="Braking" value={inspectedCar.stats.braking} color="bg-rose-400" />
              <StatBar label="Nitro Power" value={inspectedCar.stats.nitro} color="bg-purple-400" />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800">
            {isEquipped ? (
              <div className="w-full py-3 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-semibold text-sm text-center">
                Currently Equipped in Garage
              </div>
            ) : isOwned ? (
              <button
                onClick={() => onSelectCar(inspectedCar.id)}
                className="w-full py-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              >
                Equip {inspectedCar.name}
              </button>
            ) : levelLocked ? (
              <div className="w-full py-3 rounded-lg bg-slate-800 text-slate-400 font-semibold text-sm flex items-center justify-center gap-2">
                <Lock className="w-4 h-4" /> Requires Driver Level {inspectedCar.unlockLevel}
              </div>
            ) : (
              <button
                onClick={() => onBuyCar(inspectedCar)}
                disabled={!canAfford}
                className={`w-full py-3 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition-colors ${
                  canAfford
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <ShoppingCart className="w-4 h-4" />
                {canAfford
                  ? `Purchase for $${inspectedCar.price.toLocaleString()}`
                  : `Need $${(inspectedCar.price - save.cash).toLocaleString()} more Cash`}
              </button>
            )}
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="font-mono-num text-white font-semibold">{value}/100</span>
      </div>
      <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
        <div className={`h-full ${color} transition-all duration-300`} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
    </div>
  );
}
