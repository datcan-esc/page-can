<script lang="ts">
  import type { BookmarkItem } from '../../lib/types';
  import { hostname } from '../../lib/utils';
  import ConfirmDialog from '../ui/ConfirmDialog.svelte';
  import './bookmarks.css';

  export let bookmark: BookmarkItem;
  export let onClose: () => void;
  export let onRemove: (bookmark: BookmarkItem) => void | Promise<void>;
</script>

<ConfirmDialog title="Yer imi silinsin mi?" {onClose} onConfirm={() => onRemove(bookmark)}>
  <div class="bookmark-delete-details">
    <strong>{bookmark.title || hostname(bookmark.url)}</strong>
    <span>{hostname(bookmark.url)}</span>
    <span>Klasör: {bookmark.path || 'Yer imleri'}</span>
  </div>
  <p class="bookmark-delete-description">Bu yer imi tarayıcınızdan silinecek.</p>
</ConfirmDialog>
