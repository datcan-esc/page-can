<script lang="ts">
  import type { BookmarkItem } from '../../lib/types';
  import { hostname } from '../../lib/utils';
  import ConfirmDialog from '../ui/ConfirmDialog.svelte';
  import './bookmarks.css';

  export let bookmark: BookmarkItem;
  export let onClose: () => void;
  export let onRemove: (bookmark: BookmarkItem) => void | Promise<void>;
</script>

<ConfirmDialog title="Yer imini sil" {onClose} onConfirm={() => onRemove(bookmark)}>
  <p class="bookmark-delete-description">
    <strong>{hostname(bookmark.url)}</strong> yer imini silmek istediğinize emin misiniz?
  </p>
</ConfirmDialog>
