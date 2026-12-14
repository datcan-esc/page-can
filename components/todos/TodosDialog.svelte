<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { resolveTodoTags } from '../../lib/todos';
  import { createId } from '../../lib/utils';
  import type { Todo, TodoTag } from '../../lib/types';
  import IconButton from '../ui/IconButton.svelte';
  import { matchesTodoSearch } from '../../lib/todo-search';
  import Dialog from '../ui/Dialog.svelte';
  import EmptyState from '../ui/EmptyState.svelte';
  import Icon from '../ui/Icon.svelte';
  import TodoFilters from './TodoFilters.svelte';
  import TodoEntry from './TodoEntry.svelte';
  import TodoUndo from './TodoUndo.svelte';
  import TodoKeyboardLegend from './TodoKeyboardLegend.svelte';
  import TodoRows from './TodoRows.svelte';
  import TodoTagControl from './TodoTagControl.svelte';
  import './todo-filter-transition.css';
  import './todos-dialog.css';

  export let todos: Todo[];
  export let tags: TodoTag[];
  export let selectedTagId = '';
  export let loading = false;
  export let tagManagementReady = false;
  export let showShortcutHints = false;
  export let rowFocusRequest = 0;
  export let filterDirection = 1;
  export let onClose: () => void;
  export let onChange: (todos: Todo[], tags?: TodoTag[]) => void;
  export let onFilterChange: (tagId: string, direction: number) => void;

  let composer: TodoEntry | undefined;
  let undo: TodoUndo | undefined;
  let query = '';
  let searching = false;
  let activeTodoRows: TodoRows | undefined;
  let completedTodoRows: TodoRows | undefined;
  let motionDuration = 170;

  onMount(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) motionDuration = 0;
  });

  $: tagsById = new Map(tags.map((tag) => [tag.id, tag]));
  $: selectedTag = tagsById.get(selectedTagId);
  $: active = todos
    .filter((todo) => !todo.completed)
    .filter((todo) => matchesTag(todo, selectedTagId))
    .filter((todo) => matchesTodoSearch(todo, tags, query))
    .sort((left, right) => right.createdAt - left.createdAt);
  $: completed = todos
    .filter((todo) => todo.completed)
    .filter((todo) => matchesTag(todo, selectedTagId))
    .filter((todo) => matchesTodoSearch(todo, tags, query))
    .sort((left, right) => (right.completedAt ?? 0) - (left.completedAt ?? 0));
  $: filterLabel = selectedTag ? `#${selectedTag.name}` : 'Tümü';
  $: dialogSubtitle = loading
    ? `${filterLabel} · yükleniyor`
    : `${filterLabel} · ${active.length + completed.length} görev`;

  function matchesTag(todo: Todo, tagId: string) {
    return !tagId || todo.tagIds.includes(tagId);
  }

  function addTodo(title: string, tagNames: string[]) {
    const resolved = resolveTodoTags(
      selectedTag ? [selectedTag.name, ...tagNames] : tagNames,
      tags,
    );
    onChange([...todos, {
      id: createId('todo'), title, tagIds: resolved.tagIds,
      completed: false, createdAt: Date.now(),
    }], resolved.tags);
  }

  async function restoreTodo(todo: Todo) {
    onChange([...todos.filter((item) => item.id !== todo.id), todo]);
    await tick();
    const rows = todo.completed ? completedTodoRows : activeTodoRows;
    await rows?.focusId(todo.id, true);
  }

  function updateSubset(original: Todo[], updated: Todo[], nextTags = tags) {
    const originalIds = new Set(original.map((todo) => todo.id));
    onChange([
      ...todos.filter((todo) => !originalIds.has(todo.id)),
      ...updated,
    ], nextTags);
  }

  function selectFilter(tagId: string, direction: number) {
    onFilterChange(tagId, direction);
  }

  function focusTodoRows(direction: number) {
    const target = direction < 0
      ? (completed.length ? completedTodoRows : activeTodoRows)
      : (active.length ? activeTodoRows : completedTodoRows);
    void target?.focusEdge(direction);
  }

  function updateWorkspace(nextTodos: Todo[], nextTags: TodoTag[]) {
    if (selectedTagId && !nextTags.some((tag) => tag.id === selectedTagId)) {
      onFilterChange('', -1);
    }
    onChange(nextTodos, nextTags);
  }
