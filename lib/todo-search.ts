import type { Todo, TodoTag } from './types';

export function todoSearchTerms(query: string): { text: string[]; tags: string[] } {
  const terms = query.trim().toLocaleLowerCase('tr-TR').split(/\s+/u).filter(Boolean);
  return {
    text: terms.filter((term) => !term.startsWith('#')),
    tags: terms.filter((term) => term.startsWith('#')).map((term) => term.slice(1)),
  };
}

export function matchesTodoSearch(todo: Todo, tags: TodoTag[], query: string): boolean {
  const terms = todoSearchTerms(query);
  const title = todo.title.toLocaleLowerCase('tr-TR');
  const names = tags.filter((tag) => todo.tagIds.includes(tag.id))
    .map((tag) => tag.name.toLocaleLowerCase('tr-TR'));
  return terms.text.every((term) => title.includes(term))
    && terms.tags.every((term) => names.some((name) => name.includes(term)));
}

export function todoHighlightParts(value: string, terms: string[]): Array<{ text: string; match: boolean }> {
  const normalized = value.toLocaleLowerCase('tr-TR');
  const ranges: Array<[number, number]> = [];
  for (const term of terms.filter(Boolean)) {
    let start = normalized.indexOf(term);
    while (start !== -1) {
      ranges.push([start, start + term.length]);
      start = normalized.indexOf(term, start + 1);
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const range of ranges) {
    const last = merged.at(-1);
    if (last && range[0] <= last[1]) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  const parts: Array<{ text: string; match: boolean }> = [];
  let offset = 0;
  for (const [start, end] of merged) {
    if (start > offset) parts.push({ text: value.slice(offset, start), match: false });
    parts.push({ text: value.slice(start, end), match: true });
    offset = end;
  }
  if (offset < value.length) parts.push({ text: value.slice(offset), match: false });
  return parts;
}
