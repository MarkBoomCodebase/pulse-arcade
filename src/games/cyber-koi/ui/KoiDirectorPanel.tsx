import type { Locale } from '../../../core/contracts';
import type { KoiSalesTriggerType } from '../types';
import { CloseIcon, SparklesIcon } from '../../aetherland/vfx';

export interface KoiDirectorPanelProps {
  open: boolean;
  locale: Locale;
  queuedTrigger: KoiSalesTriggerType | null;
  onClose: () => void;
  onQueueTrigger: (trigger: KoiSalesTriggerType) => void;
  onClearTrigger: () => void;
  onTriggerShow: () => void;
}

export function KoiDirectorPanel({
  open,
  locale,
  queuedTrigger,
  onClose,
  onQueueTrigger,
  onClearTrigger,
  onTriggerShow,
}: KoiDirectorPanelProps) {
  if (!open) return null;
  const isTh = locale === 'th';

  const items: Array<{ id: KoiSalesTriggerType; labelEn: string; labelTh: string; descEn: string; descTh: string }> = [
    {
      id: 'GOLD_CHAIN',
      labelEn: 'GOLD → WILD CHAIN',
      labelTh: 'คอมโบกรอบทองแปลงเป็น WILD',
      descEn: 'Guaranteed multi-gold morph into Wilds & x3/x5 cascade',
      descTh: 'การันตีไพ่กรอบทองแตกแปลงเป็น Wild ต่อเนื่อง x3–x5',
    },
    {
      id: 'MEGA_WAYS',
      labelEn: 'MEGA 1,024 WAYS',
      labelTh: 'แตกหนัก 1,024 วิธีชนะ',
      descEn: 'Stacked Golden Koi + Sycee Ingots + Wild explosion',
      descTh: 'ปลาคาร์ฟทอง + ตำลึงทอง + ไวลด์ซ้อนแตกหลายสิบไลน์',
    },
    {
      id: 'FREE_SPINS',
      labelEn: 'NEON POND FREE SPINS',
      labelTh: 'เข้าฟรีสปิน (รีล 3 กรอบทอง 100%)',
      descEn: 'Lands 3 Twin Lantern Scatters -> 10 FS (x2–x10 mult)',
      descTh: 'ลงโคมไฟ 3 ดวงเข้า 10 ฟรีสปิน ตัวคูณ x2–x10 รีลกลางทองล้วน',
    },
    {
      id: 'FORTUNE_JACKPOT',
      labelEn: 'EMPEROR FORTUNE (40×+)',
      labelTh: 'แจ็คพอตจักรพรรดิ (40×+)',
      descEn: 'Full 5-reel Cyber Koi avalanche with GLSL ripple & coins',
      descTh: 'ปลาคาร์ฟทอง 5 รีลเต็มบอร์ดพร้อมคลื่นช็อกเวฟและฝนเหรียญ',
    },
  ];

  return (
    <aside className="koi-director-panel" aria-label="Sales Director Demo Triggers">
      <div className="koi-director-head">
        <div>
          <span className="koi-director-eyebrow tnum">SHIFT+D · SALES DEMO</span>
          <h3 className="koi-director-title">
            {isTh ? 'DIRECTOR · คิวโชว์ลูกค้า' : 'DIRECTOR · DEMO TRIGGERS'}
          </h3>
        </div>
        <button type="button" className="koi-icon-close" onClick={onClose} aria-label="Close director">
          <CloseIcon size={16} />
        </button>
      </div>

      <div className="koi-director-grid">
        {items.map((item) => {
          const active = queuedTrigger === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`koi-director-btn${active ? ' is-armed' : ''}`}
              onClick={() => (active ? onClearTrigger() : onQueueTrigger(item.id))}
            >
              <span className="koi-director-btn-name">
                {isTh ? item.labelTh : item.labelEn}
              </span>
              <span className="koi-director-btn-desc">
                {isTh ? item.descTh : item.descEn}
              </span>
            </button>
          );
        })}
      </div>

      <div className="koi-director-footer">
        <button type="button" className="koi-director-show-btn" onClick={onTriggerShow}>
          <SparklesIcon size={14} />
          <span>{isTh ? 'จุดพลุโคมไฟ & คลื่นปลาคาร์ฟทันที' : 'FIRE KOI RIPPLE & LANTERN SHOW'}</span>
        </button>
      </div>
    </aside>
  );
}
