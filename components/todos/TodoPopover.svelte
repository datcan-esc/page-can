<script lang="ts">
  import Popover from '../ui/Popover.svelte';
  import './todo-popover.css';

  export let anchor: HTMLElement | null = null;
  export let label: string;
  export let role = 'menu';
  export let onClose: () => void;
  let className = '';
  export { className as class };

  // Escape and Tab stay in this floating surface, before the Dialog/window handlers.
  // Portaling also avoids card blur and scrolling containers clipping fixed menus.
  function portal(node: HTMLElement) {
    document.body.append(node);
    function keydown(event: KeyboardEvent) {
      if (event.isComposing) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
        anchor?.focus();
      } else if (event.key === 'Tab') {
        const items = [...node.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea, [tabindex="0"]')]
          .filter((item) => item.offsetParent !== null);
        const index = items.indexOf(document.activeElement as HTMLElement);
        event.preventDefault();
        event.stopPropagation();
        items[(index + (event.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
      }
    }
    node.addEventListener('keydown', keydown);
    return { destroy() { node.removeEventListener('keydown', keydown); node.remove(); } };
  }
</script>

<div use:portal>
  <Popover open {anchor} {label} {role} {onClose} placement="bottom-end" class={`todo-popover ${className}`}>
    <slot />
  </Popover>
</div>
