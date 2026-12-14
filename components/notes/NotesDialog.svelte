<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import type { NoteFolder } from '../../lib/notes-store';
  import { buildNotesTree } from '../../lib/notes-tree';
  import { exportNotesToFolder, pickFolder, supportsFolderAccess } from '../../lib/notes-transfer';
  import Dialog from '../ui/Dialog.svelte';
  import NotesEditor from './NotesEditor.svelte';
  import NotesExplorer from './NotesExplorer.svelte';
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

  let explorer = $state<NotesExplorer>();
  let editor = $state<NotesEditor>();
  let query = $state('');
  let selectedId = $state<string | null>(null);
  let toast = $state<{ text: string; undo?: () => void } | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  const store = $derived(notesState.store);
  const selected = $derived(store.notes.find((note) => note.id === selectedId) ?? null);

  onMount(async () => {
    await notesState.start();
    if (initialNoteId === 'new') {
      createNote(null);
      return;
    }
    const preferred = initialNoteId || notesState.store.lastNoteId;
    const initial = notesState.store.notes.find((note) => note.id === preferred) ?? notesState.sorted[0] ?? null;
    if (initial) select(initial.id, true);
    else createNote(null);
  });

  onDestroy(() => {
    dropIfEmpty(selectedId);
    notesState.flush();
    if (toastTimer) clearTimeout(toastTimer);
  });

  /** Empty notes are thrown away when you leave them, so blank notes never pile up. */
  function dropIfEmpty(id: string | null) {
    const note = id ? notesState.store.notes.find((item) => item.id === id) : null;
    if (note && !note.body.trim()) notesState.remove(note.id);
  }

  function select(id: string, focusEditor: boolean) {
    if (id !== selectedId) dropIfEmpty(selectedId);
    selectedId = id;
    notesState.setLast(id);
    explorer?.reveal(id);
    if (focusEditor) void tick().then(() => editor?.focus('auto'));
  }

  function createNote(folderId: string | null | undefined) {
    dropIfEmpty(selectedId);
    // ⌘N creates next to the current note, like a file explorer.
    const target = folderId === undefined ? selected?.folderId ?? null : folderId;
    query = '';
    const note = notesState.create(target);
    selectedId = note.id;
    explorer?.reveal(note.id);
    void tick().then(() => editor?.focus('title'));
  }

  function deleteNote(id: string) {
    const order = buildNotesTree(notesState.store, notesState.expandedFolders, query)
      .flatMap((row) => (row.kind === 'note' ? [row.note.id] : []));
    const index = order.indexOf(id);
    const removed = notesState.remove(id);
    if (!removed) return;
    if (selectedId === id) {
      const remaining = order.filter((item) => item !== id);
      selectedId = remaining[index] ?? remaining[index - 1] ?? null;
    }
    if (removed.body.trim()) {
      showToast('Not silindi', () => {
        notesState.restore(removed);
        selectedId = removed.id;
        explorer?.reveal(removed.id);
      });
    }
  }

  function deleteFolder(folder: NoteFolder) {
    const count = notesState.store.notes.filter((note) => note.folderId === folder.id).length;
    const snapshot = notesState.snapshot();
    notesState.removeFolder(folder.id);
    showToast(
      count ? `“${folder.name}” silindi · ${count} not Klasörsüz'e taşındı` : `“${folder.name}” silindi`,
      () => notesState.restoreSnapshot(snapshot),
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

  function isTyping(target: EventTarget | null): boolean {
    return target instanceof HTMLElement
      && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.defaultPrevented || event.isComposing) return;
    const mod = event.metaKey || event.ctrlKey;
    if (!mod) return;
    const key = event.key.toLocaleLowerCase('en-US');
    if (key === 'n' && !event.shiftKey) {
      event.preventDefault();
      createNote(undefined);
    } else if (key === 'n' && event.shiftKey) {
      event.preventDefault();
      void explorer?.startFolderCreate();
    } else if (key === 'f') {
      event.preventDefault();
      explorer?.focusSearch();
    } else if (key === 'z' && toast?.undo && !isTyping(event.target)) {
      event.preventDefault();
      undoToast();
    } else if (event.shiftKey && key === 'p' && selected) {
      event.preventDefault();
      notesState.togglePin(selected.id);
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<Dialog bare title="Notlar" class="notes-panel" backdropClass="notes-backdrop" {onClose}>
  <h2 class="visually-hidden">Notlar</h2>
  <div class="notes-workspace">
    <NotesExplorer
      bind:this={explorer}
      bind:expanded={notesState.expandedFolders}
      bind:query
      {store}
      {selectedId}
      onSelect={select}
      onCreateNote={createNote}
      onDeleteNote={deleteNote}
      onTogglePin={(id) => notesState.togglePin(id)}
      onMoveNote={(id, folderId) => notesState.move(id, folderId)}
      onCreateFolder={(name) => notesState.createFolder(name)}
      onRenameFolder={(id, name) => notesState.updateFolder(id, { name })}
      onFolderColor={(id, color) => notesState.updateFolder(id, { color })}
      onDeleteFolder={deleteFolder}
      onExport={() => void exportNotes()}
    />
    <NotesEditor
      bind:this={editor}
      note={selected}
      folders={store.folders}
      saveStatus={notesState.saveStatus}
      saveError={notesState.saveError}
      onInput={(body) => { if (selected) notesState.edit(selected.id, body); }}
      onMove={(folderId) => {
        if (!selected) return;
        notesState.move(selected.id, folderId);
        explorer?.reveal(selected.id);
      }}
      onTogglePin={() => { if (selected) notesState.togglePin(selected.id); }}
      onDelete={() => { if (selected) deleteNote(selected.id); }}
      onCreate={() => createNote(null)}
      {onClose}
      onEscape={() => void explorer?.focusTree()}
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
