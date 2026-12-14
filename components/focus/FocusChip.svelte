<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { elapsedSeconds, remainingSeconds } from '../../lib/pomodoro';
  import type { AppSettings, PomodoroState } from '../../lib/types';
  import { formatDuration } from '../../lib/utils';
  import Icon from '../ui/Icon.svelte';
  import ShortcutHint from '../ui/ShortcutHint.svelte';
  import FocusCard from './FocusCard.svelte';
  import './focus-chip.css';

  /**
   * Compact timer for the top bar. Idle it is just an icon; while a session is
   * running or paused it shows the time and a thin progress line. Clicking it
   * opens the full timer in a panel under the bar.
   */
  export let timer: PomodoroState;
  export let settings: AppSettings;
  export let showShortcutHints = false;
  export let open = false;
  export let onTimerChange: (timer: PomodoroState) => void;
  export let onOpenSettings: () => void;
  export let onOpenStats: () => void;

  let now = Date.now();
  let root: HTMLElement;
  let chipButton: HTMLButtonElement;

  $: active = timer.status !== 'idle' || Boolean(timer.recovery);
  $: seconds = timer.mode === 'focus'
    ? (timer.status === 'running' ? remainingSeconds(timer, now) : timer.remainingSec)
    : (timer.status === 'running' ? elapsedSeconds(timer, now) : timer.elapsedSec);
  $: progress = timer.mode === 'focus' && timer.durationSec > 0
    ? Math.min(1, Math.max(0, 1 - seconds / timer.durationSec))
    : 0;
  $: stateLabel = timer.recovery
    ? 'Otomatik duraklatıldı'
    : timer.status === 'running' ? 'Sürüyor' : timer.status === 'paused' ? 'Duraklatıldı' : 'Odak';

  onMount(() => {
    const interval = window.setInterval(() => {
      if (timer.status === 'running') now = Date.now();
    }, 1000);
    return () => clearInterval(interval);
  });

  async function toggle() {
    open = !open;
    if (open) {
      await tick();
      root?.querySelector<HTMLElement>('.focus-panel .timer-primary')?.focus();
    }
  }

  function close(restoreFocus = false) {
    open = false;
    if (restoreFocus) chipButton?.focus();
  }

  function handlePointerDown(event: PointerEvent) {
    if (!open || !(event.target instanceof Node) || root.contains(event.target)) return;
    // Clicks inside the timer's own dialogs (rendered in our subtree) are fine.
    close();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (open && event.key === 'Escape' && !document.querySelector('.dialog-backdrop')) {
      event.preventDefault();
      close(true);
    }
  }
</script>

<svelte:document onpointerdown={handlePointerDown} />
<svelte:window onkeydown={handleKeydown} />

<div class="focus-chip-root" bind:this={root}>
  <button
    bind:this={chipButton}
    type="button"
    class="focus-chip"
    class:is-active={active}
    class:is-running={timer.status === 'running'}
    class:is-alert={Boolean(timer.recovery)}
    aria-expanded={open}
    aria-label={active ? `Odak: ${formatDuration(seconds)}, ${stateLabel}` : 'Odak sayacını aç'}
    title={active ? stateLabel : 'Odak sayacı'}
    onclick={() => void toggle()}
  >
    <Icon name={timer.status === 'running' ? 'timer' : timer.status === 'paused' ? 'pause' : 'timer'} size={16} />
    {#if active}
      <span class="focus-chip__time">{formatDuration(seconds)}</span>
      {#if timer.mode === 'focus'}
        <span class="focus-chip__bar" aria-hidden="true"><span style={`width: ${progress * 100}%`}></span></span>
      {/if}
    {/if}
    <ShortcutHint shortcut={settings.pomodoro.shortcut} visible={showShortcutHints} class="focus-chip__hint" />
  </button>

  {#if open}
    <div class="focus-panel" role="dialog" aria-label="Odak sayacı">
      <FocusCard {timer} {settings} {showShortcutHints} {onTimerChange} {onOpenSettings} />
      <button type="button" class="focus-panel__stats" onclick={() => { close(); onOpenStats(); }}>
        <Icon name="chart" size={14} />
        İstatistikler
      </button>
    </div>
  {/if}
</div>
