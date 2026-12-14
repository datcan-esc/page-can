<script lang="ts">
  import Input from './Input.svelte';
  import './color-field.css';

  export let value: string;
  export let label: string;
  export let disabled = false;
  /** Hide the visible label (e.g. inside a settings row that already shows it). */
  export let compact = false;
  let hex = value;
  $: hex = value;

  function updateHex(event: Event) {
    const next = (event.currentTarget as HTMLInputElement).value.trim();
    if (/^#?[\da-f]{6}$/i.test(next)) value = `#${next.replace('#', '').toLowerCase()}`;
  }
</script>

<div class="color-control" class:color-control--disabled={disabled} class:color-control--compact={compact}>
  {#if !compact}<span class="color-control__label">{label}</span>{/if}
  <div class="color-control__inputs">
    <input
      type="color"
      bind:value
      {disabled}
      aria-label={`${label} seç`}
    />
    <Input
      bind:value={hex}
      {disabled}
      aria-label={`${label}, onaltılık renk kodu`}
      maxLength={7}
      spellcheck={false}
      onInput={updateHex}
      onblur={() => (hex = value)}
      onkeydown={(event: KeyboardEvent) => {
        if (event.key === 'Enter') { event.preventDefault(); hex = value; }
        if (event.key === 'Escape' && hex !== value) { event.stopPropagation(); hex = value; }
      }}
    />
  </div>
</div>
