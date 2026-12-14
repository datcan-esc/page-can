<script lang="ts">
  import { onMount, tick } from 'svelte';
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
  let customAccent = theme.autoAccent ? '#5e5ce6' : theme.primaryColor;
  $: photoAccent = theme.autoAccent && hasWallpaper;

  async function chooseAccent(source: 'photo' | 'custom') {
    if (source === 'photo') {
      if (!hasWallpaper || processing || photoAccent) return;
      customAccent = theme.primaryColor;
      await onAccentSource(true);
    } else if (photoAccent) {
      await onAccentSource(false);
      // Wait for the parent's autoAccent=false to flow back into `theme`.
      await tick();
      theme = { ...theme, autoAccent: false, primaryColor: customAccent };
    }
  }
  let dragging = false;
  const themeOptions = [
    { value: 'light', label: 'Açık', icon: 'sun' },
    { value: 'dark', label: 'Koyu', icon: 'moon' },
    { value: 'system', label: 'Sistem', icon: 'monitor' },
  ];

  /** Natural size of the wallpaper, so the preview keeps its real aspect ratio. */
  let imageSize: { width: number; height: number } | null = null;
  let viewport = { width: 16, height: 9 };
  $: imageAspect = imageSize ? imageSize.width / imageSize.height : 16 / 9;
  $: frame = visibleFrame(imageAspect, viewport.width / viewport.height, theme.wallpaperPosition);

  /** Which part of the photo a full-screen `cover` background shows, in % of the image. */
  function visibleFrame(image: number, screen: number, position: string) {
    const [x = 50, y = 50] = position.split(' ').map((part) => Number.parseFloat(part));
    if (image > screen) {
      const width = (screen / image) * 100;
      return { left: ((100 - width) * x) / 100, top: 0, width, height: 100 };
    }
    const height = (image / screen) * 100;
    return { left: 0, top: ((100 - height) * y) / 100, width: 100, height };
  }

  function measureViewport() {
    viewport = { width: window.innerWidth, height: window.innerHeight };
  }
  const positions = [
    { value: '0% 0%', label: 'Sol üst' }, { value: '50% 0%', label: 'Üst' }, { value: '100% 0%', label: 'Sağ üst' },
    { value: '0% 50%', label: 'Sol' }, { value: '50% 50%', label: 'Orta' }, { value: '100% 50%', label: 'Sağ' },
    { value: '0% 100%', label: 'Sol alt' }, { value: '50% 100%', label: 'Alt' }, { value: '100% 100%', label: 'Sağ alt' },
  ];

  onMount(measureViewport);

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

<svelte:window onresize={measureViewport} />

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
        <span class="wallpaper-preview__stage" style:aspect-ratio={imageAspect} style:width={`min(100%, ${Math.round(240 * imageAspect)}px)`}>
          <img
            src={wallpaperPreviewUrl}
            alt="Seçili duvar kâğıdı"
            style:filter={`blur(${theme.wallpaperBlur / 3}px)`}
            onload={(event) => {
              const img = event.currentTarget as HTMLImageElement;
              imageSize = { width: img.naturalWidth, height: img.naturalHeight };
            }}
          />
          <span
            class="wallpaper-preview__frame"
            style:left={`${frame.left}%`}
            style:top={`${frame.top}%`}
            style:width={`${frame.width}%`}
            style:height={`${frame.height}%`}
          >
            <span class="wallpaper-preview__dim" style:opacity={theme.wallpaperDim}></span>
            <span class="wallpaper-preview__label">Ekranda görünen alan</span>
          </span>
        </span>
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

  <section class="settings-group" aria-labelledby="accent-title">
    <h4 id="accent-title">Vurgu rengi</h4>
    <p class="settings-description">Seçili kontroller, odak halkaları ve vurgular bu rengi kullanır.</p>
    <div class="accent-choices" role="radiogroup" aria-labelledby="accent-title">
      <button
        type="button"
        role="radio"
        class="accent-choice"
        class:is-selected={photoAccent}
        aria-checked={photoAccent}
        disabled={!hasWallpaper || processing}
        onclick={() => void chooseAccent('photo')}
      >
        <span class="accent-choice__radio" aria-hidden="true"></span>
        <span class="accent-choice__copy">
          <b>Fotoğraftan</b>
          <small>{hasWallpaper ? 'Duvar kâğıdına uyan renk otomatik seçilir.' : 'Önce bir duvar kâğıdı seçin.'}</small>
        </span>
        {#if hasWallpaper}
          <span class="accent-choice__swatch" style:background={photoAccent ? theme.primaryColor : 'var(--surface-active)'} aria-hidden="true"></span>
        {/if}
      </button>

      <div class="accent-choice accent-choice--custom" class:is-selected={!photoAccent}>
        <button
          type="button"
          role="radio"
          class="accent-choice__select"
          aria-checked={!photoAccent}
          disabled={processing}
          onclick={() => void chooseAccent('custom')}
        >
          <span class="accent-choice__radio" aria-hidden="true"></span>
          <span class="accent-choice__copy">
            <b>Özel renk</b>
            <small>Kendi renginizi seçin.</small>
          </span>
        </button>
        <ColorField label="Özel vurgu rengi" bind:value={theme.primaryColor} disabled={photoAccent || processing} />
      </div>
    </div>
  </section>

  <section class="settings-group" aria-labelledby="colors-title">
    <h4 id="colors-title">Yüzey renkleri</h4>
    <div class="color-grid">
      <ColorField label="Kart rengi" bind:value={theme.cardColor} />
      <ColorField label="Arka plan rengi" bind:value={theme.pageBackgroundColor} />
      <ColorField label="İkincil metin" bind:value={theme.secondaryColor} />
      <div class="border-field">
        <div class="border-field__head">
          <span class="color-control__label">Kenarlık</span>
          <SegmentedToggle value={theme.borderMode} options={[{ value: 'auto', label: 'Otomatik' }, { value: 'custom', label: 'Özel' }]} label="Kenarlık rengi kaynağı" onChange={(value) => (theme.borderMode = value as ThemePreferences['borderMode'])} />
        </div>
        <ColorField label="Kenarlık rengi" bind:value={theme.borderColor} disabled={theme.borderMode === 'auto'} />
      </div>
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
