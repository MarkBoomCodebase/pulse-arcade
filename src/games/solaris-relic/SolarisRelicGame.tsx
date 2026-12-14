import { useEffect, useRef } from 'react';
import type { LocalDemoWalletProvider } from '../../core/wallet';
import type { GameModuleProps } from '../../core/contracts';

export default function SolarisRelicGame({
  locale,
  wallet,
  onExitToHub,
}: Pick<GameModuleProps, 'locale' | 'onExitToHub'> & { wallet: LocalDemoWalletProvider }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    function handleExit(event: MessageEvent) {
      if (
        event.source === frame.current?.contentWindow &&
        event.origin === window.location.origin &&
        event.data === 'solaris:exit'
      )
        onExitToHub();
    }
    window.addEventListener('message', handleExit);
    return () => window.removeEventListener('message', handleExit);
  }, [onExitToHub]);
  return (
    <iframe
      ref={frame}
      title="Solaris Relic"
      onLoad={() => {
        const stage = frame.current?.contentWindow;
        if (stage && stage.location.origin === window.location.origin) {
          stage.dispatchEvent(new CustomEvent('solaris:wallet', { detail: wallet }));
        }
      }}
      src={'/src/games/solaris-relic/stage.html?lang=' + locale}
      style={{ width: '100%', height: '100dvh', display: 'block', border: 0 }}
    />
  );
}
