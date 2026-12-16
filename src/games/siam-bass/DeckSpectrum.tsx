import { useEffect, useRef } from 'react';
import type { FestivalSound } from './sound';

// The two banks on the console mirror the live mix, bass nearest the platter.
export function DeckSpectrum({ sound }: { sound: FestivalSound }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const level = ctx.createLinearGradient(0, 0, 0, 36);
    level.addColorStop(0, '#ffda83');
    level.addColorStop(0.24, '#ff487b');
    level.addColorStop(0.65, '#b343e4');
    level.addColorStop(1, '#29c1f8');
    const bins = new Uint8Array(256);
    const peaks = new Float32Array(36);
    let frame = 0,
      last = 0;
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (time - last < 1000 / 30) return;
      last = time;
      ctx.clearRect(0, 0, 720, 36);
      if (still.matches || !sound.readSpectrum(bins)) return;
      ctx.fillStyle = level;
      for (let i = 0; i < 36; i++) {
        const bin = Math.round(1.14 ** i);
        const energy = Math.max(bins[bin - 1], bins[bin]) / 255;
        const height = (peaks[i] = Math.max(peaks[i] - 0.065, energy ** 1.35));
        const size = 1 + Math.floor(height * 34);
        ctx.fillRect(203 - i * 5.55, 36 - size, 3.6, size);
        ctx.fillRect(513 + i * 5.55, 36 - size, 3.6, size);
      }
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [sound]);
  return <canvas ref={ref} className="sb-spectrum" width={720} height={36} aria-hidden="true" />;
}
