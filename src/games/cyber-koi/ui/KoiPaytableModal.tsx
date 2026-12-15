import type { Locale } from '../../../core/contracts';
import { useModalDialog } from '../../../hub/useModalDialog';
import { KOI_PAYTABLE_INFO } from '../math';
import { KOI_SYMBOL_IMAGE_MAP } from '../pixi';
import { CloseIcon } from '../../aetherland/vfx';

export interface KoiPaytableModalProps {
  open: boolean;
  locale: Locale;
  onClose: () => void;
}

const TILE_GLYPHS: Record<string, string> = {
  BAMBOO: '條',
  CIRCLE: '筒',
  CHAR: '萬',
  WIND: '東',
};

export function KoiPaytableModal({ open, locale, onClose }: KoiPaytableModalProps) {
  const dialogRef = useModalDialog(open, onClose);
  const isTh = locale === 'th';

  return (
    <dialog ref={dialogRef} className="koi-modal" aria-label={isTh ? 'ตารางจ่ายรางวัล' : 'Paytable'}>
      <div className="koi-modal-shell">
        <header className="koi-modal-head">
          <div>
            <span className="koi-modal-code tnum">PLS-005 · 5×4 · 1,024 WAYS · 96.8% RTP</span>
            <h2 className="koi-modal-title">
              {isTh ? 'CYBER KOI FORTUNE — ตารางจ่าย & กติกา' : 'CYBER KOI FORTUNE — PAYTABLE & RULES'}
            </h2>
          </div>
          <button type="button" className="koi-icon-close" onClick={onClose} aria-label="Close">
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="koi-modal-body">
          <div className="koi-rules-banner">
            <p>
              {isTh
                ? 'สัญลักษณ์กรอบทองบนรีล 2, 3 และ 4 เมื่อชนะรางวัลจะไม่หายไป แต่จะแปลงร่างเป็น CYBER LOTUS WILD ทันทีในรอบคอมโบถัดไป! ในรอบฟรีสปิน รีลกลาง (รีล 3) จะเป็นกรอบทอง 100% ทุกตา พร้อมตัวคูณ x2 → x4 → x6 → x10'
                : 'Gold-Plated tiles on Reels 2, 3, and 4 NEVER vanish when winning — they morph IN PLACE into CYBER LOTUS WILDS for the next cascade! During Neon Pond Free Spins, Reel 3 is 100% Gold-Plated with x2 → x4 → x6 → x10 cascade multipliers.'}
            </p>
          </div>

          <div className="koi-paytable-grid">
            {KOI_PAYTABLE_INFO.map((entry) => {
              const imgUrl = KOI_SYMBOL_IMAGE_MAP[entry.id];
              return (
                <div key={entry.id} className="koi-pay-row">
                  <div className="koi-pay-thumb" style={{ borderColor: entry.accentColor }}>
                    {imgUrl ? (
                      <img src={imgUrl} alt={entry.nameEn} />
                    ) : (
                      <span className="koi-pay-glyph" style={{ color: entry.accentColor }}>
                        {TILE_GLYPHS[entry.id] ?? entry.id}
                      </span>
                    )}
                  </div>
                  <div className="koi-pay-meta">
                    <strong className="koi-pay-name">{isTh ? entry.nameTh : entry.nameEn}</strong>
                    {entry.tier === 'special' ? (
                      <p className="koi-pay-desc">{isTh ? entry.descriptionTh : entry.descriptionEn}</p>
                    ) : (
                      <div className="koi-pay-tiers tnum">
                        <span>3× : {entry.payouts[3]}</span>
                        <span>4× : {entry.payouts[4]}</span>
                        <span>5× : {entry.payouts[5]}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </dialog>
  );
}
