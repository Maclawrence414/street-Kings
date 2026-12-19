import { Flame, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { CARS } from '../game/data/cars';
import { PAINT_SWATCHES } from '../game/data/progression';
import { createDefaultCustomization } from '../game/storage';
import {
  CarCustomization,
  DecalStyle,
  ExhaustColor,
  HeadlightColor,
  PlayerSaveData,
  RimStyle,
  SpoilerStyle,
  StripeStyle,
} from '../game/types';
import { CarPreviewCanvas } from './CarPreviewCanvas';
import { ModalFrame } from './ModalFrame';

interface GarageModalProps {
  save: PlayerSaveData;
  onSelectCar: (carId: string) => void;
  onUpdateCustomization: (carId: string, custom: CarCustomization) => void;
  onClose: () => void;
}

const STRIPE_OPTIONS: Array<{ id: StripeStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'dual', label: 'Dual Rally' },
  { id: 'center', label: 'Center Band' },
  { id: 'side', label: 'Side Trim' },
  { id: 'chevron', label: 'V-Chevron' },
];

const RIM_OPTIONS: Array<{ id: RimStyle; label: string }> = [
  { id: 'sport', label: 'Sport 5' },
  { id: 'mesh', label: 'GT Mesh' },
  { id: 'fiveSpoke', label: 'Star Spoke' },
  { id: 'turbofan', label: 'Turbofan' },
  { id: 'deepDish', label: 'Deep Dish' },
];

const SPOILER_OPTIONS: Array<{ id: SpoilerStyle; label: string }> = [
  { id: 'none', label: 'Clean Deck' },
  { id: 'lip', label: 'Carbon Lip' },
  { id: 'street', label: 'Street Wing' },
  { id: 'gtWing', label: 'GT Aero Wing' },
  { id: 'swanNeck', label: 'Swan-Neck Pro' },
];

const DECAL_OPTIONS: Array<{ id: DecalStyle; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'number01', label: 'Race #01' },
  { id: 'apex', label: 'Apex Arrow' },
  { id: 'flames', label: 'Hot Flames' },
  { id: 'thunder', label: 'Volt Bolt' },
  { id: 'crown', label: 'King Crown' },
];

const HEADLIGHT_OPTIONS: Array<{ id: HeadlightColor; label: string; hex: string }> = [
  { id: 'white', label: 'Xenon White', hex: '#f8fafc' },
  { id: 'amber', label: 'GT3 Amber', hex: '#fbbf24' },
  { id: 'ice', label: 'Ice Blue', hex: '#38bdf8' },
  { id: 'crimson', label: 'Crimson', hex: '#fb7185' },
  { id: 'gold', label: 'Solar Gold', hex: '#facc15' },
];

const EXHAUST_OPTIONS: Array<{ id: ExhaustColor; label: string; hex: string }> = [
  { id: 'orange', label: 'Afterburner', hex: '#f97316' },
  { id: 'blue', label: 'Cobalt Flame', hex: '#3b82f6' },
  { id: 'violet', label: 'Plasma Violet', hex: '#a855f7' },
  { id: 'emerald', label: 'Nitro Green', hex: '#10b981' },
  { id: 'gold', label: 'Gold Flare', hex: '#eab308' },
];

