<script lang="ts" module>
  import { iconOverrideFor } from '../../lib/favorite-presets';

  /**
   * Chrome's `_favicon` service never errors: for a site that isn't in the
   * browser's favicon cache (never visited) it returns a generic grey globe.
   * We detect that by comparing against the image it returns for a URL that
   * can't exist, then fall back to the site's own /favicon.ico.
   */
  const defaultSignatures = new Map<number, Promise<string>>();

  function signature(img: HTMLImageElement): string {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext('2d')?.drawImage(img, 0, 0);
      return canvas.toDataURL();
    } catch {
      return '';
    }
  }

  function loadSignature(src: string): Promise<string> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(signature(img));
      img.onerror = () => resolve('');
      img.src = src;
    });
  }

  function defaultSignature(size: number, build: (url: string, size: number) => string): Promise<string> {
    let pending = defaultSignatures.get(size);
    if (!pending) {
      pending = loadSignature(build('https://page-can-favicon-probe.invalid/', size));
      defaultSignatures.set(size, pending);
    }
    return pending;
  }

  export function siteFaviconUrl(url: string): string {
    const override = iconOverrideFor(url);
    if (override) return override;
    try {
      const { origin, protocol } = new URL(url);
      return protocol === 'http:' || protocol === 'https:' ? `${origin}/favicon.ico` : '';
    } catch {
      return '';
    }
  }
</script>

<script lang="ts">
  import { faviconUrl } from '../../lib/utils';
  import Icon from './Icon.svelte';

  export let url: string;
  export let requestSize = 64;
  export let iconSize = 17;

  type Stage = 'cache' | 'site' | 'none';
  let stage: Stage = 'cache';
  let previousUrl = url;

  $: if (url !== previousUrl) {
    previousUrl = url;
    stage = 'cache';
  }
  $: src = stage === 'cache' ? faviconUrl(url, requestSize) : stage === 'site' ? siteFaviconUrl(url) : '';

  function fallBack() {
    stage = stage === 'cache' && siteFaviconUrl(url) ? 'site' : 'none';
  }

  async function checkCached(event: Event) {
    if (stage !== 'cache') return;
    const img = event.currentTarget as HTMLImageElement;
    const requestedUrl = url;
    const [mine, generic] = [signature(img), await defaultSignature(requestSize, faviconUrl)];
    if (requestedUrl === url && stage === 'cache' && mine && mine === generic) fallBack();
  }
</script>

{#if stage === 'none' || !src}
  <Icon name="globe" size={iconSize} />
{:else}
  <img
    {src}
    alt=""
    referrerpolicy="no-referrer"
    onload={checkCached}
    onerror={fallBack}
  />
{/if}
