<script lang="ts">
  import { tick } from 'svelte';
  import { todoKeyAction } from '../../lib/todo-keys';
  import {
    TODO_DRAFT_MAX_LENGTH,
    TODO_TEXT_MAX_LENGTH,
    isValidTodoTagName,
    normalizeTodoTagName,
    normalizeTodoText,
    todoTagColor,
    todoTagKey,
    todoTagTriggerAt,
  } from '../../lib/todos';
  import type { TodoTag } from '../../lib/types';
  import { createId } from '../../lib/utils';
  import Button from '../ui/Button.svelte';
  import Badge from '../ui/Badge.svelte';
  import Icon from '../ui/Icon.svelte';
  import './todo-popover.css';
  import Input from '../ui/Input.svelte';
  import './todo-text-field.css';

  export let value = '';
  export let placeholder = '';
  export let ariaLabel: string;
  export let instruction = '';
  export let onCommit: (value: string) => void;
  export let onCancel: (() => void) | undefined = undefined;
  export let commitOnBlur = false;
  export let onBlurCommit: ((value: string) => void) | undefined = undefined;
  export let trailing = false;
  export let tags: TodoTag[] = [];
  export let enableTagSuggestions = false;
  export let onNavigateTodos: (() => void) | undefined = undefined;

  let field: Input;
  let className = '';
  const suggestionsId = createId('todo-tag-suggestions');
  let trigger = todoTagTriggerAt('', 0);
  let selectedSuggestion = 0;
  let suggestionsSuppressed = false;
  export { className as class };

  $: normalizedQuery = trigger ? todoTagKey(trigger.query) : '';
  $: matchingTags = trigger
    ? tags
      .filter((tag) => todoTagKey(tag.name).includes(normalizedQuery))
      .sort((left, right) => {
        const leftStarts = todoTagKey(left.name).startsWith(normalizedQuery) ? 0 : 1;
        const rightStarts = todoTagKey(right.name).startsWith(normalizedQuery) ? 0 : 1;
        return leftStarts - rightStarts
          || left.name.localeCompare(right.name, 'tr-TR', { sensitivity: 'base' });
      })
      .slice(0, 6)
    : [];
  $: createName = trigger && isValidTodoTagName(trigger.query)
    && !tags.some((tag) => todoTagKey(tag.name) === normalizedQuery)
      ? normalizeTodoTagName(trigger.query)
      : '';
  $: suggestionCount = matchingTags.length + (createName ? 1 : 0);
  $: suggestionsOpen = enableTagSuggestions
    && Boolean(trigger)
    && !suggestionsSuppressed;
  $: suggestionsVisible = suggestionsOpen && suggestionCount > 0;
  $: if (selectedSuggestion >= suggestionCount) selectedSuggestion = Math.max(0, suggestionCount - 1);

  export function focus() {
    field?.focus();
  }

  export function focusAt(position: number) {
    field?.focus();
    const activeElement = document.activeElement;
    if (activeElement instanceof HTMLTextAreaElement) {
      activeElement.setSelectionRange(position, position);
      refreshTrigger(activeElement);
    }
  }

  export function commit() {
    trigger = null;
    onCommit(enableTagSuggestions ? value : normalizeTodoText(value));
  }

  function refreshTrigger(target: HTMLTextAreaElement, resetSuppression = true) {
    if (resetSuppression) suggestionsSuppressed = false;
    trigger = enableTagSuggestions
      ? todoTagTriggerAt(target.value, target.selectionStart ?? target.value.length)
      : null;
    selectedSuggestion = 0;
  }

  function handleInput(event: Event) {
    refreshTrigger(event.currentTarget as HTMLTextAreaElement);
  }

  function handleCaretChange(event: Event) {
    refreshTrigger(event.currentTarget as HTMLTextAreaElement, false);
  }

  async function scrollActiveSuggestion() {
    await tick();
    document.getElementById(`${suggestionsId}-${selectedSuggestion}`)
      ?.scrollIntoView({ block: 'nearest' });
  }

  async function selectSuggestion(index = selectedSuggestion) {
    if (!trigger) return;
    const existing = matchingTags[index];
    const name = existing?.name ?? (index === matchingTags.length ? createName : '');
    if (!name) return;
    const insertion = `#${name} `;
    const nextValue = `${value.slice(0, trigger.start)}${insertion}${value.slice(trigger.end)}`
      .slice(0, enableTagSuggestions ? TODO_DRAFT_MAX_LENGTH : TODO_TEXT_MAX_LENGTH);
    const caret = Math.min(trigger.start + insertion.length, nextValue.length);
    value = nextValue;
    trigger = null;
    suggestionsSuppressed = false;
    await tick();
    field?.focus();
    field?.setSelectionRange(caret);
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.shiftKey) return;
    if (onNavigateTodos && todoKeyAction(event, 'composer', true, value.length === 0) === 'first') {
      event.preventDefault();
      event.stopPropagation();
      onNavigateTodos();
      return;
    }

    if (
      suggestionsOpen
      && suggestionCount > 0
      && (event.key === 'ArrowDown' || event.key === 'ArrowUp')
    ) {
      event.preventDefault();
      const offset = event.key === 'ArrowDown' ? 1 : -1;
      selectedSuggestion = (selectedSuggestion + offset + suggestionCount) % suggestionCount;
      void scrollActiveSuggestion();
      return;
    }

    if (
      suggestionsOpen
      && suggestionCount > 0
      && (event.key === 'Enter' || event.key === 'Tab')
    ) {
      event.preventDefault();
      void selectSuggestion();
      return;
    }

    if (trigger && event.key === 'Enter' && !suggestionCount) {
      event.preventDefault();
      return;
    }

    if (suggestionsOpen && event.key === 'Escape' && !onCancel) {
      event.preventDefault();
      event.stopPropagation();
      suggestionsSuppressed = true;
      return;
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      commit();
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (onCancel) {
        onCancel();
      } else {
        (event.currentTarget as HTMLElement).blur();
      }
    }
  }

  function handleBlur() {
    trigger = null;
    if (commitOnBlur) {
      if (onBlurCommit) onBlurCommit(value);
      else commit();
    }
  }
