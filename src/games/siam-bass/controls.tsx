import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  GRAND_WHEEL_WEDGES,
  ROCKET_PAYTABLE_INFO,
  getBuyPassCost,
  type GrandWheelSpinResult,
  type RocketBuyPassTier,
  type RocketDirectorTrigger,
} from '../triple-rocket/math';
import { wheelAngle, bonusBeat } from './timing';
import { reduceMotion } from './show';
import { art, records } from './stage';
import { GoldAmount } from './WinShow';
import type { FestivalSound } from './sound';
import type { SiamSession } from './session';

export type Panel = 'rules' | 'buy' | 'auto' | 'director' | 'funds';
export function Plaque({
  children,
  onClick,
  disabled,
  accent,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  accent?: boolean;
  label?: string;
}) {
  return (
    <button className="sb-plaque" disabled={disabled} onClick={onClick} aria-label={label}>
      <img alt="" src={art(accent ? 'buy' : 'plaque')} />
      <span>{children}</span>
    </button>
  );
}

export function Dialog({
  title,
  close,
  children,
}: {
  title: string;
  close?: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="sb-modal"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        close?.();
      }}
    >
      <header>
        <h2>{title}</h2>
        {close && (
          <button onClick={close} aria-label="Close">
            ×
          </button>
        )}
      </header>
      {children}
    </dialog>
  );
}

export const cues: [RocketDirectorTrigger, string][] = [
  ['STAGE_3_ALL', 'Full power'],
  ['POP_SINGLE_PURPLE', 'Naga King'],
  ['TRIPLE_POP', 'Triple Drop'],
  ['GRAND_WHEEL', 'Bass Wheel'],
  ['GRAND_15_OF_15', 'Grand · 15/15'],
];

export function BuyPass({
  bet,
  th,
  buy,
}: {
  bet: number;
  th: boolean;
  buy: (tier: RocketBuyPassTier) => void;
}) {
  return (
    <div className="sb-buy">
      <p>
        {th
          ? 'ซื้อตั๋วเพื่อเข้า Hold & Win ทันที ระดับพลังที่สะสมไว้จะคงเดิม'
          : 'Enter Hold & Win now. Your saved performer levels stay the same.'}
      </p>
      {(['SINGLE_ROCKET', 'TRIPLE_POP'] as const).map((tier, i) => (
        <section key={tier}>
          <b>{i ? 'TRIPLE DROP · 200×' : th ? 'สุ่มหนึ่งพลัง · 80×' : 'ONE RANDOM POWER · 80×'}</b>
          <Plaque accent onClick={() => buy(tier)}>
            {th ? 'ซื้อ' : 'BUY'} {getBuyPassCost(bet, tier).toLocaleString()}
          </Plaque>
        </section>
      ))}
    </div>
  );
}

