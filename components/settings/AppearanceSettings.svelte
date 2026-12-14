<script lang="ts">
  import type { ThemeMode, ThemePreferences } from '../../lib/types';
  import Button from '../ui/Button.svelte';
  import Checkbox from '../ui/Checkbox.svelte';
  import ColorField from '../ui/ColorField.svelte';
  import Icon from '../ui/Icon.svelte';
  import SegmentedToggle from '../ui/SegmentedToggle.svelte';

  export let theme: ThemePreferences;
  export let hasWallpaper: boolean;
  export let wallpaperPreviewUrl: string;
  export let processing: boolean;
  export let error: string;
  export let onWallpaper: (file: File) => Promise<void>;
  export let onRemove: () => Promise<void>;
  export let onAccentSource: (enabled: boolean) => Promise<void>;

  let fileInput: HTMLInputElement;
  let dragging = false;
  const themeOptions = [
    { value: 'light', label: 'Açık', swatch: 'var(--tint)' },
    { value: 'dark', label: 'Koyu', swatch: 'var(--shade)' },
    { value: 'system', label: 'Sistem', swatch: 'linear-gradient(135deg, var(--tint) 50%, var(--shade) 50%)' },
  ];
  const positions = [
    { value: '0% 0%', label: 'Sol üst' }, { value: '50% 0%', label: 'Üst' }, { value: '100% 0%', label: 'Sağ üst' },
    { value: '0% 50%', label: 'Sol' }, { value: '50% 50%', label: 'Orta' }, { value: '100% 50%', label: 'Sağ' },
    { value: '0% 100%', label: 'Sol alt' }, { value: '50% 100%', label: 'Alt' }, { value: '100% 100%', label: 'Sağ alt' },
  ];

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

  function movePosition(event: KeyboardEvent, index: number) {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = (index + step + positions.length) % positions.length;
    theme.wallpaperPosition = positions[next]?.value ?? theme.wallpaperPosition;
    const buttons = (event.currentTarget as HTMLElement).parentElement?.querySelectorAll('button');
    buttons?.[next]?.focus();
  }
</script>

