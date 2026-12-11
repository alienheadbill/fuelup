import { lazy, Suspense, useEffect } from 'react';
import { useStore } from './state/store';
import { navigate, useApplyTheme, useRoute } from './state/hooks';
import { Icon, type IconName } from './components/Icon';
import { cx } from './components/ui';
import Today from './screens/Today';
import Onboarding from './screens/Onboarding';
import { ReminderRunner } from './components/ReminderRunner';
import { UpdatePrompt } from './components/UpdatePrompt';

const Planner = lazy(() => import('./screens/Planner'));
const Library = lazy(() => import('./screens/Library'));
const Progress = lazy(() => import('./screens/Progress'));
const Grocery = lazy(() => import('./screens/Grocery'));
const SettingsScreen = lazy(() => import('./screens/Settings'));
const Schedule = lazy(() => import('./screens/Schedule'));
const Journal = lazy(() => import('./screens/Journal'));
const Move = lazy(() => import('./screens/Move'));
const History = lazy(() => import('./screens/History'));
const More = lazy(() => import('./screens/More'));
const TrackToday = lazy(() => import('./screens/TrackToday'));

type Tab = { id: string; label: string; icon: IconName };
const TRACK_TABS: Tab[] = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'history', label: 'History', icon: 'journal' },
  { id: 'progress', label: 'Progress', icon: 'chart' },
  { id: 'library', label: 'Recipes', icon: 'book' },
  { id: 'more', label: 'More', icon: 'dots' },
];
const SCHEDULE_TABS: Tab[] = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'plan', label: 'Plan', icon: 'plan' },
  { id: 'library', label: 'Recipes', icon: 'book' },
  { id: 'progress', label: 'Progress', icon: 'chart' },
  { id: 'more', label: 'More', icon: 'dots' },
];
/** Screens reached from "More" highlight the More tab. */
const UNDER_MORE = new Set(['grocery', 'move', 'settings', 'more', 'history']);

export default function App() {
  const { ready, settings } = useStore();
  const route = useRoute();
  useApplyTheme(settings.theme);
  useEffect(() => {
    try {
      localStorage.setItem('fuelup-theme', settings.theme);
    } catch {
      /* ignore */
    }
  }, [settings.theme]);

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-muted" role="status">
        Loading…
      </div>
    );
  }
  if (!settings.onboarded) return <Onboarding />;

  const [section = 'today', ...rest] = route;
  const track = settings.mode !== 'schedule';
  const TABS = track ? TRACK_TABS : SCHEDULE_TABS;
  const inTabs = TABS.some((t) => t.id === section);
  const activeTab = section === 'journal' ? 'progress' : inTabs ? section : UNDER_MORE.has(section) || section === 'plan' ? 'more' : 'today';

  let screen;
  switch (section) {
    case 'plan':
      screen = <Planner />;
      break;
    case 'history':
      screen = <History />;
      break;
    case 'more':
      screen = <More />;
      break;
    case 'library':
      screen = <Library sub={rest} />;
      break;
    case 'progress':
      screen = <Progress />;
      break;
    case 'grocery':
      screen = <Grocery sub={rest[0]} />;
      break;
    case 'move':
      screen = <Move sub={rest} />;
      break;
    case 'journal':
      screen = <Journal date={rest[0]} />;
      break;
    case 'settings':
      screen = rest[0] === 'schedule' ? <Schedule focusDate={rest[1]} /> : <SettingsScreen />;
      break;
    default:
      screen = track ? <TrackToday /> : <Today />;
  }

  return (
    <div className="min-h-dvh md:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-on-accent">
        Skip to content
      </a>
      {/* Side rail on wide screens */}
      <nav aria-label="Main" className="no-print sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 border-r border-line/60 px-3 py-6 md:flex">
        <div className="mb-6 flex items-center gap-2 px-3">
          <Logo />
          <span className="font-display text-xl font-bold tracking-tight">FuelUp</span>
        </div>
        {TABS.filter((t) => t.id !== 'more').map((t) => (
          <NavLink key={t.id} tab={t} active={section === t.id || (t.id === 'today' && !section)} wide />
        ))}
        <NavLink tab={{ id: 'move', label: 'Move', icon: 'leaf' }} active={section === 'move'} wide />
        <NavLink tab={{ id: 'grocery', label: 'Grocery', icon: 'cart' }} active={section === 'grocery'} wide />
        {!track && <NavLink tab={{ id: 'history', label: 'History', icon: 'journal' }} active={section === 'history'} wide />}
        <div className="flex-1" />
        <NavLink tab={{ id: 'settings', label: 'Settings', icon: 'sliders' }} active={section === 'settings'} wide />
      </nav>

      <main id="main" className="mx-auto w-full min-w-0 max-w-3xl flex-1 px-4 pb-[calc(env(safe-area-inset-bottom)+6rem)] md:px-8 md:pb-12">
        <Suspense fallback={<div className="py-20 text-center text-muted">Loading…</div>}>{screen}</Suspense>
      </main>

      {/* Bottom tab bar on phones */}
      <nav aria-label="Main" className="no-print pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line/60 bg-surface/92 backdrop-blur-lg md:hidden">
        <div className="mx-auto flex max-w-lg">
          {TABS.map((t) => (
            <NavLink key={t.id} tab={t} active={activeTab === t.id} />
          ))}
        </div>
      </nav>
      <ReminderRunner />
      <UpdatePrompt />
    </div>
  );
}

function NavLink({ tab, active, wide }: { tab: { id: string; label: string; icon: IconName }; active: boolean; wide?: boolean }) {
  return (
    <a
      href={`#/${tab.id}`}
      onClick={(e) => {
        e.preventDefault();
        navigate(tab.id);
      }}
      aria-current={active ? 'page' : undefined}
      className={cx(
        'transition',
        wide
          ? cx('flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium', active ? 'bg-accent-soft text-accent-ink' : 'text-muted hover:bg-raised hover:text-ink')
          : cx('flex min-h-[3.4rem] flex-1 flex-col items-center justify-center gap-0.5 pt-1.5 text-[11px] font-semibold', active ? 'text-accent-ink' : 'text-faint'),
      )}
    >
      <Icon name={tab.icon} size={wide ? 20 : 24} strokeWidth={active ? 2.1 : 1.8} />
      <span>{tab.label}</span>
    </a>
  );
}

export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--c-accent)" />
      <path d="M20 44c0-14 9-23 25-25-1.5 16-10 25-25 25z" fill="var(--c-on-accent)" opacity="0.92" />
      <path d="M20 44l12-12" stroke="var(--c-accent)" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
