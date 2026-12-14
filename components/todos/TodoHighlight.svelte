<script lang="ts">
  import { todoHighlightParts } from '../../lib/todo-search';
  export let text: string;
  export let terms: string[] = [];
</script>

{#each todoHighlightParts(text, terms) as part}
  {#if part.match}<mark class="todo-match">{part.text}</mark>{:else}{part.text}{/if}
{/each}
