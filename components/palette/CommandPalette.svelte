<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { rankPalette, type PaletteItem } from '../../lib/command-palette';
  import { formatShortcut } from '../../lib/utils';
  import Icon from '../ui/Icon.svelte';
  import './command-palette.css';

  let {
    items,
    quickAdd,
    onClose,
  }: {
    items: PaletteItem[];
    /** Fallback actions built from the raw query (add as task / save as note). */
    quickAdd: (query: string) => PaletteItem[];
    onClose: () => void;
  } = $props();

  let query = $state('');
  let activeIndex = $state(0);
  let input = $state<HTMLInputElement>();
  let list = $state<HTMLElement>();

  const groups = $derived(rankPalette(
    query.trim() ? [...quickAdd(query.trim()), ...items] : items,
    query,
  ));
  const flat = $derived(groups.flatMap((group) => group.items));
  const activeItem = $derived(flat[activeIndex]);

  $effect(() => {
    void query;
    activeIndex = 0;
  });

  onMount(() => {
    const previous = document.activeElement as HTMLElement | null;
    input?.focus();
    return () => previous?.focus?.();
  });

  async function move(step: number) {
    if (!flat.length) return;
    activeIndex = (activeIndex + step + flat.length) % flat.length;
    await tick();
    list?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  function run(item: PaletteItem | undefined) {
    if (!item) return;
    onClose();
    // Let the palette unmount (and restore focus) before the action moves focus.
    window.requestAnimationFrame(() => item.run());
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === 'ArrowDown' || (event.ctrlKey && event.key === 'n')) {
      event.preventDefault();
      void move(1);
    } else if (event.key === 'ArrowUp' || (event.ctrlKey && event.key === 'p')) {
      event.preventDefault();
      void move(-1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      run(activeItem);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (query) query = '';
      else onClose();
    } else if (event.key === 'Tab') {
      event.preventDefault();
    }
  }

  function indexOf(item: PaletteItem): number {
    return flat.indexOf(item);
  }
</script>

<div
  class="palette-backdrop"
  role="presentation"
  onpointerdown={(event) => { if (event.target === event.currentTarget) onClose(); }}
>
  <div class="palette" role="dialog" aria-modal="true" aria-label="Komut paleti">
    <label class="palette__search">
      <Icon name="search" size={17} />
      <input
        bind:this={input}
        bind:value={query}
        type="text"
        placeholder="Ara veya komut yaz… (görev eklemek için yazıp Enter)"
        aria-label="Komut ara"
        aria-controls="palette-list"
        aria-activedescendant={activeItem ? `palette-${activeItem.id}` : undefined}
        autocomplete="off"
        spellcheck="false"
        onkeydown={handleKeydown}
      />
      <kbd>esc</kbd>
    </label>

    <div class="palette__list" id="palette-list" role="listbox" bind:this={list}>
      {#each groups as group (group.group)}
        <div class="palette__group" role="presentation">{group.group}</div>
        {#each group.items as item (item.id)}
          {@const index = indexOf(item)}
          <div
            id={`palette-${item.id}`}
            class="palette__item"
            role="option"
            tabindex="-1"
            aria-selected={index === activeIndex}
            onpointermove={() => (activeIndex = index)}
            onclick={() => run(item)}
            onkeydown={() => undefined}
          >
            <span class="palette__icon"><Icon name={item.icon} size={15} /></span>
            <span class="palette__title">{item.title}</span>
            {#if item.subtitle}<span class="palette__subtitle">{item.subtitle}</span>{/if}
            {#if item.shortcut}<kbd class="palette__shortcut">{formatShortcut(item.shortcut)}</kbd>{/if}
          </div>
        {/each}
      {:else}
        <p class="palette__empty">Sonuç yok</p>
      {/each}
    </div>

    <footer class="palette__footer">
      <span><kbd>↑</kbd><kbd>↓</kbd> seç</span>
      <span><kbd>↵</kbd> çalıştır</span>
      <span><kbd>⌘K</kbd> aç/kapat</span>
    </footer>
  </div>
</div>
