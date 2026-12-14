<script lang="ts" module>
  export type NotesMenuEntry =
    | { kind: 'item'; label: string; icon: string; onSelect: () => void; danger?: boolean; checked?: boolean; hint?: string }
    | { kind: 'label'; label: string }
    | { kind: 'swatches'; value: string; options: Array<{ id: string; label: string }>; onSelect: (id: string) => void }
    | { kind: 'separator' };
</script>

<script lang="ts">
  import Icon from '../ui/Icon.svelte';
  import Popover, { type PopoverPlacement } from '../ui/Popover.svelte';

  let {
    entries,
    anchor,
    label,
    placement = 'bottom-start',
    onClose,
  }: {
    entries: NotesMenuEntry[];
    anchor: HTMLElement | null;
    label: string;
    placement?: PopoverPlacement;
    onClose: () => void;
  } = $props();

  function choose(action: () => void) {
    onClose();
    action();
  }
</script>

<Popover open {anchor} {placement} class="notes-menu" {label} {onClose}>
  {#each entries as entry, index (index)}
    {#if entry.kind === 'separator'}
      <div class="notes-menu__separator" role="separator"></div>
    {:else if entry.kind === 'label'}
      <div class="notes-menu__label">{entry.label}</div>
    {:else if entry.kind === 'swatches'}
      <div class="notes-menu__colors" role="group" aria-label="Renk">
        {#each entry.options as option (option.id)}
          <button
            type="button"
            role="menuitemradio"
            class="notes-menu__swatch"
            class:is-active={entry.value === option.id}
            aria-checked={entry.value === option.id}
            aria-label={option.label}
            title={option.label}
            data-folder-color={option.id}
            onclick={() => choose(() => entry.onSelect(option.id))}
          ><span></span></button>
        {/each}
      </div>
    {:else}
      <button
        type="button"
        role={entry.checked === undefined ? 'menuitem' : 'menuitemradio'}
        aria-checked={entry.checked === undefined ? undefined : entry.checked}
        class="notes-menu__item"
        class:is-danger={entry.danger}
        onclick={() => choose(entry.onSelect)}
      >
        <Icon name={entry.icon} size={14} />
        <span>{entry.label}</span>
        {#if entry.checked}<span class="notes-menu__check"><Icon name="check" size={13} /></span>{/if}
        {#if entry.hint}<kbd>{entry.hint}</kbd>{/if}
      </button>
    {/if}
  {/each}
</Popover>
