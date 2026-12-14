<script lang="ts">
  import { createId, formatShortcut, shortcutFromEvent, singleKeyFromEvent } from '../../lib/utils';
  import Button from './Button.svelte';
  import Icon from './Icon.svelte';
  import './shortcut-field.css';

  export let value = '';
  export let onChange: (shortcut: string) => void;
  export let label = 'Klavye kısayolu';
  export let description = 'Yeni sekmede bir yazı alanı odakta değilken çalışır.';
  export let singleKeyOnly = false;

  export let error = '';
  export let formatValue: (value: string) => string = formatShortcut;

  const descriptionId = createId('shortcut-description');
  const errorId = createId('shortcut-error');
  let recording = false;

  function capture(event: KeyboardEvent) {
    if (!recording) return;
    if (event.key === 'Tab') {
      recording = false;
      return;
    }
    event.preventDefault();
    event.stopPropagation();

    if (event.key === 'Escape') {
      recording = false;
      return;
    }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      onChange('');
      recording = false;
      return;
    }

    const shortcut = singleKeyOnly ? singleKeyFromEvent(event) : shortcutFromEvent(event);
    if (!shortcut) return;
    onChange(shortcut);
    recording = false;
  }
</script>

<div class="shortcut-field">
  <div class="shortcut-field__copy">
    <span>{label}</span>
    <small id={descriptionId}>{description}</small>
  </div>

  <div class="shortcut-field__control">
    <Button
      variant="outlined"
      class={recording ? 'shortcut-field__recorder recording' : 'shortcut-field__recorder'}
      aria-pressed={recording}
      aria-label={`${label}: ${recording ? 'Tuşa basın' : value ? formatValue(value) : 'Kısayol ata'}`}
      aria-describedby={`${descriptionId}${error ? ` ${errorId}` : ''}`}
      aria-invalid={error ? 'true' : undefined}
      onkeydown={capture}
      onclick={() => (recording = true)}
      onblur={() => (recording = false)}
    >
      <Icon name="keyboard" size={16} />
      <kbd>{recording ? 'Tuşa basın…' : value ? formatValue(value) : 'Kısayol ata'}</kbd>
    </Button>

    {#if value}
      <Button variant="ghost" class="shortcut-field__remove" aria-label={`${label} kısayolunu kaldır`} onclick={() => onChange('')}>
        <Icon name="close" size={15} />
        Kaldır
      </Button>
    {/if}
  </div>
  {#if error}<p class="shortcut-field__error" id={errorId} role="alert">{error}</p>{/if}
</div>
