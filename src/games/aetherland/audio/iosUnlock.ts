/**
 * Cross-iOS Safari / WKWebView Web Audio unlock utilities.
 *
 * Solves three iOS-specific audio traps:
 * 1. Hardware Silent/Ring switch muting pure Web Audio (`AVAudioSessionCategoryAmbient`):
 *    - Sets Safari 17+ `navigator.audioSession.type = 'playback'`.
 *    - Plays a valid 0.05s silent PCM WAV through a non-muted `<audio playsinline>`
 *      element synchronously inside the user gesture to switch iOS 15/16/WKWebView
 *      into `AVAudioSessionCategoryPlayback`.
 * 2. iOS Safari `'interrupted'` AudioContext state (backgrounding, calls, Siri, lockscreen):
 *    - Checks `(ctx.state as string) !== 'running'` instead of only `'suspended'`.
 * 3. Synchronous user-activation token expiry across `await`:
 *    - Fires `primeIosAudioSession()`, 1-sample silent `AudioBufferSourceNode` kick,
 *      and `ctx.resume()` synchronously BEFORE any `await`.
 */

interface NavigatorAudioSession {
  type: 'auto' | 'playback' | 'transient' | 'transient-solo' | 'ambient' | 'play-and-record';
}

interface NavigatorWithAudioSession extends Navigator {
  audioSession?: NavigatorAudioSession;
}

let cachedSilentWavUri: string | null = null;
let sharedAudioElement: HTMLAudioElement | null = null;
let iosAudioPrimedOnce = false;

/**
 * Build a 100% spec-compliant 0.05-second (400 samples @ 8000 Hz, 8-bit unsigned mono PCM)
 * silent WAV data URI. Uses `0x80` DC-center silence so playback is strictly inaudible
 * while CoreAudio cleanly decodes and promotes AVAudioSession to `playback`.
 */
export function getSilentWavDataUri(): string {
  if (cachedSilentWavUri) return cachedSilentWavUri;

  const sampleRate = 8000;
  const numSamples = 400; // 50ms of pure DC-center silence
  const totalBytes = 44 + numSamples;
  const bytes = new Uint8Array(totalBytes);
  const view = new DataView(bytes.buffer);

  // "RIFF" chunk descriptor
  bytes[0] = 0x52; // R
  bytes[1] = 0x49; // I
  bytes[2] = 0x46; // F
  bytes[3] = 0x46; // F
  view.setUint32(4, 36 + numSamples, true);
  // "WAVE"
  bytes[8] = 0x57; // W
  bytes[9] = 0x41; // A
  bytes[10] = 0x56; // V
  bytes[11] = 0x45; // E
  // "fmt " subchunk
  bytes[12] = 0x66; // f
  bytes[13] = 0x6d; // m
  bytes[14] = 0x74; // t
  bytes[15] = 0x20; // ' '
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, 1, true); // NumChannels = 1 (Mono)
  view.setUint32(24, sampleRate, true); // SampleRate = 8000
  view.setUint32(28, sampleRate, true); // ByteRate = SampleRate * 1 * 1
  view.setUint16(32, 1, true); // BlockAlign = 1
  view.setUint16(34, 8, true); // BitsPerSample = 8
  // "data" subchunk
  bytes[36] = 0x64; // d
  bytes[37] = 0x61; // a
  bytes[38] = 0x74; // t
  bytes[39] = 0x61; // a
  view.setUint32(40, numSamples, true);

  // Fill PCM payload with unsigned 8-bit midpoint silence (128 = 0x80)
  bytes.fill(0x80, 44);

  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }

  const encoded =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');

  cachedSilentWavUri = `data:audio/wav;base64,${encoded}`;
  return cachedSilentWavUri;
}

/**
 * Returns true if the AudioContext is in `'suspended'` or iOS Safari's `'interrupted'` state.
 */
export function needsAudioContextResume(ctx: AudioContext | null): boolean {
  if (!ctx) return false;
  const state = ctx.state as string;
  return state !== 'running' && state !== 'closed';
}

