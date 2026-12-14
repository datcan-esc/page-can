<script lang="ts">
  import Input from './Input.svelte';
  import './color-field.css';

  export let value: string;
  export let label: string;
  export let disabled = false;
  let hex = value;
  $: hex = value;

  function updateHex(event: Event) {
    const next = (event.currentTarget as HTMLInputElement).value.trim();
    if (/^#?[\da-f]{6}$/i.test(next)) value = `#${next.replace('#', '').toLowerCase()}`;
  }
</script>

<div class="color-control" class:color-control--disabled={disabled}>
  <span class="color-control__label">{label}</span>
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
