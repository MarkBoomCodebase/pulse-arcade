/**
 * Smooth requestAnimationFrame exponential ease-out numeric count-up helper
 * with tap-to-skip completion and optional audio tick synchronization.
 */

export interface CountUpOptions {
  /** Starting numeric value (default 0). */
  from?: number;
  /** Target final numeric value. */
  to: number;
  /** Duration in milliseconds (default 1400). */
  durationMs?: number;
  /** Called on every animation frame with the interpolated value. */
  onUpdate: (value: number) => void;
  /** Called once when the count-up naturally finishes or is skipped. */
  onComplete?: (finalValue: number) => void;
  /** Throttled tick callback ideal for triggering `playCoinTick()`. */
  onTick?: (progress: number, value: number) => void;
  /** Minimum interval in ms between `onTick` invocations (default 55ms). */
  tickIntervalMs?: number;
  /** Shorten duration cleanly when `prefers-reduced-motion: reduce` is set (default true). */
  respectReducedMotion?: boolean;
}

export interface CountUpController {
  /** Immediately snap to the target value and fire `onComplete`. */
  skip: () => void;
  /** Abort the animation silently without firing `onComplete`. */
  cancel: () => void;
  /** Returns true while the count-up is still running. */
  isRunning: () => boolean;
  /** Resolves with the final value when finished, skipped, or cancelled. */
  readonly finished: Promise<number>;
}

/**
 * Normalized exponential ease-out: crisp fast surge followed by suspenseful landing.
 */
function easeOutExpo(t: number): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return (1 - Math.pow(2, -10 * t)) / (1 - Math.pow(2, -10));
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function animateCountUp(options: CountUpOptions): CountUpController {
  const from = Number.isFinite(options.from) ? (options.from as number) : 0;
  const to = Number.isFinite(options.to) ? options.to : 0;
  const requestedDuration = Math.max(0, options.durationMs ?? 1400);
  const tickIntervalMs = Math.max(20, options.tickIntervalMs ?? 55);
  const respectReduced = options.respectReducedMotion !== false;

  const effectiveDuration =
    respectReduced && prefersReducedMotion()
      ? Math.min(requestedDuration, 180)
      : requestedDuration;

  let rafId: number | null = null;
  let running = true;
  let settled = false;
  let lastTickAt = 0;
  let resolvePromise: (val: number) => void = () => undefined;

  const finished = new Promise<number>((resolve) => {
    resolvePromise = resolve;
  });

  const settle = (finalVal: number, invokeComplete: boolean) => {
    if (settled) return;
    settled = true;
    running = false;
    if (rafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (invokeComplete) {
      options.onUpdate(finalVal);
      options.onComplete?.(finalVal);
    }
    resolvePromise(finalVal);
  };

  if (
    effectiveDuration === 0 ||
    from === to ||
    typeof window === 'undefined' ||
    typeof window.requestAnimationFrame !== 'function'
  ) {
    settle(to, true);
    return {
      skip: () => undefined,
      cancel: () => undefined,
      isRunning: () => false,
      finished,
    };
  }

  let startTime: number | null = null;
  options.onUpdate(from);

  const frame = (timestamp: number) => {
    if (!running || settled) return;
    if (startTime === null) {
      startTime = timestamp;
      lastTickAt = timestamp;
    }

    const elapsed = timestamp - startTime;
    const rawProgress = Math.min(1, Math.max(0, elapsed / effectiveDuration));
    const eased = easeOutExpo(rawProgress);
    const currentVal = from + (to - from) * eased;

    options.onUpdate(currentVal);

    if (options.onTick && rawProgress < 1 && timestamp - lastTickAt >= tickIntervalMs) {
      lastTickAt = timestamp;
      options.onTick(rawProgress, currentVal);
    }

    if (rawProgress >= 1) {
      settle(to, true);
      return;
    }

    rafId = window.requestAnimationFrame(frame);
  };

  rafId = window.requestAnimationFrame(frame);

  return {
    skip: () => settle(to, true),
    cancel: () => settle(to, false),
    isRunning: () => running,
    finished,
  };
}
