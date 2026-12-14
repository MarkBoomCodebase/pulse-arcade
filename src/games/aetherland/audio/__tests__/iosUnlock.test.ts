import { describe, expect, it, vi } from 'vitest';
import {
  getSilentWavDataUri,
  isAudioContextRunning,
  kickAudioContextSync,
  needsAudioContextResume,
  primeIosAudioSession,
} from '../iosUnlock';
import { LOBBY_BPM, LobbyAudioEngine } from '../LobbyAudioEngine';

describe('iOS Safari Web Audio unlock utilities', () => {
  it('generates a valid 0.05s silent 8-bit PCM RIFF/WAVE data URI', () => {
    const uri = getSilentWavDataUri();
    expect(uri.startsWith('data:audio/wav;base64,')).toBe(true);

    const b64 = uri.slice('data:audio/wav;base64,'.length);
    const bytes = Buffer.from(b64, 'base64');
    expect(bytes.length).toBe(444);

    // Verify canonical RIFF/WAVE/fmt /data headers
    expect(bytes.subarray(0, 4).toString('ascii')).toBe('RIFF');
    expect(bytes.readUInt32LE(4)).toBe(436);
    expect(bytes.subarray(8, 12).toString('ascii')).toBe('WAVE');
    expect(bytes.subarray(12, 16).toString('ascii')).toBe('fmt ');
    expect(bytes.readUInt16LE(20)).toBe(1); // PCM
    expect(bytes.readUInt16LE(22)).toBe(1); // Mono
    expect(bytes.readUInt32LE(24)).toBe(8000); // 8000 Hz
    expect(bytes.readUInt16LE(34)).toBe(8); // 8-bit
    expect(bytes.subarray(36, 40).toString('ascii')).toBe('data');
    expect(bytes.readUInt32LE(40)).toBe(400);

    // Every PCM sample byte is DC-center silence (0x80)
    for (let i = 44; i < bytes.length; i += 1) {
      expect(bytes[i]).toBe(0x80);
    }
  });

  it('detects both suspended and iOS Safari interrupted states as needing resume', () => {
    expect(needsAudioContextResume({ state: 'suspended' } as unknown as AudioContext)).toBe(true);
    expect(needsAudioContextResume({ state: 'interrupted' } as unknown as AudioContext)).toBe(true);
    expect(needsAudioContextResume({ state: 'running' } as unknown as AudioContext)).toBe(false);
    expect(needsAudioContextResume({ state: 'closed' } as unknown as AudioContext)).toBe(false);
    expect(needsAudioContextResume(null)).toBe(false);

    expect(isAudioContextRunning({ state: 'running' } as unknown as AudioContext)).toBe(true);
    expect(isAudioContextRunning({ state: 'interrupted' } as unknown as AudioContext)).toBe(false);
  });

  it('synchronously plays a 1-sample silent buffer and calls resume() on interrupted contexts', () => {
    const start = vi.fn();
    const connect = vi.fn();
    const resume = vi.fn(() => Promise.resolve());
    const createBuffer = vi.fn(() => ({ length: 1 }) as unknown as AudioBuffer);
    const createBufferSource = vi.fn(
      () => ({ buffer: null, connect, start, disconnect: vi.fn(), onended: null }) as unknown as AudioBufferSourceNode,
    );

    const mockCtx = {
      state: 'interrupted',
      destination: {},
      createBuffer,
      createBufferSource,
      resume,
    } as unknown as AudioContext;

    const result = kickAudioContextSync(mockCtx);
    expect(createBuffer).toHaveBeenCalledWith(1, 1, 22050);
    expect(connect).toHaveBeenCalledWith(mockCtx.destination);
    expect(start).toHaveBeenCalledWith(0);
    expect(resume).toHaveBeenCalledTimes(1);
    expect(result).toBeInstanceOf(Promise);
  });

  it('primes navigator.audioSession safely without throwing in Node/SSR', () => {
    expect(() => primeIosAudioSession()).not.toThrow();
  });
});

describe('LobbyAudioEngine (124 BPM)', () => {
  it('exposes 124 BPM default state, volume/mute controls, and safe start/stop lifecycle', () => {
    const engine = new LobbyAudioEngine();
    expect(LOBBY_BPM).toBe(124);

    const states: Array<{ volume: number; isMuted: boolean; bpm: number }> = [];
    const unsub = engine.subscribeState((s) =>
      states.push({ volume: s.volume, isMuted: s.isMuted, bpm: s.bpm }),
    );

    expect(engine.getState()).toEqual({
      isUnlocked: false,
      isPlaying: false,
      isMuted: false,
      volume: 0.5,
      bpm: 124,
    });

    engine.startLobbyMusic();
    engine.setVolume(0.72);
    expect(engine.getState().volume).toBeCloseTo(0.72, 4);
    expect(engine.toggleMute()).toBe(true);
    expect(engine.getState().isMuted).toBe(true);
    expect(engine.toggleMute()).toBe(false);

    const tick = engine.getCurrentBeatTick();
    expect(tick.bpm).toBe(124);
    expect(tick.intensity).toBeGreaterThanOrEqual(0);
    expect(tick.intensity).toBeLessThanOrEqual(1);

    engine.playSelectClick();
    engine.stopLobbyMusic();
    expect(engine.getState().isPlaying).toBe(false);

    unsub();
    engine.dispose();
    expect(states.length).toBeGreaterThanOrEqual(4);
  });
});
