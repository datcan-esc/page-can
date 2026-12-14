<script lang="ts">
  import { noteTitle, notePreview } from '../../lib/notes-store';
  import Card from '../ui/Card.svelte';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import ShortcutHint from '../ui/ShortcutHint.svelte';
  import { formatNoteTime } from './notes-format';
  import { notesState } from './notes-state.svelte';
  import './notes-card.css';

  const CARD_LIMIT = 8;

  let {
    shortcut = '',
    showShortcutHints = false,
    focusRequest = 0,
    onOpen,
  }: {
    shortcut?: string;
    showShortcutHints?: boolean;
    focusRequest?: number;
    /** Open the notes window at a note id, `'new'`, or '' for the last note. */
    onOpen: (noteId: string) => void;
  } = $props();

  let draft = $state('');
  let input = $state<HTMLTextAreaElement>();
  const recent = $derived(notesState.sorted.slice(0, CARD_LIMIT));
  const total = $derived(notesState.store.notes.length);

  $effect(() => {
    void notesState.start();
  });

  $effect(() => {
    if (focusRequest > 0) input?.focus();
  });

  function captureQuickNote() {
    const body = draft.trim();
    if (!body) return;
    notesState.create(null, body);
    draft = '';
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      if (event.metaKey || event.ctrlKey) {
        const body = draft.trim();
        draft = '';
        if (body) onOpen(notesState.create(null, body).id);
        else onOpen('new');
        return;
      }
      captureQuickNote();
    } else if (event.key === 'Escape') {
      draft = '';
      input?.blur();
    }
  }
</script>

<Card title="Notlar" headingId="notes-heading" class="notes-card">
  <svelte:fragment slot="action">
    <IconButton variant="ghost" label="Yeni not" onclick={() => onOpen('new')}>
      <Icon name="edit" size={15} />
    </IconButton>
    <IconButton variant="ghost" label="Tüm notları aç" onclick={() => onOpen('')}>
      <Icon name="arrow" size={16} />
    </IconButton>
  </svelte:fragment>

  <label class="notes-quick">
    <textarea
      bind:this={input}
      bind:value={draft}
      rows="1"
      placeholder="Hızlı not yaz, Enter ile kaydet"
      aria-label="Hızlı not"
      onkeydown={handleKeydown}
    ></textarea>
    <ShortcutHint {shortcut} visible={showShortcutHints} class="notes-quick__hint" />
  </label>

  <div class="notes-card__list">
    {#each recent as note (note.id)}
      <button type="button" class="notes-card__item" onclick={() => onOpen(note.id)}>
        <span class="notes-card__title">
          {#if note.pinned}<Icon name="pin" size={11} />{/if}
          {noteTitle(note)}
        </span>
        <span class="notes-card__preview">{notePreview(note)}</span>
        <span class="notes-card__time">{formatNoteTime(note.updatedAt)}</span>
      </button>
    {:else}
      {#if notesState.loaded}
        <p class="notes-card__empty">Henüz not yok. Yukarıya yazıp Enter'a bas.</p>
      {/if}
    {/each}
  </div>

  {#if total > CARD_LIMIT}
    <button type="button" class="notes-card__more" onclick={() => onOpen('')}>
      {total - CARD_LIMIT} not daha
    </button>
  {/if}
</Card>
