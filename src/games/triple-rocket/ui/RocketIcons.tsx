import type { SVGProps } from 'react';

export interface RocketIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

/** Bold solid Imperial Pyro Spin Vortex glyph */
export function ImperialSpinIcon({ size = 24, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden="true" {...rest}>
      <path
        d="M14 3.2C8.04 3.2 3.2 8.04 3.2 14h3.6a7.2 7.2 0 0 1 12.24-5.14L16.2 11.7h8.2V3.5l-2.82 2.82A10.75 10.75 0 0 0 14 3.2Z"
        fill="currentColor"
      />
      <path
        d="M14 24.8c5.96 0 10.8-4.84 10.8-10.8h-3.6a7.2 7.2 0 0 1-12.24 5.14l2.84-2.84H3.6v8.2l2.82-2.82A10.75 10.75 0 0 0 14 24.8Z"
        fill="currentColor"
      />
      <circle cx="14" cy="14" r="2.6" fill="#FFE898" />
    </svg>
  );
}

/** Bold solid octagonal Imperial Stop plaque */
export function ImperialStopIcon({ size = 22, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <path
        d="M7.5 4h9L20 7.5v9L16.5 20h-9L4 16.5v-9L7.5 4Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Bold solid Imperial Firework Rocket Pass emblem */
export function ImperialRocketPassIcon({ size = 18, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <path
        d="M12 2.2c2.8 2.4 4.5 5.8 4.5 9.8v3.2l2.7 2.2v2.4l-4.2-1.2-1.4 2.4h-3.2L9 18.6l-4.2 1.2v-2.4l2.7-2.2V12c0-4 1.7-7.4 4.5-9.8Z"
        fill="currentColor"
      />
      <circle cx="12" cy="10.2" r="2.1" fill="#3B0B14" />
    </svg>
  );
}

/** Bold solid Lightning Fuse Turbo glyph */
export function ImperialTurboIcon({ size = 18, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <path
        d="M14.2 2L4.6 13.6h6.2L9.4 22l10-12h-6.2L14.2 2Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Bold solid Continuous Auto-Fire Cycle glyph */
export function ImperialAutoIcon({ size = 18, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <path
        d="M17.2 4.6L21.5 8.4l-4.3 3.8V9.8H7.8a2.2 2.2 0 0 0-2.2 2.2v1.2H2.8V12a5 5 0 0 1 5-5h9.4V4.6Z"
        fill="currentColor"
      />
      <path
        d="M6.8 19.4L2.5 15.6l4.3-3.8v2.4h9.4a2.2 2.2 0 0 0 2.2-2.2v-1.2h2.8V12a5 5 0 0 1-5 5H6.8v2.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Bold solid Imperial Scroll Paytable glyph */
export function ImperialScrollIcon({ size = 18, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <path
        d="M5 3.5h12.5A2.5 2.5 0 0 1 20 6v12a2.5 2.5 0 0 1-2.5 2.5H6.5A2.5 2.5 0 0 1 4 18V4.5A1 1 0 0 1 5 3.5Z"
        fill="currentColor"
      />
      <rect x="7.5" y="7.5" width="9" height="2" rx="1" fill="#2A0912" />
      <rect x="7.5" y="11.5" width="9" height="2" rx="1" fill="#2A0912" />
      <rect x="7.5" y="15.5" width="6" height="2" rx="1" fill="#2A0912" />
    </svg>
  );
}

/** Bold solid Minus bar */
export function ImperialMinusIcon({ size = 14, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" {...rest}>
      <rect x="3" y="8.2" width="14" height="3.6" rx="1.8" fill="currentColor" />
    </svg>
  );
}

/** Bold solid Plus cross */
export function ImperialPlusIcon({ size = 14, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" {...rest}>
      <rect x="3" y="8.2" width="14" height="3.6" rx="1.8" fill="currentColor" />
      <rect x="8.2" y="3" width="3.6" height="14" rx="1.8" fill="currentColor" />
    </svg>
  );
}

/** Bold solid Imperial Gong Sound-On glyph */
export function ImperialSoundIcon({ size = 16, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <path d="M4 9.5h4.2L14 4.5v15l-5.8-5H4v-5Z" fill="currentColor" />
      <path
        d="M16.5 8.5a4.8 4.8 0 0 1 0 7M19 6a8.2 8.2 0 0 1 0 12"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Bold solid Sound-Muted glyph */
export function ImperialMuteIcon({ size = 16, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <path d="M4 9.5h4.2L14 4.5v15l-5.8-5H4v-5Z" fill="currentColor" />
      <path
        d="M16.5 9l5 6M21.5 9l-5 6"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Bold solid Back-to-Lobby chevron arrow */
export function ImperialBackIcon({ size = 16, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <path
        d="M14.8 4.6L7.4 12l7.4 7.4 2.4-2.4-5-5 5-5-2.4-2.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Bold solid Spin History Ledger clock glyph */
export function ImperialHistoryIcon({ size = 16, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <path
        d="M12 3.2A8.8 8.8 0 1 0 20.8 12 8.8 8.8 0 0 0 12 3.2Zm1.3 9.7H8.8v-2.4h2.1V6.8h2.4v6.1Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Bold solid Director Pyro Starburst glyph */
export function ImperialDirectorIcon({ size = 16, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <path
        d="M12 2.2l2.6 6.2 6.7.6-5 4.4 1.5 6.6L12 16.5 6.2 20l1.5-6.6-5-4.4 6.7-.6L12 2.2Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Bold solid Grand Firework Wheel medallion glyph */
export function ImperialWheelIcon({ size = 18, ...rest }: RocketIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" {...rest}>
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M12 2.4a9.6 9.6 0 1 0 0 19.2 9.6 9.6 0 0 0 0-19.2Zm0 3a6.6 6.6 0 0 1 6.4 5.1H14.8a2.8 2.8 0 0 0-5.6 0H5.6A6.6 6.6 0 0 1 12 5.4Zm0 13.2a6.6 6.6 0 0 1-6.4-5.1h3.6a2.8 2.8 0 0 0 5.6 0h3.6a6.6 6.6 0 0 1-6.4 5.1Z"
        fill="currentColor"
      />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
    </svg>
  );
}
