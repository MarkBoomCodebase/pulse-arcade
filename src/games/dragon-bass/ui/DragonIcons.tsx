/**
 * Bespoke bold calligraphic imperial temple SVG iconography exclusively for
 * DRAGON BASS TEMPLE (`PLS-006`). Zero thin SaaS wireframe strokes!
 */

interface DragonIconProps {
  size?: number;
  className?: string;
}

/** Twin curved imperial dragon-energy spin arcs with pointed spear tips + jade-gold core. */
export function DragonCrestSpinIcon({ size = 24, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Upper imperial dragon sweep arc with spearhead tip */}
      <path
        d="M5.2 12.6C6.1 7.6 10.6 4.1 15.8 4.4C19.3 4.6 22.1 6.5 23.5 9.2L25.4 7.4L24.8 13.2L19.1 12.1L21.1 10.4C19.9 8.5 17.8 7.3 15.3 7.2C11.7 7.1 8.6 9.5 7.9 13.1L5.2 12.6Z"
        fill="currentColor"
      />
      {/* Lower mirrored imperial dragon sweep arc */}
      <path
        d="M22.8 15.4C21.9 20.4 17.4 23.9 12.2 23.6C8.7 23.4 5.9 21.5 4.5 18.8L2.6 20.6L3.2 14.8L8.9 15.9L6.9 17.6C8.1 19.5 10.2 20.7 12.7 20.8C16.3 20.9 19.4 18.5 20.1 14.9L22.8 15.4Z"
        fill="currentColor"
      />
      {/* Center imperial dragon pearl diamond */}
      <polygon points="14,10.8 17.2,14 14,17.2 10.8,14" fill="currentColor" />
    </svg>
  );
}

