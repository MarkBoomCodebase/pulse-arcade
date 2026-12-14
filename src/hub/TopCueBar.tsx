import { useEffect, useId, useRef, useState } from 'react';
import type { Locale } from '../core/contracts';
import { formatCredits, getDictionary } from '../core/i18n';
import { edmAudio, type AudioEngineState } from '../games/aetherland/audio';
import {
  CloseIcon,
  GlobeIcon,
  HistoryIcon,
  MuteIcon,
  PlusIcon,
  PulseWaveIcon,
  VolumeIcon,
} from '../games/aetherland/vfx';

export interface TopCueBarProps {
  balance: number;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  onTopUp: () => void;
  onOpenHistory: () => void;
  onBrandClick?: () => void;
}

export function TopCueBar({
  balance,
  locale,
  onLocaleChange,
  onTopUp,
  onOpenHistory,
  onBrandClick,
}: TopCueBarProps) {
  const dict = getDictionary(locale);
  const [audioState, setAudioState] = useState<AudioEngineState>(() => edmAudio.getState());
  const [beatPulse, setBeatPulse] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const popoverWrapRef = useRef<HTMLDivElement | null>(null);
  const bgmSliderId = useId();
  const sfxSliderId = useId();

  useEffect(() => {
    const unsubState = edmAudio.subscribeState(setAudioState);
    let pulseTimeout: number | undefined;

    const unsubBeat = edmAudio.onBeat(() => {
      setBeatPulse(true);
      if (pulseTimeout !== undefined) {
        window.clearTimeout(pulseTimeout);
      }
      pulseTimeout = window.setTimeout(() => setBeatPulse(false), 120);
    });

    return () => {
      unsubState();
      unsubBeat();
      if (pulseTimeout !== undefined) {
        window.clearTimeout(pulseTimeout);
      }
    };
  }, []);

  useEffect(() => {
    if (!audioOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (popoverWrapRef.current && !popoverWrapRef.current.contains(e.target as Node)) {
        setAudioOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAudioOpen(false);
    };
    window.addEventListener('pointerdown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [audioOpen]);

  const handleToggleAudioPanel = () => {
    void edmAudio.unlock();
    edmAudio.playUiClick();
    setAudioOpen((prev) => !prev);
  };

  const handleActivateMusic = async () => {
    const ok = await edmAudio.unlock();
    if (ok) {
      if (audioState.isPlaying) {
        edmAudio.stopMusic();
      } else {
        edmAudio.startMusic();
      }
    }
  };

  const handleLocaleToggle = () => {
    void edmAudio.unlock();
    edmAudio.playUiClick();
    onLocaleChange(locale === 'en' ? 'th' : 'en');
  };

  const handleTopUpClick = () => {
    void edmAudio.unlock();
    edmAudio.playUiClick();
    onTopUp();
  };

  const handleHistoryClick = () => {
    void edmAudio.unlock();
    edmAudio.playUiClick();
    onOpenHistory();
  };

  const isAudible = !audioState.isMuted && (audioState.bgmVolume > 0 || audioState.sfxVolume > 0);

  return (
    <header className="cue-bar">
      <div className="cue-brand">
        <button
          type="button"
          className="cue-brand-btn"
          onClick={onBrandClick}
          aria-label={dict.brand.platform}
        >
          <PulseWaveIcon size={20} strokeWidth={2.2} />
          <span>{dict.brand.platform}</span>
        </button>

        <div className="cue-bpm" aria-live="off">
          <span className={`cue-bpm-dot${beatPulse ? ' is-pulse' : ''}`} aria-hidden="true" />
          <span>
            {audioState.bpm.toFixed(1)} {dict.cueBar.bpmLabel}
          </span>
        </div>
      </div>

      <div className="cue-telemetry" aria-hidden="true">
        <span>
          ENGINE <strong>THREE.JS + WEB AUDIO</strong>
        </span>
        <span>
          RGS ADAPTER <strong>WHITE-LABEL READY</strong>
        </span>
      </div>

      <div className="cue-actions">
        <div className="audio-popover-wrap" ref={popoverWrapRef}>
          <button
            type="button"
            className={`btn-truss${audioOpen ? ' is-active' : ''}`}
            onClick={handleToggleAudioPanel}
            aria-expanded={audioOpen}
            aria-label={dict.audio.title}
          >
            {isAudible ? <VolumeIcon size={15} /> : <MuteIcon size={15} />}
            <span className="cue-btn-text">{dict.cueBar.audio}</span>
          </button>

          {audioOpen && (
            <div className="audio-popover" role="region" aria-label={dict.audio.title}>
              <div className="audio-popover-head">
                <span>{dict.audio.title}</span>
                <button
                  type="button"
                  className="cab-icon-btn"
                  onClick={() => setAudioOpen(false)}
                  aria-label={dict.operatorModal.close}
                >
                  <CloseIcon size={13} />
                </button>
              </div>

              <button
                type="button"
                className={`btn-truss${audioState.isPlaying ? ' is-active' : ''}`}
                onClick={handleActivateMusic}
              >
                <PulseWaveIcon size={14} />
                <span>
                  {audioState.isPlaying ? dict.audio.beatClockLive : dict.audio.beatClockIdle}
                </span>
              </button>

              <div className="audio-slider-row">
                <label className="audio-slider-label" htmlFor={bgmSliderId}>
                  <span>{dict.audio.bgm}</span>
                  <span className="tnum">{Math.round(audioState.bgmVolume * 100)}%</span>
                </label>
                <input
                  id={bgmSliderId}
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioState.bgmVolume}
                  className="stage-slider"
                  onChange={(e) => {
                    void edmAudio.unlock();
                    edmAudio.setBgmVolume(Number(e.target.value));
                  }}
                />
              </div>

              <div className="audio-slider-row">
                <label className="audio-slider-label" htmlFor={sfxSliderId}>
                  <span>{dict.audio.sfx}</span>
                  <span className="tnum">{Math.round(audioState.sfxVolume * 100)}%</span>
                </label>
                <input
                  id={sfxSliderId}
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioState.sfxVolume}
                  className="stage-slider"
                  onChange={(e) => {
                    void edmAudio.unlock();
                    edmAudio.setSfxVolume(Number(e.target.value));
                  }}
                />
              </div>

              <button
                type="button"
                className="btn-truss"
                onClick={() => edmAudio.setMuted(!audioState.isMuted)}
              >
                {audioState.isMuted ? <VolumeIcon size={14} /> : <MuteIcon size={14} />}
                <span>{audioState.isMuted ? dict.audio.unmuteAll : dict.audio.muteAll}</span>
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          className="btn-truss"
          onClick={handleLocaleToggle}
          aria-label="Switch language"
        >
          <GlobeIcon size={14} className="cue-locale-globe" />
          <span className="cue-locale-full">{locale === 'en' ? 'EN / TH' : 'TH / EN'}</span>
          <span className="cue-locale-short">{locale.toUpperCase()}</span>
        </button>

        <div className="cue-wallet" aria-label={dict.cueBar.walletLabel}>
          <span className="cue-wallet-label">{dict.brand.demoMode}</span>
          <span className="cue-wallet-val">{formatCredits(balance, locale)}</span>
          <button
            type="button"
            className="cue-topup-btn"
            onClick={handleTopUpClick}
            title={dict.cueBar.topUp}
            aria-label={dict.cueBar.topUp}
          >
            <PlusIcon size={12} />
            <span className="cue-btn-text">{dict.cueBar.topUpShort.replace(/^\+/, '')}</span>
          </button>
        </div>

        <button
          type="button"
          className="btn-truss"
          onClick={handleHistoryClick}
          aria-label={dict.cueBar.history}
        >
          <HistoryIcon size={15} />
        </button>
      </div>
    </header>
  );
}
