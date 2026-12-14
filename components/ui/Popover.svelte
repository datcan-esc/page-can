<script context="module" lang="ts">
  export type PopoverPlacement =
    | 'bottom-start'
    | 'bottom-end'
    | 'right-start'
    | 'left-start'
    | 'top-start'
    | 'top-end';
</script>

<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import './popover.css';

  export let open = false;
  export let anchor: HTMLElement | null = null;
  export let placement: PopoverPlacement = 'bottom-start';
  export let offset = 6;
  export let label = '';
  export let role = 'menu';
  export let onClose: () => void = () => undefined;
  let className = '';
  export { className as class };

  const viewportGap = 8;
  let surface: HTMLElement | null = null;
  let positionStyle = 'visibility: hidden;';
  let positionFrame: number | null = null;
  let resizeObserver: ResizeObserver | null = null;

  function menuItems(): HTMLElement[] {
    if (!surface) return [];
    return [...surface.querySelectorAll<HTMLElement>(
      '[role="menuitem"]:not([disabled]), [role="menuitemradio"]:not([disabled]), [role="menuitemcheckbox"]:not([disabled])',
    )].filter((item) => item.offsetParent !== null);
  }

  function focusFirstItem() {
    menuItems().at(0)?.focus();
  }

  function restoreAnchorFocus() {
    window.requestAnimationFrame(() => {
      const target = anchor?.matches('button, [href], input, [tabindex]')
        ? anchor
        : anchor?.querySelector<HTMLElement>('button, [href], input, [tabindex]');
      target?.focus();
    });
  }

  function clamped(value: number, minimum: number, maximum: number): number {
    return Math.min(Math.max(value, minimum), Math.max(minimum, maximum));
  }

  async function updatePosition() {
    await tick();
    if (!open || !anchor || !surface) return;

    const anchorRect = anchor.getBoundingClientRect();
    // A hover-only trigger can disappear while its menu is open (the pointer moved
    // into the menu). Keep the last position instead of jumping to the corner.
    if (anchorRect.width === 0 && anchorRect.height === 0 && !positionStyle.includes('hidden')) return;
    const surfaceRect = surface.getBoundingClientRect();
    const maxLeft = window.innerWidth - surfaceRect.width - viewportGap;
    const maxTop = window.innerHeight - surfaceRect.height - viewportGap;
    let left = anchorRect.left;
    let top = anchorRect.bottom + offset;

    if (placement.endsWith('end')) left = anchorRect.right - surfaceRect.width;
    if (placement.startsWith('top')) top = anchorRect.top - surfaceRect.height - offset;

    if (placement === 'right-start') {
      left = anchorRect.right + offset;
      top = anchorRect.top;
      if (left + surfaceRect.width > window.innerWidth - viewportGap) {
        left = anchorRect.left - surfaceRect.width - offset;
      }
    } else if (placement === 'left-start') {
      left = anchorRect.left - surfaceRect.width - offset;
      top = anchorRect.top;
      if (left < viewportGap) left = anchorRect.right + offset;
    } else if (placement.startsWith('bottom') && top + surfaceRect.height > window.innerHeight - viewportGap) {
      top = anchorRect.top - surfaceRect.height - offset;
    } else if (placement.startsWith('top') && top < viewportGap) {
      top = anchorRect.bottom + offset;
    }

    left = clamped(left, viewportGap, maxLeft);
    top = clamped(top, viewportGap, maxTop);
    positionStyle = `left: ${Math.round(left)}px; top: ${Math.round(top)}px;`;
  }

  function schedulePosition() {
    if (!open || positionFrame !== null) return;
    positionFrame = window.requestAnimationFrame(() => {
      positionFrame = null;
      void updatePosition();
    });
  }

  function handlePointerDown(event: PointerEvent) {
    if (!open || !(event.target instanceof Node)) return;
    if (surface?.contains(event.target) || anchor?.contains(event.target)) return;
    onClose();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
      restoreAnchorFocus();
      return;
    }

    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const items = menuItems();
    if (!items.length) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLElement);
    let nextIndex = currentIndex;
    if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = items.length - 1;
    else if (event.key === 'ArrowDown') nextIndex = (currentIndex + 1) % items.length;
    else nextIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
    event.preventDefault();
    items[nextIndex]?.focus();
  }

  onMount(() => {
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('scroll', schedulePosition, true);
    window.addEventListener('resize', schedulePosition);
    resizeObserver = new ResizeObserver(schedulePosition);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('scroll', schedulePosition, true);
      window.removeEventListener('resize', schedulePosition);
      resizeObserver?.disconnect();
    };
  });

  onDestroy(() => {
    if (positionFrame !== null) window.cancelAnimationFrame(positionFrame);
  });

  $: if (open && anchor) {
    positionStyle = 'visibility: hidden;';
    resizeObserver?.disconnect();
    resizeObserver?.observe(anchor);
    void updatePosition().then(() => {
      if (surface) resizeObserver?.observe(surface);
      focusFirstItem();
    });
  } else {
    resizeObserver?.disconnect();
  }
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <div
    bind:this={surface}
    class={`popover popover--${placement} ${className}`.trim()}
    {role}
    aria-label={label || undefined}
    style={positionStyle}
  >
    <slot />
  </div>
{/if}
