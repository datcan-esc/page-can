<script lang="ts">
  import { noteTitle, notePreview, type Note } from '../../lib/notes-store';
  import Card from '../ui/Card.svelte';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import List from '../ui/List.svelte';
  import ListItem from '../ui/ListItem.svelte';
  import ShortcutHint from '../ui/ShortcutHint.svelte';
  import NotesMenu, { type NotesMenuEntry } from './NotesMenu.svelte';
  import { notesState } from './notes-state.svelte';
  import './notes.css';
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
  let listElement = $state<HTMLDivElement>();
  let menu = $state<{ note: Note; anchor: HTMLElement } | null>(null);
  let undo = $state<{ note: Note; timer: ReturnType<typeof setTimeout> } | null>(null);

  const recent = $derived(notesState.sorted.slice(0, CARD_LIMIT));
  const total = $derived(notesState.store.notes.length);

  $effect(() => {
    void notesState.start();
  });

  $effect(() => {
    if (focusRequest > 0) input?.focus();
  });

  function handleQuickKeydown(event: KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      const body = draft.trim();
      draft = '';
      if (event.metaKey || event.ctrlKey) {
        onOpen(body ? notesState.create(null, body).id : 'new');
      } else if (body) {
        notesState.create(null, body);
      }
    } else if (event.key === 'Escape') {
      draft = '';
      input?.blur();
    } else if (event.key === 'ArrowDown' && !draft) {
      event.preventDefault();
      listElement?.querySelector<HTMLElement>('.notes-card__link')?.focus();
    }
  }

  function handleRowKeydown(event: KeyboardEvent) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const links = [...(listElement?.querySelectorAll<HTMLElement>('.notes-card__link') ?? [])];
    const index = links.indexOf(event.currentTarget as HTMLElement);
    if (event.key === 'ArrowUp' && index === 0) {
      input?.focus();
      return;
    }
    links[index + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
  }

  function remove(note: Note) {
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

  function menuEntries(note: Note): NotesMenuEntry[] {
    return [
      { kind: 'item', label: 'Aç', icon: 'file', onSelect: () => onOpen(note.id) },
      { kind: 'item', label: note.pinned ? 'Sabitlemeyi kaldır' : 'Başa sabitle', icon: 'pin', onSelect: () => notesState.togglePin(note.id) },
      { kind: 'separator' },
      { kind: 'item', label: 'Sil', icon: 'trash', danger: true, onSelect: () => remove(note) },
    ];
  }
</script>

<Card title="Notlar" headingId="notes-heading" class="notes-card">
  <svelte:fragment slot="action">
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

  <List bind:element={listElement} class="notes-card__list">
    {#each recent as note, index (note.id)}
      <ListItem
        class="notes-card__row"
        divider={index < recent.length - 1}
        actionsVisible={menu?.note.id === note.id}
        actionsOverlay
      >
        <button
          type="button"
          class="notes-card__link"
          onclick={() => onOpen(note.id)}
          onkeydown={handleRowKeydown}
        >
          <span class="notes-card__icon" aria-hidden="true">
            <Icon name={note.pinned ? 'pin' : 'file'} size={14} />
          </span>
          <span class="notes-card__copy">
            <strong>{noteTitle(note)}</strong>
            <span>{notePreview(note) || 'Ek metin yok'}</span>
          </span>
        </button>

        <svelte:fragment slot="actions">
          <IconButton
            variant="ghost"
            label={`${noteTitle(note)} işlemleri`}
            aria-haspopup="menu"
            aria-expanded={menu?.note.id === note.id}
            onclick={(event: MouseEvent) => (menu = { note, anchor: event.currentTarget as HTMLElement })}
          >
            <Icon name="ellipsis" size={15} />
          </IconButton>
        </svelte:fragment>
      </ListItem>
    {:else}
      {#if notesState.loaded}
        <p class="notes-card__empty">Henüz not yok. Yukarıya yazıp Enter'a bas.</p>
      {/if}
    {/each}
  </List>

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

{#if menu}
  <NotesMenu
    entries={menuEntries(menu.note)}
    anchor={menu.anchor}
    placement="bottom-end"
    label={`${noteTitle(menu.note)} işlemleri`}
    onClose={() => (menu = null)}
  />
{/if}
