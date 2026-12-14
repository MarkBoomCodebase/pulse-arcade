/**
 * Mobile haptic vibration patterns for tactile PG Soft slot feedback.
 * Safely guarded for desktop browsers, Safari/iOS, and headless contexts.
 */

export type HapticPattern =
  | 'tap'
  | 'reelStop'
  | 'combo'
  | 'big'
  | 'mega'
  | 'euphoria';

const HAPTIC_SEQUENCES: Record<HapticPattern, readonly number[]> = {
  tap: [10],
  reelStop: [14],
  combo: [18, 28, 26],
  big: [28, 32, 46, 32, 68],
  mega: [36, 28, 52, 28, 78, 34, 110],
  euphoria: [48, 24, 62, 24, 84, 28, 120, 32, 165],
};

let hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = Boolean(enabled);
}

export function isHapticsEnabled(): boolean {
  return hapticsEnabled;
}

/**
 * Trigger a calibrated haptic pulse sequence via `navigator.vibrate`.
 * Returns true if the browser accepted the vibration command.
 */
export function triggerHaptic(pattern: HapticPattern): boolean {
  if (!hapticsEnabled) return false;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }

  // Respect prefers-reduced-motion gently for prolonged intense celebrations
  if (
    (pattern === 'mega' || pattern === 'euphoria') &&
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    try {
      return Boolean(navigator.vibrate(24));
    } catch {
      return false;
    }
  }

  try {
    const seq = HAPTIC_SEQUENCES[pattern];
    return Boolean(navigator.vibrate(seq.slice()));
  } catch {
    return false;
  }
}

/**
 * Immediately stop any active haptic vibration sequence.
 */
export function cancelHaptics(): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(0);
  } catch {
    // ignore unsupported environments
  }
}
