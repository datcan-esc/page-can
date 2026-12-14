<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { todoKeyAction } from '../../lib/todo-keys';
  import type { TodoTag } from '../../lib/types';
  import Input from '../ui/Input.svelte';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import TodoComposer from './TodoComposer.svelte';
  import './todo-entry.css';

  export let tags: TodoTag[];
  export let onAdd: (title: string, tagNames: string[]) => void;
  export let onNavigateTodos: () => void;
  export let scopeSelector: string;
  export let query = '';
  export let searching = false;
  export let resultCount = 0;
  export let focusRequest = 0;
  export let shortcut = '';
  export let showShortcutHints = false;

  let element: HTMLDivElement;
  let composer: TodoComposer;
  let searchInput: Input;
  let handledFocusRequest = focusRequest;

  $: if (focusRequest !== handledFocusRequest) {
    handledFocusRequest = focusRequest;
    void focus();
  }

  export async function focus() {
    query = '';
    searching = false;
    await tick();
    composer?.focus();
  }

  export async function search() {
    searching = true;
    await tick();
    searchInput?.focus();
  }

  export function toggleSearch() {
    if (searching) void focus();
    else void search();
  }

  onMount(() => {
    const scope = element.closest(scopeSelector);
    function handleScopeKey(event: Event) {
      const key = event as KeyboardEvent;
      if (todoKeyAction(key, 'scope', true) !== 'search') return;
      key.preventDefault();
      key.stopPropagation();
      void search();
    }
    scope?.addEventListener('keydown', handleScopeKey);
    return () => scope?.removeEventListener('keydown', handleScopeKey);
  });
</script>

<div bind:this={element} class="todo-entry">
  <div hidden={searching}>
    <TodoComposer bind:this={composer} {tags} {onAdd} {onNavigateTodos} {shortcut} {showShortcutHints} />
  </div>
  {#if searching}
    <Input
      bind:this={searchInput}
      bind:value={query}
      icon="search"
      type="search"
      placeholder="Görev veya #etiket ara"
      aria-label="Görevlerde ara"
      onkeydown={(event: KeyboardEvent) => {
        if (event.isComposing) return;
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          void focus();
        } else if (event.key === 'ArrowDown' || event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          onNavigateTodos();
        }
      }}
    >
      <svelte:fragment slot="trailing">
        <IconButton variant="ghost" label="Aramayı kapat" onclick={() => void focus()}><Icon name="close" size={15} /></IconButton>
      </svelte:fragment>
    </Input>
    <p class="todo-search-status" role="status">{resultCount} sonuç</p>
  {/if}
</div>
