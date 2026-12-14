import { browser } from 'wxt/browser';
import { getWallpaper, removeWallpaper, saveWallpaper } from './wallpaper';

export interface BackupFile {
  app: 'page-can';
  format: 1;
  createdAt: string;
  sync: Record<string, unknown>;
  local: Record<string, unknown>;
  wallpaper?: string;
}

const BACKUP_FIELDS = ['app', 'format', 'createdAt', 'sync', 'local', 'wallpaper'];
const WALLPAPER_DATA_URL = /^data:([\w.+-]+\/[\w.+-]+);base64,((?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?)$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isJsonValue(value: unknown): boolean {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJsonValue);
  return isRecord(value) && Object.values(value).every(isJsonValue);
}

function validateBackup(value: unknown): asserts value is BackupFile {
  if (
    !isRecord(value)
    || Object.keys(value).some((key) => !BACKUP_FIELDS.includes(key))
    || value.app !== 'page-can'
    || value.format !== 1
    || typeof value.createdAt !== 'string'
    || !Number.isFinite(Date.parse(value.createdAt))
    || new Date(value.createdAt).toISOString() !== value.createdAt
    || !isRecord(value.sync)
    || !isRecord(value.local)
    || !isJsonValue(value.sync)
    || !isJsonValue(value.local)
  ) {
    throw new Error('Geçersiz page-can yedeği. Dosya biçimini ve sürümünü kontrol edin.');
  }

  if (Object.hasOwn(value, 'wallpaper')) {
    const match = typeof value.wallpaper === 'string'
      ? WALLPAPER_DATA_URL.exec(value.wallpaper)
      : null;
    if (!match || btoa(atob(match[2]!)) !== match[2]) {
      throw new Error('Yedekteki duvar kâğıdı verisi geçersiz.');
    }
  }
}

async function wallpaperDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunks: string[] = [];
  for (let index = 0; index < bytes.length; index += 8192) {
    chunks.push(String.fromCharCode(...bytes.subarray(index, index + 8192)));
  }
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(chunks.join(''))}`;
}

export async function createBackup(): Promise<BackupFile> {
  const [sync, local, wallpaper] = await Promise.all([
    browser.storage.sync.get(null),
    browser.storage.local.get(null),
    getWallpaper(),
  ]);
  const file: BackupFile = {
    app: 'page-can',
    format: 1,
    createdAt: new Date().toISOString(),
    sync,
    local,
  };
  if (wallpaper) file.wallpaper = await wallpaperDataUrl(wallpaper);
  return file;
}

export function parseBackup(text: string): BackupFile {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('Yedek dosyası okunamadı. Geçerli bir JSON dosyası seçin.');
  }
  validateBackup(value);
  return value;
}

async function replaceArea(
  area: Pick<typeof browser.storage.local, "get" | "set" | "remove">,
  values: Record<string, unknown>,
): Promise<void> {
  const current = await area.get(null);
  await area.set(values);
  const stale = Object.keys(current).filter((key) => !Object.hasOwn(values, key));
  if (stale.length) await area.remove(stale);
}

export async function restoreBackup(file: BackupFile): Promise<void> {
  validateBackup(file);
  let wallpaper: Blob | undefined;
  if (file.wallpaper !== undefined) {
    const match = WALLPAPER_DATA_URL.exec(file.wallpaper)!;
    const bytes = Uint8Array.from(atob(match[2]!), (character) => character.charCodeAt(0));
    wallpaper = new Blob([bytes], { type: match[1] });
  }

  // Write first, then drop keys the backup doesn't have, so a failed write
  // (e.g. quota) never leaves the user with empty storage.
  await replaceArea(browser.storage.sync, file.sync);
  await replaceArea(browser.storage.local, file.local);
  if (wallpaper) {
    await saveWallpaper(wallpaper);
  } else {
    await removeWallpaper();
  }
}