export function Rules({ th }: { th: boolean }) {
  return (
    <div className="sb-rules">
      <h3>SIAM BASS · 5×3</h3>
      <p>
        {th
          ? '25 เส้นจ่ายจากซ้าย คูณตามเดิมพันต่อเส้น (เดิมพันรวม ÷ 25) WILD แทนตัวจ่ายปกติ'
          : '25 lines pay from the left. Multiply each payout by the line bet (total bet ÷ 25). WILD substitutes for paying symbols.'}
      </p>
      <table>
        <thead>
          <tr>
            <th>{th ? 'สัญลักษณ์' : 'Symbol'}</th>
            <th>3</th>
            <th>4</th>
            <th>5</th>
          </tr>
        </thead>
        <tbody>
          {ROCKET_PAYTABLE_INFO.filter((e) => e.payouts[3] > 0).map(({ id, payouts }) => (
            <tr key={id}>
              <td>
                <img
                  src={records[id]}
                  alt={
                    (
                      {
                        DRUM: 'Drum',
                        FROG: 'Elephant',
                        FAN: 'Headphones',
                        ENVELOPE: 'Speaker',
                      } as Record<string, string>
                    )[id] ?? id
                  }
                />
              </td>
              <td>{payouts[3]}</td>
              <td>{payouts[4]}</td>
              <td>{payouts[5]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>TRIPLE DROP</h3>
      <p>
        {th
          ? 'แผ่นเสียงแต่ละสีสุ่มเปิดพลังของศิลปินได้ทุกร่าง แยกระดับตามเดิมพัน ร่างสามไม่ได้การันตีรอบถัดไป โอกาสเริ่ม 0.534% และเพิ่มหลังพลาด 99 แผ่นสีเดียวกัน เปิดแน่นอนที่แผ่นที่ 137 หากยังไม่เปิด รีเซ็ตเฉพาะสีที่เปิด ยอดเครดิตและการเสียไม่ส่งผลต่อการสุ่ม'
          : 'Each record can trigger its performer at any of three forms. Form 3 does not guarantee the next spin. Per color and stake, odds start at 0.534%, rise after 99 misses and reach 100% on record 137. Only triggered colors reset. Balance and losses never affect odds.'}
      </p>
      <p>
        {th
          ? 'เมื่อสีหนึ่งเปิด สีอื่นที่ลงพร้อมกันและยังไม่เปิดมีโอกาสเพิ่มอีก 24% ต่อสี รวมพลังได้ทั้งสามสี กงล้อ 3 ตัวขึ้นไปเปิดพลังสีแดงด้วย'
          : 'When a color activates, other landed colors still inactive get one extra 24% chance each. All three can combine. Three or more wheels also activate red.'}
      </p>
      <p>
        {th
          ? 'ม่วงเพิ่มมูลค่า ×2 หรือ ×3 · แดงดูดเหรียญและเปิดกงล้อ · เขียวคืน 4 รีสปิน'
          : 'Purple boosts ×2 or ×3 · Red unlocks Collector and Bass Wheel · Green restores four respins.'}
      </p>
      <h3>HOLD & WIN</h3>
      <p>
        {th
          ? 'กด SPIN เองทุกครั้ง หรือเลือก AUTO เหรียญที่ลงจะล็อกและคืนสิทธิ์ 3 ครั้ง (เขียว 4) เต็ม 15 ช่องได้ GRAND 5,000× เพิ่ม กงล้อต้องกดเองทุกครั้ง ช่อง ×2 เพิ่มเหรียญเงินและบูสต์ รวม Collector เฉพาะเมื่อครบสามสี จำกัด 500× ต่อเหรียญ'
          : 'Tap SPIN for each respin or opt into AUTO. Each new lock restores 3 respins (4 with green). Fill 15 cells for an extra 5,000× GRAND. Tap each wheel manually. ×2 doubles cash and boost coins, plus collectors in Triple Drop, capped at 500× per coin.'}
      </p>
      <p>
        {th
          ? 'เครดิตทดลอง · RTP เชิงทฤษฎีประมาณ 96% · ความผันผวนสูง'
          : 'Demo credits · Theoretical RTP ~96% · High volatility'}
      </p>
    </div>
  );
}

export function Wheel({
  session,
  th,
  sound,
  count,
  collect,
  onError,
}: {
  onError: () => void;
  session: SiamSession;
  th: boolean;
  sound: FestivalSound;
  count: number;
  collect: (total: number, state: GrandWheelSpinResult['state']) => void;
}) {
  const [won, setWon] = useState<GrandWheelSpinResult>();
  const [turning, setTurning] = useState(false);
  const wheel = useRef<HTMLDivElement>(null);
  const pointer = useRef<HTMLDivElement>(null);
  const total = useRef(0);
  const busy = useRef(false);
  const frame = useRef(0);
  const skip = useRef(false);
  const collected = useRef(false);
  const feedback = useRef<Animation | null>(null);
  useEffect(() => {
    sound.voice('wheel');
    return () => {
      cancelAnimationFrame(frame.current);
      feedback.current?.cancel();
    };
  }, [sound]);
  async function spin() {
    if (busy.current) return;
    busy.current = true;
    setTurning(true);
    sound.start();
    sound.wheelLaunch();
    const settled = await session.wheel();
    const { result } = settled;
    total.current = settled.total;
    const start = performance.now(),
      still = reduceMotion();
    const segment = 360 / GRAND_WHEEL_WEDGES.length;
    let last = 0;
    const tick = (now: number) => {
      if (!wheel.current || !pointer.current) return;
      const duration = 8 * bonusBeat;
      const elapsed =
        still || skip.current ? duration : Math.min(duration, Math.max(0, (now - start) / 1000));
      const angle = wheelAngle(elapsed, result.wedgeIndex, GRAND_WHEEL_WEDGES.length);
      wheel.current.style.transform = 'rotate(' + angle + 'deg)';
      const step = Math.floor(angle / segment + 0.5);
      if (elapsed >= duration) {
        feedback.current?.cancel();
        setWon(result);
        sound.wheelResult(result.wedge.tier, result.addedMult);
        return;
      }
      if (step !== last) {
        last = step;
        const progress = elapsed / duration;
        sound.tick(progress);
        feedback.current?.cancel();
        feedback.current = pointer.current.animate(
          [
            { transform: 'rotate(-21deg)' },
            { transform: 'rotate(5deg)' },
            { transform: 'rotate(-2deg)' },
            { transform: 'rotate(0deg)' },
          ],
          { duration: 72 + progress * 104, easing: 'ease-out' },
        );
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }
  return (
    <Dialog title={(session.demo ? 'DEMO · ' : '') + 'BASS WHEEL · ' + count}>
      <div className={'sb-wheel' + (won ? ' is-won' : turning ? ' is-turning' : '')}>
        <div className="sb-pointer" ref={pointer}>
          <img alt="" src={art('needle')} />
        </div>
        <div className="sb-disc" ref={wheel}>
          {won && (
            <i
              className="sb-wedge-light"
              style={{ transform: 'rotate(' + won.wedgeIndex * 36 + 'deg)' }}
            />
          )}
          {GRAND_WHEEL_WEDGES.map((w, i) => (
            <span
              key={w.id}
              className={won?.wedgeIndex === i ? 'is-prize' : undefined}
              style={{ transform: 'rotate(' + i * 36 + 'deg)' }}
            >
              <b>{w.kind === 'upgrade_all' ? '×2' : (w.tier ?? w.mult + '×')}</b>
              {w.tier ? w.mult + '×' : w.kind === 'upgrade_all' ? 'BOOST' : 'BET'}
            </span>
          ))}
        </div>
        <img className="sb-rim" src={art('rim')} alt="" />
        <img src={art('spin')} alt="" />
        <strong>
          {won
            ? (won.wedge.tier ?? (won.wedge.kind === 'upgrade_all' ? '×2' : won.wedge.mult + '×'))
            : 'BASS'}
        </strong>
      </div>
      {won ? (
        <>
          <h3 className="sb-wheel-prize" role="status">
            {won.wedge.kind === 'upgrade_all' ? '×2 BOOST' : th ? won.wedge.labelTh : won.wedge.labelEn} ·{' '}
            <GoldAmount
              text={Number((won.addedMult * won.state.bet).toFixed(2)).toLocaleString('en-US')}
            />
          </h3>
          <Plaque
            accent
            onClick={() => {
              if (!collected.current) {
                collected.current = true;
                collect(total.current, won.state);
              }
            }}
          >
            {th ? 'รับรางวัล' : 'COLLECT'}
          </Plaque>
        </>
      ) : (
        <>
          <div className="sb-wheel-caption">
            {th
              ? 'หมุนทีละรอบ · เหลือ ' + count + ' รอบ'
              : count === 1
                ? 'ONE SPIN LEFT'
                : count + ' SPINS LEFT'}
          </div>
          <Plaque
            accent
            onClick={() => {
              if (turning) skip.current = true;
              else void spin().catch(onError);
            }}
          >
            {turning ? (th ? 'ดูผล' : 'REVEAL') : th ? 'หมุนกงล้อ' : 'SPIN WHEEL'}
          </Plaque>
        </>
      )}
    </Dialog>
  );
}
