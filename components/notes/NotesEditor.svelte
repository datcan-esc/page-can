<script lang="ts">
  import { sortFolders, type Note, type NoteFolder } from '../../lib/notes-store';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import { formatNoteTime } from './notes-format';

  export let note: Note | null;
  export let folders: NoteFolder[];
  export let saveError = '';
  export let onInput: (body: string) => void;
  export let onMove: (folderId: string | null) => void;
  export let onTogglePin: () => void;
  export let onDelete: () => void;
  export let onCreate: () => void;
  export let onClose: () => void;
  export let onEscape: () => void;

  let textarea: HTMLTextAreaElement;

  $: sortedFolders = sortFolders(folders);

  export function focus(atEnd = false) {
    window.requestAnimationFrame(() => {
      if (!textarea) return;
      textarea.focus();
      if (atEnd) textarea.setSelectionRange(textarea.value.length, textarea.value.length);
    });
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onEscape();
    }
  }
</script>

<section class="notes-editor">
  <header class="notes-editor__toolbar">
    {#if note}
      <label class="notes-editor__folder">
        <Icon name="folder" size={13} />
        <select
          value={note.folderId ?? ''}
          aria-label="Klasör"
          onchange={(event) => onMove((event.currentTarget as HTMLSelectElement).value || null)}
        >
          <option value="">Klasörsüz</option>
          {#each sortedFolders as folder (folder.id)}
            <option value={folder.id}>{folder.name}</option>
          {/each}
        </select>
      </label>
      <span class="notes-editor__meta">
        {saveError || `Düzenlendi ${formatNoteTime(note.updatedAt)}`}
      </span>
      <span class="notes-editor__spacer"></span>
      <IconButton
        variant="ghost"
        label={note.pinned ? 'Sabitlemeyi kaldır' : 'Başa sabitle'}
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
      <span class="notes-editor__spacer"></span>
    {/if}
    <IconButton variant="ghost" label="Kapat (Esc)" onclick={onClose}>
      <Icon name="close" size={16} />
    </IconButton>
  </header>

  {#if note}
    {#key note.id}
      <textarea
        bind:this={textarea}
        class="notes-editor__text"
        value={note.body}
        placeholder="Yazmaya başla… İlk satır notun başlığı olur."
        spellcheck="true"
        aria-label="Not metni"
        oninput={(event) => onInput((event.currentTarget as HTMLTextAreaElement).value)}
        onkeydown={handleKeydown}
      ></textarea>
    {/key}
  {:else}
    <div class="notes-editor__empty">
      <Icon name="file" size={28} strokeWidth={1.4} />
      <p>Not seçilmedi</p>
      <button type="button" class="notes-link" onclick={onCreate}>
        Yeni not oluştur <kbd>⌘N</kbd>
      </button>
    </div>
  {/if}
</section>
