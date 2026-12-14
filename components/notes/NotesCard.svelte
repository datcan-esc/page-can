<script lang="ts">
  import { tick } from 'svelte';
  import { noteTitle, notePreview, type Note } from '../../lib/notes-store';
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
  let listElement = $state<HTMLElement>();
  /** Note being edited in place inside the card. */
  let expandedId = $state<string | null>(null);
  /** While editing, the list order is frozen so the row doesn't jump to the top. */
  let frozenOrder = $state<string[] | null>(null);
  let undo = $state<{ note: Note; timer: ReturnType<typeof setTimeout> } | null>(null);

  const recent = $derived.by(() => {
    const sorted = notesState.sorted;
    if (!frozenOrder) return sorted.slice(0, CARD_LIMIT);
    const byId = new Map(sorted.map((note) => [note.id, note]));
    const frozen = frozenOrder.flatMap((id) => byId.get(id) ?? []);
    const extra = sorted.filter((note) => !frozenOrder!.includes(note.id));
    return [...extra, ...frozen].slice(0, CARD_LIMIT);
  });
  const total = $derived(notesState.store.notes.length);

  $effect(() => {
    void notesState.start();
  });

  $effect(() => {
    if (focusRequest > 0) input?.focus();
  });

  // Collapse if the expanded note disappears (deleted here or in another tab).
  $effect(() => {
    if (expandedId && !notesState.store.notes.some((note) => note.id === expandedId)) collapse(false);
  });

  function captureQuickNote() {
    const body = draft.trim();
    if (!body) return;
    notesState.create(null, body);
    draft = '';
  }

  function handleQuickKeydown(event: KeyboardEvent) {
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
    } else if (event.key === 'ArrowDown' && !draft) {
      event.preventDefault();
      listElement?.querySelector<HTMLElement>('.notes-card__head')?.focus();
    }
  }

  async function expand(note: Note) {
    if (expandedId === note.id) {
      collapse(true);
      return;
    }
    frozenOrder = recent.map((item) => item.id);
    expandedId = note.id;
    await tick();
    const area = listElement?.querySelector<HTMLTextAreaElement>(`[data-note-editor="${note.id}"]`);
    area?.focus();
    area?.setSelectionRange(area.value.length, area.value.length);
  }

  function collapse(restoreFocus: boolean) {
    const id = expandedId;
    expandedId = null;
    frozenOrder = null;
    notesState.flush();
    if (restoreFocus && id) {
      void tick().then(() => listElement?.querySelector<HTMLElement>(`[data-note-head="${id}"]`)?.focus());
    }
  }

  function remove(note: Note) {
    collapse(false);
    const removed = notesState.remove(note.id);
    if (!removed || !removed.body.trim()) return;
    if (undo) clearTimeout(undo.timer);
    undo = { note: removed, timer: setTimeout(() => (undo = null), 6_000) };
  }

  function restore() {
    if (!undo) return;
    clearTimeout(undo.timer);
    notesState.restore(undo.note);
    undo = null;
  }

  function handleEditorKeydown(event: KeyboardEvent, note: Note) {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      collapse(true);
    } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      collapse(false);
      onOpen(note.id);
    }
  }

  function handleHeadKeydown(event: KeyboardEvent) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const heads = [...(listElement?.querySelectorAll<HTMLElement>('.notes-card__head') ?? [])];
    const index = heads.indexOf(event.currentTarget as HTMLElement);
    if (event.key === 'ArrowUp' && index === 0) {
      input?.focus();
      return;
    }
    heads[index + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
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
      onkeydown={handleQuickKeydown}
    ></textarea>
    <ShortcutHint {shortcut} visible={showShortcutHints} class="notes-quick__hint" />
  </label>

  <div class="notes-card__list" bind:this={listElement}>
    {#each recent as note (note.id)}
      {@const open = expandedId === note.id}
      <div class="notes-card__item" class:is-open={open}>
        <div class="notes-card__row">
          <button
            type="button"
            class="notes-card__head"
            data-note-head={note.id}
            aria-expanded={open}
            title={open ? 'Daralt (Esc)' : 'Burada düzenle'}
            onclick={() => void expand(note)}
            onkeydown={handleHeadKeydown}
          >
            <span class="notes-card__title">
              {#if note.pinned}<Icon name="pin" size={11} />{/if}
              {noteTitle(note)}
            </span>
            {#if !open}<span class="notes-card__preview">{notePreview(note)}</span>{/if}
            <span class="notes-card__time">{formatNoteTime(note.updatedAt)}</span>
          </button>
          <span class="notes-card__actions">
            <IconButton
              variant="plain"
              size="xs"
              label={note.pinned ? 'Sabitlemeyi kaldır' : 'Başa sabitle'}
              class={note.pinned ? 'is-pressed' : ''}
              onclick={() => notesState.togglePin(note.id)}
            >
              <Icon name="pin" size={13} />
            </IconButton>
            <IconButton variant="plain" size="xs" label="Pencerede aç (⌘↵)" onclick={() => { collapse(false); onOpen(note.id); }}>
              <Icon name="external" size={13} />
            </IconButton>
            <IconButton variant="plain" size="xs" label="Notu sil" onclick={() => remove(note)}>
              <Icon name="trash" size={13} />
            </IconButton>
          </span>
        </div>
        {#if open}
          <textarea
            class="notes-card__editor"
            data-note-editor={note.id}
            value={note.body}
            aria-label={`${noteTitle(note)} metni`}
            oninput={(event) => notesState.edit(note.id, (event.currentTarget as HTMLTextAreaElement).value)}
            onkeydown={(event) => handleEditorKeydown(event, note)}
            onblur={() => notesState.flush()}
          ></textarea>
          <div class="notes-card__footer">
            <span class={`notes-card__status is-${notesState.saveStatus}`}>
              {notesState.saveStatus === 'pending' || notesState.saveStatus === 'saving'
                ? 'Kaydediliyor…'
                : notesState.saveStatus === 'saved' ? 'Kaydedildi' : 'Otomatik kaydedilir'}
            </span>
            <span><kbd>esc</kbd> kapat · <kbd>⌘↵</kbd> pencerede aç</span>
          </div>
        {/if}
      </div>
    {:else}
      {#if notesState.loaded}
        <p class="notes-card__empty">Henüz not yok. Yukarıya yazıp Enter'a bas.</p>
      {/if}
    {/each}
  </div>

  {#if undo}
    <div class="notes-card__undo" role="status">
      <span>Not silindi</span>
      <button type="button" onclick={restore}>Geri al</button>
    </div>
  {:else if total > CARD_LIMIT}
    <button type="button" class="notes-card__more" onclick={() => onOpen('')}>
      {total - CARD_LIMIT} not daha
    </button>
  {/if}
</Card>
