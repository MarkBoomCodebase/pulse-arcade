import { JACKPOT_MULTS } from '../triple-rocket/math';
import { useEffect, useRef, useState } from 'react';
import { countAmount, prizeCues, type Award } from '../triple-rocket/presentation';
import { fmt, reduceMotion } from './director';
import type { NovaSound } from './sound';

const labels: Record<Award, string> = {
  big: 'BIG WIN',
  mega: 'MEGA WIN',
  euphoria: 'STELLAR WIN',
  grand: 'GRAND',
  total: 'TOTAL WIN',
};
export function WinShow({
  award,
  bet,
  win,
  demo,
  sound,
  dismiss,
  th,
  count,
}: {
  award: Award;
  bet: number;
  win: number;
  demo: boolean;
  sound: NovaSound;
  dismiss: () => void;
  th: boolean;
  count?: number;
}) {
  const amount = useRef<HTMLSpanElement>(null);
  const skip = useRef(false);
  const [done, setDone] = useState(false);
  const grand = award === 'grand';
  const total = fmt(win);
  const headline = grand ? JACKPOT_MULTS.GRAND * bet : win;
  const hint = done ? (th ? 'แตะเพื่อเล่นต่อ' : 'TAP TO CONTINUE') : th ? 'แตะเพื่อดูยอดรวม' : 'TAP TO REVEAL';
  useEffect(() => {
    const { duration, major, quiet } = prizeCues(award, win, bet);
    const start = performance.now(),
      still = reduceMotion();
    let frame = 0;
    function tick(t: number) {
      const p = skip.current || still ? 1 : Math.min(1, Math.max(0, (t - start) / duration));
      if (amount.current) amount.current.textContent = fmt(countAmount(headline, p));
      if (p < 1) {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (!quiet) sound.finishCount(major);
      setDone(true);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [award, bet, win, sound, headline]);
  return (
    <button
      aria-label={labels[award] + ' ' + total + ' · ' + hint}
      className={'na-win' + (done ? ' is-settled' : '') + (grand ? ' na-grand' : '')}
      onClick={() => {
        if (done) dismiss();
        else skip.current = true;
      }}
    >
      <span className="na-win-body">
        {demo && <small>DEMO</small>}
        <strong className="na-win-name">{labels[award]}</strong>
        {grand && <b>JACKPOT</b>}
        <span
          ref={amount}
          className="na-number"
          style={{ fontSize: Math.min(19.5, 150 / total.length) + 'cqw' }}
        >
          0
        </span>
      </span>
      {grand && <span className="na-grand-box" />}
      <span className="na-win-footer">
        {count !== undefined && (
          <strong>
            {count} / 15
            {grand && (
              <span>
                {th ? 'รวมทั้งรอบ' : 'TOTAL WIN'} · {total}
              </span>
            )}
          </strong>
        )}
        <small>{hint}</small>
      </span>
    </button>
  );
}
