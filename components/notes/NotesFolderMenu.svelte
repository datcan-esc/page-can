<script lang="ts">
  import type { NoteFolder, NoteFolderColor } from '../../lib/notes-store';
  import Button from '../ui/Button.svelte';
  import Icon from '../ui/Icon.svelte';
  import Popover from '../ui/Popover.svelte';
  import { FOLDER_COLOR_OPTIONS } from './notes-format';

  export let folder: NoteFolder;
  export let anchor: HTMLElement | null = null;
  export let onClose: () => void;
  export let onRename: () => void;
  export let onColor: (color: NoteFolderColor) => void;
  export let onDelete: () => void;
</script>

<Popover
  open
  {anchor}
  placement="bottom-end"
  class="notes-menu"
  label={`${folder.name} klasör işlemleri`}
  {onClose}
>
  <div class="notes-menu__colors" role="group" aria-label="Klasör rengi">
    {#each FOLDER_COLOR_OPTIONS as option (option.id)}
      <button
        type="button"
        role="menuitemradio"
        class="notes-menu__swatch"
        class:is-active={folder.color === option.id}
        aria-checked={folder.color === option.id}
        aria-label={option.label}
        title={option.label}
        data-folder-color={option.id}
        onclick={() => onColor(option.id)}
      ><span></span></button>
    {/each}
  </div>
  <div class="notes-menu__actions">
    <Button variant="plain" size="sm" role="menuitem" onclick={onRename}>
      <Icon name="edit" size={14} /> Yeniden adlandır
    </Button>
    <Button variant="plain" size="sm" tone="danger" role="menuitem" onclick={onDelete}>
      <Icon name="trash" size={14} /> Klasörü sil
    </Button>
  </div>
  <p class="notes-menu__hint">Silinen klasördeki notlar “Klasörsüz”e taşınır.</p>
</Popover>
