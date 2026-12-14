<script lang="ts">
  import { tick } from 'svelte';
  import type { ThemeMode, ThemePreferences } from '../../lib/types';
  import Button from '../ui/Button.svelte';
  import ColorField from '../ui/ColorField.svelte';
  import Icon from '../ui/Icon.svelte';
  import RangeSlider from '../ui/RangeSlider.svelte';
  import SegmentedToggle from '../ui/SegmentedToggle.svelte';
  import Switch from '../ui/Switch.svelte';

  export let theme: ThemePreferences;
  export let hasWallpaper: boolean;
  export let wallpaperPreviewUrl: string;
  export let processing: boolean;
  export let error: string;
  export let onWallpaper: (file: File) => Promise<void>;
  export let onRemove: () => Promise<void>;
  export let onAccentSource: (enabled: boolean) => Promise<void>;
  export let onReset: () => void;

  let fileInput: HTMLInputElement;
  let dragging = false;
  let advancedOpen = false;

  const themeOptions = [
    { value: 'system', label: 'Sistem' },
    { value: 'light', label: 'Açık' },
    { value: 'dark', label: 'Koyu' },
  ];

  /** macOS-like accent palette. */
  const accentPresets = [
    { color: '#0a84ff', label: 'Mavi' },
    { color: '#5e5ce6', label: 'Mor' },
    { color: '#ff375f', label: 'Pembe' },
    { color: '#ff453a', label: 'Kırmızı' },
    { color: '#ff9f0a', label: 'Turuncu' },
    { color: '#ffd60a', label: 'Sarı' },
    { color: '#30d158', label: 'Yeşil' },
    { color: '#8e8e93', label: 'Grafit' },
  ];

  $: photoAccent = theme.autoAccent && hasWallpaper;
  $: isPreset = accentPresets.some((preset) => preset.color === theme.primaryColor.toLowerCase());
  $: percent = (value: number) => `${Math.round(value * 100)}%`;

  async function useCustomAccent(color: string) {
    if (photoAccent) {
      await onAccentSource(false);
      // Wait for the parent's autoAccent=false to flow back into `theme`.
      await tick();
    }
    theme = { ...theme, autoAccent: false, primaryColor: color };
  }

  function usePhotoAccent() {
    if (!hasWallpaper || processing || photoAccent) return;
    void onAccentSource(true);
  }

  function setMode(mode: ThemeMode) {
    let { cardColor, pageBackgroundColor } = theme;
    if (mode === 'light') {
      if (['#17171a', '#16171c', '#141519', '#171719'].includes(cardColor.toLowerCase())) cardColor = '#ffffff';
      if (['#0d0e11', '#0a0a0b'].includes(pageBackgroundColor.toLowerCase())) pageBackgroundColor = '#f2f2f7';
    }
    if (mode === 'dark') {
      if (cardColor.toLowerCase() === '#ffffff') cardColor = '#171719';
      if (['#f2f2f7', '#f3f3f1'].includes(pageBackgroundColor.toLowerCase())) pageBackgroundColor = '#0a0a0b';
    }
    theme = { ...theme, mode, cardColor, pageBackgroundColor };
  }

  function dropWallpaper(event: DragEvent) {
    event.preventDefault();
    dragging = false;
    const file = event.dataTransfer?.files[0];
    if (file && !processing) void onWallpaper(file);
  }
</script>

