import { useEffect, useState, useRef } from 'react';
import { art } from './stage';
import { reduceMotion } from './show';
import type { FestivalSound } from './sound';
import { countAmount, prizeCues, type Award } from './timing';

const awards = {
  big: 'BIG WIN',
  mega: 'MEGA WIN',
  euphoria: 'EUPHORIA WIN',
  grand: 'GRAND JACKPOT',
  total: 'TOTAL WIN',
};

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
  bet,
  th,
  demo,
  dismiss,
  sound,
  finale,
}: {
  award: Award;
  win: number;
  bet: number;
  th: boolean;
  demo: boolean;
  dismiss: () => void;
  sound: FestivalSound;
  finale: () => void;
}) {
  const { major, quiet, duration } = prizeCues(award, win, bet);
  const [progress, setProgress] = useState(() => (reduceMotion() || win === 0 ? 1 : 0));
  const finished = useRef(progress === 1);
  const done = progress === 1;
  const skip = useRef(false);
  const label = th && award === 'total' ? 'รางวัลรวม' : awards[award];
  const hint =
    (demo ? 'DEMO · ' : '') +
    (done ? (th ? 'แตะเพื่อเล่นต่อ' : 'TAP TO CONTINUE') : th ? 'แตะเพื่อดูยอดรวม' : 'TAP TO REVEAL');
  const total = money.format(win);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    button.current?.focus({ preventScroll: true });
    if (finished.current) return;
    const start = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      const p = skip.current ? 1 : Math.min(1, Math.max(0, (t - start) / duration));
      setProgress(p);
      if (p < 1) frame = requestAnimationFrame(tick);
      else if (!finished.current) {
        finished.current = true;
        if (!quiet) sound.finishCount(major);
        if (major) finale();
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [sound, duration, major, quiet, finale]);
  const amount = money.format(countAmount(win, progress));
  return (
    <button
      ref={button}
      className={'sb-win sb-win-' + award + (done ? ' sb-finale' : '')}
      aria-label={label + ' ' + total + ' · ' + hint}
      onClick={() => {
        if (done) dismiss();
        else skip.current = true;
      }}
    >
      {major && (
        <div className="sb-trophy" aria-hidden="true">
          <img src={art('crest')} alt="" />
        </div>
      )}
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
