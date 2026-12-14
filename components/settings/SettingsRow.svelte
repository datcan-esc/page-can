<script lang="ts">
  /**
   * One line in a SettingsGroup: label (+ optional description) on the left,
   * control on the right. `stacked` puts a wide control (slider, preview) under
   * the label instead.
   */
  export let label: string;
  export let description = '';
  export let disabled = false;
  export let stacked = false;
  export let forId = '';
</script>

<div class="pref-row" class:pref-row--stacked={stacked} class:pref-row--disabled={disabled} aria-disabled={disabled || undefined}>
  <div class="pref-row__text">
    {#if forId}
      <label class="pref-row__label" for={forId}>{label}</label>
    {:else}
      <span class="pref-row__label">{label}</span>
    {/if}
    {#if description}<span class="pref-row__description">{description}</span>{/if}
  </div>
  <div class="pref-row__control"><slot /></div>
</div>
