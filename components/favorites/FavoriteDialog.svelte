<script lang="ts">
  import { FOLDER_APP_LIMIT } from '../../lib/display-limits';
  import type { Favorite, FavoriteFolder } from '../../lib/types';
  import { createId, favoriteSiteDetails, hostname } from '../../lib/utils';
  import Checkbox from '../ui/Checkbox.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import Favicon from '../ui/Favicon.svelte';
  import Input from '../ui/Input.svelte';
  import List from '../ui/List.svelte';
  import ListItem from '../ui/ListItem.svelte';
  import ShortcutField from '../ui/ShortcutField.svelte';
  import AppTile from './AppTile.svelte';
  import '../ui/form.css';
  import './favorites.css';

  export let favorite: Favorite | null = null;
  export let favorites: Favorite[] = [];
  export let reservedShortcuts: string[] = [];
  export let onClose: () => void;
  export let onSave: (favorite: Favorite) => Promise<void>;
  // The parent must persist the folder and remove its selected sites in one write.
  export let onSaveFolder: ((folder: FavoriteFolder, siteIds: string[]) => Promise<void>) | undefined = undefined;

  const kind = favorite?.kind ?? 'site';
  const editing = Boolean(favorite && favorites.some((item) => item.id === favorite.id));
  const formId = createId('favorite-form');
  let name = favorite?.name ?? '';
  let nameEdited = Boolean(name);
  let url = favorite?.kind === 'site' ? favorite.url : '';
  let shortcut = favorite?.shortcut ?? '';
  let selectedIds: string[] = [];
  let error = '';
  let saving = false;

  $: siteDetails = favoriteSiteDetails(url);
  $: if (kind === 'site' && !nameEdited) name = siteDetails?.name ?? '';
  $: sites = favorites.filter((item) => item.kind === 'site');
  $: selectedSites = sites.filter((item) => selectedIds.includes(item.id));
  $: previewApps = editing && favorite?.kind === 'folder' ? favorite.apps : selectedSites;

  function selectSite(id: string, checked: boolean) {
    if (checked && selectedIds.length < FOLDER_APP_LIMIT) selectedIds = [...selectedIds, id];
    else if (!checked) selectedIds = selectedIds.filter((selected) => selected !== id);
  }

  async function submit() {
    if (saving) return;
    error = '';
    if (kind === 'site' && !siteDetails) {
      error = 'Geçerli bir site adresi girin.';
      return;
    }
    if (!name.trim()) {
      error = kind === 'folder' ? 'Klasör adını girin.' : 'İsim alanını doldurun.';
      return;
    }
    const conflict = shortcut && favorites.some((item) =>
      item.id !== favorite?.id && item.shortcut === shortcut);
    if (conflict || (shortcut && reservedShortcuts.includes(shortcut))) {
      error = 'Bu klavye kısayolu zaten kullanılıyor.';
      return;
    }

    saving = true;
    try {
      const details = {
        id: favorite?.id ?? createId(kind === 'folder' ? 'favorite-folder' : 'favorite'),
        name: name.trim(),
        shortcut,
        createdAt: favorite?.createdAt ?? Date.now(),
      };
      if (kind === 'folder') {
        const folder: FavoriteFolder = {
          ...details, kind: 'folder',
          apps: previewApps.map(({ id, name, url, createdAt }) => ({ id, name, url, createdAt })),
        };
        if (!editing && selectedIds.length && onSaveFolder) await onSaveFolder(folder, selectedIds);
        else await onSave(folder);
      } else if (siteDetails) {
        await onSave({ ...details, kind: 'site', url: siteDetails.url });
      }
      onClose();
    } catch (saveError) {
      error = saveError instanceof Error ? saveError.message : 'Favori kaydedilemedi.';
    } finally {
      saving = false;
    }
  }
</script>

<Dialog
  title={kind === 'folder'
    ? editing ? 'Uygulama klasörünü düzenle' : 'Uygulama klasörü ekle'
    : editing ? 'Favoriyi düzenle' : 'Site ekle'}
  onClose={() => { if (!saving) onClose(); }}
  {formId}
  confirmLabel={editing ? 'Kaydet' : 'Ekle'}
  {saving}
>
  <form id={formId} class="dialog-form" onsubmit={(event) => { event.preventDefault(); void submit(); }}>
    {#if kind === 'site'}
      <Input data-autofocus bind:value={url} disabled={saving} type="text" inputmode="url" icon="globe" label="Site adresi" placeholder="youtube.com" />
    {/if}

    <Input
      data-autofocus={kind === 'folder' ? '' : undefined}
      bind:value={name}
      disabled={saving}
      onInput={() => (nameEdited = true)}
      label={kind === 'folder' ? 'Klasör adı' : 'İsim'}
      maxLength={32}
      placeholder={kind === 'folder' ? 'Örn. Sosyal' : 'Örn. YouTube'}
    />

    <ShortcutField
      value={shortcut}
      onChange={(value) => { if (!saving) shortcut = value; }}
      label="Klavye kısayolu (isteğe bağlı)"
      description={kind === 'folder'
        ? 'Yeni sekmede bir yazı alanı odakta değilken bu tuşla klasörü açar.'
        : 'Yeni sekmede bir yazı alanı odakta değilken bu tuşla siteyi açar.'}
    />

    {#if kind === 'folder'}
      {#if !editing && onSaveFolder && sites.length}
        <fieldset class="favorite-site-picker" disabled={saving}>
          <legend>Siteleri klasöre taşı <span>{selectedSites.length}/{FOLDER_APP_LIMIT}</span></legend>
          <p class="favorite-folder-hint">İsteğe bağlı. Seçtiğiniz siteler ana ızgaradan bu klasöre taşınır.</p>
          <List class="favorite-site-picker__list">
            {#each sites as site, index (site.id)}
              <ListItem divider={index < sites.length - 1}>
                <div class="favorite-site-picker__row">
                  <Checkbox
                    label={`${site.name || hostname(site.url)} sitesini klasöre taşı`}
                    checked={selectedIds.includes(site.id)}
                    disabled={saving || (!selectedIds.includes(site.id) && selectedIds.length >= FOLDER_APP_LIMIT)}
                    onChange={(checked) => selectSite(site.id, checked)}
                  />
                  <span class="favorite-site-picker__favicon"><Favicon url={site.url} iconSize={16} /></span>
                  <span class="favorite-site-picker__copy"><strong>{site.name || hostname(site.url)}</strong><small>{hostname(site.url)}</small></span>
                </div>
              </ListItem>
            {/each}
          </List>
        </fieldset>
      {/if}
      <p class="favorite-folder-hint">Klasöre en fazla {FOLDER_APP_LIMIT} site ekleyebilirsiniz. Klasör açıkken siteler sırasıyla 1–9 tuşlarıyla açılır.</p>
    {/if}

    {#if kind === 'folder' || siteDetails}
      <div class="favorite-live-preview" aria-label="Izgara önizlemesi">
        <div inert>
          <AppTile variant={kind} name={name.trim() || 'Klasör adı'} url={siteDetails?.url ?? ''} apps={previewApps} />
        </div>
        <span><strong>Izgarada böyle görünecek</strong><small>{kind === 'folder' ? `${previewApps.length} site · 1–9 ile hızlı erişim` : hostname(siteDetails?.url ?? '')}</small></span>
      </div>
    {/if}
    {#if error}<p class="form-error" role="alert">{error}</p>{/if}
  </form>
</Dialog>
