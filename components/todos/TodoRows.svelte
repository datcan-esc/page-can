<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import { slide } from 'svelte/transition';
  import { todoKeyAction } from '../../lib/todo-keys';
  import { parseTodoDraft, resolveTodoTags, todoDraftText } from '../../lib/todos';
  import { todoSearchTerms } from '../../lib/todo-search';
  import TodoHighlight from './TodoHighlight.svelte';
  import TodoPopover from './TodoPopover.svelte';
  import type { Todo, TodoTag } from '../../lib/types';
  import Badge from '../ui/Badge.svelte';
  import Button from '../ui/Button.svelte';
  import Checkbox from '../ui/Checkbox.svelte';
  import EmptyState from '../ui/EmptyState.svelte';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import List from '../ui/List.svelte';
  import ListItem from '../ui/ListItem.svelte';
  import ListLimitNote from '../ui/ListLimitNote.svelte';
  import TodoTextField from './TodoTextField.svelte';
  import './todo-rows.css';

  export let todos: Todo[];
  export let tags: TodoTag[] = [];
  export let onChange: (todos: Todo[], tags?: TodoTag[]) => void;
  export let emptyText = 'Bu listede görev yok.';
  export let limitNote = '';
  export let onLimitClick: (() => void) | undefined = undefined;
  export let focusRequest = 0;
  export let completionFeedbackDuration = 0;
  export let onDelete: (todo: Todo) => void;
  export let onFocusComposer: () => void;
  export let onSearch: () => void = () => undefined;
  export let query = '';

  let menuId = '';
  let menuAnchor: HTMLElement | null = null;
  /** Row whose full (multi-line) text and all tags are shown. */
  let expandedId = '';
  let menuElement: HTMLDivElement;
  $: menuTodo = todos.find((todo) => todo.id === menuId);
  $: searchTerms = todoSearchTerms(query);

  let editingId = '';
  let editingTitle = '';
  let editingInput: TodoTextField | undefined;
  let listElement: HTMLDivElement | undefined;
  let activeRowId = '';
  let pendingFocus: { id: string; afterRemoval?: string } | undefined;
  let pendingDeletion: Todo | undefined;
  let handledFocusRequest = 0;
  let motionDuration = 170;
  let completingIds = new Set<string>();
  const completionResetTimers = new Map<string, ReturnType<typeof setTimeout>>();

  $: tagsById = new Map(tags.map((tag) => [tag.id, tag]));
  $: if (!todos.some((todo) => todo.id === activeRowId)) {
    activeRowId = todos[0]?.id ?? '';
  }
  $: if (focusRequest && focusRequest !== handledFocusRequest) {
    handledFocusRequest = focusRequest;
    void focusEdge(1);
  }

  // App persists changes before supplying new props; tick alone does not wait for storage.
  $: if (pendingDeletion && !todos.some((todo) => todo.id === pendingDeletion?.id)) {
    onDelete(pendingDeletion);
    pendingDeletion = undefined;
  }
  $: if (pendingFocus && !todos.some((todo) => todo.id === pendingFocus?.afterRemoval)) {
    if (pendingFocus.afterRemoval || !pendingFocus.id || todos.some((todo) => todo.id === pendingFocus?.id)) {
      const request = pendingFocus;
      pendingFocus = undefined;
      void focusId(request.id);
    }
  }

  onMount(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) motionDuration = 0;
  });

  onDestroy(() => {
    completionResetTimers.forEach((timer) => clearTimeout(timer));
  });

  function markCompleting(id: string) {
    completingIds = new Set(completingIds).add(id);
    const timer = setTimeout(() => {
      const next = new Set(completingIds);
      next.delete(id);
      completingIds = next;
      completionResetTimers.delete(id);
    }, completionFeedbackDuration + motionDuration + 1500);
    completionResetTimers.set(id, timer);
  }

  function toggle(todo: Todo) {
    if (completingIds.has(todo.id)) return;
    if (!todo.completed && completionFeedbackDuration > 0) markCompleting(todo.id);
    const pending = editingId === todo.id ? parseTodoDraft(editingTitle) : null;
    const resolved = pending?.title ? resolveTodoTags(pending.tagNames, tags) : null;
    onChange(todos.map((item) => {
      if (item.id !== todo.id) return item;
      const completed = !item.completed;
      return {
        ...item,
        ...(pending?.title ? { title: pending.title, tagIds: resolved?.tagIds ?? item.tagIds } : {}),
        completed,
        completedAt: completed ? Date.now() : undefined,
      };
    }), resolved?.tags);
    if (editingId === todo.id) cancelEdit();
  }

  const dateFormat = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  function formatTodoDate(timestamp: number): string {
    return dateFormat.format(new Date(timestamp));
  }

  function toggleExpanded(todo: Todo) {
    expandedId = expandedId === todo.id ? '' : todo.id;
  }

  async function openMenu(todo: Todo, anchor: HTMLElement) {
    menuId = todo.id;
    menuAnchor = anchor;
    await tick();
    menuElement?.querySelector<HTMLElement>('[role^="menuitem"]')?.focus();
  }

  function closeMenu(restoreFocus = true) {
    const id = menuId;
    menuId = '';
    if (restoreFocus) void focusId(id);
  }

  async function beginEdit(todo: Todo, tag = false) {
    closeMenu(false);
    expandedId = '';
    editingId = todo.id;
    editingTitle = `${tag ? '# ' : ''}${todoDraftText(todo, tags)}`;
    await tick();
    editingInput?.focusAt(tag ? 1 : editingTitle.length);
  }

  function finishEdit(value = editingTitle, restoreFocus = true) {
    if (!editingId) return;
    const id = editingId;
    const draft = parseTodoDraft(value);
    if (draft.title) {
      const resolved = resolveTodoTags(draft.tagNames, tags);
      onChange(
        todos.map((item) => item.id === editingId
          ? { ...item, title: draft.title, tagIds: resolved.tagIds }
          : item),
        resolved.tags,
      );
    }
    editingId = '';
    editingTitle = '';
    if (restoreFocus) void focusId(id);
  }

  function cancelEdit() {
    const id = editingId;
    editingId = '';
    editingTitle = '';
    if (id) void focusId(id);
  }

  function remove(todo: Todo) {
    const index = todos.findIndex((item) => item.id === todo.id);
    const fallbackId = todos[index + 1]?.id ?? todos[index - 1]?.id ?? '';
    editingId = '';
    editingTitle = '';
    pendingDeletion = todo;
    pendingFocus = { id: fallbackId, afterRemoval: todo.id };
    onChange(todos.filter((item) => item.id !== todo.id));
  }

    function rowElements(): HTMLElement[] {
    return listElement
      ? [...listElement.querySelectorAll<HTMLElement>('[data-todo-row]')]
        .filter((row) => todos.some((todo) => todo.id === row.dataset.todoId))
      : [];
  }

  function focusRow(row: HTMLElement | undefined) {
    if (!row) return;
    activeRowId = row.dataset.todoId ?? '';
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest' });
  }

  export async function focusEdge(direction = 1) {
    await tick();
    const rows = rowElements();
    focusRow(direction < 0 ? rows[rows.length - 1] : rows[0]);
  }

  export async function focusId(id: string, waitForUpdate = false) {
    if (waitForUpdate) {
      pendingFocus = { id };
      return;
    }
    await tick();
    const row = rowElements().find((item) => item.dataset.todoId === id);
    if (row) focusRow(row);
    else onFocusComposer();
  }

  async function handleRowKeydown(event: KeyboardEvent, todo: Todo) {
    if (event.target !== event.currentTarget) return;
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      event.stopPropagation();
      await openMenu(todo, event.currentTarget as HTMLElement);
      return;
    }
    const action = todoKeyAction(event, 'row');
    // Undo belongs to the entire card/dialog, including its buttons and filters.
    if (!action || action === 'undo') return;
    event.preventDefault();
    event.stopPropagation();

    const rows = rowElements();
    const currentIndex = rows.indexOf(event.currentTarget as HTMLElement);
    if (action === 'next') focusRow(rows[Math.min(rows.length - 1, currentIndex + 1)]);
    else if (action === 'previous') focusRow(rows[Math.max(0, currentIndex - 1)]);
    else if (action === 'first') focusRow(rows[0]);
    else if (action === 'last') focusRow(rows[rows.length - 1]);
    else if (action === 'search') onSearch();
    else if (action === 'composer') onFocusComposer();
    else if (action === 'edit' && event.key === 'Enter') toggleExpanded(todo);
    else if (action === 'edit' || action === 'tag') await beginEdit(todo, action === 'tag');
    else if (action === 'delete') await remove(todo);
    else if (action === 'toggle') {
      const fallbackId = todos[currentIndex + 1]?.id ?? todos[currentIndex - 1]?.id ?? '';
      pendingFocus = { id: fallbackId, afterRemoval: todo.id };
      toggle(todo);
    }
  }
