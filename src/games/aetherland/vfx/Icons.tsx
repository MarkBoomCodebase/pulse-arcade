import type { ReactElement, SVGProps } from 'react';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children'> {
  size?: number | string;
  strokeWidth?: number;
}

const baseProps = (size: number | string, strokeWidth: number): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
});

export function PlayIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <polygon points="7 4.8 19.5 12 7 19.2 7 4.8" fill="currentColor" strokeLinejoin="round" />
    </svg>
  );
}

export function SpinIcon({ size = 24, strokeWidth = 2.1, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <path d="M20 12a8 8 0 0 1-13.66 5.66" />
      <path d="M4 12a8 8 0 0 1 13.66-5.66" />
      <polyline points="17.5 3.5 18 7 14.5 7.5" />
      <polyline points="6.5 20.5 6 17 9.5 16.5" />
    </svg>
  );
}

export function StopIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <rect x="6" y="6" width="12" height="12" rx="2.2" fill="currentColor" />
    </svg>
  );
}

export function BoltIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <polygon points="13.2 2.5 4.8 13.2 11.4 13.2 10.6 21.5 19.2 10.8 12.6 10.8 13.2 2.5" />
    </svg>
  );
}

export function RepeatIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <polyline points="17 2.5 20.5 6 17 9.5" />
      <path d="M3.5 11V9a3 3 0 0 1 3-3h14" />
      <polyline points="7 21.5 3.5 18 7 14.5" />
      <path d="M20.5 13v2a3 3 0 0 1-3 3h-14" />
    </svg>
  );
}

export function VolumeIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <polygon points="11 5.5 6.2 9.2 3 9.2 3 14.8 6.2 14.8 11 18.5 11 5.5" />
      <path d="M15.2 8.8a4.6 4.6 0 0 1 0 6.4" />
      <path d="M18.2 6a8.6 8.6 0 0 1 0 12" />
    </svg>
  );
}

export function MuteIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <polygon points="11 5.5 6.2 9.2 3 9.2 3 14.8 6.2 14.8 11 18.5 11 5.5" />
      <line x1="15.5" y1="9" x2="21" y2="15" />
      <line x1="21" y1="9" x2="15.5" y2="15" />
    </svg>
  );
}

export function GlobeIcon({ size = 20, strokeWidth = 1.85, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3.5 9h17" />
      <path d="M3.5 15h17" />
      <path d="M12 3a13.5 13.5 0 0 1 0 18" />
      <path d="M12 3a13.5 13.5 0 0 0 0 18" />
    </svg>
  );
}

export function CrownIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <path d="M3 17.5L4.8 7.8L9.2 11.6L12 5.5L14.8 11.6L19.2 7.8L21 17.5H3Z" />
      <line x1="4" y1="20" x2="20" y2="20" />
    </svg>
  );
}

export function SlidersIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <line x1="4" y1="6" x2="20" y2="6" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="18" x2="20" y2="18" />
      <circle cx="9" cy="6" r="2.2" fill="#070911" />
      <circle cx="15.5" cy="12" r="2.2" fill="#070911" />
      <circle cx="10.5" cy="18" r="2.2" fill="#070911" />
    </svg>
  );
}

export function InfoIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="11" x2="12" y2="16.2" />
      <circle cx="12" cy="7.8" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function HistoryIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6.05L3.5 8.4" />
      <polyline points="3.5 4.2 3.5 8.4 7.7 8.4" />
      <polyline points="12 7.5 12 12 15.2 13.8" />
    </svg>
  );
}

