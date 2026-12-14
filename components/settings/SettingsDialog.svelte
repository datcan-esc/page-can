<script context="module" lang="ts">
  export type SettingsSection = 'appearance' | 'wallpaper' | 'shortcuts' | 'backup';
</script>

<script lang="ts">
  import { createBackup, parseBackup, restoreBackup } from '../../lib/backup';
  import { DEFAULT_SETTINGS } from '../../lib/defaults';
  import { applyTheme } from '../../lib/theme';
  import type {
    AppSettings,
    ThemePreferences,
  } from '../../lib/types';
  import { localDateKey } from '../../lib/utils';
  import type { WallpaperAnalysis } from '../../lib/wallpaper';
  import Button from '../ui/Button.svelte';
  import Dialog from '../ui/Dialog.svelte';
  import Icon from '../ui/Icon.svelte';
  import AppearanceSettings from './AppearanceSettings.svelte';
  import ShortcutSettings from './ShortcutSettings.svelte';
  import { shortcutDraftFrom, shortcutErrors, withShortcuts } from './lib/shortcuts';
  import '../ui/form.css';
  import './settings.css';


  export let initialSection: SettingsSection = 'appearance';
  export let settings: AppSettings;
  export let hasWallpaper: boolean;
  export let wallpaperPreviewUrl = '';
  export let favoriteShortcuts: string[] = [];
  export let reservedShortcuts: string[] = [];
  export let onClose: () => void;
  export let onSave: (settings: AppSettings) => Promise<void>;
  export let onWallpaper: (file: File) => Promise<WallpaperAnalysis>;
  export let onAnalyzeWallpaper: () => Promise<WallpaperAnalysis | null>;
  export let onRemoveWallpaper: () => Promise<void>;

  let activeSection: SettingsSection = initialSection === 'wallpaper' ? 'appearance' : initialSection;
  let themeDraft: ThemePreferences = structuredClone(settings.theme);
  let shortcutDraft = shortcutDraftFrom(settings);
  let pendingCancel = false;
  let processingWallpaper = false;
  let saving = false;
  let wallpaperError = '';
  let saveError = '';
  let processingBackup = false;
  let backupError = '';
  let backupInput: HTMLInputElement;

  const sections: Array<{
    id: SettingsSection;
    label: string;
    icon: string;
  }> = [
    { id: 'appearance', label: 'Görünüm', icon: 'sliders' },
    { id: 'shortcuts', label: 'Kısayollar', icon: 'keyboard' },
    { id: 'backup', label: 'Yedekleme', icon: 'drive' },
  ];
  $: applyTheme(themeDraft);
  $: if (pendingCancel && !processingWallpaper && !saving) cancel();

  function selectSection(section: SettingsSection) {
    activeSection = section;
    saveError = '';
  }

  function resetDefaults() {
    saveError = '';
    if (activeSection === 'shortcuts') {
      shortcutDraft = shortcutDraftFrom();
    } else {
      themeDraft = structuredClone(DEFAULT_SETTINGS.theme);
    }
  }

  async function handleWallpaper(file: File) {
    if (processingWallpaper || saving) return;
    wallpaperError = '';
    processingWallpaper = true;
    try {
      if (!file.type.startsWith('image/')) throw new Error('Lütfen geçerli bir fotoğraf seçin.');
      const analysis = await onWallpaper(file);
      hasWallpaper = true;
      if (themeDraft.autoAccent) {
        themeDraft = { ...themeDraft, primaryColor: analysis.accentColor };
      }
    } catch (error) {
      wallpaperError = error instanceof Error ? error.message : 'Fotoğraf işlenemedi.';
    } finally {
      processingWallpaper = false;
    }
  }

  async function removeCurrentWallpaper() {
    wallpaperError = '';
    processingWallpaper = true;
    try {
      await onRemoveWallpaper();
      hasWallpaper = false;
      if (themeDraft.autoAccent) {
        themeDraft = { ...themeDraft, autoAccent: false, primaryColor: DEFAULT_SETTINGS.theme.primaryColor };
      }
    } catch (error) {
      wallpaperError = error instanceof Error ? error.message : 'Fotoğraf kaldırılamadı.';
    } finally {
      processingWallpaper = false;
    }
  }

  async function toggleAutoAccent(enabled: boolean) {
    if (processingWallpaper || (enabled && !hasWallpaper)) return;
    const previousTheme = { ...themeDraft };
    themeDraft = { ...themeDraft, autoAccent: enabled };
    if (!enabled || !hasWallpaper) return;

    wallpaperError = '';
    processingWallpaper = true;
    try {
      const analysis = await onAnalyzeWallpaper();
      if (analysis) themeDraft = { ...themeDraft, primaryColor: analysis.accentColor };
    } catch {
      themeDraft = previousTheme;
      wallpaperError = 'Fotoğraftan vurgu rengi üretilemedi.';
    } finally {
      processingWallpaper = false;
    }
  }

  function cancel() {
    if (processingBackup) return;
    if (processingWallpaper || saving) { pendingCancel = true; return; }
    pendingCancel = false;
    applyTheme(settings.theme);
    onClose();
  }

  async function persist() {
    if (processingBackup || processingWallpaper || saving) return;
    saveError = Object.keys(shortcutErrors(shortcutDraft, favoriteShortcuts, reservedShortcuts)).length
      ? 'İşaretli kısayollar çakışıyor. Kaydetmeden önce farklı tuşlar seçin.'
      : '';
    if (saveError) {
      activeSection = 'shortcuts';
      return;
    }

    saving = true;
    try {
      await onSave(withShortcuts({ ...settings, theme: themeDraft }, shortcutDraft));
      pendingCancel = false;
      onClose();
    } catch (error) {
      saveError = error instanceof Error ? error.message : 'Ayarlar kaydedilemedi.';
    } finally {
      saving = false;
    }
  }

  async function downloadBackup() {
    backupError = '';
    processingBackup = true;
    try {
      const backup = await createBackup();
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      try {
        anchor.href = url;
        anchor.download = `page-can-yedek-${localDateKey(new Date())}.json`;
        document.body.append(anchor);
        anchor.click();
      } finally {
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) {
      backupError = error instanceof Error ? error.message : 'Yedek oluşturulamadı.';
    } finally {
      processingBackup = false;
    }
  }

  async function handleBackup(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    backupError = '';
    processingBackup = true;
    try {
      const backup = parseBackup(await file.text());
      if (!confirm('Mevcut ayarlar, uygulama verileri ve duvar kâğıdı bu yedekle değiştirilecek. Devam etmek istiyor musunuz?')) return;
      await restoreBackup(backup);
      location.reload();
    } catch (error) {
      backupError = error instanceof Error ? error.message : 'Yedek geri yüklenemedi.';
    } finally {
      processingBackup = false;
      input.value = '';
    }
  }
</script>

<Dialog
  title="Ayarlar"
  subtitle="Görünüm, kısayollar ve yedekleme"
  class="settings-dialog"
  onClose={cancel}
  onCancel={cancel}
  onConfirm={() => void persist()}
  confirmLabel="Kaydet"
  confirmDisabled={processingBackup || processingWallpaper}
  {saving}
  wide
>
  <div class="settings-layout">
    <nav class="settings-nav" aria-label="Ayar bölümleri">
      {#each sections as section}
        <button
          type="button"
          class="settings-nav__item"
          class:active={activeSection === section.id}
          aria-current={activeSection === section.id ? 'page' : undefined}
          onclick={() => selectSection(section.id)}
          disabled={processingBackup || processingWallpaper || saving}
        >
          <span class="settings-nav__icon"><Icon name={section.icon} size={17} /></span>
          <span class="settings-nav__label">{section.label}</span>
        </button>
      {/each}

      <div class="settings-brand">
        <img src="/icons/can-icon-dark.png" alt="" width="26" height="26" />
        <span>made by <strong>.can</strong></span>
      </div>
    </nav>

    <div class="settings-panel">
      <fieldset class="settings-fields" disabled={saving || processingBackup}>
      {#if activeSection === 'appearance'}
        <AppearanceSettings
          bind:theme={themeDraft}
          {hasWallpaper}
          {wallpaperPreviewUrl}
          processing={processingWallpaper}
          error={wallpaperError}
          onWallpaper={handleWallpaper}
          onRemove={removeCurrentWallpaper}
          onAccentSource={toggleAutoAccent}
        />
      {:else if activeSection === 'shortcuts'}
        <ShortcutSettings bind:draft={shortcutDraft} {favoriteShortcuts} {reservedShortcuts} />
      {:else}
        <section class="settings-section" aria-labelledby="backup-settings-title">
          <div class="setting-heading">
            <h3 id="backup-settings-title">Yedekleme</h3>
            <p>Kaydedilmiş ayarlarınızı, uygulama verilerinizi ve duvar kâğıdınızı JSON dosyası olarak indirin veya geri yükleyin.</p>
          </div>

          <div class="backup-actions">
            <Button variant="outlined" onclick={downloadBackup} disabled={processingBackup || processingWallpaper || saving}>
              Yedeği indir
            </Button>
            <Button variant="outlined" onclick={() => backupInput?.click()} disabled={processingBackup || processingWallpaper || saving}>
              Yedekten geri yükle
            </Button>
          </div>
          <input
            bind:this={backupInput}
            type="file"
            hidden
            accept=".json,application/json"
            onchange={handleBackup}
            disabled={processingBackup || processingWallpaper || saving}
          />
          {#if backupError}<p class="form-error settings-inline-error" role="alert">{backupError}</p>{/if}

          <div class="settings-note">
            <Icon name="drive" size={16} />
            <p>Notlarınız yedeğe dahildir; tarayıcı yer imleri ve dışa aktardığınız dosyalar dahil değildir. Geri yükleme mevcut uygulama verilerini değiştirir ve sayfayı yeniler.</p>
          </div>
        </section>
      {/if}
      </fieldset>
    </div>
  </div>

  {#if saveError}<p class="form-error settings-save-error" role="alert">{saveError}</p>{/if}

  <svelte:fragment slot="footer-leading">
    {#if activeSection !== 'backup'}
      <Button variant="ghost" onclick={resetDefaults} disabled={saving || processingWallpaper || processingBackup}>Varsayılanlara dön</Button>
    {/if}
  </svelte:fragment>
</Dialog>