<section class="settings-section" aria-labelledby="appearance-settings-title">
  <div class="setting-heading">
    <h3 id="appearance-settings-title">Görünüm</h3>
    <p>Size ait bir başlangıç. Fotoğraf, renkler ve yumuşak yüzeyler.</p>
  </div>

  <div class="wallpaper-hero" aria-busy={processing}>
    <button
      class="wallpaper-preview"
      class:wallpaper-preview--dragging={dragging}
      type="button"
      aria-label={hasWallpaper ? 'Duvar kâğıdını değiştir; fotoğraf da sürükleyebilirsiniz' : 'Fotoğraf seç; fotoğraf da sürükleyebilirsiniz'}
      disabled={processing}
      onclick={() => fileInput.click()}
      ondragover={(event) => { event.preventDefault(); if (!processing) dragging = true; }}
      ondragleave={() => (dragging = false)}
      ondrop={dropWallpaper}
    >
      {#if hasWallpaper && wallpaperPreviewUrl}
        <img src={wallpaperPreviewUrl} alt="Seçili duvar kâğıdı" style:object-position={theme.wallpaperPosition} style:filter={`blur(${theme.wallpaperBlur}px)`} />
        <span class="wallpaper-preview__dim" style:opacity={theme.wallpaperDim}></span>
      {:else}
        <span class="wallpaper-empty">
          <span class="wallpaper-empty__icon"><Icon name="image" size={26} /></span>
          <strong>Fotoğraf seç</strong>
          <small>Bir fotoğraf sürükleyin veya seçmek için tıklayın.</small>
        </span>
      {/if}
    </button>
    <div class="wallpaper-toolbar">
      <p class="settings-description" role="status" aria-live="polite">{processing ? 'Fotoğraf işleniyor…' : 'Fotoğrafınız yalnızca bu cihazda saklanır.'}</p>
      <div class="wallpaper-actions">
        <Button variant="outlined" size="sm" onclick={() => fileInput.click()} disabled={processing}>
          <Icon name="image" size={15} />{hasWallpaper ? 'Fotoğraf değiştir' : 'Fotoğraf seç'}
        </Button>
        {#if hasWallpaper}<Button variant="ghost" size="sm" onclick={onRemove} disabled={processing}>Kaldır</Button>{/if}
      </div>
    </div>
    <input bind:this={fileInput} hidden type="file" accept="image/*" disabled={processing} onchange={(event) => {
      const input = event.currentTarget;
      const file = input.files?.[0];
      if (file) void onWallpaper(file);
      input.value = '';
    }} />
    {#if error}<p class="form-error" role="alert">{error}</p>{/if}
  </div>

  <fieldset class="wallpaper-controls" disabled={!hasWallpaper || processing}>
    <legend class="visually-hidden">Duvar kâğıdı görünümü</legend>
    <div class="settings-ranges">
      <label class="range-field"><span><b>Karartma</b><output>{Math.round(theme.wallpaperDim * 100)}%</output></span><input type="range" min="0" max="0.75" step="0.01" bind:value={theme.wallpaperDim} aria-valuetext={`${Math.round(theme.wallpaperDim * 100)} yüzde`} /></label>
      <label class="range-field"><span><b>Bulanıklık</b><output>{theme.wallpaperBlur} px</output></span><input type="range" min="0" max="20" step="1" bind:value={theme.wallpaperBlur} aria-valuetext={`${theme.wallpaperBlur} piksel`} /></label>
    </div>
    <div class="wallpaper-position">
      <span>Konum</span>
      <div class="position-picker" role="group" aria-label="Fotoğraf konumu">
        {#each positions as position, index}
          <button type="button" aria-label={position.label} title={position.label} aria-pressed={theme.wallpaperPosition === position.value} onclick={() => (theme.wallpaperPosition = position.value)} onkeydown={(event) => movePosition(event, index)}>
            <span></span>
          </button>
        {/each}
      </div>
    </div>
  </fieldset>

  <section class="settings-group" aria-labelledby="theme-title">
    <h4 id="theme-title">Tema</h4>
    <p class="settings-description">Açık, koyu veya cihazınızla birlikte değişen bir görünüm.</p>
    <SegmentedToggle value={theme.mode} options={themeOptions} label="Tema" onChange={(mode) => setMode(mode as ThemeMode)} />
  </section>

  <section class="settings-group" aria-labelledby="colors-title">
    <h4 id="colors-title">Renkler</h4>
    <div class="accent-source">
      <div><b>Vurgu rengi</b><p class="settings-description">{theme.autoAccent && hasWallpaper ? 'Fotoğraftan çıkarılan renk kullanılıyor.' : 'Vurgular ve seçili kontroller için bir renk seçin.'}</p></div>
      <SegmentedToggle
        value={theme.autoAccent && hasWallpaper ? 'photo' : 'custom'}
        options={[{ value: 'photo', label: 'Fotoğraftan', disabled: !hasWallpaper || processing }, { value: 'custom', label: 'Özel', disabled: processing }]}
        label="Vurgu rengi kaynağı"
        onChange={(value) => void onAccentSource(value === 'photo')}
      />
    </div>
    <div class="color-grid">
      <ColorField label="Vurgu rengi" bind:value={theme.primaryColor} disabled={theme.autoAccent && hasWallpaper || processing} />
      <ColorField label="Kart rengi" bind:value={theme.cardColor} />
      <ColorField label="Arka plan rengi" bind:value={theme.pageBackgroundColor} />
      <ColorField label="İkincil renk" bind:value={theme.secondaryColor} />
    </div>
    <div class="border-options">
      <SegmentedToggle value={theme.borderMode} options={[{ value: 'auto', label: 'Otomatik' }, { value: 'custom', label: 'Özel' }]} label="Kenarlık rengi kaynağı" onChange={(value) => (theme.borderMode = value as ThemePreferences['borderMode'])} />
      <ColorField label="Kenarlık rengi" bind:value={theme.borderColor} disabled={theme.borderMode === 'auto'} />
    </div>
  </section>

  <section class="settings-group" aria-labelledby="card-title">
    <h4 id="card-title">Kart</h4>
    <p class="settings-description">Sayfadaki kartların şeffaflığını ve arka plan bulanıklığını ayarlayın.</p>
    <div class="settings-ranges settings-ranges--columns">
      <label class="range-field"><span><b>Opaklık</b><output>{Math.round(theme.cardOpacity * 100)}%</output></span><input type="range" min="0.45" max="1" step="0.01" bind:value={theme.cardOpacity} aria-valuetext={`${Math.round(theme.cardOpacity * 100)} yüzde`} /></label>
      <label class="range-field"><span><b>Bulanıklık</b><output>{theme.cardBlur} px</output></span><input type="range" min="0" max="24" step="1" bind:value={theme.cardBlur} aria-valuetext={`${theme.cardBlur} piksel`} /></label>
    </div>
  </section>

  <div class="settings-group favorite-names-toggle">
    <div><b>Favori isimlerini göster</b><p class="settings-description">Favori ve klasör adlarını ikonların altında gösterin.</p></div>
    <Checkbox checked={theme.showFavoriteNames} onChange={(checked) => (theme.showFavoriteNames = checked)} label="Favori isimlerini göster" />
  </div>
</section>