<section class="appearance" aria-labelledby="appearance-settings-title">
  <header class="appearance__header">
    <h3 id="appearance-settings-title">Görünüm</h3>
    <Button variant="ghost" size="sm" class="appearance__reset" onclick={onReset} disabled={processing}>
      <Icon name="reset" size={13} /> Varsayılana dön
    </Button>
  </header>

  <!-- 1. Theme first: it decides how everything below looks. -->
  <div class="appearance__row">
    <label for="appearance-theme">Tema</label>
    <span class="appearance__select">
      <select id="appearance-theme" value={theme.mode} onchange={(event) => setMode((event.currentTarget as HTMLSelectElement).value as ThemeMode)}>
        {#each themeOptions as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      </select>
      <Icon name="chevron-down" size={14} />
    </span>
  </div>

  <!-- 2. Wallpaper at its real aspect ratio. -->
  <div
    class="wallpaper-hero"
    class:wallpaper-hero--empty={!hasWallpaper}
    class:wallpaper-hero--dragging={dragging}
    role="group"
    aria-label="Duvar kâğıdı"
    aria-busy={processing}
    ondragover={(event) => { event.preventDefault(); if (!processing) dragging = true; }}
    ondragleave={() => (dragging = false)}
    ondrop={dropWallpaper}
  >
    {#if hasWallpaper && wallpaperPreviewUrl}
      <div class="wallpaper-hero__image">
        <img src={wallpaperPreviewUrl} alt="Seçili duvar kâğıdı" style:filter={`blur(${theme.wallpaperBlur / 3}px)`} />
        <span class="wallpaper-hero__dim" style:opacity={theme.wallpaperDim}></span>
        <div class="wallpaper-hero__actions">
          <button type="button" class="glass-button" onclick={() => fileInput.click()} disabled={processing}>
            <Icon name="image" size={13} /> Değiştir
          </button>
          <button type="button" class="glass-button" onclick={onRemove} disabled={processing} aria-label="Duvar kâğıdını kaldır">
            <Icon name="trash" size={13} />
          </button>
        </div>
      </div>
    {:else}
      <button type="button" class="wallpaper-hero__pick" onclick={() => fileInput.click()} disabled={processing}>
        <Icon name="image" size={22} />
        <strong>{processing ? 'Fotoğraf işleniyor…' : 'Duvar kâğıdı seç'}</strong>
        <small>veya bir fotoğrafı buraya sürükle</small>
      </button>
    {/if}
    <input bind:this={fileInput} hidden type="file" accept="image/*" disabled={processing} onchange={(event) => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      if (file) void onWallpaper(file);
      input.value = '';
    }} />
  </div>
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}

  {#if hasWallpaper}
    <div class="appearance__sliders">
      <RangeSlider label="Karartma" bind:value={theme.wallpaperDim} min={0} max={0.75} step={0.01} format={percent} disabled={processing} />
      <RangeSlider label="Bulanıklık" bind:value={theme.wallpaperBlur} min={0} max={20} step={1} format={(value) => `${value} px`} disabled={processing} />
    </div>
  {/if}


  <!-- 3. Accent colour: one row of swatches, like macOS. -->
  <div class="appearance__section">
    <h4>Vurgu rengi</h4>
    <div class="accent-swatches" role="radiogroup" aria-label="Vurgu rengi">
      <button
        type="button"
        role="radio"
        class="accent-swatch accent-swatch--photo"
        aria-checked={photoAccent}
        aria-label="Fotoğraftan"
        title={hasWallpaper ? 'Fotoğraftan' : 'Önce bir duvar kâğıdı seç'}
        disabled={!hasWallpaper || processing}
        style:background-image={hasWallpaper && wallpaperPreviewUrl ? `url("${wallpaperPreviewUrl}")` : undefined}
        onclick={usePhotoAccent}
      >
        {#if !hasWallpaper}<Icon name="image" size={12} />{/if}
      </button>
      <span class="accent-swatches__divider" aria-hidden="true"></span>
      {#each accentPresets as preset (preset.color)}
        <button
          type="button"
          role="radio"
          class="accent-swatch"
          aria-checked={!photoAccent && theme.primaryColor.toLowerCase() === preset.color}
          aria-label={preset.label}
          title={preset.label}
          style:background={preset.color}
          disabled={processing}
          onclick={() => void useCustomAccent(preset.color)}
        ></button>
      {/each}
      <label
        class="accent-swatch accent-swatch--custom"
        class:is-selected={!photoAccent && !isPreset}
        title="Özel renk"
      >
        <span class="visually-hidden">Özel renk</span>
        <input
          type="color"
          value={theme.primaryColor}
          disabled={processing}
          oninput={(event) => void useCustomAccent((event.currentTarget as HTMLInputElement).value)}
        />
      </label>
    </div>
    <p class="appearance__hint">
      {photoAccent ? 'Renk duvar kâğıdından alınıyor.' : hasWallpaper ? 'İlk daire rengi duvar kâğıdından alır.' : 'Duvar kâğıdı seçersen rengi fotoğraftan da alabilirsin.'}
    </p>
  </div>

  <!-- 4. Cards -->
  <div class="appearance__section">
    <h4>Kartlar</h4>
    <div class="appearance__sliders appearance__sliders--plain">
      <RangeSlider label="Saydamlık" bind:value={theme.cardOpacity} min={0.45} max={1} step={0.01} format={percent} />
      <RangeSlider label="Bulanıklık" bind:value={theme.cardBlur} min={0} max={24} step={1} format={(value) => `${value} px`} />
    </div>
    <div class="appearance__toggle">
      <span>Favori isimlerini göster</span>
      <Switch label="Favori isimlerini göster" checked={theme.showFavoriteNames} onChange={(checked) => (theme.showFavoriteNames = checked)} />
    </div>
  </div>

  <!-- 5. Rarely needed colours stay out of the way. -->
  <div class="appearance__section appearance__advanced">
    <button type="button" class="appearance__disclosure" aria-expanded={advancedOpen} onclick={() => (advancedOpen = !advancedOpen)}>
      <Icon name="arrow" size={13} />
      Gelişmiş renkler
    </button>
    {#if advancedOpen}
      <div class="appearance__colors">
        <div class="appearance__color"><span>Kart</span><ColorField compact label="Kart rengi" bind:value={theme.cardColor} /></div>
        <div class="appearance__color"><span>Arka plan</span><ColorField compact label="Arka plan rengi" bind:value={theme.pageBackgroundColor} /></div>
        <div class="appearance__color"><span>İkincil metin</span><ColorField compact label="İkincil metin rengi" bind:value={theme.secondaryColor} /></div>
        <div class="appearance__color">
          <span>Kenarlık</span>
          <span class="appearance__inline">
            <SegmentedToggle value={theme.borderMode} options={[{ value: 'auto', label: 'Otomatik' }, { value: 'custom', label: 'Özel' }]} label="Kenarlık rengi kaynağı" onChange={(value) => (theme.borderMode = value as ThemePreferences['borderMode'])} />
            {#if theme.borderMode === 'custom'}<ColorField compact label="Kenarlık rengi" bind:value={theme.borderColor} />{/if}
          </span>
        </div>
      </div>
    {/if}
  </div>
</section>
