<script lang="ts">
  import type { BookmarkItem } from '../../lib/types';
  import { BOOKMARK_CARD_LIMIT } from '../../lib/display-limits';
  import Card from '../ui/Card.svelte';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import List from '../ui/List.svelte';
  import ListLimitNote from '../ui/ListLimitNote.svelte';
  import BookmarkRow from './BookmarkRow.svelte';
  import BookmarkDeleteDialog from './BookmarkDeleteDialog.svelte';
  import './bookmarks.css';

  export let bookmarks: BookmarkItem[] = [];
  export let onShowAll: () => void;
  export let onRemove: (bookmark: BookmarkItem) => void;
  let pendingRemoval: BookmarkItem | null = null;
</script>

<Card
  title="Yer imleri"
  headingId="bookmarks-heading"
  class={bookmarks.length === 0 ? 'bookmarks-card is-empty' : 'bookmarks-card'}
>
  <svelte:fragment slot="action">
    {#if bookmarks.length}
      <IconButton variant="ghost" label="Tüm yer imlerini aç" title="Tüm yer imleri" onclick={onShowAll}>
        <Icon name="arrow" size={16} />
      </IconButton>
    {/if}
  </svelte:fragment>

  <List class="bookmark-list">
    {#each bookmarks as bookmark, index (bookmark.id)}
      <BookmarkRow {bookmark} {onRemove} onRequestRemove={(item) => (pendingRemoval = item)} divider={index < bookmarks.length - 1} />
    {:else}
      <div class="bookmark-empty">
        <span class="bookmark-empty__icon"><Icon name="bookmark" size={21} /></span>
        <span>
          <strong>Henüz yer imi yok</strong>
          <small>Kaydettiğin sayfalar burada görünür.</small>
        </span>
      </div>
    {/each}
    {#if bookmarks.length >= BOOKMARK_CARD_LIMIT}
      <ListLimitNote
        text={`${BOOKMARK_CARD_LIMIT} yer imi gösteriliyor. Daha fazlası için`}
        {onShowAll}
      />
    {/if}
  </List>
</Card>

{#if pendingRemoval}
  <BookmarkDeleteDialog bookmark={pendingRemoval} {onRemove} onClose={() => (pendingRemoval = null)} />
{/if}
