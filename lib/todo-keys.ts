export type TodoKeyAction = 'next' | 'previous' | 'first' | 'last'
  | 'toggle' | 'edit' | 'delete' | 'tag' | 'composer' | 'undo' | 'search';

type TodoKeyEvent = Pick<KeyboardEvent,
  'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'isComposing' | 'repeat'>;

export function todoKeyAction(
  event: TodoKeyEvent,
  context: 'row' | 'composer' | 'scope',
  isTextEntry = false,
  composerEmpty = false,
): TodoKeyAction | null {
  if (event.isComposing) return null;
  if (!event.altKey && !event.shiftKey && event.ctrlKey !== event.metaKey
    && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f' && !event.repeat) {
    return 'search';
  }
  if (isTextEntry && context !== 'composer') return null;
  // '#' needs Shift (or Option on Turkish Mac layouts), so it is exempt.
  if ((event.altKey || event.shiftKey) && event.key !== '#') return null;
  if (event.ctrlKey || event.metaKey) {
    return context !== 'composer' && event.ctrlKey !== event.metaKey
      && event.key.toLowerCase() === 'z' && !event.repeat ? 'undo' : null;
  }
  if (context === 'composer') {
    return composerEmpty && event.key === 'ArrowDown' ? 'first' : null;
  }
  if (context !== 'row') return null;
  const actions: Record<string, TodoKeyAction> = {
    j: 'next', ArrowDown: 'next', k: 'previous', ArrowUp: 'previous',
    Home: 'first', End: 'last', x: 'toggle', ' ': 'toggle',
    e: 'edit', Enter: 'edit', Backspace: 'delete', Delete: 'delete',
    '#': 'tag', Escape: 'composer', '/': 'search',
  };
  const action = Object.hasOwn(actions, event.key) ? actions[event.key] ?? null : null;
  if (event.repeat && !['next', 'previous', 'first', 'last'].includes(action ?? '')) return null;
  return action;
}