</script>

<List bind:element={listElement} class="todo-rows">
  {#each todos as todo, index (todo.id)}
    {@const completing = completingIds.has(todo.id)}
    <div
      class="todo-motion"
      class:todo-motion--editing={editingId === todo.id}
      class:todo-motion--completing={completing}
      out:slide={{
        delay: completing ? completionFeedbackDuration : 0,
        duration: motionDuration,
        axis: 'y',
      }}
    >
      <ListItem
        divider={index < todos.length - 1}
        expanded={editingId === todo.id || expandedId === todo.id}
        actionsVisible={menuId === todo.id}
        muted={todo.completed}
        actionsOverlay={editingId !== todo.id}
        class={`todo-row${todo.completed ? ' completed' : ''}${editingId === todo.id ? ' editing' : ''}`}
        data-todo-row=""
        data-todo-id={todo.id}
        tabindex={activeRowId === todo.id ? 0 : -1}
        aria-busy={completing}
        aria-keyshortcuts="j k ArrowUp ArrowDown Home End x Space e Enter Backspace Delete # Escape / Shift+F10"
        oncontextmenu={(event: MouseEvent) => {
          if ((event.target as HTMLElement).closest('textarea, input')) return;
          event.preventDefault();
          void openMenu(todo, event.currentTarget as HTMLElement);
        }}
        onfocus={() => (activeRowId = todo.id)}
        onkeydown={(event: KeyboardEvent) => void handleRowKeydown(event, todo)}
      >
        <svelte:fragment slot="leading">
          <Checkbox
            checked={todo.completed || completing}
            animateCheck={completing}
            label={completing
              ? 'Tamamlandı'
              : todo.completed ? 'Yapılacaklara geri taşı' : 'Tamamlandı olarak işaretle'}
            onmousedown={(event: MouseEvent) => {
              if (editingId === todo.id) event.preventDefault();
            }}
            onChange={() => toggle(todo)}
          />
        </svelte:fragment>

        {#if editingId === todo.id}
          <TodoTextField
            bind:this={editingInput}
            bind:value={editingTitle}
            class={`todo-edit-field${index < 2 ? ' todo-edit-field--below' : ''}`}
            ariaLabel="Yapılacak metnini düzenle"
            instruction="Enter ile kaydet. Shift+Enter ile yeni satır ekle. Escape ile vazgeç."
            onCommit={finishEdit}
            onBlurCommit={(value) => finishEdit(value, false)}
            onCancel={cancelEdit}
            commitOnBlur
            {tags}
            enableTagSuggestions
          />
        {:else}
          {@const todoTags = todo.tagIds.flatMap((tagId) => {
            const tag = tagsById.get(tagId);
            return tag ? [tag] : [];
          })}
          {@const open = expandedId === todo.id}
          <Button
            variant="ghost"
            class="todo-title"
            aria-expanded={open}
            title={open ? 'Daralt' : 'Tamamını göster'}
            onclick={() => toggleExpanded(todo)}
          >
            {#if open}
              <!-- Expanded: full text first at full width, then tags and dates on their own line. -->
              <span class="todo-detail">
                <span class="todo-detail__text"><TodoHighlight text={todo.title} terms={searchTerms.text} /></span>
                <span class="todo-detail__meta">
                  {#each todoTags as tag (tag.id)}
                    <Badge color={tag.color}>#<TodoHighlight text={tag.name} terms={searchTerms.tags} /></Badge>
                  {/each}
                  <span class="todo-detail__date">
                    {formatTodoDate(todo.createdAt)} eklendi{#if todo.completed && todo.completedAt} · {formatTodoDate(todo.completedAt)} tamamlandı{/if}
                  </span>
                </span>
              </span>
            {:else}
              <span
                class:todo-title__content--untagged={!todoTags.length}
                class="todo-title__content"
              >
                {#if todoTags.length}
                  <span class="todo-title__tags">
                    {#each todoTags.slice(0, 2) as tag (tag.id)}
                      <Badge color={tag.color}>#<TodoHighlight text={tag.name} terms={searchTerms.tags} /></Badge>
                    {/each}
                    {#if todoTags.length > 2}
                      <Badge color="var(--muted)" variant="outline">+{todoTags.length - 2}</Badge>
                    {/if}
                  </span>
                {/if}
                <span class="todo-title__text"><TodoHighlight text={todo.title.split('\n')[0] ?? ''} terms={searchTerms.text} /></span>
                {#if todo.title.includes('\n')}<span class="todo-title__more" aria-label="Çok satırlı görev">…</span>{/if}
              </span>
            {/if}
          </Button>
        {/if}

        <svelte:fragment slot="actions">
          {#if editingId === todo.id}
            <IconButton
              variant="ghost"
              label="Kaydet"
              onmousedown={(event: MouseEvent) => event.preventDefault()}
              onclick={() => finishEdit()}
            >
              <Icon name="check" size={15} strokeWidth={2.4} />
            </IconButton>
          {:else}
            <IconButton variant="ghost" label="Görev menüsü" aria-haspopup="menu" aria-expanded={menuId === todo.id}
              onclick={(event: MouseEvent) => void openMenu(todo, event.currentTarget as HTMLElement)}>
              <Icon name="ellipsis" size={15} />
            </IconButton>
          {/if}
        </svelte:fragment>
      </ListItem>
    </div>
  {:else}
    <EmptyState text={emptyText} />
  {/each}
  {#if limitNote && onLimitClick}
    <ListLimitNote text={limitNote} onShowAll={onLimitClick} />
  {/if}
</List>

{#if menuTodo}
  <TodoPopover anchor={menuAnchor} label="Görev menüsü" onClose={() => closeMenu(false)}>
    <div bind:this={menuElement} role="presentation">
      <Button variant="ghost" class="todo-menu-item" role="menuitem" onclick={() => {
        if (!menuTodo) return;
        const todo = menuTodo;
        closeMenu();
        toggle(todo);
      }}>
        <Icon name="check" size={15} />{menuTodo.completed ? 'Yapılacaklara taşı' : 'Tamamla'}<kbd>X</kbd>
      </Button>
      <Button variant="ghost" class="todo-menu-item" role="menuitem" onclick={() => { if (menuTodo) void beginEdit(menuTodo); }}>
        <Icon name="edit" size={15} /> Düzenle<kbd>E</kbd>
      </Button>
      <div class="todo-menu-divider" role="separator"></div>
      <Button variant="ghost" tone="danger" class="todo-menu-item" role="menuitem" onclick={() => {
        if (!menuTodo) return;
        const todo = menuTodo;
        closeMenu(false);
        remove(todo);
      }}><Icon name="trash" size={15} /> Sil<kbd>⌫</kbd></Button>
    </div>
  </TodoPopover>
{/if}