export function PlusIcon({ size = 20, strokeWidth = 2.1, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

export function MinusIcon({ size = 20, strokeWidth = 2.1, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

export function CloseIcon({ size = 20, strokeWidth = 2.0, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <line x1="5.5" y1="5.5" x2="18.5" y2="18.5" />
      <line x1="18.5" y1="5.5" x2="5.5" y2="18.5" />
    </svg>
  );
}

export function TrophyIcon({ size = 20, strokeWidth = 1.85, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <path d="M7.5 4h9v5.2a4.5 4.5 0 0 1-9 0V4Z" />
      <path d="M7.5 6H4.5a1.5 1.5 0 0 0-1.5 1.5v1a3.5 3.5 0 0 0 3.5 3.5h1" />
      <path d="M16.5 6h3A1.5 1.5 0 0 1 21 7.5v1a3.5 3.5 0 0 1-3.5 3.5h-1" />
      <line x1="12" y1="13.7" x2="12" y2="18" />
      <path d="M8.2 20h7.6" />
      <path d="M9.5 18h5" />
    </svg>
  );
}

export function SparklesIcon({ size = 20, strokeWidth = 1.85, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" />
      <path d="M18.8 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2Z" />
      <path d="M5.2 3.2l.5 1.4 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5.5-1.4Z" />
    </svg>
  );
}

export function ArrowLeftIcon({ size = 20, strokeWidth = 2.0, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <line x1="19" y1="12" x2="5.5" y2="12" />
      <polyline points="11.5 6 5.5 12 11.5 18" />
    </svg>
  );
}

export function LockIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
      <path d="M8.2 10.5V7.5a3.8 3.8 0 0 1 7.6 0v3" />
      <circle cx="12" cy="15.2" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function CodeIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <polyline points="8.5 7 3.5 12 8.5 17" />
      <polyline points="15.5 7 20.5 12 15.5 17" />
      <line x1="13.5" y1="5" x2="10.5" y2="19" />
    </svg>
  );
}

export function FlameIcon({ size = 20, strokeWidth = 1.85, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <path d="M12.3 2.8c1.9 2.7 4.7 4.9 4.7 9.1a5 5 0 0 1-10 0c0-2.2 1-3.9 2.2-5.4.1 1.6 1 2.7 2.2 3-.6-2.5-.2-4.7.9-6.7Z" />
      <path d="M12 17a2.2 2.2 0 0 0 2.2-2.2c0-1.2-.8-2-1.8-3-.4 1-.9 1.6-1.6 1.8-.6.6-1 1.2-1 1.9A2.2 2.2 0 0 0 12 17Z" />
    </svg>
  );
}

export function PulseWaveIcon({ size = 20, strokeWidth = 1.9, ...rest }: IconProps) {
  return (
    <svg {...baseProps(size, strokeWidth)} {...rest}>
      <polyline points="2.5 12 6.5 12 9 6 12.2 18 15 9.5 17.5 12 21.5 12" />
    </svg>
  );
}

export type UiIconName =
  | 'play'
  | 'spin'
  | 'stop'
  | 'bolt'
  | 'repeat'
  | 'volume'
  | 'mute'
  | 'globe'
  | 'crown'
  | 'sliders'
  | 'info'
  | 'history'
  | 'plus'
  | 'minus'
  | 'close'
  | 'trophy'
  | 'sparkles'
  | 'arrowLeft'
  | 'lock'
  | 'code'
  | 'flame'
  | 'pulseWave';

export interface UiIconProps extends IconProps {
  name: UiIconName;
}

const ICON_MAP: Record<UiIconName, (props: IconProps) => ReactElement> = {
  play: PlayIcon,
  spin: SpinIcon,
  stop: StopIcon,
  bolt: BoltIcon,
  repeat: RepeatIcon,
  volume: VolumeIcon,
  mute: MuteIcon,
  globe: GlobeIcon,
  crown: CrownIcon,
  sliders: SlidersIcon,
  info: InfoIcon,
  history: HistoryIcon,
  plus: PlusIcon,
  minus: MinusIcon,
  close: CloseIcon,
  trophy: TrophyIcon,
  sparkles: SparklesIcon,
  arrowLeft: ArrowLeftIcon,
  lock: LockIcon,
  code: CodeIcon,
  flame: FlameIcon,
  pulseWave: PulseWaveIcon,
};

export function UiIcon({ name, ...props }: UiIconProps) {
  const Component = ICON_MAP[name];
  return <Component {...props} />;
}
