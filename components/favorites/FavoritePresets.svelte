<script lang="ts">
  import { FAVORITE_CARD_LIMIT } from '../../lib/display-limits';
  import { FAVORITE_PRESETS, hasPresetSite, type FavoritePreset } from '../../lib/favorite-presets';
  import type { Favorite } from '../../lib/types';
  import Favicon from '../ui/Favicon.svelte';
  import Icon from '../ui/Icon.svelte';

  export let favorites: Favorite[];
  export let onAdd: (presets: FavoritePreset[]) => void;
  /** Inside a menu, items are menuitemcheckbox so the Popover's arrow keys reach them. */
  export let inMenu = false;
  export let showHeader = true;

  $: full = favorites.length >= FAVORITE_CARD_LIMIT;
  $: missing = FAVORITE_PRESETS.filter((preset) => !hasPresetSite(favorites, preset));
</script>

<div class="favorite-presets">
  {#if showHeader}
  <div class="favorite-presets__head">
    <span>Hızlı ekle</span>
    {#if missing.length > 1 && !full}
      <button
        type="button"
        class="favorite-presets__all"
        role={inMenu ? 'menuitem' : undefined}
        onclick={() => onAdd(missing)}
      >Hepsini ekle</button>
    {/if}
  </div>
  {/if}
  <div class="favorite-presets__grid">
    {#each FAVORITE_PRESETS as preset (preset.id)}
      {@const added = hasPresetSite(favorites, preset)}
      <button
        type="button"
        class="favorite-preset"
        class:is-added={added}
        role={inMenu ? 'menuitemcheckbox' : undefined}
        aria-checked={inMenu ? added : undefined}
        aria-label={added ? `${preset.name} zaten favorilerde` : `${preset.name} favorilere ekle`}
        title={added ? 'Zaten favorilerde' : full ? 'Favori sınırına ulaşıldı' : `${preset.name} ekle`}
        disabled={added || full}
        onclick={() => onAdd([preset])}
      >
        <span class="favorite-preset__icon">
          <Favicon url={preset.url} requestSize={32} iconSize={18} />
          {#if added}<span class="favorite-preset__check"><Icon name="check" size={9} strokeWidth={3.5} /></span>{/if}
        </span>
        <span class="favorite-preset__name">{preset.name}</span>
      </button>
    {/each}
  </div>
</div>
