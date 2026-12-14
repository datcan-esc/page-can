import { FAVORITE_CARD_LIMIT } from './display-limits';
import type { Favorite, FavoriteSite } from './types';
import { createId } from './utils';

export interface FavoritePreset {
  id: string;
  name: string;
  url: string;
}

/** One-click suggestions in the favorites "Ekle" menu, in display order (3×3). */
export const FAVORITE_PRESETS: FavoritePreset[] = [
  { id: 'youtube', name: 'YouTube', url: 'https://www.youtube.com/' },
  { id: 'youtube-music', name: 'YT Music', url: 'https://music.youtube.com/' },
  { id: 'reddit', name: 'Reddit', url: 'https://www.reddit.com/' },
  { id: 'github', name: 'GitHub', url: 'https://github.com/' },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai/' },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chatgpt.com/' },
  { id: 'google-drive', name: 'Drive', url: 'https://drive.google.com/' },
  { id: 'gmail', name: 'Gmail', url: 'https://mail.google.com/' },
  { id: 'outlook', name: 'Outlook', url: 'https://outlook.live.com/' },
];

/**
 * Sites whose root /favicon.ico is missing or blocked, mapped to a stable icon
 * served by the site or its owner's static CDN. Used only when Chrome's favicon
 * cache doesn't know the site yet.
 */
const ICON_OVERRIDES: Record<string, string> = {
  'outlook.live.com': 'https://outlook.live.com/owa/favicon.ico',
  // Signed-out requests to these redirect to a login page instead of an icon.
  'mail.google.com': 'https://ssl.gstatic.com/images/branding/product/1x/gmail_2020q4_32dp.png',
  'drive.google.com': 'https://ssl.gstatic.com/images/branding/product/1x/drive_2020q4_32dp.png',
};

function host(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

export function iconOverrideFor(url: string): string {
  return ICON_OVERRIDES[host(url)] ?? '';
}

/** A site counts as already added if any favorite (or folder app) points at the same host. */
export function hasPresetSite(favorites: Favorite[], preset: FavoritePreset): boolean {
  const target = host(preset.url);
  return favorites.some((item) => item.kind === 'site'
    ? host(item.url) === target
    : item.apps.some((app) => host(app.url) === target));
}

/** Appends the presets that aren't present yet, without exceeding the card limit. */
export function addPresetFavorites(
  favorites: Favorite[],
  presets: FavoritePreset[],
  now = Date.now(),
): Favorite[] {
  const next = [...favorites];
  for (const preset of presets) {
    if (next.length >= FAVORITE_CARD_LIMIT) break;
    if (hasPresetSite(next, preset)) continue;
    const site: FavoriteSite = {
      kind: 'site',
      id: createId('favorite'),
      name: preset.name,
      url: preset.url,
      shortcut: '',
      createdAt: now,
    };
    next.push(site);
  }
  return next;
}
