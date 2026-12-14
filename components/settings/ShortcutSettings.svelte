<script lang="ts">
  import Button from '../ui/Button.svelte';
  import Icon from '../ui/Icon.svelte';
  import ShortcutField from '../ui/ShortcutField.svelte';
  import { displayShortcut, shortcutErrors, shortcutGuides, shortcutRows, type ShortcutDraft } from './lib/shortcuts';

  export let draft: ShortcutDraft;
  export let favoriteShortcuts: string[];
  export let reservedShortcuts: string[];
  export let onReset: () => void;

  const mac = /mac/i.test(globalThis.navigator?.platform ?? '');
  const guides = shortcutGuides(mac);
  $: errors = shortcutErrors(draft, favoriteShortcuts, reservedShortcuts);
</script>

<section class="settings-section pref-page" aria-labelledby="shortcut-settings-title">
  <header class="pref-header">
    <div>
      <h3 id="shortcut-settings-title">Kısayollar</h3>
      <p>Günlük eylemler için kendi tuşlarını seç; tüm kısayollar burada.</p>
    </div>
    <Button variant="outlined" size="sm" class="pref-reset" onclick={onReset}>
      <Icon name="reset" size={14} /> Varsayılana dön
    </Button>
  </header>
  <section class="settings-group" aria-labelledby="general-shortcuts-title">
    <h4 id="general-shortcuts-title">Genel</h4>
    <p class="settings-description">Bir kısayola tıklayıp yeni tuşa basın. Esc kaydı iptal eder.</p>
    <div class="shortcut-settings-list">
      {#each shortcutRows as row (row.id)}
        <div class="shortcut-settings-row">
          <ShortcutField
            value={draft[row.id]}
            onChange={(value) => (draft = { ...draft, [row.id]: value })}
            label={row.label}
            description={row.description}
            singleKeyOnly={row.id === 'revealKey'}
            error={errors[row.id] ?? ''}
            formatValue={(value) => displayShortcut(value, mac)}
          />
        </div>
      {/each}
    </div>
  </section>

  <div class="shortcut-guides">
    {#each guides as guide}
      <table class="shortcut-table">
        <caption>{guide.title}</caption>
        <tbody>
          {#each guide.rows as [key, description]}
            <tr><th scope="row">{description}</th><td><kbd>{key}</kbd></td></tr>
          {/each}
        </tbody>
      </table>
    {/each}
    <div>
      <table class="shortcut-table">
        <caption>Favoriler</caption>
        <tbody>
          {#each favoriteShortcuts.filter(Boolean) as shortcut, index}
            <tr><th scope="row">Favori {index + 1}</th><td><kbd>{displayShortcut(shortcut, mac)}</kbd></td></tr>
          {/each}
        </tbody>
      </table>
      <p class="settings-description">{favoriteShortcuts.some(Boolean) ? 'Favori kısayollarını ilgili favorinin ⋯ menüsünden düzenleyin.' : 'Henüz atanmış kısayol yok. Favorinin ⋯ menüsünden ekleyebilirsiniz.'}</p>
    </div>
  </div>
</section>
