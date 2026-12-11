import type { BackupData, BackupFile } from '../types';
import { COLLECTIONS } from './db';
import { SCHEMA_VERSION } from '../data/defaults';

export function makeBackup(data: BackupData, now = new Date()): BackupFile {
  return { app: 'fuelup', schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), data };
}

export function backupFilename(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `fuelup-backup-${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}.json`;
}

export type ParseResult = { ok: true; backup: BackupFile; counts: Record<string, number> } | { ok: false; error: string };

/** Validate an imported backup. Unknown collections are ignored; missing ones become empty. */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' };
  }
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'This file does not look like a FuelUp backup.' };
  const obj = raw as Partial<BackupFile>;
  if (obj.app !== 'fuelup' || !obj.data || typeof obj.data !== 'object') return { ok: false, error: 'This file does not look like a FuelUp backup.' };
  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, error: 'This backup was made by a newer version of FuelUp. Update the app and try again.' };
  }
  const data = {} as Record<string, unknown[]>;
  const counts: Record<string, number> = {};
  for (const { name, keyPath } of COLLECTIONS) {
    const list = (obj.data as unknown as Record<string, unknown>)[name];
    if (list === undefined) {
      data[name] = [];
      counts[name] = 0;
      continue;
    }
    if (!Array.isArray(list)) return { ok: false, error: `The "${name}" section is damaged.` };
    for (const item of list) {
      if (!item || typeof item !== 'object' || typeof (item as Record<string, unknown>)[keyPath] !== 'string') {
        return { ok: false, error: `The "${name}" section contains an invalid record.` };
      }
    }
    data[name] = list;
    counts[name] = list.length;
  }
  if (!data.settings.length) return { ok: false, error: 'This backup has no settings record.' };
  return { ok: true, backup: { app: 'fuelup', schemaVersion: obj.schemaVersion, exportedAt: String(obj.exportedAt ?? ''), data: data as unknown as BackupData }, counts };
}

/** Trigger a file download in the browser. */
export function downloadText(filename: string, text: string, type = 'application/json') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Share a file via the native share sheet where available (iOS), else download. */
export async function shareOrDownload(filename: string, text: string, type: string): Promise<'shared' | 'downloaded'> {
  try {
    const file = new File([text], filename, { type });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (nav.canShare?.({ files: [file] }) && nav.share) {
      await nav.share({ files: [file], title: filename });
      return 'shared';
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') return 'shared';
  }
  downloadText(filename, text, type);
  return 'downloaded';
}
