import type { Locale } from '../../../core/contracts';
import { getDictionary } from '../../../core/i18n';

const BASE_GEAR_MULTS = [1, 2, 4, 8, 15, 25, 25] as const;
const FS_GEAR_MULTS = [1, 2, 4, 8, 15, 25, 50] as const;
const SHORT_PIPS = ['1', '2', '3', '4', '5', '6', 'N'] as const;

export interface TachometerBarProps {
  gearIndex: number;
  multiplier: number;
  nitro: number;
  speedKmh: number;
  rpm: number;
  isFreeSpins: boolean;
  nitroBoostActive: boolean;
  popKey: number;
  locale: Locale;
}

export function TachometerBar({
  gearIndex,
  multiplier,
  nitro,
  speedKmh,
  rpm,
  isFreeSpins,
  nitroBoostActive,
  popKey,
  locale,
}: TachometerBarProps) {
  const dict = getDictionary(locale);
  const clampedGear = Math.max(0, Math.min(6, gearIndex));
  const gearLabel = dict.drift.gearLabels[clampedGear] ?? '1ST';
  const clampedNitro = Math.max(0, Math.min(100, Math.round(nitro)));

  // Semicircle tachometer arc sweep (rpm 1800..9400 -> 0..1)
  const rpmRatio = Math.max(0.06, Math.min(1, (rpm - 1600) / 7800));
  const arcRadius = 26;
  const arcLength = Math.PI * arcRadius; // ~81.68
  const dashOffset = arcLength * (1 - rpmRatio);
  const isRedline = rpmRatio > 0.78;
  const arcStroke = nitroBoostActive
    ? '#00F0FF'
    : isRedline
      ? '#FF4D1A'
      : '#FFB830';

  const ladderMults = isFreeSpins ? FS_GEAR_MULTS : BASE_GEAR_MULTS;
  const isNitroTier = clampedGear >= 6 || nitroBoostActive;

  return (
    <div className="tach-bar">
      {/* Live SVG Redline Tachometer + KM/H Speedometer */}
      <div className="tach-dial-wrap" aria-label={`${Math.round(speedKmh)} ${dict.drift.kmh}`}>
        <svg className="tach-svg" viewBox="0 0 70 44" fill="none" aria-hidden="true">
          {/* Track semicircle */}
          <path
            d="M 9 36 A 26 26 0 0 1 61 36"
            stroke="#1B2540"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Redline warning zone (last 22%) */}
          <path
            d="M 52 16 A 26 26 0 0 1 61 36"
            stroke="#FF4D1A"
            strokeOpacity="0.35"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Active RPM sweep */}
          <path
            d="M 9 36 A 26 26 0 0 1 61 36"
            stroke={arcStroke}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={arcLength.toFixed(2)}
            strokeDashoffset={dashOffset.toFixed(2)}
          />
        </svg>
        <span className="tach-kmh">{Math.round(speedKmh)}</span>
        <span className="tach-unit">{dict.drift.kmh}</span>
      </div>

      {/* Parametric Gear + Multiplier Readout */}
      <div
        key={popKey}
        className={`gear-readout${isNitroTier ? ' is-nitro' : ''}${popKey > 0 ? ' is-pop' : ''}`}
        aria-label={`${gearLabel} x${multiplier}`}
      >
        <span className="gear-tag">{gearLabel}</span>
        <span className="gear-mult">x{multiplier}</span>
      </div>

      {/* 7-Step Gear Shift Ladder + Nitro Boost Bar */}
      <div className="tach-right">
        <div
          className="gear-ladder"
          aria-label="Gear multiplier ladder"
        >
          {SHORT_PIPS.map((pip, idx) => {
            const isCurrent = idx === clampedGear;
            const isPassed = idx < clampedGear;
            const pipClass = [
              'gear-pip',
              idx === 6 ? 'is-nitro-pip' : '',
              isCurrent ? 'is-current' : '',
              isPassed ? 'is-passed' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <span
                key={pip}
                className={pipClass}
                title={`${dict.drift.gearLabels[idx]} (x${ladderMults[idx]})`}
              >
                {pip === 'N' ? `x${ladderMults[idx]}` : pip}
              </span>
            );
          })}
        </div>

        <div
          className={`nitro-meter${nitroBoostActive ? ' is-boost' : ''}`}
          role="progressbar"
          aria-label={dict.drift.nitroGauge}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clampedNitro}
        >
          <div className="nitro-meter-head">
            <span className="nitro-meter-label">
              {nitroBoostActive
                ? dict.drift.slipstreamBanner
                : isFreeSpins
                  ? dict.drift.gearLocked
                  : dict.drift.nitroGauge}
            </span>
            <span className="nitro-meter-pct">{clampedNitro}%</span>
          </div>
          <div className="nitro-track">
            <div
              className="nitro-fill"
              style={{ width: `${nitroBoostActive ? 100 : clampedNitro}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
