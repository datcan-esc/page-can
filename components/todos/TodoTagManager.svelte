<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { TODO_TAG_COLORS, TODO_TAG_LIMIT, isValidTodoTagName, normalizeTodoTagName, resolveTodoTags, todoTagKey } from '../../lib/todos';
  import { removeTodoTag } from '../../lib/todo-tags';
  import type { Todo, TodoTag } from '../../lib/types';
  import Button from '../ui/Button.svelte';
  import EmptyState from '../ui/EmptyState.svelte';
  import Icon from '../ui/Icon.svelte';
  import IconButton from '../ui/IconButton.svelte';
  import Input from '../ui/Input.svelte';
  import List from '../ui/List.svelte';
  import ListItem from '../ui/ListItem.svelte';
  import './todo-tag-manager.css';

  export let tags: TodoTag[];
  export let todos: Todo[];
  export let onChange: (todos: Todo[], tags: TodoTag[]) => void;
  export let loadCompleted: (() => Promise<Todo[]>) | undefined = undefined;

  let query = '';
  let editingId = '';
  let editingName = '';
  let deletingId = '';
  let colorId = '';
  let error = '';
  let busy = false;
  let loading = Boolean(loadCompleted);
  let extraTodos: Todo[] = [];
  let renameInput: Input;
  let searchInput: Input;
  let element: HTMLElement;
  $: visibleTags = tags.filter((tag) => todoTagKey(tag.name).includes(todoTagKey(query)));
  $: canCreate = isValidTodoTagName(normalizeTodoTagName(query))
    && !tags.some((tag) => todoTagKey(tag.name) === todoTagKey(query)) && tags.length < TODO_TAG_LIMIT;

  onMount(() => {
    searchInput?.focus();
    let alive = true;
    if (loadCompleted) void loadCompleted().then((loaded) => {
      if (alive) extraTodos = loaded;
    }).catch(() => {
      if (alive) error = 'Görev sayıları yüklenemedi. Silmeden önce tekrar denenecek.';
    }).finally(() => { if (alive) loading = false; });
    return () => { alive = false; };
  });

  function usageCount(tagId: string): number {
    const all = new Map([...extraTodos, ...todos].map((todo) => [todo.id, todo]));
    return [...all.values()].filter((todo) => todo.tagIds.includes(tagId)).length;
  }

  async function focusTag(id: string) {
    await tick();
    const row = [...element.querySelectorAll<HTMLElement>('[data-tag-id]')]
      .find((item) => item.dataset.tagId === id);
    if (row) row.querySelector<HTMLButtonElement>('button')?.focus();
    else searchInput?.focus();
  }

  async function beginRename(tag: TodoTag) {
    deletingId = '';
    colorId = '';
    editingId = tag.id;
    editingName = tag.name;
    error = '';
    await tick();
    renameInput?.focus();
    renameInput?.select();
  }

  function cancelRename() {
    const id = editingId;
    editingId = '';
    error = '';
    void focusTag(id);
  }

  function saveRename(tag: TodoTag) {
    const name = normalizeTodoTagName(editingName);
    if (!isValidTodoTagName(name)) { error = 'Harf, sayı, tire veya alt çizgi kullanın.'; return; }
    if (tags.some((candidate) => candidate.id !== tag.id && todoTagKey(candidate.name) === todoTagKey(name))) {
      error = 'Bu isimde bir etiket zaten var.';
      return;
    }
    onChange(todos, tags.map((candidate) => candidate.id === tag.id ? { ...candidate, name } : candidate));
    cancelRename();
  }

  async function confirmDelete(tag: TodoTag) {
    busy = true;
    error = '';
    try {
      if (loadCompleted) extraTodos = await loadCompleted();
      deletingId = tag.id;
      editingId = '';
      colorId = '';
      await tick();
      element.querySelector<HTMLButtonElement>('[data-confirm-delete]')?.focus();
    } catch {
      error = 'Görevler yüklenemedi. Lütfen yeniden dene.';
    } finally { busy = false; }
  }

  function removeTag(tagId: string) {
    // The card only owns active todos. Pass affected completed todos through its
    // existing onChange callback, which merges them into the completed bucket.
    const currentIds = new Set(todos.map((todo) => todo.id));
    const affected = extraTodos.filter((todo) => !currentIds.has(todo.id) && todo.tagIds.includes(tagId));
    const next = removeTodoTag([...todos, ...affected], tags, tagId);
    onChange(next.todos, next.tags);
    extraTodos = removeTodoTag(extraTodos, tags, tagId).todos;
    deletingId = '';
    void tick().then(() => searchInput?.focus());
  }

  function createTag() {
    if (!canCreate) return;
    const resolved = resolveTodoTags([query], tags);
    onChange(todos, resolved.tags);
    query = '';
    searchInput?.focus();
  }
