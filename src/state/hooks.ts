import { useEffect, useMemo, useState } from 'react';
import { foodDayKey } from '../lib/dates';
import { useStore } from './store';

/** Current time, refreshed every 30 s and whenever the app returns to the foreground. */
export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, intervalMs);
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('focus', tick);
    };
  }, [intervalMs]);
  return now;
}

/** Today's food-day key, honoring the "day starts at" setting. Updates across midnight. */
export function useToday(): { now: Date; today: string } {
  const now = useNow();
  const { settings } = useStore();
  const today = foodDayKey(now, settings.dayStartHour);
  return useMemo(() => ({ now, today }), [now, today]);
}

// ───── Hash router ─────
export function parseHash(hash: string): string[] {
  return hash.replace(/^#\/?/, '').split(/[?#]/)[0].split('/').filter(Boolean).map(decodeURIComponent);
}

export function useRoute(): string[] {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function navigate(path: string) {
  const target = '#/' + path.replace(/^\/+/, '');
  if (window.location.hash !== target) window.location.hash = target;
  window.scrollTo({ top: 0 });
}

export function goBack(fallback: string) {
  if (window.history.length > 1) window.history.back();
  else navigate(fallback);
}

/** Apply the theme preference to <html data-theme> and the browser chrome colour. */
export function useApplyTheme(pref: 'system' | 'light' | 'dark') {
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = pref === 'dark' || (pref === 'system' && mq?.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--c-bg').trim() || (dark ? '#141615' : '#f3f2ed');
      document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', bg));
    };
    apply();
    mq?.addEventListener?.('change', apply);
    return () => mq?.removeEventListener?.('change', apply);
  }, [pref]);
}
