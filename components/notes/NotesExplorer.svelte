<script lang="ts">
  import { tick } from 'svelte';
  import { noteTitle, type Note, type NoteFolder, type NotesStore } from '../../lib/notes-store';
  import { buildNotesTree, folderRowKey, noteRowKey, type NotesTreeRow } from '../../lib/notes-tree';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import NotesMenu, { type NotesMenuEntry } from './NotesMenu.svelte';
  import { FOLDER_COLOR_OPTIONS, formatNoteTime } from './notes-format';

  const NOTE_DRAG_TYPE = 'application/x-page-can-note';

  let {
    store,
    selectedId,
    expanded = $bindable(),
    query = $bindable(),
    onSelect,
    onCreateNote,
    onDeleteNote,
    onTogglePin,
    onMoveNote,
    onCreateFolder,
    onRenameFolder,
    onFolderColor,
    onDeleteFolder,
    onExport,
  }: {
    store: NotesStore;
    selectedId: string | null;
    expanded: Set<string>;
    query: string;
    onSelect: (id: string, focusEditor: boolean) => void;
    onCreateNote: (folderId: string | null) => void;
    onDeleteNote: (id: string) => void;
    onTogglePin: (id: string) => void;
    onMoveNote: (id: string, folderId: string | null) => void;
    onCreateFolder: (name: string) => NoteFolder;
    onRenameFolder: (id: string, name: string) => void;
    onFolderColor: (id: string, color: NoteFolder['color']) => void;
    onDeleteFolder: (folder: NoteFolder) => void;
    onExport: () => void;
  } = $props();

  let treeElement = $state<HTMLElement>();
  let searchInput = $state<HTMLInputElement>();
  let focusedKey = $state('');
  let renamingFolderId = $state('');
  let renameDraft = $state('');
  let creatingFolder = $state(false);
  let folderDraft = $state('');
  let menu = $state<{ entries: NotesMenuEntry[]; anchor: HTMLElement; label: string; key: string } | null>(null);
  let dropTarget = $state<string | null>(null);
  let dragging = $state(false);

  const rows = $derived(buildNotesTree(store, expanded, query));
  const sortedFolders = $derived([...store.folders].sort((a, b) => a.name.localeCompare(b.name, 'tr')));

  // Keep the roving focus on a row that still exists.
  $effect(() => {
    if (focusedKey && rows.some((row) => row.key === focusedKey)) return;
    focusedKey = selectedId ? noteRowKey(selectedId) : rows[0]?.key ?? '';
  });

  export function focusSearch() {
    searchInput?.focus();
    searchInput?.select();
  }

  export async function focusTree(key = focusedKey) {
    if (selectedId && !key) key = noteRowKey(selectedId);
    focusedKey = rows.some((row) => row.key === key) ? key : rows[0]?.key ?? '';
    await tick();
    treeElement?.querySelector<HTMLElement>(`[data-key="${CSS.escape(focusedKey)}"]`)?.focus();
  }

  /** Make sure the folder holding `noteId` is open (used after create/move/select from outside). */
  export function reveal(noteId: string) {
    const note = store.notes.find((item) => item.id === noteId);
    if (note?.folderId && !expanded.has(note.folderId)) {
      expanded = new Set([...expanded, note.folderId]);
    }
  }

  function setExpanded(id: string, open: boolean) {
    const next = new Set(expanded);
    if (open) next.add(id);
    else next.delete(id);
    expanded = next;
  }

  function collapseAll() {
    expanded = new Set();
  }

  // ---------- keyboard ----------

  function rowIndex(key: string): number {
    return rows.findIndex((row) => row.key === key);
  }

  async function focusRow(row: NotesTreeRow | undefined, open = true) {
    if (!row) return;
    focusedKey = row.key;
    if (open && row.kind === 'note') onSelect(row.note.id, false);
    await focusTree(row.key);
  }

  function handleTreeKeydown(event: KeyboardEvent, row: NotesTreeRow) {
    if (event.target !== event.currentTarget || event.isComposing) return;
    const index = rowIndex(row.key);
    const mod = event.metaKey || event.ctrlKey;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        void focusRow(rows[Math.min(rows.length - 1, index + 1)]);
        break;
      case 'ArrowUp':
        event.preventDefault();
        void focusRow(rows[Math.max(0, index - 1)]);
        break;
      case 'Home':
        event.preventDefault();
        void focusRow(rows[0]);
        break;
      case 'End':
        event.preventDefault();
        void focusRow(rows.at(-1));
        break;
      case 'ArrowRight':
        event.preventDefault();
        if (row.kind === 'folder') {
          if (!row.expanded) setExpanded(row.folder.id, true);
          else if (rows[index + 1]?.kind === 'note') void focusRow(rows[index + 1]);
        }
        break;
      case 'ArrowLeft':
        event.preventDefault();
        if (row.kind === 'folder' && row.expanded) setExpanded(row.folder.id, false);
        else if (row.kind === 'note' && row.note.folderId) {
          void focusRow(rows.find((item) => item.key === folderRowKey(row.note.folderId!)), false);
        }
        break;
      case 'Enter':
        event.preventDefault();
        if (row.kind === 'folder') setExpanded(row.folder.id, !row.expanded);
        else onSelect(row.note.id, true);
        break;
      case 'F2':
        event.preventDefault();
        if (row.kind === 'folder') void startRename(row.folder);
        break;
      case 'Delete':
      case 'Backspace':
        event.preventDefault();
        if (row.kind === 'note') {
          const fallback = rows[index + 1] ?? rows[index - 1];
          onDeleteNote(row.note.id);
          if (fallback) void focusRow(fallback);
        } else if (mod || event.key === 'Delete') {
          onDeleteFolder(row.folder);
        }
        break;
      default:
        if (mod && event.shiftKey && event.key.toLowerCase() === 'p' && row.kind === 'note') {
          event.preventDefault();
          onTogglePin(row.note.id);
        }
    }
  }

  function handleSearchKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      void focusRow(rows.find((row) => row.kind === 'note') ?? rows[0]);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const first = rows.find((row) => row.kind === 'note');
      if (first?.kind === 'note') onSelect(first.note.id, true);
    } else if (event.key === 'Escape' && query) {
      event.preventDefault();
      event.stopPropagation();
      query = '';
    }
  }

  // ---------- folders: create / rename ----------

  export async function startFolderCreate() {
    query = '';
    creatingFolder = true;
    folderDraft = '';
    await tick();
    treeElement?.querySelector<HTMLInputElement>('.explorer-input')?.focus();
  }

  function finishFolderCreate(save: boolean) {
    if (!creatingFolder) return;
    creatingFolder = false;
    if (save && folderDraft.trim()) {
      const folder = onCreateFolder(folderDraft);
      setExpanded(folder.id, true);
      focusedKey = folderRowKey(folder.id);
    }
    folderDraft = '';
  }

  async function startRename(folder: NoteFolder) {
    renamingFolderId = folder.id;
    renameDraft = folder.name;
    await tick();
    const input = treeElement?.querySelector<HTMLInputElement>('.explorer-input');
    input?.focus();
    input?.select();
  }

  function finishRename(save: boolean) {
    if (!renamingFolderId) return;
    const id = renamingFolderId;
    renamingFolderId = '';
    if (save && renameDraft.trim()) onRenameFolder(id, renameDraft);
    void focusTree(folderRowKey(id));
  }

  function inputKeydown(event: KeyboardEvent, finish: (save: boolean) => void) {
    event.stopPropagation();
    if (event.key === 'Enter') {
      event.preventDefault();
      finish(true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      finish(false);
    }
  }

  // ---------- menus ----------

  function folderMenu(folder: NoteFolder): NotesMenuEntry[] {
    return [
      { kind: 'item', label: 'Bu klasörde yeni not', icon: 'file-plus', onSelect: () => onCreateNote(folder.id) },
      { kind: 'item', label: 'Yeniden adlandır', icon: 'edit', hint: 'F2', onSelect: () => void startRename(folder) },
      { kind: 'separator' },
      { kind: 'label', label: 'Renk' },
      { kind: 'swatches', value: folder.color, options: FOLDER_COLOR_OPTIONS, onSelect: (color) => onFolderColor(folder.id, color as NoteFolder['color']) },
      { kind: 'separator' },
      { kind: 'item', label: 'Klasörü sil', icon: 'trash', danger: true, onSelect: () => onDeleteFolder(folder) },
    ];
  }

  function noteMenu(note: Note): NotesMenuEntry[] {
    return [
      { kind: 'item', label: 'Aç', icon: 'file', onSelect: () => onSelect(note.id, true) },
      { kind: 'item', label: note.pinned ? 'Sabitlemeyi kaldır' : 'Başa sabitle', icon: 'pin', hint: '⌘⇧P', onSelect: () => onTogglePin(note.id) },
      { kind: 'separator' },
      { kind: 'label', label: 'Taşı' },
      { kind: 'item', label: 'Klasörsüz', icon: 'file', checked: !note.folderId, onSelect: () => onMoveNote(note.id, null) },
      ...sortedFolders.map((folder): NotesMenuEntry => ({
        kind: 'item', label: folder.name, icon: 'folder', checked: note.folderId === folder.id, onSelect: () => onMoveNote(note.id, folder.id),
      })),
      { kind: 'separator' },
      { kind: 'item', label: 'Sil', icon: 'trash', danger: true, hint: '⌫', onSelect: () => onDeleteNote(note.id) },
    ];
  }

  function openMenu(event: MouseEvent, row: NotesTreeRow) {
    event.preventDefault();
    event.stopPropagation();
    focusedKey = row.key;
    menu = row.kind === 'folder'
      ? { entries: folderMenu(row.folder), anchor: event.currentTarget as HTMLElement, label: `${row.folder.name} işlemleri`, key: row.key }
      : { entries: noteMenu(row.note), anchor: event.currentTarget as HTMLElement, label: `${noteTitle(row.note)} işlemleri`, key: row.key };
  }

  // ---------- drag & drop ----------

  function handleDragStart(event: DragEvent, note: Note) {
    if (!event.dataTransfer) return;
    event.dataTransfer.setData(NOTE_DRAG_TYPE, note.id);
    event.dataTransfer.effectAllowed = 'move';
    dragging = true;
  }

  function handleDragOver(event: DragEvent, target: string | null) {
    if (!event.dataTransfer?.types.includes(NOTE_DRAG_TYPE)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    dropTarget = target ?? 'root';
  }

  function handleDrop(event: DragEvent, folderId: string | null) {
    const id = event.dataTransfer?.getData(NOTE_DRAG_TYPE);
    event.preventDefault();
    event.stopPropagation();
    dropTarget = null;
    dragging = false;
    if (!id) return;
    onMoveNote(id, folderId);
    if (folderId) setExpanded(folderId, true);
  }

  function endDrag() {
    dragging = false;
    dropTarget = null;
  }
</script>

<aside class="explorer">
  <header class="explorer__header">
    <span class="explorer__title">Notlar</span>
    <div class="explorer__actions">
      <IconButton variant="ghost" size="xs" label="Yeni not (⌘N)" onclick={() => onCreateNote(null)}>
        <Icon name="file-plus" size={15} />
      </IconButton>
      <IconButton variant="ghost" size="xs" label="Yeni klasör" onclick={() => void startFolderCreate()}>
        <Icon name="folder-plus" size={15} />
      </IconButton>
      <IconButton variant="ghost" size="xs" label="Tüm klasörleri daralt" onclick={collapseAll}>
        <Icon name="collapse" size={15} />
      </IconButton>
    </div>
  </header>

  <label class="explorer__search">
    <Icon name="search" size={13} />
    <input
      bind:this={searchInput}
      bind:value={query}
      type="search"
      placeholder="Ara"
      aria-label="Notlarda ara"
      onkeydown={handleSearchKeydown}
    />
    <kbd>⌘F</kbd>
  </label>

  <div
    class="explorer__tree"
    class:is-drop-root={dropTarget === 'root'}
    class:is-dragging={dragging}
    role="tree"
    aria-label="Notlar ve klasörler"
    tabindex="-1"
    bind:this={treeElement}
    ondragover={(event) => handleDragOver(event, null)}
    ondragleave={(event) => { if (event.target === event.currentTarget) dropTarget = null; }}
    ondrop={(event) => handleDrop(event, null)}
  >
    {#if creatingFolder}
      <div class="explorer-row explorer-row--input">
        <span class="explorer-row__chevron"></span>
        <Icon name="folder" size={15} />
        <input
          class="explorer-input"
          bind:value={folderDraft}
          maxlength="60"
          placeholder="Klasör adı"
          aria-label="Yeni klasör adı"
          onkeydown={(event) => inputKeydown(event, finishFolderCreate)}
          onblur={() => finishFolderCreate(true)}
        />
      </div>
    {/if}

    {#each rows as row (row.key)}
      {#if row.kind === 'folder'}
        {#if renamingFolderId === row.folder.id}
          <div class="explorer-row explorer-row--input" data-folder-color={row.folder.color}>
            <span class="explorer-row__chevron"><Icon name="arrow" size={13} /></span>
            <span class="explorer-row__icon"><Icon name="folder" size={15} /></span>
            <input
              class="explorer-input"
              bind:value={renameDraft}
              maxlength="60"
              aria-label="Klasör adı"
              onkeydown={(event) => inputKeydown(event, finishRename)}
              onblur={() => finishRename(true)}
            />
          </div>
        {:else}
          <div
            class="explorer-row explorer-row--folder"
            class:is-expanded={row.expanded}
            class:is-drop={dropTarget === row.folder.id}
            class:has-menu={menu?.key === row.key}
            data-key={row.key}
            data-folder-color={row.folder.color}
            role="treeitem"
            aria-level="1"
            aria-expanded={row.expanded}
            aria-selected="false"
            tabindex={focusedKey === row.key ? 0 : -1}
            onclick={() => { focusedKey = row.key; setExpanded(row.folder.id, !row.expanded); }}
            ondblclick={() => void startRename(row.folder)}
            oncontextmenu={(event) => openMenu(event, row)}
            onkeydown={(event) => handleTreeKeydown(event, row)}
            ondragover={(event) => handleDragOver(event, row.folder.id)}
            ondrop={(event) => handleDrop(event, row.folder.id)}
          >
            <span class="explorer-row__chevron"><Icon name="arrow" size={13} /></span>
            <span class="explorer-row__icon"><Icon name={row.expanded ? 'folder-open' : 'folder'} size={15} /></span>
            <span class="explorer-row__label">{row.folder.name}</span>
            <span class="explorer-row__meta">{row.count}</span>
            <span class="explorer-row__actions">
              <IconButton variant="plain" size="xs" tabindex={-1} label={`${row.folder.name} içinde yeni not`} onclick={(event: MouseEvent) => { event.stopPropagation(); onCreateNote(row.folder.id); }}>
                <Icon name="plus" size={13} />
              </IconButton>
              <IconButton variant="plain" size="xs" tabindex={-1} label={`${row.folder.name} işlemleri`} onclick={(event: MouseEvent) => openMenu(event, row)}>
                <Icon name="more" size={13} />
              </IconButton>
            </span>
          </div>
        {/if}
      {:else}
        <div
          class="explorer-row explorer-row--note"
          class:is-selected={row.note.id === selectedId}
          class:is-nested={row.depth === 1}
          class:has-menu={menu?.key === row.key}
          data-key={row.key}
          role="treeitem"
          aria-level={row.depth + 1}
          aria-selected={row.note.id === selectedId}
          tabindex={focusedKey === row.key ? 0 : -1}
          draggable="true"
          onclick={() => { focusedKey = row.key; onSelect(row.note.id, true); }}
          oncontextmenu={(event) => openMenu(event, row)}
          onkeydown={(event) => handleTreeKeydown(event, row)}
          ondragstart={(event) => handleDragStart(event, row.note)}
          ondragend={endDrag}
        >
          <span class="explorer-row__chevron"></span>
          <span class="explorer-row__icon explorer-row__icon--note">
            <Icon name={row.note.pinned ? 'pin' : 'file'} size={14} />
          </span>
          <span class="explorer-row__label">{noteTitle(row.note)}</span>
          <span class="explorer-row__meta">{formatNoteTime(row.note.updatedAt)}</span>
          <span class="explorer-row__actions">
            <IconButton variant="plain" size="xs" tabindex={-1} label={`${noteTitle(row.note)} işlemleri`} onclick={(event: MouseEvent) => openMenu(event, row)}>
              <Icon name="more" size={13} />
            </IconButton>
          </span>
        </div>
      {/if}
    {:else}
      {#if !creatingFolder}
        <div class="explorer__empty">
          {#if query}
            <p>“{query}” ile eşleşen not yok.</p>
          {:else}
            <p>Henüz not yok.</p>
            <button type="button" class="notes-link" onclick={() => onCreateNote(null)}>İlk notu oluştur <kbd>⌘N</kbd></button>
          {/if}
        </div>
      {/if}
    {/each}

    {#if dragging}
      <div class="explorer__drop-hint" aria-hidden="true">Klasörsüz yapmak için boş alana bırak</div>
    {/if}
  </div>

  <footer class="explorer__footer">
    <button type="button" class="notes-link" onclick={onExport}>
      <Icon name="drive" size={13} />
      Klasöre dışa aktar
    </button>
  </footer>
</aside>

{#if menu}
  <NotesMenu entries={menu.entries} anchor={menu.anchor} label={menu.label} onClose={() => (menu = null)} />
{/if}
