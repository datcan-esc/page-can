<script lang="ts">
  import { createId } from '../../lib/utils';
  import './range-slider.css';

  /** Apple-style slider: label left, value right, filled track below. */
  export let value: number;
  export let min = 0;
  export let max = 100;
  export let step = 1;
  export let label: string;
  export let disabled = false;
  export let format: (value: number) => string = (next) => String(next);

  const id = createId('range');
  $: fill = max > min ? ((value - min) / (max - min)) * 100 : 0;
</script>

<div class="range-slider" class:range-slider--disabled={disabled}>
  <div class="range-slider__head">
    <label for={id}>{label}</label>
    <output for={id}>{format(value)}</output>
  </div>
  <input
    {id}
    type="range"
    {min}
    {max}
    {step}
    {disabled}
    bind:value
    style={`--range-fill: ${fill}%`}
    aria-valuetext={format(value)}
  />
</div>