</script>

<Dialog
  title="Yapılacaklar"
  subtitle={dialogSubtitle}
  {onClose}
  wide
>
  <svelte:fragment slot="header-actions">
    <IconButton variant="ghost" label={searching ? 'Aramayı kapat' : 'Görevlerde ara'} aria-pressed={searching} onclick={() => composer?.toggleSearch()}>
      <Icon name="search" size={15} />
    </IconButton>
  </svelte:fragment>

  <div class="todos-dialog-layout">
      <TodoEntry
        bind:this={composer}
        {tags}
        onAdd={addTodo}
        onNavigateTodos={() => focusTodoRows(1)}
        bind:query
        bind:searching
        resultCount={active.length + completed.length}
        scopeSelector=".dialog-panel"
      />
      <TodoFilters
        {tags}
        todos={todos.filter((todo) => !todo.completed)}
        {selectedTagId}
        onSelect={selectFilter}
        onNavigateTodos={focusTodoRows}
        showShortcutHint={showShortcutHints}
      >
        <svelte:fragment slot="management">
          <TodoTagControl {tags} {todos} disabled={loading || !tagManagementReady} onChange={updateWorkspace} />
        </svelte:fragment>
      </TodoFilters>

      {#key selectedTagId}
        <div
          class:todo-filter-page--backward={filterDirection < 0}
          class="todo-filter-page todo-filter-page--dialog"
          style={`--todo-filter-duration: ${motionDuration}ms`}
        >
          <div class="todo-sections">
            <section class="todo-section" aria-labelledby="active-todos-heading">
              <header>
                <strong id="active-todos-heading">Yapılacaklar</strong>
                <span class="todo-section__divider" aria-hidden="true"></span>
                <span class="todo-section__count">{active.length}</span>
              </header>
              <TodoRows
                bind:this={activeTodoRows}
                todos={active}
                onDelete={(todo) => undo?.remember(todo)}
                onFocusComposer={() => void composer?.focus()}
                onSearch={() => void composer?.search()}
                {query}
                completionFeedbackDuration={240}
                {tags}
                focusRequest={active.length ? rowFocusRequest : 0}
                onChange={(updated, nextTags) => updateSubset(active, updated, nextTags)}
                emptyText={searching
                  ? 'Aramana uygun açık görev yok.'
                  : selectedTagId ? 'Bu etikette açık görev yok.' : 'Açık görev yok.'}
              />
            </section>

            <section class="todo-section" aria-labelledby="completed-todos-heading">
              <header>
                <strong id="completed-todos-heading">Tamamlananlar</strong>
                <span class="todo-section__divider" aria-hidden="true"></span>
                <span class="todo-section__count">{completed.length}</span>
              </header>
              {#if loading}
                <EmptyState text="Tamamlanan görevler yükleniyor…" status />
              {:else}
                <TodoRows
                  bind:this={completedTodoRows}
                  todos={completed}
                  onDelete={(todo) => undo?.remember(todo)}
                  onFocusComposer={() => void composer?.focus()}
                onSearch={() => void composer?.search()}
                {query}
                  {tags}
                  focusRequest={!active.length && completed.length ? rowFocusRequest : 0}
                  onChange={(updated, nextTags) => updateSubset(completed, updated, nextTags)}
                  emptyText={searching
                    ? 'Aramana uygun tamamlanan görev yok.'
                    : selectedTagId ? 'Bu etikette tamamlanan görev yok.' : 'Henüz tamamlanan görev yok.'}
                />
              {/if}
            </section>
          </div>
        </div>
      {/key}
      <TodoKeyboardLegend visible={showShortcutHints} />
    <TodoUndo bind:this={undo} scopeSelector=".dialog-panel" onRestore={restoreTodo} />
  </div>
</Dialog>