export function GarageModal({
  save,
  onSelectCar,
  onUpdateCustomization,
  onClose,
}: GarageModalProps) {
  const [previewNitro, setPreviewNitro] = useState(true);
  const ownedCars = CARS.filter((c) => save.ownedCarIds.includes(c.id));
  const activeCar = CARS.find((c) => c.id === save.selectedCarId) ?? ownedCars[0];
  const custom = save.customizations[activeCar.id] ?? createDefaultCustomization(activeCar.id);

  const patch = (partial: Partial<CarCustomization>) => {
    onUpdateCustomization(activeCar.id, { ...custom, ...partial });
  };

  return (
    <ModalFrame
      title="Customization Garage"
      subtitle="All visual mods render live on your vehicle on the track"
      cash={save.cash}
      onClose={onClose}
      maxWidthClass="max-w-6xl"
    >
      {/* Owned Vehicle Selector Strip */}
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Car Turntable Preview */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-xl bg-slate-900/90 border border-slate-800 p-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div>
                <div className="text-xs text-amber-400 font-semibold">{activeCar.brand}</div>
                <h3 className="font-display font-extrabold text-3xl text-white">{activeCar.name}</h3>
              </div>
              <button
                onClick={() => setPreviewNitro((v) => !v)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  previewNitro ? 'bg-orange-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                {previewNitro ? 'Exhaust On' : 'Exhaust Off'}
              </button>
            </div>

            <div className="rounded-xl bg-[#070b12] border border-slate-800 py-6 my-3">
              <CarPreviewCanvas
                bodyType={activeCar.bodyType}
                custom={custom}
                width={320}
                height={180}
                animateSpin={true}
                showNitro={previewNitro}
                isNight={true}
                scale={2.9}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-slate-800">
            <span className="text-xs text-slate-400">
              Finish: <strong className="text-slate-200">{custom.metallic ? 'Metallic Gloss' : 'Solid Satin'}</strong>
            </span>
            <button
              onClick={() => onUpdateCustomization(activeCar.id, createDefaultCustomization(activeCar.id))}
              className="text-xs text-slate-300 hover:text-amber-400 flex items-center gap-1.5 font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Paint & Aero
            </button>
          </div>
        </div>

        {/* Customization Controls */}
        <div className="lg:col-span-7 space-y-5">
          {/* Paint & Finish */}
          <Section label="Body Paint & Metallic Finish">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {PAINT_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  onClick={() => patch({ paintColor: sw.hex })}
                  title={sw.name}
                  aria-label={`Paint ${sw.name}`}
                  className={`w-8 h-8 rounded-lg border-2 transition-transform cursor-pointer ${
                    custom.paintColor.toLowerCase() === sw.hex.toLowerCase()
                      ? 'border-amber-400 scale-110'
                      : 'border-slate-700 hover:scale-105'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
              <label className="flex items-center gap-2 ml-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="color"
                  value={custom.paintColor}
                  onChange={(e) => patch({ paintColor: e.target.value })}
                  className="w-8 h-8 rounded bg-transparent border-0 cursor-pointer"
                />
                <span>Custom</span>
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={custom.metallic}
                onChange={(e) => patch({ metallic: e.target.checked })}
                className="accent-amber-500 w-4 h-4"
              />
              <span>Metallic Clearcoat Sheen</span>
            </label>
          </Section>

          {/* Racing Stripes & Stripe Color */}
          <Section label="Racing Stripes">
            <div className="flex flex-wrap gap-2 mb-2.5">
              {STRIPE_OPTIONS.map((opt) => (
                <OptionBtn
                  key={opt.id}
                  active={custom.stripeStyle === opt.id}
                  onClick={() => patch({ stripeStyle: opt.id })}
                  label={opt.label}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Stripe Accent:</span>
              {['#f8fafc', '#0f172a', '#fbbf24', '#ef4444', '#38bdf8', '#84cc16'].map((hex) => (
                <button
                  key={hex}
                  onClick={() => patch({ stripeColor: hex })}
                  aria-label={`Stripe color ${hex}`}
                  className={`w-6 h-6 rounded border cursor-pointer ${
                    custom.stripeColor === hex ? 'border-amber-400 scale-110' : 'border-slate-700'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </Section>

          {/* Spoilers */}
          <Section label="Rear Spoiler & Aero">
            <div className="flex flex-wrap gap-2">
              {SPOILER_OPTIONS.map((opt) => (
                <OptionBtn
                  key={opt.id}
                  active={custom.spoilerStyle === opt.id}
                  onClick={() => patch({ spoilerStyle: opt.id })}
                  label={opt.label}
                />
              ))}
            </div>
          </Section>

          {/* Wheel Rims & Rim Color */}
          <Section label="Wheel Rims & Finish">
            <div className="flex flex-wrap gap-2 mb-2.5">
              {RIM_OPTIONS.map((opt) => (
                <OptionBtn
                  key={opt.id}
                  active={custom.rimStyle === opt.id}
                  onClick={() => patch({ rimStyle: opt.id })}
                  label={opt.label}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Rim Color:</span>
              {['#e2e8f0', '#18181b', '#fbbf24', '#f97316', '#38bdf8'].map((hex) => (
                <button
                  key={hex}
                  onClick={() => patch({ rimColor: hex })}
                  aria-label={`Rim color ${hex}`}
                  className={`w-6 h-6 rounded border cursor-pointer ${
                    custom.rimColor === hex ? 'border-amber-400 scale-110' : 'border-slate-700'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </Section>

          {/* Hood Decals */}
          <Section label="Hood Decals">
            <div className="flex flex-wrap gap-2">
              {DECAL_OPTIONS.map((opt) => (
                <OptionBtn
                  key={opt.id}
                  active={custom.decalStyle === opt.id}
                  onClick={() => patch({ decalStyle: opt.id })}
                  label={opt.label}
                />
              ))}
            </div>
          </Section>

          {/* Headlights & Exhaust */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Section label="Headlight Tint">
              <div className="flex flex-wrap gap-1.5">
                {HEADLIGHT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => patch({ headlightColor: opt.id })}
                    className={`px-2.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      custom.headlightColor === opt.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full border border-slate-900" style={{ backgroundColor: opt.hex }} />
                    {opt.label}
                  </button>
                ))}
              </div>
            </Section>

            <Section label="Exhaust & Nitro Flame">
              <div className="flex flex-wrap gap-1.5">
                {EXHAUST_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => patch({ exhaustColor: opt.id })}
                    className={`px-2.5 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      custom.exhaustColor === opt.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full border border-slate-900" style={{ backgroundColor: opt.hex }} />
                    {opt.label}
                  </button>
                ))}
              </div>
            </Section>
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg bg-slate-900/70 border border-slate-800/90 p-3.5">
      <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">{label}</div>
      {children}
    </div>
  );
}

function OptionBtn({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
        active
          ? 'bg-amber-500 text-slate-950'
          : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
      }`}
    >
      {label}
    </button>
  );
}
