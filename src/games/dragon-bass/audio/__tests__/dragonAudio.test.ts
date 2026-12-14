import { describe, expect, it } from 'vitest';
import {
  DRAGON_BASE_BPM,
  DRAGON_FREESPINS_BPM,
  DragonAudioEngine,
} from '../DragonAudioEngine';

describe('DragonAudioEngine (130 / 140 BPM Asian-EDM)', () => {
  it('supports 130/140 BPM Free Spins switching, mix controls, BeatTick, and safe SFX calls', () => {
    const engine = new DragonAudioEngine();
    expect(DRAGON_BASE_BPM).toBe(130);
    expect(DRAGON_FREESPINS_BPM).toBe(140);

    expect(engine.getState()).toEqual({
      isUnlocked: false,
      isPlaying: false,
      isFreeSpins: false,
      bpm: 130,
      bgmVolume: 0.6,
      sfxVolume: 0.85,
      isMuted: false,
    });

    engine.startMusic();
    engine.setFreeSpinsMode(true);
    expect(engine.getState().isFreeSpins).toBe(true);
    expect(engine.getState().bpm).toBe(140);

    const tick = engine.getCurrentBeatTick();
    expect(tick.bpm).toBe(140);
    expect(tick.intensity).toBeGreaterThanOrEqual(0);
    expect(tick.intensity).toBeLessThanOrEqual(1);

    engine.setBgmVolume(0.75);
    engine.setSfxVolume(0.9);
    engine.setMuted(true);
    expect(engine.getState().bgmVolume).toBeCloseTo(0.75, 4);
    expect(engine.getState().sfxVolume).toBeCloseTo(0.9, 4);
    expect(engine.getState().isMuted).toBe(true);

    // Every SFX method executes safely without throwing in headless/SSR environments
    expect(() => {
      engine.playTaikoSpinStart();
      engine.playReelStop(2, true);
      engine.playDragonRoar();
      engine.playShockwaveBoom();
      engine.playCascadeWin(3);
      const stopRiser = engine.playAnticipationRiser(1.2);
      stopRiser();
      engine.playWinTierFanfare('EUPHORIA');
      engine.playCoinTick(1.1);
      engine.playUiClick();
    }).not.toThrow();

    engine.setFreeSpinsMode(false);
    expect(engine.getState().bpm).toBe(130);
    engine.stopMusic();
    engine.dispose();
  });
});
