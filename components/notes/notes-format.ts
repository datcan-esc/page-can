import type { NoteFolderColor } from '../../lib/notes-store';

export type NotesFilter = { kind: 'all' } | { kind: 'folder'; id: string } | { kind: 'loose' };

export const FOLDER_COLOR_OPTIONS: Array<{ id: NoteFolderColor; label: string }> = [
  { id: 'neutral', label: 'Varsayılan' },
  { id: 'blue', label: 'Mavi' },
  { id: 'purple', label: 'Mor' },
  { id: 'pink', label: 'Pembe' },
  { id: 'red', label: 'Kırmızı' },
  { id: 'orange', label: 'Turuncu' },
  { id: 'yellow', label: 'Sarı' },
  { id: 'green', label: 'Yeşil' },
];

const timeFormat = new Intl.DateTimeFormat('tr-TR', { hour: '2-digit', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' });
const yearFormat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });

export function formatNoteTime(timestamp: number, now = new Date()): string {
  const date = new Date(timestamp);
  if (date.toDateString() === now.toDateString()) return timeFormat.format(date);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Dün';
  return date.getFullYear() === now.getFullYear() ? dayFormat.format(date) : yearFormat.format(date);
}