/**
 * Returns true strictly when AudioContext is actively `'running'`.
 */
export function isAudioContextRunning(ctx: AudioContext | null): boolean {
  if (!ctx) return false;
  return (ctx.state as string) === 'running';
}

/**
 * Synchronously prime iOS Safari / WKWebView into `playback` audio session mode
 * so Web Audio is audible even when the iPhone side Silent/Ring switch is ON.
 * MUST be invoked synchronously inside a user gesture handler before any `await`.
 */
export function primeIosAudioSession(): void {
  if (typeof window === 'undefined') return;

  // 1. Safari 17+ W3C Audio Session API
  try {
    const nav = navigator as NavigatorWithAudioSession;
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Ignore on browsers without navigator.audioSession
  }

  // 2. Singleton HTML5 <audio playsinline> silent WAV playback for iOS 15/16 & WKWebView
  try {
    if (typeof Audio === 'undefined') return;
    if (!sharedAudioElement) {
      const el = new Audio();
      el.setAttribute('playsinline', 'true');
      el.setAttribute('webkit-playsinline', 'true');
      el.preload = 'auto';
      el.loop = false;
      el.muted = false;
      el.volume = 1;
      el.src = getSilentWavDataUri();
      sharedAudioElement = el;
    }

    // Re-trigger playback if not yet primed or after visibility interruption
    if (!iosAudioPrimedOnce || sharedAudioElement.paused) {
      try {
        sharedAudioElement.currentTime = 0;
      } catch {
        // Ignore seek errors prior to metadata load
      }
      const playPromise = sharedAudioElement.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            iosAudioPrimedOnce = true;
          })
          .catch(() => {
            // Will retry automatically on next user gesture
          });
      } else {
        iosAudioPrimedOnce = true;
      }
    }
  } catch {
    // Ignore in headless / restricted environments
  }
}

/**
 * Synchronously kick a Web Audio `AudioContext` using a 1-sample silent buffer
 * and invoke `ctx.resume()` inside the active user gesture tick (before any `await`).
 * Returns the `ctx.resume()` promise if resume was triggered.
 */
export function kickAudioContextSync(ctx: AudioContext): Promise<void> | undefined {
  try {
    const silentBuffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = silentBuffer;
    source.connect(ctx.destination);
    source.start(0);
    source.onended = () => {
      try {
        source.disconnect();
      } catch {
        // already disconnected
      }
    };
  } catch {
    // Safe fallback if buffer start fails
  }

  try {
    if (needsAudioContextResume(ctx)) {
      return ctx.resume();
    }
  } catch {
    // Ignore resume errors
  }
  return undefined;
}

/**
 * Register global capture-phase user gesture listeners (`touchstart`, `touchend`,
 * `pointerdown`, `click`, `keydown`) plus `visibilitychange` & `pageshow` recovery
 * so iOS Safari unlocks on the very first touch anywhere and restores audio after
 * switching apps or locking the screen.
 */
export function registerGlobalGestureUnlock(
  onGesture: () => void,
  onVisible?: () => void,
): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  const gestureEvents: ReadonlyArray<keyof WindowEventMap> = [
    'touchstart',
    'touchend',
    'pointerdown',
    'click',
    'keydown',
  ];

  const handleGesture = () => {
    onGesture();
  };

  const handleVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      iosAudioPrimedOnce = false;
      if (onVisible) {
        onVisible();
      } else {
        onGesture();
      }
    }
  };

  const handlePageShow = () => {
    iosAudioPrimedOnce = false;
    if (onVisible) {
      onVisible();
    } else {
      onGesture();
    }
  };

  const opts: AddEventListenerOptions = { capture: true, passive: true };
  for (const evt of gestureEvents) {
    window.addEventListener(evt, handleGesture, opts);
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibility);
  }
  window.addEventListener('pageshow', handlePageShow);

  return () => {
    for (const evt of gestureEvents) {
      window.removeEventListener(evt, handleGesture, opts);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', handleVisibility);
    }
    window.removeEventListener('pageshow', handlePageShow);
  };
}
