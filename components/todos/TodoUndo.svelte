<script lang="ts">
  import { onMount } from 'svelte';
  import { todoKeyAction } from '../../lib/todo-keys';
  import type { Todo } from '../../lib/types';
  import Button from '../ui/Button.svelte';
  import './todo-keyboard.css';

  export let onRestore: (todo: Todo) => void;
  export let scopeSelector: string;

  let element: HTMLDivElement;
  let deleted: Todo | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  export function remember(todo: Todo) {
    clearTimeout(timer);
    deleted = todo;
    timer = setTimeout(() => { deleted = undefined; }, 6000);
  }

  function undo() {
    if (!deleted) return;
    const todo = deleted;
    deleted = undefined;
    clearTimeout(timer);
    onRestore(todo);
  }

  function handleKeydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    const isTextEntry = Boolean(target.closest('input, textarea, select, [role="textbox"]')
      || target.isContentEditable);
    if (!deleted || todoKeyAction(event, 'scope', isTextEntry) !== 'undo') return;
    event.preventDefault();
    event.stopPropagation();
    undo();
  }

  onMount(() => {
    const scope = element.closest<HTMLElement>(scopeSelector);
    scope?.addEventListener('keydown', handleKeydown);
    return () => {
      scope?.removeEventListener('keydown', handleKeydown);
      clearTimeout(timer);
    };
  });
</script>

<div bind:this={element} class="todo-undo" role="status" aria-live="polite">
  {#if deleted}
    <span>Görev silindi ·</span>
    <Button variant="plain" onclick={undo}>Geri al</Button>
  {/if}
</div>
