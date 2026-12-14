<script lang="ts">
  import { onMount } from 'svelte';
  import { loadCompletedTodos } from '../../lib/storage';
  import { matchesTodoSearch } from '../../lib/todo-search';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import TodoTagControl from './TodoTagControl.svelte';
  import { resolveTodoTags } from '../../lib/todos';
  import type { Todo, TodoTag } from '../../lib/types';
  import { TODO_CARD_LIMIT } from '../../lib/display-limits';
  import { createId } from '../../lib/utils';
  import Button from '../ui/Button.svelte';
  import Card from '../ui/Card.svelte';
  import TodoEntry from './TodoEntry.svelte';
  import TodoFilters from './TodoFilters.svelte';
  import TodoRows from './TodoRows.svelte';
  import TodoUndo from './TodoUndo.svelte';
  import TodoKeyboardLegend from './TodoKeyboardLegend.svelte';
  import './todo-card.css';
  import './todo-filter-transition.css';

  export let todos: Todo[];
  export let tags: TodoTag[];
  export let selectedTagId = '';
  export let shortcut = '';
  export let showShortcutHints = false;
  export let focusRequest = 0;
  export let rowFocusRequest = 0;
  export let filterDirection = 1;
  export let onChange: (todos: Todo[], tags?: TodoTag[]) => void;
  export let onFilterChange: (tagId: string, direction: number) => void;
  export let onShowAll: (tagId: string) => void;

  let motionDuration = 170;
  let todoRows: TodoRows | undefined;
  let composer: TodoEntry | undefined;
  let query = '';
  let searching = false;
  let undo: TodoUndo | undefined;

  onMount(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) motionDuration = 0;
  });

  $: allActiveTodos = todos
    .filter((todo) => !todo.completed)
    .sort((left, right) => right.createdAt - left.createdAt);
  $: activeTodos = allActiveTodos
    .filter((todo) => !selectedTagId || todo.tagIds.includes(selectedTagId))
    .filter((todo) => matchesTodoSearch(todo, tags, query));
  $: visible = searching ? activeTodos : activeTodos.slice(0, TODO_CARD_LIMIT);
  $: selectedTag = tags.find((tag) => tag.id === selectedTagId);

  function addTodo(title: string, tagNames: string[]) {
    const resolved = resolveTodoTags(
      selectedTag && !tagNames.some((name) =>
        name.toLocaleLowerCase('tr-TR') === selectedTag.name.toLocaleLowerCase('tr-TR'))
        ? [selectedTag.name, ...tagNames]
        : tagNames,
      tags,
    );
    onChange([
      ...todos,
      {
        id: createId('todo'),
        title,
        tagIds: resolved.tagIds,
        completed: false,
        createdAt: Date.now(),
      },
    ], resolved.tags);
  }

  function selectFilter(tagId: string, direction: number) {
    onFilterChange(tagId, direction);
  }

  function focusTodoRows(direction: number) {
    void todoRows?.focusEdge(direction);
  }

  function showDetails() {
    onShowAll(selectedTagId);
  }

  function restoreTodo(todo: Todo) {
    onChange([...todos.filter((item) => item.id !== todo.id), todo]);
    void todoRows?.focusId(todo.id, true);
  }

  function updateVisible(updated: Todo[], nextTags = tags) {
    const visibleIds = new Set(visible.map((todo) => todo.id));
    onChange([
      ...todos.filter((todo) => !visibleIds.has(todo.id)),
      ...updated,
    ], nextTags);
  }
</script>

<Card title="Yapılacaklar" headingId="todo-heading" class="todo-card" bodyClass="todo-card__body">
  <svelte:fragment slot="action">
    <IconButton variant="ghost" label={searching ? 'Aramayı kapat' : 'Görevlerde ara'} aria-pressed={searching} onclick={() => composer?.toggleSearch()}><Icon name="search" size={15} /></IconButton>
    <Button variant="ghost" size="sm" onclick={showDetails}>Detaylar</Button>
  </svelte:fragment>

  <TodoEntry
    bind:this={composer}
    onNavigateTodos={() => focusTodoRows(1)}
    onAdd={addTodo}
    {tags}
    bind:query
    bind:searching
    resultCount={activeTodos.length}
    scopeSelector=".todo-card"
    {shortcut}
    {showShortcutHints}
    {focusRequest}
  />
  <TodoFilters
    {tags}
    todos={allActiveTodos}
    {selectedTagId}
    onSelect={selectFilter}
    onNavigateTodos={focusTodoRows}
    showShortcutHint={showShortcutHints}
  >
    <svelte:fragment slot="management">
      <TodoTagControl {tags} {todos} loadCompleted={loadCompletedTodos} onChange={(next, nextTags) => {
        if (selectedTagId && !nextTags.some((tag) => tag.id === selectedTagId)) onFilterChange('', -1);
        onChange(next, nextTags);
      }} />
    </svelte:fragment>
  </TodoFilters>
  {#key selectedTagId}
    <div
      class:todo-filter-page--backward={filterDirection < 0}
      class="todo-filter-page"
      style={`--todo-filter-duration: ${motionDuration}ms`}
    >
      <TodoRows
        bind:this={todoRows}
        todos={visible}
        {tags}
        focusRequest={rowFocusRequest}
        completionFeedbackDuration={240}
        onChange={updateVisible}
        onDelete={(todo) => undo?.remember(todo)}
        onFocusComposer={() => void composer?.focus()}
        onSearch={() => void composer?.search()}
        {query}
        emptyText={searching ? 'Aramana uygun görev yok.' : selectedTagId ? 'Bu etikette açık görev yok.' : 'Bugün için açık görev yok.'}
        limitNote={!searching && activeTodos.length > TODO_CARD_LIMIT
          ? `${TODO_CARD_LIMIT} açık görev gösteriliyor. Daha fazlası için`
          : ''}
        onLimitClick={showDetails}
      />
    </div>
  {/key}
  <TodoKeyboardLegend visible={showShortcutHints} />
  <TodoUndo bind:this={undo} scopeSelector=".todo-card" onRestore={restoreTodo} />
</Card>
