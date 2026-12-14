import { browser } from 'wxt/browser';
import { FOLDER_APP_LIMIT } from './display-limits';
import type { Favorite, FavoriteFolder, FolderApp } from './types';

/** Only complete web addresses produce a preview or a suggested name. */
export function favoriteSiteDetails(value: string): { url: string; name: string } | null {
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  if (/^[a-z][a-z\d+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)
    && !/^[^/:]+:\d+(?:\/|$)/.test(trimmed)) return null;
  try {
    const parsed = new URL(normalizeUrl(trimmed));
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname;
    if (host !== 'localhost' && !host.startsWith('[')
      && (!host.includes('.') || host.split('.').some((part) => !/^[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(part)))) return null;
    return { url: parsed.toString(), name: hostname(parsed.toString()).slice(0, 32) };
  } catch {
    return null;
  }
}

/** Build one atomic favorites update; never delete sites before their folder is saved. */
export function moveSitesIntoFavoriteFolder(
  favorites: Favorite[],
  folder: FavoriteFolder,
  siteIds: string[],
): Favorite[] {
  const selected = new Set(siteIds);
  const sites = favorites.filter((item) => selected.has(item.id));
  if (sites.length !== selected.size || sites.some((item) => item.kind !== 'site' || item.id === folder.id)) {
    throw new Error('Seçilen siteler değişti. Lütfen yeniden seçin.');
  }
  const movedApps: FolderApp[] = sites.flatMap((item) => item.kind === 'site'
    ? [{ id: item.id, name: item.name, url: item.url, createdAt: item.createdAt }]
    : []);
  const apps = [...folder.apps.filter((app) => !selected.has(app.id)), ...movedApps];
  if (apps.length > FOLDER_APP_LIMIT) throw new Error(`En fazla ${FOLDER_APP_LIMIT} site seçebilirsiniz.`);
  const nextFolder = { ...folder, apps };
  const remaining = favorites.filter((item) => !selected.has(item.id));
  return remaining.some((item) => item.id === folder.id)
    ? remaining.map((item) => item.id === folder.id ? nextFolder : item)
    : [...remaining, nextFolder];
}

export function createId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function normalizeUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return new URL(candidate).toString();
}

export function hostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function moveItemById<T extends { id: string }>(
  items: T[],
  sourceId: string,
  targetId: string,
): T[] {
  const sourceIndex = items.findIndex((item) => item.id === sourceId);
  const targetIndex = items.findIndex((item) => item.id === targetId);
  if (sourceIndex < 0 || targetIndex < 0 || sourceIndex === targetIndex) return items;

  const next = [...items];
  const movedItem = next[sourceIndex];
  if (!movedItem) return items;
  next.splice(sourceIndex, 1);
  next.splice(targetIndex, 0, movedItem);
  return next;
}

export function faviconUrl(url: string, size = 64): string {
  return browser.runtime.getURL(
    `/_favicon/?pageUrl=${encodeURIComponent(url)}&size=${size}`,
  );
}

export function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.floor(Math.max(0, totalSeconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface LocalDateRange {
  start: string;
  end: string;
}

export function localWeekRange(reference = new Date()): LocalDateRange {
  const start = new Date(reference);
  start.setHours(12, 0, 0, 0);
  const day = start.getDay() || 7;
  start.setDate(start.getDate() - day + 1);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start: localDateKey(start), end: localDateKey(end) };
}

export function localMonthRange(reference = new Date()): LocalDateRange {
  const start = new Date(reference.getFullYear(), reference.getMonth(), 1, 12);
  const end = new Date(reference.getFullYear(), reference.getMonth() + 1, 0, 12);
  return { start: localDateKey(start), end: localDateKey(end) };
}

function shortcutParts(event: KeyboardEvent): { modifiers: string[]; key: string } {
  const modifiers = [
    event.ctrlKey ? 'Ctrl' : '',
    event.altKey ? 'Alt' : '',
    event.shiftKey ? 'Shift' : '',
    event.metaKey ? 'Meta' : '',
  ].filter(Boolean);
  const key = event.code === 'Space'
    ? 'Space'
    : event.key.length === 1
      ? event.key.toLocaleUpperCase('tr-TR')
      : event.key;
  return { modifiers, key };
}

export function shortcutFromEvent(event: KeyboardEvent): string | null {
  const ignoredKeys = new Set(['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'Tab']);
  if (ignoredKeys.has(event.key)) return null;

  const { modifiers, key } = shortcutParts(event);
  const isFunctionKey = /^F([1-9]|1[0-2])$/.test(key);
  const isDirectKey = /^[A-ZÇĞİÖŞÜ0-9]$/u.test(key) || key === 'Space';
  if (modifiers.length === 0 && !isFunctionKey && !isDirectKey) return null;

  return [...modifiers, key].join('+');
}

export function singleKeyFromEvent(event: KeyboardEvent): string | null {
  const modifierKeys: Record<string, string> = {
    Control: 'Ctrl',
    Shift: 'Shift',
    Alt: 'Alt',
    Meta: 'Meta',
  };
  const modifierKey = modifierKeys[event.key];
  if (modifierKey) return modifierKey;
  if (event.key === 'Tab' || event.key === 'CapsLock') return null;
  if (event.code === 'Space') return 'Space';

  const key = event.key.length === 1
    ? event.key.toLocaleUpperCase('tr-TR')
    : event.key;
  const isFunctionKey = /^F([1-9]|1[0-2])$/.test(key);
  const isDirectKey = /^[A-ZÇĞİÖŞÜ0-9]$/u.test(key);
  return isFunctionKey || isDirectKey ? key : null;
}

export function eventShortcut(event: KeyboardEvent): string {
  const { modifiers, key } = shortcutParts(event);
  return [...modifiers, key].join('+');
}

export function numberShortcutIndex(event: KeyboardEvent): number | null {
  if (
    event.ctrlKey
    || event.altKey
    || event.shiftKey
    || event.metaKey
    || event.isComposing
    || event.repeat
    || !/^[1-9]$/.test(event.key)
  ) return null;

  return Number(event.key) - 1;
}

export function formatShortcut(shortcut: string): string {
  return shortcut === 'Space' ? 'Boşluk' : shortcut;
}
