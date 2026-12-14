<script lang="ts">
  import { FAVORITE_CARD_LIMIT } from '../../lib/display-limits';
  import type { Favorite, FavoriteFolder } from '../../lib/types';
  import { createId } from '../../lib/utils';
  import Button from '../ui/Button.svelte';
  import Card from '../ui/Card.svelte';
  import Icon from '../ui/Icon.svelte';
  import Popover from '../ui/Popover.svelte';
  import { FAVORITE_PRESETS, type FavoritePreset } from '../../lib/favorite-presets';
  import AppTile from './AppTile.svelte';
  import FavoritePresets from './FavoritePresets.svelte';
  import './favorites.css';

  export let favorites: Favorite[] = [];
  export let showNames = true;
  export let showShortcutHints = false;
  export let onAdd: () => void;
  export let onOpenFolder: (folder: FavoriteFolder) => void;
  export let onEdit: (favorite: Favorite) => void;
  export let onDelete: (favorite: Favorite) => void;
  export let onReorder: (sourceId: string, targetId: string) => void;
  export let onQuickAdd: (presets: FavoritePreset[]) => void;

  let menuId = '';
  let draggedId = '';
  let dropTargetId = '';
  let activationDisabled = false;
  let addMenuOpen = false;
  let addAnchor: HTMLDivElement;

  function addFavorite(kind: Favorite['kind']) {
    addMenuOpen = false;
    // Restore a durable trigger before the dialog captures its return focus.
    addAnchor.querySelector('button')?.focus();
    if (kind === 'site') onAdd();
    else onEdit({ kind: 'folder', id: createId('favorite-folder'), name: '', shortcut: '', apps: [], createdAt: Date.now() });
  }

  $: visibleFavorites = favorites.slice(0, FAVORITE_CARD_LIMIT);

  function toggleMenu(id: string) {
    menuId = menuId === id ? '' : id;
  }

  function startDragging(id: string) {
    menuId = '';
    draggedId = id;
    dropTargetId = '';
    activationDisabled = true;
  }

  function enterDragTarget(id: string) {
    if (!draggedId) return;
    dropTargetId = id === draggedId ? '' : id;
  }

  function finishDragging() {
    draggedId = '';
    dropTargetId = '';
    window.setTimeout(() => { activationDisabled = false; }, 0);
  }

  function dropOn(id: string) {
    const sourceId = draggedId;
    finishDragging();
    if (sourceId && sourceId !== id) onReorder(sourceId, id);
  }

  function moveAdjacent(id: string, offset: -1 | 1) {
    const index = visibleFavorites.findIndex((favorite) => favorite.id === id);
    const target = visibleFavorites[index + offset];
    menuId = '';
    if (target) onReorder(id, target.id);
  }
</script>

<svelte:window
  onclick={() => (menuId = '')}
  onkeydown={(event) => { if (event.key === 'Escape') menuId = ''; }}
/>

<Card
  ariaLabel="Favoriler"
  class={showNames ? 'favorites-card show-names' : 'favorites-card'}
>
  {#if favorites.length === 0}
    <!-- Empty: one focused layout instead of a mostly blank 4×4 grid. -->
    <div class="favorite-empty">
      <div class="favorite-empty__intro">
        <strong>Favorilerini ekle</strong>
        <small>Sık kullandığın siteleri tek tıkla ekle.</small>
      </div>
      <FavoritePresets {favorites} onAdd={onQuickAdd} showHeader={false} />
      <div bind:this={addAnchor} class="favorite-empty__more">
        <Button variant="default" size="sm" onclick={() => onQuickAdd(FAVORITE_PRESETS)}>
          Hepsini ekle
        </Button>
        <Button
          variant="outlined"
          size="sm"
          aria-haspopup="menu"
          aria-expanded={addMenuOpen}
          onclick={() => (addMenuOpen = !addMenuOpen)}
        >
          <Icon name="plus" size={14} /> Başka site
        </Button>
      </div>
    </div>
  {:else}
  <div class="favorite-grid">
    {#each visibleFavorites as favorite, index (favorite.id)}
      <AppTile
        variant={favorite.kind}
        name={favorite.name}
        url={favorite.kind === 'site' ? favorite.url : ''}
        apps={favorite.kind === 'folder' ? favorite.apps : []}
        shortcut={favorite.shortcut}
        showShortcutHint={showShortcutHints}
        showName={showNames}
        menuEnabled
        menuOpen={menuId === favorite.id}
        reorderable={visibleFavorites.length > 1}
        dragging={draggedId === favorite.id}
        dropTarget={dropTargetId === favorite.id}
        {activationDisabled}
        canMovePrevious={index > 0}
        canMoveNext={index < visibleFavorites.length - 1}
        onActivate={() => { if (favorite.kind === 'folder') onOpenFolder(favorite); }}
        onMenuToggle={() => toggleMenu(favorite.id)}
        onMovePrevious={() => moveAdjacent(favorite.id, -1)}
        onMoveNext={() => moveAdjacent(favorite.id, 1)}
        onDragStart={() => startDragging(favorite.id)}
        onDragEnter={() => enterDragTarget(favorite.id)}
        onDrop={() => dropOn(favorite.id)}
        onDragEnd={finishDragging}
        onEdit={() => { menuId = ''; onEdit(favorite); }}
        onDelete={() => { menuId = ''; onDelete(favorite); }}
      />
    {/each}

    <div bind:this={addAnchor} class="favorite-add-anchor">
      <AppTile
        variant="add"
        name="Ekle"
        ariaLabel="Favori ekle"
        showName={showNames}
        hasPopup
        expanded={addMenuOpen}
        disabled={favorites.length >= FAVORITE_CARD_LIMIT}
        onActivate={() => { menuId = ''; addMenuOpen = !addMenuOpen; }}
      />
    </div>
  </div>
  {/if}
</Card>

<Popover open={addMenuOpen} anchor={addAnchor} label="Favori ekle" class="favorite-add-menu" onClose={() => (addMenuOpen = false)}>
  <Button variant="ghost" role="menuitem" class="favorite-add-option" onclick={() => addFavorite('site')}>
    <span class="favorite-add-option__icon"><Icon name="globe" size={20} /></span>
    <span><strong>Site ekle</strong><small>Bir web sitesini kısayol olarak ekle</small></span>
  </Button>
  <Button variant="ghost" role="menuitem" class="favorite-add-option" onclick={() => addFavorite('folder')}>
    <span class="favorite-add-option__icon"><Icon name="grid" size={20} /></span>
    <span><strong>Uygulama klasörü</strong><small>Birden fazla siteyi tek kutuda topla</small></span>
  </Button>
  {#if favorites.length > 0}
    <div class="favorite-add-menu__separator" role="separator"></div>
    <FavoritePresets inMenu {favorites} onAdd={onQuickAdd} />
  {/if}
</Popover>
