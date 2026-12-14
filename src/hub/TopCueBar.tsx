import { useEffect, useId, useRef, useState } from 'react';
import type { Locale } from '../core/contracts';
import { formatCredits, getDictionary } from '../core/i18n';
import {
  edmAudio,
  lobbyAudio,
  type AudioEngineState,
  type LobbyAudioState,
} from '../games/aetherland/audio';
import { driftAudio } from '../games/neon-drift/audio';
import {
  CloseIcon,
  CodeIcon,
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
  onOpenOperatorSpecs: () => void;
  onBrandClick?: () => void;
}

function EqualizerBars({ pulsing }: { pulsing: boolean }) {
  return (
    <svg
      width="16"
      height="14"
      viewBox="0 0 16 14"
      fill="currentColor"
      aria-hidden="true"
      className={`eq-bars${pulsing ? ' is-pulse' : ''}`}
    >
      <rect x="1" y={pulsing ? '3' : '6'} width="2.5" height={pulsing ? '11' : '8'} rx="1" />
      <rect x="5" y={pulsing ? '1' : '4'} width="2.5" height={pulsing ? '13' : '10'} rx="1" />
      <rect x="9" y={pulsing ? '4' : '2'} width="2.5" height={pulsing ? '10' : '12'} rx="1" />
      <rect x="13" y={pulsing ? '2' : '7'} width="2.5" height={pulsing ? '12' : '7'} rx="1" />
    </svg>
  );
}

export function TopCueBar({
  balance,
  locale,
  onLocaleChange,
  onTopUp,
  onOpenHistory,
  onOpenOperatorSpecs,
  onBrandClick,
}: TopCueBarProps) {
  const dict = getDictionary(locale);
  const [lobbyState, setLobbyState] = useState<LobbyAudioState>(() => lobbyAudio.getState());
  const [gameAudioState, setGameAudioState] = useState<AudioEngineState>(() => edmAudio.getState());
  const [beatPulse, setBeatPulse] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const popoverWrapRef = useRef<HTMLDivElement | null>(null);
  const bgmSliderId = useId();
  const sfxSliderId = useId();

  useEffect(() => {
    const unsubLobby = lobbyAudio.subscribeState(setLobbyState);
    const unsubGame = edmAudio.subscribeState(setGameAudioState);
    let pulseTimeout: number | undefined;

    const unsubBeat = lobbyAudio.onBeat(() => {
      setBeatPulse(true);
      if (pulseTimeout !== undefined) {
        window.clearTimeout(pulseTimeout);
      }
      pulseTimeout = window.setTimeout(() => setBeatPulse(false), 120);
    });

    return () => {
      unsubLobby();
      unsubGame();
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

  const isMusicActive = lobbyState.isPlaying && !lobbyState.isMuted && lobbyState.volume > 0;

  const handleBgmButtonClick = async () => {
    if (!lobbyState.isPlaying || !lobbyState.isUnlocked) {
      await lobbyAudio.unlock();
      lobbyAudio.setMuted(false);
      lobbyAudio.startLobbyMusic();
      lobbyAudio.playSelectClick();
      return;
    }
    lobbyAudio.playSelectClick();
    setAudioOpen((prev) => !prev);
  };

  const handleLocaleToggle = () => {
    void lobbyAudio.unlock();
    lobbyAudio.playSelectClick();
    onLocaleChange(locale === 'en' ? 'th' : 'en');
  };

  const handleTopUpClick = () => {
    void lobbyAudio.unlock();
    lobbyAudio.playSelectClick();
    onTopUp();
  };

  const handleHistoryClick = () => {
    void lobbyAudio.unlock();
    lobbyAudio.playSelectClick();
    onOpenHistory();
  };

  const handleSpecsClick = () => {
    void lobbyAudio.unlock();
    lobbyAudio.playSelectClick();
    onOpenOperatorSpecs();
  };

  return (
    <header className="cue-bar">
      <div className="cue-brand">
        <button
          type="button"
          className="cue-brand-btn"
          onClick={onBrandClick}
          aria-label={dict.brand.platform}
        >
          <PulseWaveIcon size={19} strokeWidth={2.2} />
          <span>{dict.brand.platform}</span>
        </button>

        <div className="audio-popover-wrap" ref={popoverWrapRef}>
          <button
            type="button"
            className={`cue-bgm-btn${
              isMusicActive ? ' is-playing' : lobbyState.isMuted ? ' is-muted' : ' is-prompt'
            }`}
            data-action="toggle-lobby-bgm"
            onClick={() => void handleBgmButtonClick()}
            aria-expanded={audioOpen}
            aria-label={isMusicActive ? dict.hub.lobbyBgmOn : dict.hub.tapForBgm}
          >
            {isMusicActive ? (
              <EqualizerBars pulsing={beatPulse} />
            ) : lobbyState.isMuted ? (
              <MuteIcon size={14} />
            ) : (
              <VolumeIcon size={14} />
            )}
            <span className="cue-bgm-text">
              {isMusicActive
                ? `${lobbyState.bpm} BPM / ${dict.hub.lobbyBgmOn}`
                : lobbyState.isMuted
                  ? dict.audio.unmuteAll
                  : dict.hub.tapForBgm}
            </span>
          </button>

          {audioOpen && (
            <div className="audio-popover audio-popover--left" role="region" aria-label={dict.audio.title}>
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

              <div className="audio-slider-row">
                <label className="audio-slider-label" htmlFor={bgmSliderId}>
                  <span>{dict.hub.lobbyBgmOn}</span>
                  <span className="tnum">{Math.round(lobbyState.volume * 100)}%</span>
                </label>
                <input
                  id={bgmSliderId}
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={lobbyState.volume}
                  className="stage-slider"
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    void lobbyAudio.unlock();
                    lobbyAudio.setVolume(v);
                    edmAudio.setBgmVolume(v);
                    driftAudio.setBgmVolume(v);
                  }}
                />
              </div>

              <div className="audio-slider-row">
                <label className="audio-slider-label" htmlFor={sfxSliderId}>
                  <span>{dict.audio.sfx}</span>
                  <span className="tnum">{Math.round(gameAudioState.sfxVolume * 100)}%</span>
                </label>
                <input
                  id={sfxSliderId}
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={gameAudioState.sfxVolume}
                  className="stage-slider"
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    edmAudio.setSfxVolume(v);
                    driftAudio.setSfxVolume(v);
                  }}
                />
              </div>

              <button
                type="button"
                className="btn-truss"
                onClick={() => {
                  const nextMuted = !lobbyState.isMuted;
                  lobbyAudio.setMuted(nextMuted);
                  edmAudio.setMuted(nextMuted);
                  driftAudio.setMuted(nextMuted);
                }}
              >
                {lobbyState.isMuted ? <VolumeIcon size={14} /> : <MuteIcon size={14} />}
                <span>{lobbyState.isMuted ? dict.audio.unmuteAll : dict.audio.muteAll}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="cue-actions">
        <button
          type="button"
          className="btn-truss cue-specs-desktop"
          onClick={handleSpecsClick}
        >
          <CodeIcon size={14} />
          <span>{dict.cueBar.operatorSpecs}</span>
        </button>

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
