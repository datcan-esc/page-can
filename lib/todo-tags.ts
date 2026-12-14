import type { Todo, TodoTag } from './types';
import { TODO_TAGS_PER_TODO_LIMIT } from './todos';

export function toggleTodoTag(todo: Todo, tagId: string): Todo {
  if (todo.tagIds.includes(tagId)) {
    return { ...todo, tagIds: todo.tagIds.filter((id) => id !== tagId) };
  }
  if (todo.tagIds.length >= TODO_TAGS_PER_TODO_LIMIT) return todo;
  return { ...todo, tagIds: [...todo.tagIds, tagId] };
}

export function removeTodoTag(todos: Todo[], tags: TodoTag[], tagId: string) {
  return {
    todos: todos.map((todo) => ({ ...todo, tagIds: todo.tagIds.filter((id) => id !== tagId) })),
    tags: tags.filter((tag) => tag.id !== tagId),
  };
}
