import { BASE_DROP_MULTIPLIERS, FREE_SPIN_DROP_MULTIPLIERS } from '../../aetherland/math';

export interface DragonMultiplierBarProps {
  activeMultiplier: number;
  multPopKey: number;
  isFreeSpins: boolean;
  rage: number;
  breathActive: boolean;
  dropLabel: string;
  rageLabel: string;
  breathReadyLabel: string;
}

/**
 * 100% Bespoke Imperial Dragon Temple Multiplier Lanterns & Dragon-Fire Spirit Furnace.
 * Replaces Aetherland's generic pill ladder & cyan progress bar with:
 * - Sculpted Octagonal Imperial Gold Multiplier Seal (`×1`..`×10` / FS ladder)
 * - 5 Hanging Temple Lantern Talisman Plaques linked along an antique brass beam
 * - Segmented Bronze Conduit Dragon-Fire Furnace (`vermilion -> molten gold -> amber`)
 *   capped with an ember-gold dragon pearl indicator.
 */
export function DragonMultiplierBar({
  activeMultiplier,
  multPopKey,
  isFreeSpins,
  rage,
  breathActive,
  dropLabel,
  rageLabel,
  breathReadyLabel,
}: DragonMultiplierBarProps) {
  const ladder = isFreeSpins ? FREE_SPIN_DROP_MULTIPLIERS : BASE_DROP_MULTIPLIERS;
  const clampedRage = Math.max(0, Math.min(100, Math.round(rage)));
  const fillPct = breathActive ? 100 : clampedRage;
  const isHot = isFreeSpins || activeMultiplier >= 5;

  return (
    <div className={`dragon-furnace-bar${isFreeSpins ? ' is-freespins' : ''}`}>
      {/* Left: Sculpted Octagonal Imperial Gold Multiplier Seal */}
      <div
        key={multPopKey}
        className={`dragon-seal-mult${isHot ? ' is-hot' : ''}${
          multPopKey > 0 ? ' is-pop' : ''
        }`}
        aria-label={`${dropLabel} ×${activeMultiplier}`}
      >
        <span className="dragon-seal-mult-inner">×{activeMultiplier}</span>
      </div>

      {/* Right Column: Temple Lantern Talismans (top) + Dragon Spirit Furnace (bottom) */}
      <div className="dragon-furnace-right">
        <div
          className={`dragon-lantern-beam${isFreeSpins ? ' is-freespins' : ''}`}
          aria-label="Temple multiplier progression"
        >
          {ladder.map((step) => {
            const isCurrent = activeMultiplier === step;
            const isPassed = activeMultiplier > step;
            const cls = [
              'dragon-lantern-talisman',
              isCurrent ? 'is-lit' : '',
              isPassed ? 'is-passed' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <span key={step} className={cls}>
                <span className="dragon-lantern-val">×{step}</span>
              </span>
            );
          })}
        </div>

        <div
          className={`dragon-spirit-furnace${breathActive ? ' is-breath' : ''}`}
          role="progressbar"
          aria-label={rageLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clampedRage}
        >
          <div className="dragon-furnace-head">
            <span className="dragon-furnace-title">
              {breathActive ? breathReadyLabel : rageLabel}
            </span>
            <span className="dragon-furnace-pct">{clampedRage}%</span>
          </div>

          <div className="dragon-furnace-conduit">
            <div
              className="dragon-furnace-flame"
              style={{ width: `${fillPct}%` }}
            >
              {fillPct > 4 && (
                <span className="dragon-furnace-pearl" aria-hidden="true" />
              )}
            </div>
            {/* Segmented antique brass notch dividers */}
            <div className="dragon-furnace-notches" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
