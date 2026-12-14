<script lang="ts">
  import type { Todo, TodoTag } from '../../lib/types';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import TodoPopover from './TodoPopover.svelte';
  import TodoTagManager from './TodoTagManager.svelte';

  export let tags: TodoTag[];
  export let todos: Todo[];
  export let disabled = false;
  export let onChange: (todos: Todo[], tags: TodoTag[]) => void;
  export let loadCompleted: (() => Promise<Todo[]>) | undefined = undefined;
  let open = false;
  let anchor: HTMLElement | null = null;
</script>

<IconButton variant="ghost" label="Etiketler" {disabled} aria-haspopup="dialog" aria-expanded={open}
  onclick={(event: MouseEvent) => { anchor = event.currentTarget as HTMLElement; open = !open; }}>
  <Icon name="tag" size={15} />
</IconButton>
{#if open}
  <TodoPopover {anchor} label="Etiketler" role="dialog" onClose={() => (open = false)}>
    <TodoTagManager {todos} {tags} {onChange} {loadCompleted} />
  </TodoPopover>
{/if}