/** Carved octagonal imperial halt seal with recessed inner core. */
export function DragonSealStopIcon({ size = 20, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M7.6 2.5H16.4L21.5 7.6V16.4L16.4 21.5H7.6L2.5 16.4V7.6L7.6 2.5ZM8.5 8.5V15.5H15.5V8.5H8.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Stylized sculpted lotus-dragon flame seal emblem for Dragon Pass (`บัตรมังกร`). */
export function DragonFlameSealIcon({ size = 16, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12.4 2C13.9 5.3 17.4 7.4 18.9 11.1C20.2 14.3 18.8 18.7 15.6 20.8C14.5 21.5 13.3 21.9 12 22C8.3 21.8 5.2 18.8 5 14.9C4.9 12.1 6.3 9.7 8.1 7.8C8.3 9.4 9.2 10.4 10.2 10.7C9.6 8.1 10.5 4.8 12.4 2ZM12.1 12.4C10.9 14.1 10.2 15.3 10.4 16.9C10.6 18.2 11.4 19 12.4 19.1C13.8 19.1 14.9 17.9 14.8 16.3C14.7 14.8 13.4 13.8 12.1 12.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Jagged sculpted imperial thunderbolt trident for Turbo (`เทอร์โบ`). */
export function DragonThunderIcon({ size = 16, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M14.6 1.8L5.2 13.2H11.2L9.2 22.2L18.8 10.4H12.7L14.6 1.8Z"
        fill="currentColor"
      />
      <polygon points="4.2,6.2 7.2,7.6 5.5,10.2 3.2,8.4" fill="currentColor" opacity="0.82" />
      <polygon points="19.6,13.8 21,16.2 18.4,17.6 17.2,15.2" fill="currentColor" opacity="0.82" />
    </svg>
  );
}

/** Bold interlocking twin-loop infinity dragon cycle for Auto (`ออโต้`). */
export function DragonCycleIcon({ size = 16, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M17.2 5.4L21.5 9.2L16.3 11.2L17.1 9.1C14.8 8.3 12.2 8.7 10.4 10.4L8.6 8.5C11.1 6.1 14.6 5.5 17.7 6.7L17.2 5.4Z"
        fill="currentColor"
      />
      <path
        d="M6.8 18.6L2.5 14.8L7.7 12.8L6.9 14.9C9.2 15.7 11.8 15.3 13.6 13.6L15.4 15.5C12.9 17.9 9.4 18.5 6.3 17.3L6.8 18.6Z"
        fill="currentColor"
      />
      <path
        d="M6.2 7.4C8.4 6.1 11.2 6.8 12.8 9.2L15.8 13.4C16.7 14.7 18.2 15 19.3 14.2C20.3 13.5 20.5 12 19.8 10.9L21.8 9.9C23.1 12.1 22.5 15 20.4 16.4C18.2 17.9 15.3 17.2 13.7 14.8L10.7 10.6C9.8 9.3 8.3 9 7.2 9.8C6.2 10.5 6 12 6.7 13.1L4.7 14.1C3.4 11.9 4 9 6.2 7.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Carved imperial decree scroll tablet for Rules / Paytable (`กติกา`). */
export function DragonScrollIcon({ size = 16, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M5 3.5C3.6 3.5 2.5 4.6 2.5 6V7.5H5V17.8C5 19.3 6.2 20.5 7.7 20.5H17.8C19.3 20.5 20.5 19.3 20.5 17.8V16.5H21.5V6C21.5 4.6 20.4 3.5 19 3.5H5ZM8.5 8H16.5V10H8.5V8ZM8.5 11.8H16.5V13.8H8.5V11.8ZM8.5 15.6H13.6V17.4H8.5V15.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Bold engraved bronze minus bar with chamfered ends. */
export function DragonCoinMinusIcon({ size = 13, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <polygon points="2.5,6.5 13.5,6.5 14.5,8 13.5,9.5 2.5,9.5 1.5,8" fill="currentColor" />
    </svg>
  );
}

/** Bold engraved imperial bronze plus crest with chamfered tips. */
export function DragonCoinPlusIcon({ size = 13, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="6.6,2 9.4,2 9.4,6.6 14,6.6 14,9.4 9.4,9.4 9.4,14 6.6,14 6.6,9.4 2,9.4 2,6.6 6.6,6.6"
        fill="currentColor"
      />
    </svg>
  );
}

/** Bold sculpted bronze back-to-hub temple chevron arrow. */
export function DragonBackArrowIcon({ size = 14, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <polygon
        points="9.4,3.4 2.8,10 9.4,16.6 11.4,14.6 8.2,11.4 17.2,11.4 17.2,8.6 8.2,8.6 11.4,5.4"
        fill="currentColor"
      />
    </svg>
  );
}

/** Sculpted temple bell / sound active glyph. */
export function DragonSoundOnIcon({ size = 14, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M2.5 7.4H6.2L11.2 3.2V16.8L6.2 12.6H2.5V7.4Z" fill="currentColor" />
      <path
        d="M13.5 6.4C15.1 7.6 15.1 12.4 13.5 13.6L14.8 15.1C17.4 13.1 17.4 6.9 14.8 4.9L13.5 6.4Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Sculpted muted temple bell glyph. */
export function DragonSoundOffIcon({ size = 14, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path d="M2.5 7.4H6.2L11.2 3.2V16.8L6.2 12.6H2.5V7.4Z" fill="currentColor" />
      <polygon
        points="13.4,7.5 14.7,6.2 16.2,7.7 17.7,6.2 19,7.5 17.5,9 19,10.5 17.7,11.8 16.2,10.3 14.7,11.8 13.4,10.5 14.9,9"
        fill="currentColor"
      />
    </svg>
  );
}

/** Carved imperial language seal emblem. */
export function DragonGlobeIcon({ size = 13, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M10 2C5.6 2 2 5.6 2 10C2 14.4 5.6 18 10 18C14.4 18 18 14.4 18 10C18 5.6 14.4 2 10 2ZM10 4.1C11.4 4.1 12.6 6.2 12.9 9H7.1C7.4 6.2 8.6 4.1 10 4.1ZM7.1 11H12.9C12.6 13.8 11.4 15.9 10 15.9C8.6 15.9 7.4 13.8 7.1 11ZM4.2 11H5.6C5.8 12.9 6.5 14.6 7.5 15.5C5.7 14.7 4.4 13 4.2 11ZM12.5 15.5C13.5 14.6 14.2 12.9 14.4 11H15.8C15.6 13 14.3 14.7 12.5 15.5ZM15.8 9H14.4C14.2 7.1 13.5 5.4 12.5 4.5C14.3 5.3 15.6 7 15.8 9ZM7.5 4.5C6.5 5.4 5.8 7.1 5.6 9H4.2C4.4 7 5.7 5.3 7.5 4.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Carved temple ledger / spin history tablet icon. */
export function DragonHistoryIcon({ size = 14, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M10 2.5C5.9 2.5 2.5 5.9 2.5 10C2.5 14.1 5.9 17.5 10 17.5C14.1 17.5 17.5 14.1 17.5 10C17.5 5.9 14.1 2.5 10 2.5ZM10 15.2C7.1 15.2 4.8 12.9 4.8 10C4.8 7.1 7.1 4.8 10 4.8C12.9 4.8 15.2 7.1 15.2 10C15.2 12.9 12.9 15.2 10 15.2ZM11 6.5H9V10.8L12.6 12.9L13.6 11.2L11 9.7V6.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Carved imperial presenter key / director seal icon. */
export function DragonDirectorKeyIcon({ size = 13, className }: DragonIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <polygon points="10,2 14.8,6.8 10,11.6 5.2,6.8" fill="currentColor" />
      <rect x="8.6" y="10.2" width="2.8" height="7.8" fill="currentColor" />
      <rect x="10.8" y="13.2" width="3.4" height="2" fill="currentColor" />
      <rect x="10.8" y="16" width="2.6" height="2" fill="currentColor" />
    </svg>
  );
}
