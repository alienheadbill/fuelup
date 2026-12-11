// Reminder capability detection and in-app scheduling.
//
// Reality check (documented in the UI):
// • Web pages cannot schedule notifications for later without a push server. FuelUp has no
//   server, so reminders fire only while the app is open (or recently backgrounded).
// • On iPhone, web notifications require iOS 16.4+ AND the app installed to the Home Screen.
// • Calendar export (.ics) is the reliable fallback: the Calendar app delivers its alerts
//   even when FuelUp is closed.

export interface ReminderSupport {
  notifications: boolean;
  permission: NotificationPermission | 'unsupported';
  ios: boolean;
  standalone: boolean;
}

export function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export function isStandalone(): boolean {
  return Boolean((navigator as Navigator & { standalone?: boolean }).standalone) || window.matchMedia?.('(display-mode: standalone)').matches;
}

export function reminderSupport(): ReminderSupport {
  const notifications = typeof window !== 'undefined' && 'Notification' in window;
  return {
    notifications,
    permission: notifications ? Notification.permission : 'unsupported',
    ios: isIos(),
    standalone: isStandalone(),
  };
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function showNotification(title: string, body: string, tag: string): Promise<boolean> {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { body, tag, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
      return true;
    }
    new Notification(title, { body, tag, icon: 'icons/icon-192.png' });
    return true;
  } catch {
    return false;
  }
}

const FIRED_KEY = 'fuelup-reminders-fired';

export function wasFired(id: string): boolean {
  try {
    return (JSON.parse(localStorage.getItem(FIRED_KEY) ?? '[]') as string[]).includes(id);
  } catch {
    return false;
  }
}

export function markFired(id: string) {
  try {
    const list = (JSON.parse(localStorage.getItem(FIRED_KEY) ?? '[]') as string[]).filter((x) => x >= id.slice(0, 10)).slice(-50);
    list.push(id);
    localStorage.setItem(FIRED_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
}
