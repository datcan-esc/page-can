<script lang="ts">
  import { tick } from 'svelte';
  import { noteTitle, notePreview, sortFolders, type Note, type NoteFolder } from '../../lib/notes-store';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import NotesFolderMenu from './NotesFolderMenu.svelte';
  import { formatNoteTime, type NotesFilter } from './notes-format';

  export let notes: Note[];
  export let folders: NoteFolder[];
  export let filter: NotesFilter;
  export let selectedId: string | null;
  export let query = '';
  export let onFilter: (filter: NotesFilter) => void;
  export let onSelect: (id: string, focusEditor: boolean) => void;
  export let onCreate: () => void;
  export let onDelete: (id: string) => void;
  export let onCreateFolder: (name: string) => void;
  export let onRenameFolder: (id: string, name: string) => void;
  export let onFolderColor: (folder: NoteFolder, color: NoteFolder['color']) => void;
  export let onDeleteFolder: (folder: NoteFolder) => void;
  export let onExport: () => void;
  export let allCount = 0;
  export let looseCount = 0;
  export let folderCounts: Map<string, number>;

  let searchInput: HTMLInputElement;
  let listElement: HTMLElement;
  let menuFolder: NoteFolder | null = null;
  let menuAnchor: HTMLElement | null = null;
  let renamingId = '';
  let renameDraft = '';
  let creatingFolder = false;
  let folderDraft = '';

  $: sortedFolders = sortFolders(folders);

  export function focusSearch() {
    searchInput?.focus();
    searchInput?.select();
  }

  export async function focusSelected() {
    await tick();
    listElement?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  }

  function isActive(candidate: NotesFilter): boolean {
    if (candidate.kind !== filter.kind) return false;
    return candidate.kind !== 'folder' || (filter.kind === 'folder' && filter.id === candidate.id);
  }

  function moveSelection(step: number) {
    if (!notes.length) return;
    const index = notes.findIndex((note) => note.id === selectedId);
    const next = notes[Math.min(notes.length - 1, Math.max(0, index + step))] ?? notes[0];
    if (next) onSelect(next.id, false);
  }

  function handleSearchKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveSelection(event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'Enter' && selectedId) {
      event.preventDefault();
      onSelect(selectedId, true);
    } else if (event.key === 'Escape' && query) {
      event.preventDefault();
      event.stopPropagation();
      query = '';
    }
  }

  function handleListKeydown(event: KeyboardEvent, note: Note) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveSelection(event.key === 'ArrowDown' ? 1 : -1);
      void focusSelected();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      onSelect(note.id, true);
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      onDelete(note.id);
      void focusSelected();
    }
  }

  async function startFolderCreate() {
    creatingFolder = true;
    folderDraft = '';
    await tick();
    document.querySelector<HTMLInputElement>('.notes-folder-input')?.focus();
  }

  function finishFolderCreate(save: boolean) {
    if (save && folderDraft.trim()) onCreateFolder(folderDraft);
    creatingFolder = false;
    folderDraft = '';
  }

  async function startRename(folder: NoteFolder) {
    renamingId = folder.id;
    renameDraft = folder.name;
    await tick();
    const input = document.querySelector<HTMLInputElement>('.notes-folder-input');
    input?.focus();
    input?.select();
  }

  function finishRename(save: boolean) {
    if (save && renamingId && renameDraft.trim()) onRenameFolder(renamingId, renameDraft);
    renamingId = '';
  }

  function inputKeydown(event: KeyboardEvent, finish: (save: boolean) => void) {
    if (event.key === 'Enter') {
      event.preventDefault();
      finish(true);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      finish(false);
    }
  }

  function openMenu(event: MouseEvent, folder: NoteFolder) {
    event.preventDefault();
    menuFolder = folder;
    menuAnchor = event.currentTarget as HTMLElement;
  }
</script>

