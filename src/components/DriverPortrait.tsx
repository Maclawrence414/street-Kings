import { DriverDef, HelmetOption } from '../game/types';

interface DriverPortraitProps {
  driver: DriverDef;
  helmet?: HelmetOption;
  size?: number;
  className?: string;
}

export function DriverPortrait({
  driver,
  helmet,
  size = 64,
  className = '',
}: DriverPortraitProps) {
  const activeHelmet = helmet ?? driver.defaultHelmet;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={`shrink-0 rounded-lg overflow-hidden bg-slate-900 border border-slate-700/70 ${className}`}
      aria-label={`${driver.name} portrait`}
    >
      <defs>
        <linearGradient id={`bg-${driver.id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={driver.suitPrimary} stopOpacity="0.35" />
          <stop offset="100%" stopColor="#0b1120" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <rect width="80" height="80" fill={`url(#bg-${driver.id})`} />

      {/* Shoulders & Racing Suit */}
      <path d="M12 80 C14 58 26 52 40 52 C54 52 66 58 68 80 Z" fill={driver.suitPrimary} />
      <path d="M26 54 L40 72 L54 54 L48 52 L40 60 L32 52 Z" fill={driver.suitSecondary} />
      {/* Suit Collar */}
      <rect x="33" y="48" width="14" height="9" rx="3" fill={driver.skinTone} />

      {/* Long back hair for female hairstyles */}
      {driver.hairStyle === 'ponytail' && (
        <path d="M48 20 C62 22 66 42 58 55 C52 48 52 34 46 28 Z" fill={driver.hairColor} />
      )}
      {driver.hairStyle === 'waves' && (
        <path d="M19 26 C15 40 16 56 24 62 L56 62 C64 56 65 40 61 26 Z" fill={driver.hairColor} />
      )}
      {driver.hairStyle === 'bob' && (
        <path d="M20 26 C16 38 18 48 26 50 L54 50 C62 48 64 38 60 26 Z" fill={driver.hairColor} />
      )}
      {driver.hairStyle === 'braids' && (
        <g fill={driver.hairColor}>
          <rect x="20" y="30" width="5" height="28" rx="2.5" />
          <rect x="55" y="30" width="5" height="28" rx="2.5" />
        </g>
      )}
      {driver.hairStyle === 'bun' && (
        <circle cx="40" cy="12" r="8" fill={driver.hairColor} />
      )}

      {/* Head */}
      <ellipse cx="40" cy="33" rx="14.5" ry="17" fill={driver.skinTone} />

      {/* Facial Features (if not full closed helmet) */}
      {activeHelmet !== 'fullVisor' && activeHelmet !== 'carbonAero' && (
        <g>
          {/* Eyes */}
          <ellipse cx="34.5" cy="33" rx="2.1" ry="1.8" fill="#0f172a" />
          <ellipse cx="45.5" cy="33" rx="2.1" ry="1.8" fill="#0f172a" />
          <circle cx="35" cy="32.4" r="0.6" fill="#ffffff" />
          <circle cx="46" cy="32.4" r="0.6" fill="#ffffff" />
          {/* Eyebrows */}
          <path d="M31 29.2 Q34.5 27.6 37.5 29" stroke="#1e293b" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          <path d="M42.5 29 Q45.5 27.6 49 29.2" stroke="#1e293b" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          {/* Mouth */}
          <path
            d={driver.gender === 'female' ? 'M35.5 41 Q40 44 44.5 41' : 'M35 41.5 Q40 43.5 45 41'}
            stroke="#7c2d12"
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      )}

      {/* Hair (when no full helmet) */}
      {activeHelmet === 'none' && (
        <g fill={driver.hairColor}>
          {driver.hairStyle === 'spiky' && (
            <path d="M24 28 L27 14 L34 20 L40 10 L46 20 L53 14 L56 28 C50 22 30 22 24 28 Z" />
          )}
          {driver.hairStyle === 'fade' && (
            <path d="M25 27 C25 14 55 14 55 27 C52 21 28 21 25 27 Z" />
          )}
          {driver.hairStyle === 'pompadour' && (
            <path d="M25 28 C23 12 46 8 56 18 C57 22 56 26 55 28 C48 21 31 21 25 28 Z" />
          )}
          {driver.hairStyle === 'undercut' && (
            <path d="M25 27 C26 14 52 12 56 24 C50 20 33 20 25 27 Z" />
          )}
          {driver.hairStyle === 'buzz' && (
            <path d="M25.5 27 C26 16 54 16 54.5 27 C49 22 31 22 25.5 27 Z" />
          )}
          {driver.hairStyle === 'swept' && (
            <path d="M24 29 C23 14 48 12 57 23 C51 22 35 19 24 29 Z" />
          )}
          {driver.hairStyle === 'pixie' && (
            <path d="M24 30 C24 14 56 14 56 28 C49 22 34 20 24 30 Z" />
          )}
          {(driver.hairStyle === 'ponytail' ||
            driver.hairStyle === 'bob' ||
            driver.hairStyle === 'braids' ||
            driver.hairStyle === 'waves' ||
            driver.hairStyle === 'bun') && (
            <path d="M24 29 C25 13 55 13 56 29 C49 21 31 21 24 29 Z" />
          )}
        </g>
      )}

      {/* Helmet Overlays */}
      {activeHelmet === 'openFace' && (
        <g>
          <path
            d="M22 34 C22 14 58 14 58 34 L55 34 C54 21 26 21 25 34 Z"
            fill={driver.suitPrimary}
            stroke="#0f172a"
            strokeWidth="1.5"
          />
          <path d="M26 25 L54 25 L52 30 L28 30 Z" fill={driver.visorColor} opacity="0.82" />
        </g>
      )}

      {(activeHelmet === 'fullVisor' || activeHelmet === 'carbonAero') && (
        <g>
          <path
            d="M22 34 C22 13 58 13 58 34 C58 46 50 51 40 51 C30 51 22 46 22 34 Z"
            fill={activeHelmet === 'carbonAero' ? '#18181b' : driver.suitPrimary}
            stroke={driver.suitSecondary}
            strokeWidth="1.6"
          />
          <path
            d="M26 28 Q40 24 54 28 L52 37 Q40 40 28 37 Z"
            fill={driver.visorColor}
          />
          <path d="M29 29.5 L42 28 L38 33 L29 33 Z" fill="#ffffff" opacity="0.35" />
          <rect x="36" y="42" width="8" height="3" rx="1" fill="#0f172a" />
        </g>
      )}
    </svg>
  );
}
