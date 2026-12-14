import { sortFolders, sortNotes, type Note, type NoteFolder, type NotesStore } from './notes-store';
import { normalizeSearch } from './command-palette';

/**
 * Flattened, VS Code-style explorer rows: folders first (collapsible), their
 * notes nested under them, then loose notes at the root.
 */
export type NotesTreeRow =
  | { kind: 'folder'; key: string; folder: NoteFolder; count: number; expanded: boolean }
  | { kind: 'note'; key: string; note: Note; depth: 0 | 1 };

export function folderRowKey(id: string): string {
  return `folder:${id}`;
}

export function noteRowKey(id: string): string {
  return `note:${id}`;
}

function noteMatches(note: Note, needle: string): boolean {
  return normalizeSearch(note.body).includes(needle);
}

export function buildNotesTree(
  store: Pick<NotesStore, 'notes' | 'folders'>,
  expanded: ReadonlySet<string>,
  query = '',
): NotesTreeRow[] {
  const needle = normalizeSearch(query);
  const searching = Boolean(needle);
  const byFolder = new Map<string, Note[]>();
  const loose: Note[] = [];
  for (const note of sortNotes(store.notes)) {
    if (note.folderId) {
      const list = byFolder.get(note.folderId) ?? [];
      list.push(note);
      byFolder.set(note.folderId, list);
    } else {
      loose.push(note);
    }
  }

  const rows: NotesTreeRow[] = [];
  for (const folder of sortFolders(store.folders)) {
    const notes = byFolder.get(folder.id) ?? [];
    const folderNameMatches = searching && normalizeSearch(folder.name).includes(needle);
    const visibleNotes = searching && !folderNameMatches
      ? notes.filter((note) => noteMatches(note, needle))
      : notes;
    if (searching && !folderNameMatches && !visibleNotes.length) continue;
    // While searching, folders with hits open automatically.
    const isExpanded = searching || expanded.has(folder.id);
    rows.push({ kind: 'folder', key: folderRowKey(folder.id), folder, count: notes.length, expanded: isExpanded });
    if (!isExpanded) continue;
    for (const note of visibleNotes) rows.push({ kind: 'note', key: noteRowKey(note.id), note, depth: 1 });
  }

  for (const note of searching ? loose.filter((item) => noteMatches(item, needle)) : loose) {
    rows.push({ kind: 'note', key: noteRowKey(note.id), note, depth: 0 });
  }
  return rows;
}
