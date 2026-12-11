import { useEffect, useState } from 'react';
import { Button } from './ui';

/** Registers the service worker and offers a reload when a new version is ready. */
export function UpdatePrompt() {
  const [update, setUpdate] = useState<null | (() => void)>(null);
  const [offlineReady, setOfflineReady] = useState(false);
  useEffect(() => {
    if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
    let cancelled = false;
    import('virtual:pwa-register').then(({ registerSW }) => {
      if (cancelled) return;
      const updateSW = registerSW({
        onNeedRefresh: () => setUpdate(() => () => updateSW(true)),
        onOfflineReady: () => {
          setOfflineReady(true);
          setTimeout(() => setOfflineReady(false), 4000);
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);
  if (!update && !offlineReady) return null;
  return (
    <div className="fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.5rem)] z-[60] flex justify-center px-4" role="status">
      <div className="flex items-center gap-3 rounded-2xl bg-ink px-4 py-2.5 text-sm text-bg shadow-xl">
        {update ? (
          <>
            <span>A new version of FuelUp is ready.</span>
            <Button size="sm" variant="primary" onClick={() => update()}>Reload</Button>
          </>
        ) : (
          <span>FuelUp is ready to work offline.</span>
        )}
      </div>
    </div>
  );
}
