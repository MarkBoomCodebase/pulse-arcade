import './santaCountdown.css';

import { useEffect, useRef, useState } from 'react';
import { SANTA_COUNTDOWN_GAME, SANTA_COUNTDOWN_URL } from '../../core/catalog';
import type { GameLaunchMode, Locale, WalletProvider } from '../../core/contracts';
import { getDictionary } from '../../core/i18n';

export interface SantaCountdownGameProps {
  locale: Locale;
  onExitToHub: () => void;
  onToggleLocale?: () => void;
  onLocaleChange?: (locale: Locale) => void;
  wallet?: WalletProvider;
  mode?: GameLaunchMode;
}

function ArrowLeftSvg() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M19 12H5M11 6l-6 6 6 6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GlobeSvg() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M3.6 9h16.8M3.6 15h16.8M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

function FullscreenSvg({ active }: { active: boolean }) {
  if (active) {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ExternalLinkSvg() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M14 4h6v6M10 14L20 4M19 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function SantaCountdownGame({
  locale,
  onExitToHub,
  onToggleLocale,
  onLocaleChange,
}: SantaCountdownGameProps) {
  const dict = getDictionary(locale);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showSlowHint, setShowSlowHint] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const remoteUrl = SANTA_COUNTDOWN_GAME.externalUrl ?? SANTA_COUNTDOWN_URL;
  const canToggleLocale = Boolean(onToggleLocale || onLocaleChange);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setShowSlowHint(true);
    }, 5500);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const handleLocaleClick = () => {
    if (onToggleLocale) {
      onToggleLocale();
    } else if (onLocaleChange) {
      onLocaleChange(locale === 'en' ? 'th' : 'en');
    }
  };

  const handleToggleFullscreen = async () => {
    const target = stageRef.current;
    if (!target) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (typeof target.requestFullscreen === 'function') {
        await target.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted browsers or embedded contexts.
    }
  };

  return (
    <div className="santa-shell" data-module="santa-countdown">
      <header className="santa-bar">
        <div className="santa-bar-left">
          <button
            type="button"
            className="santa-btn santa-btn--back"
            data-action="exit-to-hub"
            onClick={onExitToHub}
          >
            <ArrowLeftSvg />
            <span>{dict.cueBar.backToHub}</span>
          </button>

          <span className="santa-divider" aria-hidden="true" />
          <span className="santa-code">{SANTA_COUNTDOWN_GAME.code}</span>
          <h1 className="santa-title">{dict.santa.title}</h1>
        </div>

        <div className="santa-bar-right">
          {canToggleLocale ? (
            <button
              type="button"
              className="santa-btn"
              onClick={handleLocaleClick}
              aria-label={`Switch language to ${dict.cueBar.localeToggle}`}
            >
              <GlobeSvg />
              <span>{dict.cueBar.localeToggle}</span>
            </button>
          ) : null}

          <button
            type="button"
            className="santa-btn"
            onClick={() => void handleToggleFullscreen()}
            aria-label={isFullscreen ? dict.santa.exitFullscreen : dict.santa.fullscreen}
          >
            <FullscreenSvg active={isFullscreen} />
            <span className="santa-btn-label--desktop">
              {isFullscreen ? dict.santa.exitFullscreen : dict.santa.fullscreen}
            </span>
          </button>

          <a
            href={remoteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="santa-btn santa-btn--primary"
            data-action="open-santa-new-tab"
            aria-label={dict.santa.openNewTab}
          >
            <span className="santa-btn-label--desktop">{dict.santa.openNewTab}</span>
            <ExternalLinkSvg />
          </a>
        </div>
      </header>

      <main className="santa-stage" ref={stageRef}>
        {isLoading ? (
          <div className="santa-loader" role="status" aria-live="polite">
            <svg className="santa-spinner" viewBox="0 0 44 44" fill="none" aria-hidden="true">
              <circle cx="22" cy="22" r="18" stroke="#26304A" strokeWidth="3.5" />
              <path
                d="M22 4 A18 18 0 0 1 40 22"
                stroke="#00F0FF"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <path
                d="M22 40 A18 18 0 0 1 4 22"
                stroke="#FFB830"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            </svg>
            <p className="santa-loader-title">{dict.santa.loadingTitle}</p>
            <p className="santa-loader-sub">{dict.santa.loadingSub}</p>
            {showSlowHint ? (
              <a
                href={remoteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="santa-btn santa-btn--primary"
              >
                <span>{dict.santa.fallbackAction}</span>
                <ExternalLinkSvg />
              </a>
            ) : null}
          </div>
        ) : null}

        <iframe
          className="santa-iframe"
          src={remoteUrl}
          title={dict.santa.iframeTitle}
          allow="autoplay; fullscreen; accelerometer; gyroscope; xr-spatial-tracking; web-share"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
          onLoad={() => setIsLoading(false)}
        />
      </main>

      <footer className="santa-helper-strip">
        <div className="santa-helper-meta">
          <span className="santa-live-pill">
            <span className="santa-live-dot" aria-hidden="true" />
            <span>{dict.santa.liveBadge}</span>
          </span>
          <span>{dict.santa.fallbackPrompt}</span>
        </div>

        <a
          href={remoteUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="santa-fallback-link"
        >
          <span>{dict.santa.fallbackAction}</span>
          <ExternalLinkSvg />
        </a>
      </footer>
    </div>
  );
}
