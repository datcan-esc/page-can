import { browser } from 'wxt/browser';
import {
  EMPTY_NOTES_STORE,
  NOTES_STORE_KEY,
  createFolder,
  createNote,
  deleteFolder,
  deleteNote,
  loadNotesStore,
  mergeRemoteStore,
  normalizeNotesStore,
  restoreNote,
  saveNotesStore,
  sortNotes,
  updateFolder,
  updateNote,
  type Note,
  type NoteFolder,
  type NotesStore,
} from '../../lib/notes-store';

const SAVE_DELAY_MS = 400;

/**
 * Single in-memory copy of the notes, shared by the dashboard card and the
 * notes dialog. Edits update memory immediately and are written to storage
 * after a short pause; other new-tab pages pick them up via storage.onChanged.
 */
class NotesState {
  store = $state<NotesStore>(structuredClone(EMPTY_NOTES_STORE));
  loaded = $state(false);
  saveError = $state('');
  /**
   * 'pending': typed but not yet written; 'saved': last write succeeded
   * (shown briefly as success); 'idle': nothing to report.
   */
  saveStatus = $state<'idle' | 'pending' | 'saving' | 'saved' | 'error'>('idle');
  /** Explorer folders the user has opened; kept for the lifetime of the tab. */
  expandedFolders = $state<Set<string>>(new Set());
  /** Note currently being typed into; protected from remote overwrites. */
  editingId: string | null = null;

  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private lastWritten = '';
  private started = false;

  get sorted(): Note[] {
    return sortNotes(this.store.notes);
  }

  async start() {
    if (this.started) return;
    this.started = true;
    browser.storage.onChanged.addListener(this.handleStorageChange);
    window.addEventListener('pagehide', this.flush);
    document.addEventListener('visibilitychange', this.handleVisibility);
    void this.removeLegacyData();
    try {
      this.store = await loadNotesStore();
    } catch (error) {
      this.saveError = error instanceof Error ? error.message : 'Notlar yüklenemedi.';
    } finally {
      this.loaded = true;
    }
  }

  /** The old file-based notes kept a folder handle and UI state; they're unused now. */
  private async removeLegacyData() {
    try {
      await browser.storage.local.remove(['scratchpadText', 'notesUiState']);
      indexedDB.deleteDatabase('page-can-notes');
    } catch {
      // Best effort only.
    }
  }

  // ---------- notes ----------

  create(folderId: string | null = null, body = ''): Note {
    const result = createNote(this.store, { folderId, body });
    this.commit(result.store, true);
    return result.note;
  }

  edit(id: string, body: string) {
    this.editingId = id;
    this.commit(updateNote(this.store, id, { body }));
  }

  move(id: string, folderId: string | null) {
    this.commit(updateNote(this.store, id, { folderId }), true);
  }

  togglePin(id: string) {
    const note = this.store.notes.find((item) => item.id === id);
    if (note) this.commit(updateNote(this.store, id, { pinned: !note.pinned }), true);
  }

  /** Returns the removed note so the caller can offer "Geri al". */
  remove(id: string): Note | null {
    const note = this.store.notes.find((item) => item.id === id) ?? null;
    if (!note) return null;
    if (this.editingId === id) this.editingId = null;
    this.commit(deleteNote(this.store, id), true);
    return note;
  }

  restore(note: Note) {
    this.commit(restoreNote(this.store, note), true);
  }

  snapshot(): NotesStore {
    return $state.snapshot(this.store) as NotesStore;
  }

  restoreSnapshot(snapshot: NotesStore) {
    this.commit(snapshot, true);
  }

  setLast(id: string | null) {
    if (this.store.lastNoteId === id) return;
    this.commit({ ...this.store, lastNoteId: id });
  }

  // ---------- folders ----------

  createFolder(name: string): NoteFolder {
    const result = createFolder(this.store, name);
    this.commit(result.store, true);
    return result.folder;
  }

  updateFolder(id: string, patch: Partial<Pick<NoteFolder, 'name' | 'color'>>) {
    this.commit(updateFolder(this.store, id, patch), true);
  }

  removeFolder(id: string) {
    this.commit(deleteFolder(this.store, id), true);
  }

  // ---------- persistence ----------

  private commit(next: NotesStore, immediate = false) {
    this.store = next;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    if (immediate) {
      void this.persist();
      return;
    }
    this.saveStatus = 'pending';
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.persist();
    }, SAVE_DELAY_MS);
  }

  flush = () => {
    if (!this.saveTimer) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    void this.persist();
  };

  private savedTimer: ReturnType<typeof setTimeout> | null = null;

  private async persist() {
    const snapshot = this.snapshot();
    this.lastWritten = JSON.stringify(snapshot);
    this.saveStatus = 'saving';
    try {
      await saveNotesStore(snapshot);
      this.saveError = '';
      // A newer edit may have queued while we were writing.
      if (this.saveTimer) return;
      this.saveStatus = 'saved';
      if (this.savedTimer) clearTimeout(this.savedTimer);
      this.savedTimer = setTimeout(() => {
        if (this.saveStatus === 'saved') this.saveStatus = 'idle';
      }, 2_500);
    } catch (error) {
      this.saveStatus = 'error';
      this.saveError = error instanceof Error && /quota/iu.test(error.message)
        ? 'Depolama alanı doldu. Not kaydedilemedi.'
        : 'Not kaydedilemedi.';
    }
  }

  private handleVisibility = () => {
    if (document.visibilityState === 'hidden') this.flush();
  };

  private handleStorageChange = (
    changes: Record<string, { newValue?: unknown }>,
    areaName: string,
  ) => {
    if (areaName !== 'local' || !(NOTES_STORE_KEY in changes)) return;
    const raw = changes[NOTES_STORE_KEY].newValue;
    const remote = normalizeNotesStore(raw);
    if (JSON.stringify(remote) === this.lastWritten) return;
    // Our own pending edit wins over the other tab for the note being typed.
    const pending = Boolean(this.saveTimer);
    this.store = mergeRemoteStore(remote, this.store, pending ? this.editingId : null);
  };
}

export const notesState = new NotesState();
