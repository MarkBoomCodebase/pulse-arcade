import { useCallback, useEffect, useRef, useState } from 'react';
import type { Locale } from '../../../core/contracts';
import { formatCredits } from '../../../core/i18n';
import { beanstalkAudio } from '../audio';
import { GRAND_WHEEL_WEDGES, type GrandWheelSpinResult } from '../math';
import { StorybookWheelIcon } from './BeanstalkIcons';

export interface GrandSkyWheelProps {
  open: boolean;
  bet: number;
  pendingCount: number;
  locale: Locale;
  /** Called synchronously when the player manually taps SPIN THE WHEEL. */
  onRequestSpin: () => GrandWheelSpinResult | null;
  /** Called once the wheel finishes decelerating & the player collects/closes the award. */
  onAwardComplete: (result: GrandWheelSpinResult) => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const WEDGE_COUNT = GRAND_WHEEL_WEDGES.length;
const SLICE_RAD = (Math.PI * 2) / WEDGE_COUNT;

export function GrandSkyWheel({
  open,
  bet,
  pendingCount,
  locale,
  onRequestSpin,
  onAwardComplete,
}: GrandSkyWheelProps) {
  const isTh = locale === 'th';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'spinning' | 'won'>('ready');
  const [winResult, setWinResult] = useState<GrandWheelSpinResult | null>(null);

  const angleRef = useRef(0);
  const clapperAngleRef = useRef(0);
  const clapperVelRef = useRef(0);
  const lastWedgeIdxRef = useRef(0);
  const spinAnimRef = useRef<{
    active: boolean;
    startAngle: number;
    targetAngle: number;
    startTime: number;
    durationMs: number;
    result: GrandWheelSpinResult;
  } | null>(null);
  const sparklePhaseRef = useRef(0);

  // Reset cleanly whenever the wheel modal opens for a fresh spin
  useEffect(() => {
    if (!open) return;
    setPhase('ready');
    setWinResult(null);
    spinAnimRef.current = null;
    clapperAngleRef.current = 0;
    clapperVelRef.current = 0;
  }, [open, pendingCount]);

  // 60fps Canvas2D storybook wheel renderer
  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let prevNow = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;
      sparklePhaseRef.current += dt;

      // Advance active spin deceleration curve
      const anim = spinAnimRef.current;
      if (anim && anim.active) {
        const elapsed = now - anim.startTime;
        const t = Math.min(1, elapsed / anim.durationMs);
        // Silky cubic-out deceleration onto the exact target wedge
        const eased = 1 - Math.pow(1 - t, 3.4);
        const prevAngle = angleRef.current;
        const nextAngle = anim.startAngle + (anim.targetAngle - anim.startAngle) * eased;
        angleRef.current = nextAngle;

        const velocityNorm = Math.min(1, Math.abs(nextAngle - prevAngle) / (dt * 14));

        // Detect wedge peg boundary crossing at top pointer (-PI/2)
        const normalized = (((-Math.PI / 2 - nextAngle) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const wedgeIdx = Math.floor(normalized / SLICE_RAD) % WEDGE_COUNT;
        if (wedgeIdx !== lastWedgeIdxRef.current) {
          lastWedgeIdxRef.current = wedgeIdx;
          clapperVelRef.current = -Math.min(18, 8 + velocityNorm * 12);
          beanstalkAudio.playWheelTick(velocityNorm);
        }

        if (t >= 1) {
          anim.active = false;
          spinAnimRef.current = null;
          setWinResult(anim.result);
          setPhase('won');
          const isBigPrize =
            anim.result.wedge.tier === 'MAJOR' ||
            anim.result.wedge.tier === 'SUPER' ||
            anim.result.wedge.tier === 'GRAND' ||
            anim.result.wedge.kind === 'upgrade_all';
          beanstalkAudio.playMajorWinFanfare(
            anim.result.wedge.tier === 'GRAND' || anim.result.wedge.tier === 'SUPER',
          );
          if (!isBigPrize) {
            beanstalkAudio.playLineWin(anim.result.wedge.mult);
          }
        }
      }

      // Spring-return wooden top clapper pointer
      const k = 180;
      const damp = 14;
      clapperVelRef.current += -clapperAngleRef.current * k * dt;
      clapperVelRef.current *= Math.exp(-damp * dt);
      clapperAngleRef.current += clapperVelRef.current * dt;

      // Render wheel at crisp devicePixelRatio
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssSize = Math.max(240, Math.round(canvas.clientWidth || 320));
      const pxSize = Math.round(cssSize * dpr);
      if (canvas.width !== pxSize || canvas.height !== pxSize) {
        canvas.width = pxSize;
        canvas.height = pxSize;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssSize, cssSize);

      const cx = cssSize * 0.5;
      const cy = cssSize * 0.52;
      const outerR = cssSize * 0.44;
      const wheelR = outerR * 0.87;

      // 1. Carved oak-gold outer carnival bezel
      const bezelGrad = ctx.createRadialGradient(cx, cy - outerR * 0.2, wheelR * 0.8, cx, cy, outerR);
      bezelGrad.addColorStop(0, '#FFF1B5');
      bezelGrad.addColorStop(0.55, '#D98218');
      bezelGrad.addColorStop(0.86, '#7C3E08');
      bezelGrad.addColorStop(1, '#431E03');
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
      ctx.fillStyle = bezelGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#FFF5C4';
      ctx.stroke();

      // 2. Rotating 10-wedge storybook carnival wheel
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angleRef.current);

      for (let i = 0; i < WEDGE_COUNT; i += 1) {
        const wedge = GRAND_WHEEL_WEDGES[i];
        const a0 = i * SLICE_RAD;
        const a1 = a0 + SLICE_RAD;
        const aMid = a0 + SLICE_RAD * 0.5;

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, wheelR, a0, a1);
        ctx.closePath();

        const wGrad = ctx.createRadialGradient(0, 0, wheelR * 0.14, 0, 0, wheelR);
        wGrad.addColorStop(0, wedge.accent);
        wGrad.addColorStop(0.32, wedge.color);
        wGrad.addColorStop(1, wedge.color);
        ctx.fillStyle = wGrad;
        ctx.fill();

        // Warm golden spoke divider
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#FEF08A';
        ctx.stroke();

        // Wedge text label aligned along spoke (clear of center hub!)
        ctx.save();
        ctx.rotate(aMid);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        const label = isTh ? wedge.labelTh : wedge.labelEn;
        const fontPx = Math.max(9.5, Math.round(wheelR * 0.088));
        const maxLabelWidth = wheelR * 0.64;
        ctx.font = `900 ${fontPx}px "Sora", "Noto Sans Thai", system-ui, sans-serif`;
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = '#1E0D03';
        ctx.strokeText(label, wheelR * 0.91, 0, maxLabelWidth);
        ctx.fillStyle = wedge.tier === 'GRAND' ? '#FFF8C4' : '#FFFFFF';
        ctx.fillText(label, wheelR * 0.91, 0, maxLabelWidth);
        ctx.restore();
      }

      // 20 rim pegs + alternating warm fairy bulbs
      const pegCount = WEDGE_COUNT * 2;
      for (let p = 0; p < pegCount; p += 1) {
        const pa = (p * Math.PI * 2) / pegCount;
        const px = Math.cos(pa) * (wheelR + (outerR - wheelR) * 0.48);
        const py = Math.sin(pa) * (wheelR + (outerR - wheelR) * 0.48);
        const lit = Math.floor(sparklePhaseRef.current * 4 + p) % 2 === 0;
        ctx.beginPath();
        ctx.arc(px, py, p % 2 === 0 ? 4.4 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = lit ? '#FFFBD4' : '#F59E0B';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#5B2804';
        ctx.stroke();
      }

      ctx.restore();

      // 2b. Stationary upright gilded oak center hub medallion (never rotates upside-down)
      const hubR = wheelR * 0.18;
      const hubGrad = ctx.createRadialGradient(
        cx - hubR * 0.2,
        cy - hubR * 0.25,
        2,
        cx,
        cy,
        hubR,
      );
      hubGrad.addColorStop(0, '#FFF8CC');
      hubGrad.addColorStop(0.55, '#F59E0B');
      hubGrad.addColorStop(1, '#7C3E08');
      ctx.beginPath();
      ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
      ctx.fillStyle = hubGrad;
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#FFF5C4';
      ctx.stroke();

      ctx.fillStyle = '#2B1304';
      ctx.font = `900 ${Math.max(9, Math.round(hubR * 0.5))}px "Unbounded", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SKY', cx, cy + 1);

      // 3. Carved wooden-gold top clapper pointer (deflects physically on pegs!)
      ctx.save();
      ctx.translate(cx, cy - outerR + 4);
      ctx.rotate(clapperAngleRef.current);
      ctx.beginPath();
      ctx.moveTo(0, 26);
      ctx.lineTo(-13, -6);
      ctx.lineTo(13, -6);
      ctx.closePath();
      const ptrGrad = ctx.createLinearGradient(0, -6, 0, 26);
      ptrGrad.addColorStop(0, '#FFF5B8');
      ptrGrad.addColorStop(0.45, '#F59E0B');
      ptrGrad.addColorStop(1, '#B91C1C');
      ctx.fillStyle = ptrGrad;
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#3D1904';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -3, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#FEF08A';
      ctx.fill();
      ctx.strokeStyle = '#4A2005';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [open, isTh]);

  const handleManualSpin = useCallback(() => {
    if (phase !== 'ready') return;
    void beanstalkAudio.unlock();
    const res = onRequestSpin();
    if (!res) return;

    beanstalkAudio.playGrandWheelReveal();
    setPhase('spinning');

    // Compute exact landing angle so wedge `res.wedgeIndex` centers at top pointer (-PI/2)
    const sliceCenter = res.wedgeIndex * SLICE_RAD + SLICE_RAD * 0.5;
    const baseTargetMod = (((-Math.PI / 2 - sliceCenter) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const currentMod = ((angleRef.current % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    let deltaMod = baseTargetMod - currentMod;
    if (deltaMod < 0) deltaMod += Math.PI * 2;

    const fullTurns = prefersReducedMotion() ? 2 : 5;
    const targetAngle = angleRef.current + fullTurns * Math.PI * 2 + deltaMod;
    const durationMs = prefersReducedMotion() ? 900 : 3800;

    spinAnimRef.current = {
      active: true,
      startAngle: angleRef.current,
      targetAngle,
      startTime: performance.now(),
      durationMs,
      result: res,
    };
  }, [onRequestSpin, phase]);

  const handleCollect = useCallback(() => {
    if (!winResult) return;
    beanstalkAudio.playUiClick();
    const settled = winResult;
    setWinResult(null);
    setPhase('ready');
    onAwardComplete(settled);
  }, [onAwardComplete, winResult]);

  if (!open) return null;

  const wonCreditAmount = winResult ? Math.round(winResult.addedMult * bet * 100) / 100 : 0;

  return (
    <div
      className="bs-wheel-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={isTh ? 'วงล้อแกรนด์สกาย' : 'Grand Sky Wheel'}
    >
      <div className="bs-wheel-panel">
        <div className="bs-wheel-header">
          <span className="bs-wheel-eyebrow">
            <StorybookWheelIcon size={15} />
            <span>
              {isTh
                ? `กงล้อแกรนด์สกาย · เหลือ ${pendingCount} ครั้ง`
                : `GRAND SKY WHEEL · ${pendingCount} SPIN${pendingCount > 1 ? 'S' : ''}`}
            </span>
          </span>
          <h2 className="bs-wheel-title">
            {isTh ? 'หมุนลุ้นแจ็คพอตบนยอดเมฆ!' : 'SPIN FOR SKY JACKPOTS!'}
          </h2>
        </div>

        <div className="bs-wheel-canvas-wrap">
          <canvas ref={canvasRef} className="bs-wheel-canvas" />
        </div>

        {phase === 'won' && winResult ? (
          <div className="bs-wheel-result">
            <span className="bs-wheel-prize-label">
              {isTh ? winResult.wedge.labelTh : winResult.wedge.labelEn}
            </span>
            <strong className="bs-wheel-prize-val tnum">
              {winResult.wedge.kind === 'upgrade_all'
                ? isTh
                  ? `อัปเกรดทุกเหรียญ ×2 (+${formatCredits(wonCreditAmount, locale)})`
                  : `ALL COINS ×2 (+${formatCredits(wonCreditAmount, locale)})`
                : `+${formatCredits(wonCreditAmount, locale)}`}
            </strong>
            <button
              type="button"
              className="bs-wheel-action-btn"
              onClick={handleCollect}
              autoFocus
            >
              <img
                src="/assets/beanstalk-fortune/ui-btn-buy.png"
                alt=""
                className="bs-btn-plaque-img"
                loading="eager"
                aria-hidden="true"
              />
              <span className="bs-btn-plaque-label">
                {isTh ? 'รับรางวัลเข้าโบนัส!' : 'COLLECT PRIZE!'}
              </span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            className={`bs-wheel-spin-btn${phase === 'spinning' ? ' is-spinning' : ''}`}
            onClick={handleManualSpin}
            disabled={phase === 'spinning'}
            autoFocus
          >
            <img
              src="/assets/beanstalk-fortune/ui-spin-wood.png"
              alt=""
              className="bs-btn-plaque-img"
              loading="eager"
              aria-hidden="true"
            />
            <span className="bs-wheel-spin-label">
              {phase === 'spinning'
                ? isTh
                  ? 'กำลังหมุน...'
                  : 'SPINNING...'
                : isTh
                  ? 'กดหมุนวงล้อ!'
                  : 'SPIN WHEEL!'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
