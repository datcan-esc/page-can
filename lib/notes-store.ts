import { browser } from 'wxt/browser';
import { createId } from './utils';

/**
 * Notes live inside the extension (chrome.storage.local). A note's identity is
 * its id, never its title, so renames and duplicate titles can't collide. The
 * title is derived from the first non-empty line of the body, like Apple Notes.
 */

export const NOTES_STORE_KEY = 'notesStore';
export const NOTE_BODY_LIMIT = 200_000;
export const NOTE_FOLDER_NAME_LIMIT = 60;
export const UNTITLED_NOTE = 'Yeni not';

export const NOTE_FOLDER_COLORS = [
  'neutral',
  'blue',
  'purple',
  'pink',
  'red',
  'orange',
  'yellow',
  'green',
] as const;
export type NoteFolderColor = typeof NOTE_FOLDER_COLORS[number];

export interface Note {
  id: string;
  body: string;
  folderId: string | null;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface NoteFolder {
  id: string;
  name: string;
  color: NoteFolderColor;
}

export interface NotesStore {
  version: 1;
  notes: Note[];
  folders: NoteFolder[];
  lastNoteId: string | null;
}

export const EMPTY_NOTES_STORE: NotesStore = {
  version: 1,
  notes: [],
  folders: [],
  lastNoteId: null,
};

const colorSet = new Set<string>(NOTE_FOLDER_COLORS);

export function noteTitle(note: Pick<Note, 'body'>): string {
  for (const line of note.body.split('\n')) {
    const trimmed = line.trim().replace(/^#+\s*/u, '').trim();
    if (trimmed) return [...trimmed].slice(0, 120).join('');
  }
  return UNTITLED_NOTE;
}

export function notePreview(note: Pick<Note, 'body'>): string {
  const lines = note.body.split('\n').map((line) => line.trim()).filter(Boolean);
  return lines.slice(1).join(' ').slice(0, 160);
}

export function normalizeNoteBody(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\r\n?/gu, '\n').slice(0, NOTE_BODY_LIMIT);
}

export function normalizeFolderName(value: unknown): string {
  const raw = typeof value === 'string' ? value : '';
  const name = [...raw.replace(/\s+/gu, ' ').trim()].slice(0, NOTE_FOLDER_NAME_LIMIT).join('');
  return name || 'Yeni klasör';
}

function finiteTime(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

export function normalizeNotesStore(value: unknown): NotesStore {
  if (!value || typeof value !== 'object') return structuredClone(EMPTY_NOTES_STORE);
  const source = value as Partial<NotesStore>;
  const folders: NoteFolder[] = [];
  const folderIds = new Set<string>();
  for (const raw of Array.isArray(source.folders) ? source.folders : []) {
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id) continue;
    if (folderIds.has(raw.id)) continue;
    folderIds.add(raw.id);
    folders.push({
      id: raw.id,
      name: normalizeFolderName(raw.name),
      color: colorSet.has(raw.color) ? raw.color : 'neutral',
    });
  }

  const now = Date.now();
  const notes: Note[] = [];
  const noteIds = new Set<string>();
  for (const raw of Array.isArray(source.notes) ? source.notes : []) {
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id) continue;
    if (noteIds.has(raw.id)) continue;
    noteIds.add(raw.id);
    const createdAt = finiteTime(raw.createdAt, now);
    notes.push({
      id: raw.id,
      body: normalizeNoteBody(raw.body),
      folderId: typeof raw.folderId === 'string' && folderIds.has(raw.folderId) ? raw.folderId : null,
      pinned: raw.pinned === true,
      createdAt,
      updatedAt: finiteTime(raw.updatedAt, createdAt),
    });
  }

  return {
    version: 1,
    notes,
    folders,
    lastNoteId: typeof source.lastNoteId === 'string' && noteIds.has(source.lastNoteId)
      ? source.lastNoteId
      : null,
  };
}

/** Pinned first, then most recently edited. */
export function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort((left, right) =>
    Number(right.pinned) - Number(left.pinned) || right.updatedAt - left.updatedAt);
}

export function sortFolders(folders: NoteFolder[]): NoteFolder[] {
  return [...folders].sort((left, right) => left.name.localeCompare(right.name, 'tr'));
}

export function searchNotes(notes: Note[], query: string): Note[] {
  const needle = query.trim().toLocaleLowerCase('tr-TR');
  if (!needle) return notes;
  return notes.filter((note) => note.body.toLocaleLowerCase('tr-TR').includes(needle));
}

export async function loadNotesStore(): Promise<NotesStore> {
  const result = await browser.storage.local.get(NOTES_STORE_KEY);
  return normalizeNotesStore(result[NOTES_STORE_KEY]);
}

export async function saveNotesStore(store: NotesStore): Promise<void> {
  await browser.storage.local.set({ [NOTES_STORE_KEY]: normalizeNotesStore(store) });
}

// ---------- pure mutations (return a new store) ----------

export function createNote(
  store: NotesStore,
  options: { body?: string; folderId?: string | null; now?: number } = {},
): { store: NotesStore; note: Note } {
  const now = options.now ?? Date.now();
  const folderId = options.folderId && store.folders.some((folder) => folder.id === options.folderId)
    ? options.folderId
    : null;
  const note: Note = {
    id: createId('note'),
    body: normalizeNoteBody(options.body ?? ''),
    folderId,
    pinned: false,
    createdAt: now,
    updatedAt: now,
  };
  return { store: { ...store, notes: [note, ...store.notes], lastNoteId: note.id }, note };
}

