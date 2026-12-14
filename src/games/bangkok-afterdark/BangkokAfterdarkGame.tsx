import type { GameModuleProps } from '../../core/contracts';

// Keep the game canvas, global styles and keyboard shortcuts scoped to this frame.
// Both entry points are built and served by this app on the same origin.
export type StageFrame = HTMLIFrameElement & {
  pulse?: Pick<GameModuleProps, 'wallet' | 'onExitToHub' | 'locale'>;
};

export default function BangkokAfterdarkGame({ wallet, onExitToHub, locale }: GameModuleProps) {
  return (
    <iframe
      title="Bangkok Afterdark"
      ref={(node: StageFrame | null) => {
        if (node) node.pulse = { wallet, onExitToHub, locale };
      }}
      src="/games/bangkok-afterdark/"
      allow="fullscreen; autoplay"
      style={{ display: 'block', border: 0, width: '100%', height: '100dvh', background: '#100419' }}
    />
  );
}