</script>

<section bind:this={element} class="todo-tag-manager" aria-label="Etiket yönetimi">
  <header><strong>Etiketler</strong><span>{tags.length}</span></header>
  <form onsubmit={(event) => { event.preventDefault(); createTag(); }}>
    <Input bind:this={searchInput} bind:value={query} icon="search" placeholder="Etiket ara veya oluştur" aria-label="Etiket ara veya oluştur" maxLength={32} />
    {#if canCreate}
      <Button variant="ghost" class="todo-menu-item" type="submit"><Icon name="plus" size={15} />Yeni etiket oluştur: #{normalizeTodoTagName(query)}</Button>
    {/if}
  </form>
  {#if error}<p class="todo-tag-manager__error" role="alert">{error}</p>{/if}
  <List class="todo-tag-manager__list">
    {#each visibleTags as tag, index (tag.id)}
      <ListItem divider={index < visibleTags.length - 1} class="todo-tag-manager__row" data-tag-id={tag.id}>
        <div class="todo-tag-manager__line">
          <IconButton variant="ghost" label={`${tag.name} etiketinin rengini seç`} aria-expanded={colorId === tag.id}
            onclick={() => { colorId = colorId === tag.id ? '' : tag.id; editingId = ''; deletingId = ''; }}>
            <span class="todo-tag-dot" style={`--tag-color: ${tag.color}`}></span>
          </IconButton>
          <Button variant="ghost" class="todo-tag-manager__name" onclick={() => void beginRename(tag)}>#{tag.name}</Button>
          <span class="todo-tag-manager__count">{todos.filter((todo) => !todo.completed && todo.tagIds.includes(tag.id)).length} açık</span>
          <IconButton variant="ghost" label={`${tag.name} etiketini sil`} disabled={busy || loading} onclick={() => void confirmDelete(tag)}><Icon name="trash" size={15} /></IconButton>
        </div>
        {#if editingId === tag.id}
          <form class="todo-tag-rename" onsubmit={(event) => { event.preventDefault(); saveRename(tag); }}>
            <Input bind:this={renameInput} bind:value={editingName} maxLength={32} aria-label="Etiketin yeni adı" aria-invalid={Boolean(error)}
              onkeydown={(event: KeyboardEvent) => {
                if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); cancelRename(); }
              }} />
            <IconButton variant="ghost" type="submit" label="Etiket adını kaydet"><Icon name="check" size={15} /></IconButton>
            <IconButton variant="ghost" label="Yeniden adlandırmaktan vazgeç" onclick={cancelRename}><Icon name="close" size={15} /></IconButton>
          </form>
        {/if}
        {#if colorId === tag.id}
          <div class="todo-tag-colors" role="toolbar" tabindex="-1" aria-label={`${tag.name} rengi`} onkeydown={(event) => {
            if (event.key === 'Escape') { event.stopPropagation(); colorId = ''; void focusTag(tag.id); }
          }}>
            {#each TODO_TAG_COLORS as color, colorIndex}
              <IconButton variant="ghost" label={`Renk ${colorIndex + 1}`} aria-pressed={tag.color === color}
                style={`--tag-color: ${color}`} class="todo-tag-color"
                onclick={() => onChange(todos, tags.map((item) => item.id === tag.id ? { ...item, color } : item))}>
                {#if tag.color === color}<Icon name="check" size={15} />{:else}<span class="todo-tag-dot"></span>{/if}
              </IconButton>
            {/each}
          </div>
        {/if}
        {#if deletingId === tag.id}
          <div class="todo-tag-delete-confirm" role="alertdialog" tabindex="-1" aria-label="Etiketi silmeyi onayla" onkeydown={(event) => {
            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); deletingId = ''; void focusTag(tag.id); }
          }}>
            <p>{usageCount(tag.id)} görevden kaldırılacak. Görevler korunur.</p>
            <Button variant="ghost" size="sm" onclick={() => { deletingId = ''; void focusTag(tag.id); }}>Vazgeç</Button>
            <Button variant="ghost" tone="danger" size="sm" data-confirm-delete onclick={() => removeTag(tag.id)}>Etiketi sil</Button>
          </div>
        {/if}
      </ListItem>
    {:else}
      <EmptyState text={query ? 'Eşleşen etiket yok.' : 'Henüz etiket yok. # ile bir etiket oluştur.'} />
    {/each}
  </List>
</section>