export function updateNote(
  store: NotesStore,
  id: string,
  patch: Partial<Pick<Note, 'body' | 'folderId' | 'pinned'>>,
  now = Date.now(),
): NotesStore {
  return {
    ...store,
    notes: store.notes.map((note) => {
      if (note.id !== id) return note;
      const next = { ...note };
      if (patch.body !== undefined) next.body = normalizeNoteBody(patch.body);
      if (patch.folderId !== undefined) {
        next.folderId = patch.folderId && store.folders.some((folder) => folder.id === patch.folderId)
          ? patch.folderId
          : null;
      }
      if (patch.pinned !== undefined) next.pinned = patch.pinned;
      // Pin toggles shouldn't reorder by recency.
      if (patch.body !== undefined || patch.folderId !== undefined) next.updatedAt = now;
      return next;
    }),
  };
}

export function deleteNote(store: NotesStore, id: string): NotesStore {
  return {
    ...store,
    notes: store.notes.filter((note) => note.id !== id),
    lastNoteId: store.lastNoteId === id ? null : store.lastNoteId,
  };
}

export function restoreNote(store: NotesStore, note: Note): NotesStore {
  if (store.notes.some((item) => item.id === note.id)) return store;
  const folderId = note.folderId && store.folders.some((folder) => folder.id === note.folderId)
    ? note.folderId
    : null;
  return { ...store, notes: [{ ...note, folderId }, ...store.notes] };
}

export function createFolder(
  store: NotesStore,
  name: string,
): { store: NotesStore; folder: NoteFolder } {
  const folder: NoteFolder = { id: createId('folder'), name: normalizeFolderName(name), color: 'neutral' };
  return { store: { ...store, folders: [...store.folders, folder] }, folder };
}

export function updateFolder(
  store: NotesStore,
  id: string,
  patch: Partial<Pick<NoteFolder, 'name' | 'color'>>,
): NotesStore {
  return {
    ...store,
    folders: store.folders.map((folder) => folder.id !== id ? folder : {
      ...folder,
      name: patch.name !== undefined ? normalizeFolderName(patch.name) : folder.name,
      color: patch.color && colorSet.has(patch.color) ? patch.color : folder.color,
    }),
  };
}

/** Deleting a folder never deletes notes; they move to "Klasörsüz". */
export function deleteFolder(store: NotesStore, id: string): NotesStore {
  return {
    ...store,
    folders: store.folders.filter((folder) => folder.id !== id),
    notes: store.notes.map((note) => note.folderId === id ? { ...note, folderId: null } : note),
  };
}

/**
 * Merge a store written by another tab with local unsaved edits. The note being
 * edited locally wins; everything else comes from the remote copy.
 */
export function mergeRemoteStore(remote: NotesStore, local: NotesStore, editingId: string | null): NotesStore {
  if (!editingId) return remote;
  const mine = local.notes.find((note) => note.id === editingId);
  if (!mine) return remote;
  const theirs = remote.notes.find((note) => note.id === editingId);
  if (!theirs) return { ...remote, notes: [mine, ...remote.notes] };
  if (theirs.updatedAt > mine.updatedAt) return remote;
  return { ...remote, notes: remote.notes.map((note) => note.id === editingId ? mine : note) };
}

// ---------- export helpers ----------

const INVALID_FILE_CHARS = /[<>:"/\\|?*\u0000-\u001f]/gu;

export function safeFileName(title: string): string {
  const cleaned = title.replace(INVALID_FILE_CHARS, ' ').replace(/\s+/gu, ' ').trim()
    .replace(/^[. ]+|[. ]+$/gu, '');
  return [...(cleaned || UNTITLED_NOTE)].slice(0, 80).join('');
}

export function uniqueName(base: string, taken: Set<string>, extension = ''): string {
  let candidate = `${base}${extension}`;
  for (let index = 2; taken.has(candidate.toLocaleLowerCase('tr-TR')); index += 1) {
    candidate = `${base} (${index})${extension}`;
  }
  taken.add(candidate.toLocaleLowerCase('tr-TR'));
  return candidate;
}

/** Plan of files to write when exporting: [folderName | null, fileName, body]. */
export function exportPlan(store: NotesStore): Array<{ folder: string | null; fileName: string; body: string }> {
  const folderNames = new Map<string, string>();
  const takenFolders = new Set<string>();
  for (const folder of sortFolders(store.folders)) {
    folderNames.set(folder.id, uniqueName(safeFileName(folder.name), takenFolders));
  }
  const takenByFolder = new Map<string | null, Set<string>>();
  return sortNotes(store.notes).map((note) => {
    const folder = note.folderId ? folderNames.get(note.folderId) ?? null : null;
    const taken = takenByFolder.get(folder) ?? new Set<string>();
    takenByFolder.set(folder, taken);
    return {
      folder,
      fileName: uniqueName(safeFileName(noteTitle(note)), taken, '.md'),
      body: note.body,
    };
  });
}
