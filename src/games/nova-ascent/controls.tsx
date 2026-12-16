import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  GRAND_WHEEL_WEDGES,
  ROCKET_PAYTABLE_INFO,
  getBuyPassCost,
  type GrandWheelSpinResult,
  type RocketBuyPassTier,
  type RocketDirectorTrigger,
  type RocketId,
  type RocketVisualState,
} from '../triple-rocket/math';
import { wheelAngle, bonusBeat } from '../triple-rocket/presentation';
import { reduceMotion, now, wheelState, fmt, type Director } from './director';
import type { NovaSound } from './sound';
import type { NovaSession } from './session';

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
    <button
      className={accent ? 'na-plaque na-bright' : 'na-plaque'}
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
    >
      <i className="na-bezel" aria-hidden />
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
      className="na-modal"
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
  ['POP_SINGLE_PURPLE', 'Launch Prism'],
  ['TRIPLE_POP', 'Triple Launch'],
  ['GRAND_WHEEL', 'Eclipse Wheel'],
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
    <div className="na-buy">
      <p>
        {th
          ? 'ซื้อตั๋วเพื่อเข้า Hold & Win ทันที ระดับพลังที่สะสมไว้จะคงเดิม'
          : 'Enter Hold & Win now. Your saved ship stages stay the same.'}
      </p>
      {(['SINGLE_ROCKET', 'TRIPLE_POP'] as const).map((tier, i) => (
        <section key={tier}>
          <b>{i ? 'TRIPLE LAUNCH · 200×' : th ? 'สุ่มหนึ่งพลัง · 80×' : 'ONE RANDOM POWER · 80×'}</b>
          <Plaque accent onClick={() => buy(tier)}>
            {th ? 'ซื้อ' : 'BUY'} {getBuyPassCost(bet, tier).toLocaleString()}
          </Plaque>
        </section>
      ))}
    </div>
  );
}

