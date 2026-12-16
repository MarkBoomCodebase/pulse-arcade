import { useEffect, useState } from 'react';
import { art } from './stage';
import { reduceMotion } from './show';
import type { FestivalSound } from './sound';

const awards = {
  big: 'BIG WIN',
  mega: 'MEGA WIN',
  euphoria: 'EUPHORIA WIN',
  grand: 'GRAND JACKPOT',
  total: 'TOTAL WIN',
};
export type Award = keyof typeof awards;

export function Marquee({ name, label }: { name: Award | 'triple'; label: string }) {
  return (
    <strong className="sb-marquee">
      <img src={art(name)} alt={label} />
      <i aria-hidden="true" style={{ maskImage: 'url(' + art(name) + ')' }} />
    </strong>
  );
}

const money = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

// A single atlas keeps the glyphs on a common baseline as the amount changes.
export function GoldAmount({ text }: { text: string }) {
  const digits = Array.from(text);
  return (
    <b className="sb-gold" aria-label={text}>
      {digits.map((char, i) => {
        const cell = '0123456789,.'.indexOf(char);
        return (
          <i
            key={i}
            aria-hidden="true"
            className={cell >= 10 ? 'punctuation' : undefined}
            style={{
              backgroundPosition: ((cell % 4) * 100) / 3 + '% ' + Math.floor(cell / 4) * 50 + '%',
            }}
          />
        );
      })}
    </b>
  );
}

export function WinShow({
  award,
  win,
  th,
  demo,
  dismiss,
  sound,
}: {
  award: Award;
  win: number;
  th: boolean;
  demo: boolean;
  dismiss: () => void;
  sound: FestivalSound;
}) {
  const grand = award === 'grand',
    duration = grand ? 2080 : award === 'big' ? 880 : 1480;
  const [progress, setProgress] = useState(() => (reduceMotion() ? 1 : 0));
  const label = th && award === 'total' ? 'รางวัลรวม' : awards[award];
  const hint = (demo ? 'DEMO · ' : '') + (th ? 'แตะเพื่อเล่นต่อ' : 'TAP TO CONTINUE');
  const total = money.format(win);
  useEffect(() => {
    let frame = 0;
    if (!reduceMotion()) {
      const start = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, Math.max(0, (t - start) / duration));
        setProgress(p);
        if (p < 1) frame = requestAnimationFrame(tick);
        else sound.finishCount();
      };
      frame = requestAnimationFrame(tick);
    } else setProgress(1);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [sound, duration]);
  const done = progress === 1;
  const amount = done ? total : money.format(Math.floor(win * (1 - (1 - progress) ** 2)));
  return (
    <button
      className={'sb-win sb-win-' + award}
      aria-label={label + ' ' + total + ' · ' + hint}
      onClick={dismiss}
    >
      <Marquee name={award} label={label} />
      <div className={'sb-count' + (done ? ' is-settled' : '')}>
        <div style={{ fontSize: 'min(18cqw,' + 129 / total.length + 'cqw)' }}>
          <GoldAmount text={amount} />
        </div>
      </div>
      <span>
        {th && award === 'total' ? label + ' · ' : ''}
        {hint}
      </span>
    </button>
  );
}
