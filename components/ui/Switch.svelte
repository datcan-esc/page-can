<script lang="ts">
  import './switch.css';

  export let checked = false;
  export let label: string;
  export let disabled = false;
  export let onChange: (checked: boolean) => void;
</script>

<button
  type="button"
  role="switch"
  class="switch"
  aria-checked={checked}
  aria-label={label}
  {disabled}
  onclick={() => onChange(!checked)}
>
  <span class="switch__thumb" aria-hidden="true"></span>
</button>
