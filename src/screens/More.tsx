import { useStore } from '../state/store';
import { navigate, useToday } from '../state/hooks';
import { Card, ScreenHeader } from '../components/ui';
import { Icon, type IconName } from '../components/Icon';

export default function More() {
  const { settings } = useStore();
  const { today } = useToday();
  const schedule = settings.mode === 'schedule';
  const items: { icon: IconName; title: string; sub: string; to: string }[] = [
    ...(schedule ? [] : [{ icon: 'book' as IconName, title: 'Recipes & foods', sub: 'Ideas for what to make, and your likes and dislikes', to: 'library' }]),
    { icon: 'journal', title: 'History', sub: 'Every day you have logged', to: 'history' },
    { icon: 'leaf', title: 'Move', sub: 'Gentle routines for stiffness and energy', to: 'move' },
    { icon: 'cart', title: 'Grocery list', sub: schedule ? 'Built from your meal plan, plus your pantry' : 'Your shopping list and pantry', to: 'grocery' },
    { icon: 'journal', title: 'Appetite check-in', sub: 'Optional: hunger, sleep, energy and more', to: `journal/${today}` },
    ...(schedule ? [{ icon: 'plan' as IconName, title: 'Shifts & eating times', sub: 'Your schedule and calendar', to: 'settings/schedule' }] : []),
    { icon: 'sliders', title: 'Settings', sub: 'Targets, goal weight, reminders, backups', to: 'settings' },
  ];
  return (
    <div>
      <ScreenHeader title="More" />
      <Card className="!py-1">
        <ul className="divide-y divide-line/60">
          {items.map((i) => (
            <li key={i.to}>
              <button type="button" onClick={() => navigate(i.to)} className="flex min-h-16 w-full items-center gap-3 text-left">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-soft text-accent-ink"><Icon name={i.icon} size={20} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{i.title}</span>
                  <span className="block text-sm text-muted">{i.sub}</span>
                </span>
                <Icon name="right" size={18} className="text-faint" />
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
