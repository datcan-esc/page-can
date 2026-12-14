<script lang="ts">
  import { onMount, tick } from 'svelte';
  import type { ThemeMode, ThemePreferences } from '../../lib/types';
  import Button from '../ui/Button.svelte';
  import ColorField from '../ui/ColorField.svelte';
  import Icon from '../ui/Icon.svelte';
  import SegmentedToggle from '../ui/SegmentedToggle.svelte';
  import Switch from '../ui/Switch.svelte';
  import SettingsGroup from './SettingsGroup.svelte';
  import SettingsRow from './SettingsRow.svelte';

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

<section class="settings-section pref-page" aria-labelledby="appearance-settings-title">
  <header class="pref-header">
    <div>
      <h3 id="appearance-settings-title">Görünüm</h3>
      <p>Duvar kâğıdı, tema ve renkler.</p>
    </div>
    <Button variant="outlined" size="sm" class="pref-reset" onclick={onReset} disabled={processing}>
      <Icon name="reset" size={14} /> Varsayılana dön
    </Button>
  </header>

  <SettingsGroup title="Duvar kâğıdı" footnote="Fotoğrafın yalnızca bu cihazda saklanır; çerçeve, ekranda görünecek bölümü gösterir.">
    <div class="wallpaper-summary" aria-busy={processing}>
      <button
        class="wallpaper-thumb"
        class:wallpaper-thumb--dragging={dragging}
        type="button"
        aria-label={hasWallpaper ? 'Duvar kâğıdını değiştir; fotoğraf da sürükleyebilirsiniz' : 'Fotoğraf seç; fotoğraf da sürükleyebilirsiniz'}
        disabled={processing}
        onclick={() => fileInput.click()}
        ondragover={(event) => { event.preventDefault(); if (!processing) dragging = true; }}
        ondragleave={() => (dragging = false)}
        ondrop={dropWallpaper}
      >
        {#if hasWallpaper && wallpaperPreviewUrl}
          <span class="wallpaper-preview__stage" style:aspect-ratio={imageAspect} style:width={`${Math.round(Math.min(166, 100 * imageAspect))}px`}>
            <img
              src={wallpaperPreviewUrl}
              alt="Seçili duvar kâğıdı"
              style:filter={`blur(${theme.wallpaperBlur / 4}px)`}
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
            </span>
          </span>
        {:else}
          <span class="wallpaper-thumb__empty"><Icon name="image" size={22} /></span>
        {/if}
      </button>

      <div class="wallpaper-summary__text">
        <b>{hasWallpaper ? 'Fotoğraf' : 'Duvar kâğıdı yok'}</b>
        <span role="status" aria-live="polite">
          {processing ? 'Fotoğraf işleniyor…' : hasWallpaper ? 'Değiştirmek için tıkla veya yeni bir fotoğraf sürükle.' : 'Bir fotoğraf seç ya da buraya sürükle.'}
        </span>
        <div class="wallpaper-summary__actions">
          <Button variant="outlined" size="sm" onclick={() => fileInput.click()} disabled={processing}>
            {hasWallpaper ? 'Değiştir…' : 'Fotoğraf seç…'}
          </Button>
          {#if hasWallpaper}
            <Button variant="ghost" size="sm" onclick={onRemove} disabled={processing}>Kaldır</Button>
          {/if}
        </div>
      </div>
      <input bind:this={fileInput} hidden type="file" accept="image/*" disabled={processing} onchange={(event) => {
        const input = event.currentTarget;
        const file = input.files?.[0];
        if (file) void onWallpaper(file);
        input.value = '';
      }} />
    </div>

    <SettingsRow label="Karartma" description="Metinlerin fotoğraf üzerinde okunabilmesi için." disabled={!hasWallpaper || processing}>
      <span class="pref-slider">
        <input type="range" min="0" max="0.75" step="0.01" bind:value={theme.wallpaperDim} disabled={!hasWallpaper || processing} aria-label="Karartma" aria-valuetext={`${Math.round(theme.wallpaperDim * 100)} yüzde`} />
        <output>{Math.round(theme.wallpaperDim * 100)}%</output>
      </span>
    </SettingsRow>
    <SettingsRow label="Bulanıklık" disabled={!hasWallpaper || processing}>
      <span class="pref-slider">
        <input type="range" min="0" max="20" step="1" bind:value={theme.wallpaperBlur} disabled={!hasWallpaper || processing} aria-label="Duvar kâğıdı bulanıklığı" aria-valuetext={`${theme.wallpaperBlur} piksel`} />
        <output>{theme.wallpaperBlur} px</output>
      </span>
    </SettingsRow>
    <SettingsRow label="Konum" description="Ekran fotoğraftan dar olduğunda öne çıkacak bölge." disabled={!hasWallpaper || processing}>
      <div class="position-picker" role="group" aria-label="Fotoğraf konumu">
        {#each positions as position, index}
          <button type="button" aria-label={position.label} title={position.label} disabled={!hasWallpaper || processing} aria-pressed={theme.wallpaperPosition === position.value} onclick={() => (theme.wallpaperPosition = position.value)} onkeydown={(event) => movePosition(event, index)}>
            <span></span>
          </button>
        {/each}
      </div>
    </SettingsRow>
  </SettingsGroup>
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}

  <SettingsGroup title="Tema">
    <SettingsRow label="Görünüm" description="Sistem, cihazının açık/koyu ayarını izler.">
      <SegmentedToggle value={theme.mode} options={themeOptions} label="Tema" onChange={(mode) => setMode(mode as ThemeMode)} />
    </SettingsRow>
  </SettingsGroup>

  <SettingsGroup
    title="Vurgu rengi"
    footnote={hasWallpaper ? 'Seçili kontroller, odak halkaları ve vurgular bu rengi kullanır.' : '“Fotoğraftan” için önce bir duvar kâğıdı seç.'}
  >
    <SettingsRow label="Kaynak" description={photoAccent ? 'Duvar kâğıdına uyan renk otomatik seçilir.' : 'Kendi rengini seç.'}>
      <SegmentedToggle
        value={photoAccent ? 'photo' : 'custom'}
        options={[
          { value: 'photo', label: 'Fotoğraftan', icon: 'image', disabled: !hasWallpaper || processing },
          { value: 'custom', label: 'Özel', icon: 'sliders', disabled: processing },
        ]}
        label="Vurgu rengi kaynağı"
        onChange={(value) => void chooseAccent(value as 'photo' | 'custom')}
      />
    </SettingsRow>
    <SettingsRow label="Renk" description={photoAccent ? 'Fotoğraftan alındı.' : ''} disabled={photoAccent}>
      <ColorField compact label="Vurgu rengi" bind:value={theme.primaryColor} disabled={photoAccent || processing} />
    </SettingsRow>
  </SettingsGroup>

  <SettingsGroup title="Yüzey renkleri">
    <SettingsRow label="Kart">
      <ColorField compact label="Kart rengi" bind:value={theme.cardColor} />
    </SettingsRow>
    <SettingsRow label="Arka plan" description="Duvar kâğıdı yokken görünür.">
      <ColorField compact label="Arka plan rengi" bind:value={theme.pageBackgroundColor} />
    </SettingsRow>
    <SettingsRow label="İkincil metin">
      <ColorField compact label="İkincil metin rengi" bind:value={theme.secondaryColor} />
    </SettingsRow>
    <SettingsRow label="Kenarlık">
      <span class="pref-inline">
        <SegmentedToggle value={theme.borderMode} options={[{ value: 'auto', label: 'Otomatik' }, { value: 'custom', label: 'Özel' }]} label="Kenarlık rengi kaynağı" onChange={(value) => (theme.borderMode = value as ThemePreferences['borderMode'])} />
        {#if theme.borderMode === 'custom'}
          <ColorField compact label="Kenarlık rengi" bind:value={theme.borderColor} />
        {/if}
      </span>
    </SettingsRow>
  </SettingsGroup>

  <SettingsGroup title="Kartlar">
    <SettingsRow label="Opaklık">
      <span class="pref-slider">
        <input type="range" min="0.45" max="1" step="0.01" bind:value={theme.cardOpacity} aria-label="Kart opaklığı" aria-valuetext={`${Math.round(theme.cardOpacity * 100)} yüzde`} />
        <output>{Math.round(theme.cardOpacity * 100)}%</output>
      </span>
    </SettingsRow>
    <SettingsRow label="Bulanıklık" description="Kartların arkasındaki görüntüyü yumuşatır.">
      <span class="pref-slider">
        <input type="range" min="0" max="24" step="1" bind:value={theme.cardBlur} aria-label="Kart bulanıklığı" aria-valuetext={`${theme.cardBlur} piksel`} />
        <output>{theme.cardBlur} px</output>
      </span>
    </SettingsRow>
    <SettingsRow label="Favori isimleri" description="Favori ve klasör adlarını ikonların altında göster.">
      <Switch label="Favori isimlerini göster" checked={theme.showFavoriteNames} onChange={(checked) => (theme.showFavoriteNames = checked)} />
    </SettingsRow>
  </SettingsGroup>
</section>