</script>

<Input
  bind:this={field}
  bind:value
  multiline
  rows={1}
  maxLength={enableTagSuggestions ? TODO_DRAFT_MAX_LENGTH : TODO_TEXT_MAX_LENGTH}
  {placeholder}
  class={`todo-text-field ${className}`.trim()}
  aria-label={ariaLabel}
  aria-description={instruction || undefined}
  title={instruction || undefined}
  aria-expanded={suggestionsVisible}
  aria-controls={suggestionsVisible ? suggestionsId : undefined}
  aria-activedescendant={suggestionsVisible
    ? `${suggestionsId}-${selectedSuggestion}`
    : undefined}
  aria-autocomplete={enableTagSuggestions ? 'list' : undefined}
  aria-haspopup={enableTagSuggestions ? 'listbox' : undefined}
  onkeydown={handleKeydown}
  onInput={handleInput}
  onfocus={handleCaretChange}
  onclick={handleCaretChange}
  onblur={handleBlur}
>
  <svelte:fragment slot="trailing">
    {#if trailing}<slot name="trailing" />{/if}
  </svelte:fragment>
  {#if suggestionsVisible}
    <div
      id={suggestionsId}
      class="todo-tag-suggestions"
      role="listbox"
      aria-label="Etiket önerileri"
    >
      {#if matchingTags.length}
        <div class="tag-menu__label" aria-hidden="true">Etiketler</div>
      {/if}
      {#each matchingTags as tag, index (tag.id)}
        <button
          type="button"
          id={`${suggestionsId}-${index}`}
          class="tag-menu__item"
          role="option"
          tabindex={-1}
          aria-selected={selectedSuggestion === index}
          onmousedown={(event: MouseEvent) => event.preventDefault()}
          onmouseenter={() => (selectedSuggestion = index)}
          onclick={() => void selectSuggestion(index)}
        >
          <Badge color={tag.color}>#{tag.name}</Badge>
          <kbd class="tag-menu__enter" aria-hidden="true">↵</kbd>
        </button>
      {/each}
      {#if createName}
        {#if matchingTags.length}<div class="tag-menu__separator" role="presentation"></div>{/if}
        <button
          type="button"
          id={`${suggestionsId}-${matchingTags.length}`}
          class="tag-menu__item tag-menu__item--create"
          role="option"
          tabindex={-1}
          aria-label={`#${createName} etiketini oluştur`}
          aria-selected={selectedSuggestion === matchingTags.length}
          onmousedown={(event: MouseEvent) => event.preventDefault()}
          onmouseenter={() => (selectedSuggestion = matchingTags.length)}
          onclick={() => void selectSuggestion(matchingTags.length)}
        >
          <span class="tag-menu__plus" aria-hidden="true"><Icon name="plus" size={12} /></span>
          <span class="tag-menu__create-label">Oluştur</span>
          <Badge color={todoTagColor(createName)}>#{createName}</Badge>
          <kbd class="tag-menu__enter" aria-hidden="true">↵</kbd>
        </button>
      {/if}
      <div class="tag-menu__footer" aria-hidden="true">
        <span><kbd>↑</kbd><kbd>↓</kbd> gez</span>
        <span><kbd>↵</kbd> seç</span>
        <span><kbd>esc</kbd> kapat</span>
      </div>
    </div>
  {/if}
</Input>
