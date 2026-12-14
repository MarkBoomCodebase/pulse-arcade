import { useEffect, useRef } from 'react';
import type { GameModuleProps } from '../../core/contracts';

export default function SolarisRelicGame({
  locale,
  onExitToHub,
}: Pick<GameModuleProps, 'locale' | 'onExitToHub'>) {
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
      title="Solaris Relic · Eclipse Trial"
      src={'/src/games/solaris-relic/stage.html?lang=' + locale}
      style={{ width: '100%', height: '100dvh', display: 'block', border: 0 }}
    />
  );
}
