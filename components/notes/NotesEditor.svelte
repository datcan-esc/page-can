<script lang="ts">
  import { sortFolders, type Note, type NoteFolder } from '../../lib/notes-store';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import NotesMenu, { type NotesMenuEntry } from './NotesMenu.svelte';
  import { formatNoteTime } from './notes-format';

  type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

  let {
    note,
    folders,
    saveStatus,
    saveError = '',
    onInput,
    onMove,
    onTogglePin,
    onDelete,
    onCreate,
    onClose,
    onEscape,
  }: {
    note: Note | null;
    folders: NoteFolder[];
    saveStatus: SaveStatus;
    saveError?: string;
    onInput: (body: string) => void;
    onMove: (folderId: string | null) => void;
    onTogglePin: () => void;
    onDelete: () => void;
    onCreate: () => void;
    onClose: () => void;
    onEscape: () => void;
  } = $props();

  let titleInput = $state<HTMLInputElement>();
  let bodyInput = $state<HTMLTextAreaElement>();
  let moveMenuAnchor = $state<HTMLElement | null>(null);

  /** The note is one string; its first line is shown as the title field. */
  const parts = $derived.by(() => {
    const body = note?.body ?? '';
    const breakAt = body.indexOf('\n');
    return breakAt < 0
      ? { title: body, rest: '', hasRest: false }
      : { title: body.slice(0, breakAt), rest: body.slice(breakAt + 1), hasRest: true };
  });
  const folder = $derived(folders.find((item) => item.id === note?.folderId) ?? null);
  const status = $derived.by(() => {
    if (saveStatus === 'error') return { tone: 'danger', icon: 'circle-alert', text: saveError || 'Kaydedilemedi' };
    if (saveStatus === 'pending' || saveStatus === 'saving') return { tone: 'warning', icon: '', text: 'Kaydediliyor…' };
    if (saveStatus === 'saved') return { tone: 'success', icon: 'check', text: 'Kaydedildi' };
    return { tone: 'muted', icon: '', text: note ? `Düzenlendi ${formatNoteTime(note.updatedAt)}` : '' };
  });

  export function focus(target: 'auto' | 'title' | 'body' = 'auto') {
    window.requestAnimationFrame(() => {
      const useTitle = target === 'title' || (target === 'auto' && !parts.title.trim());
      if (useTitle) {
        titleInput?.focus();
        return;
      }
      bodyInput?.focus();
      const end = bodyInput?.value.length ?? 0;
      bodyInput?.setSelectionRange(end, end);
    });
  }

  function emit(title: string, rest: string, keepBreak: boolean) {
    onInput(keepBreak || rest ? `${title}\n${rest}` : title);
  }

  function handleTitleKeydown(event: KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === 'Enter' || event.key === 'ArrowDown') {
      event.preventDefault();
      if (event.key === 'Enter' && !parts.hasRest) emit(parts.title, '', true);
      // Move focus synchronously so fast typing after Enter lands in the body.
      bodyInput?.focus();
      bodyInput?.setSelectionRange(0, 0);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
    }
  }

  function handleBodyKeydown(event: KeyboardEvent) {
    if (event.isComposing || !bodyInput) return;
    const atStart = bodyInput.selectionStart === 0 && bodyInput.selectionEnd === 0;
    const onFirstLine = !bodyInput.value.slice(0, bodyInput.selectionStart).includes('\n');
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
    } else if ((event.key === 'Backspace' && atStart) || (event.key === 'ArrowUp' && onFirstLine)) {
      event.preventDefault();
      titleInput?.focus();
      const end = titleInput?.value.length ?? 0;
      titleInput?.setSelectionRange(end, end);
    }
  }

  function moveEntries(): NotesMenuEntry[] {
    return [
      { kind: 'label', label: 'Klasöre taşı' },
      { kind: 'item', label: 'Klasörsüz', icon: 'file', checked: !note?.folderId, onSelect: () => onMove(null) },
      ...sortFolders(folders).map((item): NotesMenuEntry => ({
        kind: 'item', label: item.name, icon: 'folder', checked: note?.folderId === item.id, onSelect: () => onMove(item.id),
      })),
    ];
  }
</script>

<section class="note-editor">
  <header class="note-editor__bar">
    {#if note}
      <nav class="note-editor__crumbs" aria-label="Konum">
        <button
          type="button"
          class="note-editor__crumb"
          data-folder-color={folder?.color ?? 'neutral'}
          aria-haspopup="menu"
          title="Klasöre taşı"
          onclick={(event) => (moveMenuAnchor = event.currentTarget as HTMLElement)}
        >
          <Icon name={folder ? 'folder' : 'file'} size={13} />
          <span>{folder?.name ?? 'Klasörsüz'}</span>
          <Icon name="chevron-down" size={12} />
        </button>
      </nav>

      <span class={`note-status note-status--${status.tone}`} role="status" aria-live="polite">
        {#if status.icon}<Icon name={status.icon} size={12} />{:else if status.tone === 'warning'}<span class="note-status__dot"></span>{/if}
        {status.text}
      </span>

      <span class="note-editor__spacer"></span>
      <IconButton
        variant="ghost"
        label={note.pinned ? 'Sabitlemeyi kaldır (⌘⇧P)' : 'Başa sabitle (⌘⇧P)'}
        class={note.pinned ? 'is-pressed' : ''}
        aria-pressed={note.pinned}
        onclick={onTogglePin}
      >
        <Icon name="pin" size={15} />
      </IconButton>
      <IconButton variant="ghost" label="Notu sil" onclick={onDelete}>
        <Icon name="trash" size={15} />
      </IconButton>
    {:else}
      <span class="note-editor__spacer"></span>
    {/if}
    <IconButton variant="ghost" label="Kapat (Esc)" onclick={onClose}>
      <Icon name="close" size={16} />
    </IconButton>
  </header>

  {#if note}
    {#key note.id}
      <div class="note-editor__page">
        <input
          bind:this={titleInput}
          class="note-editor__title"
          value={parts.title}
          placeholder="Başlık"
          aria-label="Not başlığı"
          maxlength="200"
          oninput={(event) => emit((event.currentTarget as HTMLInputElement).value, parts.rest, parts.hasRest)}
          onkeydown={handleTitleKeydown}
        />
        <textarea
          bind:this={bodyInput}
          class="note-editor__body"
          value={parts.rest}
          placeholder="Yazmaya başla…"
          spellcheck="true"
          aria-label="Not metni"
          oninput={(event) => emit(parts.title, (event.currentTarget as HTMLTextAreaElement).value, true)}
          onkeydown={handleBodyKeydown}
        ></textarea>
      </div>
    {/key}
  {:else}
    <div class="note-editor__empty">
      <Icon name="file" size={30} strokeWidth={1.3} />
      <p>Bir not seç ya da yeni bir tane oluştur.</p>
      <button type="button" class="notes-link" onclick={onCreate}>Yeni not <kbd>⌘N</kbd></button>
    </div>
  {/if}
</section>

{#if moveMenuAnchor}
  <NotesMenu entries={moveEntries()} anchor={moveMenuAnchor} label="Klasöre taşı" onClose={() => (moveMenuAnchor = null)} />
{/if}
