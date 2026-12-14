/**
 * Ranking for the ⌘K command palette. Pure and UI-free so it can be tested.
 */

export type PaletteGroup = 'Hızlı ekle' | 'Eylemler' | 'Favoriler' | 'Notlar' | 'Görevler' | 'Yer imleri';

export const PALETTE_GROUP_ORDER: PaletteGroup[] = [
  'Hızlı ekle',
  'Eylemler',
  'Favoriler',
  'Notlar',
  'Görevler',
  'Yer imleri',
];

export interface PaletteItem {
  id: string;
  group: PaletteGroup;
  title: string;
  subtitle?: string;
  /** Extra words that should match but aren't shown (e.g. "pomodoro" for the timer). */
  keywords?: string;
  icon: string;
  shortcut?: string;
  run: () => void;
}

const GROUP_LIMITS: Record<PaletteGroup, number> = {
  'Hızlı ekle': 2,
  Eylemler: 8,
  Favoriler: 6,
  Notlar: 6,
  Görevler: 5,
  'Yer imleri': 8,
};

const QUICK_ADD_SCORE = 30;

/** Groups shown when the query is empty. */
const EMPTY_QUERY_GROUPS = new Set<PaletteGroup>(['Eylemler', 'Favoriler', 'Notlar']);
const EMPTY_QUERY_LIMITS: Partial<Record<PaletteGroup, number>> = { Favoriler: 4, Notlar: 3 };

export function normalizeSearch(value: string): string {
  return value
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/ı/gu, 'i')
    .trim();
}

function isSubsequence(needle: string, haystack: string): boolean {
  let index = 0;
  for (const character of haystack) {
    if (character === needle[index]) index += 1;
    if (index === needle.length) return true;
  }
  return needle.length === 0;
}

/** 0 means "no match". Higher is better. */
export function scoreItem(item: Pick<PaletteItem, 'title' | 'subtitle' | 'keywords'>, query: string): number {
  const needle = normalizeSearch(query);
  if (!needle) return 1;
  const title = normalizeSearch(item.title);
  if (title === needle) return 100;
  if (title.startsWith(needle)) return 90;
  if (title.split(/[\s\-_/.]+/u).some((word) => word.startsWith(needle))) return 75;
  if (title.includes(needle)) return 60;
  const extra = normalizeSearch(`${item.keywords ?? ''} ${item.subtitle ?? ''}`);
  if (extra.split(/[\s\-_/.]+/u).some((word) => word.startsWith(needle))) return 45;
  if (extra.includes(needle)) return 35;
  if (needle.length >= 2 && isSubsequence(needle.replace(/\s+/gu, ''), title.replace(/\s+/gu, ''))) return 15;
  return 0;
}

export interface RankedGroup {
  group: PaletteGroup;
  items: PaletteItem[];
}

export function rankPalette(items: PaletteItem[], query: string): RankedGroup[] {
  const hasQuery = Boolean(query.trim());
  const buckets = new Map<PaletteGroup, Array<{ item: PaletteItem; score: number; index: number }>>();
  items.forEach((item, index) => {
    if (!hasQuery && !EMPTY_QUERY_GROUPS.has(item.group)) return;
    // Quick-add items echo the query itself, so they always qualify.
    const score = item.group === 'Hızlı ekle' ? QUICK_ADD_SCORE : scoreItem(item, query);
    if (!score) return;
    const bucket = buckets.get(item.group) ?? [];
    bucket.push({ item, score, index });
    buckets.set(item.group, bucket);
  });

  const groups = PALETTE_GROUP_ORDER.flatMap((group) => {
    const bucket = buckets.get(group);
    if (!bucket?.length) return [];
    const limit = hasQuery ? GROUP_LIMITS[group] : EMPTY_QUERY_LIMITS[group] ?? GROUP_LIMITS[group];
    const ranked = bucket.sort((left, right) => right.score - left.score || left.index - right.index);
    return [{ group, best: ranked[0]?.score ?? 0, items: ranked.slice(0, limit).map((entry) => entry.item) }];
  });

  // With a query, the group holding the best match comes first, so Enter picks it.
  // "Hızlı ekle" ranks like a weak match: it beats loose fuzzy hits (typing a
  // sentence to add as a task) but loses to real title/keyword matches.
  if (hasQuery) {
    const weight = (entry: { group: PaletteGroup; best: number }) =>
      entry.group === 'Hızlı ekle' ? QUICK_ADD_SCORE : entry.best;
    groups.sort((left, right) => weight(right) - weight(left));
  }
  return groups.map(({ group, items }) => ({ group, items }));
}
