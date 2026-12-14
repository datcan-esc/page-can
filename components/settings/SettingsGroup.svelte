<script lang="ts">
  import { createId } from '../../lib/utils';

  /** Apple-style grouped box: small title above, rounded rows inside, footnote below. */
  export let title = '';
  export let footnote = '';
  let className = '';
  export { className as class };

  const headingId = createId('settings-group');
</script>

<section class={`pref-group ${className}`.trim()} aria-labelledby={title ? headingId : undefined}>
  {#if title || $$slots.action}
    <header class="pref-group__header">
      {#if title}<h4 id={headingId}>{title}</h4>{/if}
      {#if $$slots.action}<div class="pref-group__action"><slot name="action" /></div>{/if}
    </header>
  {/if}
  <div class="pref-group__box"><slot /></div>
  {#if footnote || $$slots.footnote}
    <p class="pref-group__footnote">{#if $$slots.footnote}<slot name="footnote" />{:else}{footnote}{/if}</p>
  {/if}
</section>
