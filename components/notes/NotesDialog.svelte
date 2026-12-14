<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import { searchNotes, type Note, type NoteFolder } from '../../lib/notes-store';
  import { exportNotesToFolder, pickFolder, supportsFolderAccess } from '../../lib/notes-transfer';
  import Dialog from '../ui/Dialog.svelte';
  import NotesEditor from './NotesEditor.svelte';
  import NotesSidebar from './NotesSidebar.svelte';
  import type { NotesFilter } from './notes-format';
  import { notesState } from './notes-state.svelte';
  import './notes.css';

  let {
    onClose,
    initialNoteId = '',
  }: {
    onClose: () => void;
    /** Open this note; `'new'` creates one; empty opens the last note. */
    initialNoteId?: string;
  } = $props();

  let sidebar = $state<NotesSidebar>();
  let editor = $state<NotesEditor>();
  let filter = $state<NotesFilter>({ kind: 'all' });
  let query = $state('');
  let selectedId = $state<string | null>(null);
  let toast = $state<{ text: string; undo?: () => void } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  const store = $derived(notesState.store);
  const sorted = $derived(notesState.sorted);
  const folderCounts = $derived(countByFolder(store.notes));
  const looseCount = $derived(store.notes.filter((note) => !note.folderId).length);
  const visible = $derived(searchNotes(
    sorted.filter((note) =>
      filter.kind === 'all'
      || (filter.kind === 'loose' && !note.folderId)
      || (filter.kind === 'folder' && note.folderId === filter.id)),
    query,
  ));
  const selected = $derived(store.notes.find((note) => note.id === selectedId) ?? null);

  $effect(() => {
    const current = filter;
    if (current.kind === 'folder' && !store.folders.some((folder) => folder.id === current.id)) {
      filter = { kind: 'all' };
    }
  });

  function countByFolder(notes: Note[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const note of notes) {
      if (note.folderId) counts.set(note.folderId, (counts.get(note.folderId) ?? 0) + 1);
    }
    return counts;
  }

  onMount(async () => {
    await notesState.start();
    const store = notesState.store;
    const sorted = notesState.sorted;
    if (initialNoteId === 'new') {
      createNote();
      return;
    }
    const preferred = initialNoteId || store.lastNoteId;
    const initial = store.notes.find((note) => note.id === preferred) ?? sorted[0] ?? null;
    if (initial) {
      select(initial.id, true);
    } else {
      createNote();
    }
  });

  onDestroy(() => {
    dropIfEmpty(selectedId);
    notesState.flush();
    if (toastTimer) clearTimeout(toastTimer);
  });

  /** Empty notes are thrown away when you leave them, so "Yeni not" never piles up. */
  function dropIfEmpty(id: string | null) {
    const note = id ? notesState.store.notes.find((item) => item.id === id) : null;
    if (note && !note.body.trim()) notesState.remove(note.id);
  }

  function select(id: string, focusEditor: boolean) {
    if (id !== selectedId) dropIfEmpty(selectedId);
    selectedId = id;
    notesState.setLast(id);
    if (focusEditor) editor?.focus(true);
  }

  function createNote() {
    dropIfEmpty(selectedId);
    const folderId = filter.kind === 'folder' ? filter.id : null;
    query = '';
    const note = notesState.create(folderId);
    selectedId = note.id;
    void tick().then(() => editor?.focus());
  }

  function deleteNote(id: string) {
    const index = visible.findIndex((note) => note.id === id);
    const removed = notesState.remove(id);
    if (!removed) return;
    if (selectedId === id) {
      const remaining = visible.filter((note) => note.id !== id);
      selectedId = (remaining[index] ?? remaining[index - 1] ?? null)?.id ?? null;
    }
    if (removed.body.trim()) {
      showToast('Not silindi', () => {
        notesState.restore(removed);
        selectedId = removed.id;
      });
    }
  }

  function deleteFolder(folder: NoteFolder) {
    const count = folderCounts.get(folder.id) ?? 0;
    const snapshot = notesState.snapshot();
    notesState.removeFolder(folder.id);
    showToast(
      count ? `“${folder.name}” silindi, ${count} not Klasörsüz'e taşındı` : `“${folder.name}” silindi`,
      () => {
        // Restoring the whole snapshot is safe: it was taken a moment ago.
        notesState.restoreSnapshot(snapshot);
      },
    );
  }

  async function exportNotes() {
    if (!supportsFolderAccess()) {
      showToast('Bu tarayıcı klasöre yazmayı desteklemiyor.');
      return;
    }
    try {
      notesState.flush();
      const root = await pickFolder('readwrite', 'page-can-notes-export');
      if (!root) return;
      const result = await exportNotesToFolder(root, notesState.store);
      showToast(`${result.count} not “${result.folderName}” klasörüne aktarıldı`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Dışa aktarma başarısız oldu.');
    }
  }

  function showToast(text: string, undo?: () => void) {
    if (toastTimer) clearTimeout(toastTimer);
    toast = { text, undo };
    toastTimer = setTimeout(() => (toast = null), undo ? 6_000 : 3_500);
  }

  function undoToast() {
    toast?.undo?.();
    toast = null;
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing) return;
    const mod = event.metaKey || event.ctrlKey;
    const key = event.key.toLocaleLowerCase('tr-TR');
    if (mod && key === 'n') {
      event.preventDefault();
      createNote();
    } else if (mod && key === 'f') {
      event.preventDefault();
      sidebar?.focusSearch();
    } else if (mod && key === 'z' && toast?.undo && !isTyping(event.target)) {
      event.preventDefault();
      undoToast();
    } else if (mod && event.shiftKey && key === 'p' && selected) {
      event.preventDefault();
      notesState.togglePin(selected.id);
    }
  }

  function isTyping(target: EventTarget | null): boolean {
    return target instanceof HTMLElement
      && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<Dialog bare title="Notlar" class="notes-panel" backdropClass="notes-backdrop" {onClose}>
  <h2 class="visually-hidden">Notlar</h2>
  <div class="notes-workspace">
    <NotesSidebar
      bind:this={sidebar}
      bind:query
      notes={visible}
      folders={store.folders}
      {filter}
      {selectedId}
      allCount={store.notes.length}
      {looseCount}
      {folderCounts}
      onFilter={(next) => (filter = next)}
      onSelect={select}
      onCreate={createNote}
      onDelete={deleteNote}
      onCreateFolder={(name) => {
        const folder = notesState.createFolder(name);
        filter = { kind: 'folder', id: folder.id };
      }}
      onRenameFolder={(id, name) => notesState.updateFolder(id, { name })}
      onFolderColor={(folder, color) => notesState.updateFolder(folder.id, { color })}
      onDeleteFolder={deleteFolder}
      onExport={() => void exportNotes()}
    />
    <NotesEditor
      bind:this={editor}
      note={selected}
      folders={store.folders}
      saveError={notesState.saveError}
      onInput={(body) => selected && notesState.edit(selected.id, body)}
      onMove={(folderId) => selected && notesState.move(selected.id, folderId)}
      onTogglePin={() => selected && notesState.togglePin(selected.id)}
      onDelete={() => selected && deleteNote(selected.id)}
      onCreate={createNote}
      {onClose}
      onEscape={() => void sidebar?.focusSelected()}
    />
  </div>

  {#if toast}
    <div class="notes-toast" role="status">
      <span>{toast.text}</span>
      {#if toast.undo}
        <button type="button" class="notes-link" onclick={undoToast}>Geri al <kbd>⌘Z</kbd></button>
      {/if}
    </div>
  {/if}
</Dialog>