export function Rules({ th, growth }: { th: boolean; growth: Record<RocketId, RocketVisualState> }) {
  return (
    <div className="na-rules">
      <h3>NOVA ASCENT · 5×3</h3>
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
                <SymbolName id={id} th={th} />
              </td>
              <td>{payouts[3]}</td>
              <td>{payouts[4]}</td>
              <td>{payouts[5]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h3>TRIPLE LAUNCH</h3>
      <p>{th ? 'ผลึกที่บันทึกไว้สำหรับเดิมพันนี้' : 'Crystals saved at this bet'}</p>
      <div className="na-key">
        <b>PRISM · {growth.purple.streak}</b>
        <b>VORTEX · {growth.red.streak}</b>
        <b>ECHO · {growth.green.streak}</b>
      </div>
      <p>
        {th
          ? 'ไอพ่นแรงขึ้นตามผลึกสีเดียวกันที่สะสมไว้ ผลึกทุกชิ้นมีโอกาสปล่อยยานได้ทั้ง 3 ระดับ แม้ไอพ่นเต็มกำลังก็ไม่รับประกันโบนัสในรอบถัดไป'
          : 'Matching crystals intensify each ship’s flame. A crystal can launch the ship at any of three forms. Even full power does not guarantee a bonus on the next spin.'}
      </p>
      <p>
        {th
          ? 'แยกผลึกตามสีและเดิมพัน โอกาสเริ่ม 0.534% และเพิ่มหลังพลาด 99 ชิ้นสีเดียวกัน เปิดแน่นอนที่ชิ้นที่ 137 หากยังไม่เปิด รีเซ็ตเฉพาะสีที่เปิด ยอดเครดิตและการเสียไม่ส่งผลต่อการสุ่ม'
          : 'Per color and stake, odds start at 0.534%, rise after 99 misses and reach 100% on crystal 137. Only triggered colors reset. Balance and losses never affect odds.'}
      </p>
      <p>
        {th
          ? 'เมื่อสีหนึ่งเปิด สีอื่นที่ลงพร้อมกันและยังไม่เปิดมีโอกาสเพิ่มอีก 24% ต่อสี รวมพลังได้ทั้งสามสี กงล้อ 3 ตัวขึ้นไปเปิดพลังสีแดงด้วย'
          : 'When a color activates, other landed colors still inactive get one extra 24% chance each. All three can combine. Three or more wheels also activate red.'}
      </p>
      <p>
        {th
          ? 'ม่วงเพิ่มมูลค่า ×2 หรือ ×3 · แดงดูดเหรียญและเปิดกงล้อ · เขียวคืน 4 รีสปิน'
          : 'Purple boosts ×2 or ×3 · Red unlocks Collector and Eclipse Wheel · Green restores four respins.'}
      </p>
      <h3>HOLD & WIN</h3>
      <p>
        {th
          ? 'กด SPIN เองทุกครั้ง หรือเลือก AUTO เหรียญที่ลงจะล็อกและคืนสิทธิ์ 3 ครั้ง (เขียว 4) เต็ม 15 ช่องได้ GRAND 5,000× เพิ่ม กงล้อต้องกดเองทุกครั้ง ช่อง ×2 เพิ่มเหรียญเงินและบูสต์ รวม Collector เฉพาะเมื่อครบสามสี จำกัด 500× ต่อเหรียญ'
          : 'Tap SPIN for each respin or opt into AUTO. Each new lock restores 3 respins (4 with green). Fill 15 cells for an extra 5,000× GRAND. Tap each wheel manually. ×2 doubles cash and boost coins, plus collectors in Triple Launch, capped at 500× per coin.'}
      </p>
      <p>
        {th
          ? 'เครดิตทดลอง · RTP เชิงทฤษฎีประมาณ 96% · ความผันผวนสูง'
          : 'Demo credits · Theoretical RTP ~96% · High volatility'}
      </p>
    </div>
  );
}

const captions: Record<string, [string, string]> = {
  DRUM: ['Crown', 'มงกุฎ'],
  FAN: ['Hourglass', 'นาฬิกาทราย'],
  FROG: ['Compass', 'เข็มทิศ'],
  ENVELOPE: ['Ruby', 'ทับทิม'],
};
function SymbolName({ id, th }: { id: string; th: boolean }) {
  return <b>{captions[id]?.[th ? 1 : 0] ?? id}</b>;
}

export function Wheel({
  session,
  th,
  dir,
  sound,
  count,
  collect,
  onError,
}: {
  session: NovaSession;
  th: boolean;
  dir: Director;
  sound: NovaSound;
  count: number;
  collect: (total: number, state: GrandWheelSpinResult['state']) => void;
  onError: () => void;
}) {
  const [won, setWon] = useState<GrandWheelSpinResult>();
  const [turning, setTurning] = useState(false);
  const total = useRef(0),
    frame = useRef(0),
    skip = useRef(false),
    busy = useRef(false),
    collected = useRef(false);
  useEffect(() => {
    const display = wheelState();
    dir.wheel = display;
    sound.voice('wheel');
    return () => {
      cancelAnimationFrame(frame.current);
      if (dir.wheel === display) dir.wheel = undefined;
    };
  }, [dir, sound]);
  async function spin() {
    const dial = dir.wheel;
    if (!dial || busy.current) return;
    busy.current = true;
    setTurning(true);
    sound.start();
    sound.wheelLaunch();
    const settled = await session.wheel();
    if (dir.wheel !== dial) return;
    total.current = settled.total;
    const { result } = settled;
    const start = now(),
      duration = 8 * bonusBeat,
      still = reduceMotion();
    const n = GRAND_WHEEL_WEDGES.length;
    let last = 0;
    const tick = () => {
      if (dir.wheel !== dial) return;
      const t = now();
      const elapsed = skip.current || still ? duration : Math.min(duration, Math.max(0, t - start));
      dial.angle = wheelAngle(elapsed, result.wedgeIndex, n);
      if (elapsed >= duration) {
        dial.won = result.wedgeIndex;
        dir.pulse = t;
        sound.wheelResult(result.wedge.tier, result.addedMult);
        if (result.wedge.tier === 'GRAND') dir.storm = t;
        setWon(result);
        return;
      }
      const part = Math.floor((dial.angle * n) / 360 + 0.5);
      if (part !== last) {
        last = part;
        dial.tick = t;
        sound.tick(elapsed / duration);
      }
      frame.current = requestAnimationFrame(tick);
    };
    tick();
  }
  const label = won
    ? th
      ? 'รับรางวัล'
      : 'COLLECT'
    : turning
      ? th
        ? 'ดูผล'
        : 'REVEAL'
      : th
        ? 'หมุนวงล้อ'
        : 'SPIN WHEEL';
  function action() {
    if (won) {
      if (!collected.current) {
        collected.current = true;
        collect(total.current, won.state);
      }
    } else if (turning) skip.current = true;
    else void spin().catch(onError);
  }
  return (
    <section className="na-wheel" role="dialog" aria-label="Eclipse Wheel">
      <header>
        <small>
          {session.demo ? 'DEMO · ' : ''}
          {th ? 'เหลือ ' + count + ' ครั้ง' : count + (count === 1 ? ' SPIN LEFT' : ' SPINS LEFT')}
        </small>
        <h2>ECLIPSE WHEEL</h2>
      </header>
      <button type="button" aria-label={label} className="na-wheel-hit" onClick={action} tabIndex={-1} />
      <footer>
        <strong role="status">
          {won
            ? (won.wedge.kind === 'upgrade_all' ? '×2 BOOST' : won.wedge.labelEn) +
              ' · +' +
              fmt(won.addedMult * won.state.bet)
            : ''}
        </strong>
        <Plaque accent onClick={action}>
          {label}
        </Plaque>
      </footer>
    </section>
  );
}