<aside class="notes-sidebar">
  <div class="notes-sidebar__search">
    <label class="notes-search">
      <Icon name="search" size={14} />
      <input
        bind:this={searchInput}
        bind:value={query}
        type="search"
        placeholder="Notlarda ara"
        aria-label="Notlarda ara"
        onkeydown={handleSearchKeydown}
      />
      <kbd>⌘F</kbd>
    </label>
    <IconButton label="Yeni not (⌘N)" onclick={onCreate}>
      <Icon name="edit" size={15} />
    </IconButton>
  </div>

  <nav class="notes-folders" aria-label="Klasörler">
    <button
      type="button"
      class="notes-folder"
      class:is-active={isActive({ kind: 'all' })}
      onclick={() => onFilter({ kind: 'all' })}
    >
      <Icon name="file" size={14} />
      <span class="notes-folder__name">Tüm notlar</span>
      <span class="notes-folder__count">{allCount}</span>
    </button>
    {#if folders.length}
      <button
        type="button"
        class="notes-folder"
        class:is-active={isActive({ kind: 'loose' })}
        onclick={() => onFilter({ kind: 'loose' })}
      >
        <Icon name="folder" size={14} />
        <span class="notes-folder__name">Klasörsüz</span>
        <span class="notes-folder__count">{looseCount}</span>
      </button>
    {/if}

    {#each sortedFolders as folder (folder.id)}
      {#if renamingId === folder.id}
        <input
          class="notes-folder-input"
          bind:value={renameDraft}
          maxlength="60"
          aria-label="Klasör adı"
          onkeydown={(event) => inputKeydown(event, finishRename)}
          onblur={() => finishRename(true)}
        />
      {:else}
        <div class="notes-folder-row">
          <button
            type="button"
            class="notes-folder"
            class:is-active={isActive({ kind: 'folder', id: folder.id })}
            onclick={() => onFilter({ kind: 'folder', id: folder.id })}
            oncontextmenu={(event) => openMenu(event, folder)}
            ondblclick={() => void startRename(folder)}
          >
            <span class="notes-dot" data-folder-color={folder.color} aria-hidden="true"></span>
            <span class="notes-folder__name">{folder.name}</span>
            <span class="notes-folder__count">{folderCounts.get(folder.id) ?? 0}</span>
          </button>
          <IconButton
            variant="plain"
            class="notes-folder__more"
            label={`${folder.name} klasör işlemleri`}
            onclick={(event: MouseEvent) => openMenu(event, folder)}
          >
            <Icon name="more" size={14} />
          </IconButton>
        </div>
      {/if}
    {/each}

    {#if creatingFolder}
      <input
        class="notes-folder-input"
        bind:value={folderDraft}
        maxlength="60"
        placeholder="Klasör adı"
        aria-label="Yeni klasör adı"
        onkeydown={(event) => inputKeydown(event, finishFolderCreate)}
        onblur={() => finishFolderCreate(true)}
      />
    {:else}
      <button type="button" class="notes-folder notes-folder--add" onclick={() => void startFolderCreate()}>
        <Icon name="folder-plus" size={14} />
        <span class="notes-folder__name">Yeni klasör</span>
      </button>
    {/if}
  </nav>

  <div class="notes-list" bind:this={listElement} role="listbox" aria-label="Notlar">
    {#each notes as note (note.id)}
      <button
        type="button"
        role="option"
        class="notes-item"
        aria-selected={note.id === selectedId}
        tabindex={note.id === selectedId ? 0 : -1}
        onclick={() => onSelect(note.id, true)}
        onkeydown={(event) => handleListKeydown(event, note)}
      >
        <span class="notes-item__title">
          {#if note.pinned}<Icon name="pin" size={11} />{/if}
          {noteTitle(note)}
        </span>
        <span class="notes-item__meta">
          <span class="notes-item__time">{formatNoteTime(note.updatedAt)}</span>
          <span class="notes-item__preview">{notePreview(note) || 'Ek metin yok'}</span>
        </span>
      </button>
    {:else}
      <p class="notes-list__empty">{query ? 'Eşleşen not yok.' : 'Burada henüz not yok.'}</p>
    {/each}
  </div>

  <footer class="notes-sidebar__footer">
    <button type="button" class="notes-link" onclick={onExport}>
      <Icon name="drive" size={13} />
      Klasöre dışa aktar
    </button>
  </footer>
</aside>

{#if menuFolder}
  <NotesFolderMenu
    folder={menuFolder}
    anchor={menuAnchor}
    onClose={() => (menuFolder = null)}
    onRename={() => { const folder = menuFolder; menuFolder = null; if (folder) void startRename(folder); }}
    onColor={(color) => { if (menuFolder) onFolderColor(menuFolder, color); menuFolder = null; }}
    onDelete={() => { if (menuFolder) onDeleteFolder(menuFolder); menuFolder = null; }}
  />
{/if}
