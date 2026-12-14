<script lang="ts">
  import { createId } from '../../lib/utils';
  import Dialog from './Dialog.svelte';
  import './confirm-dialog.css';

  export let title: string;
  export let confirmLabel = 'Sil';
  export let onClose: () => void;
  export let onConfirm: () => void | Promise<void>;

  const contentId = createId('confirm-content');
  let saving = false;
  let error = '';

  function close() {
    if (!saving) onClose();
  }

  async function confirm() {
    if (saving) return;
    saving = true;
    error = '';
    try {
      await onConfirm();
      onClose();
    } catch (cause) {
      error = cause instanceof Error ? cause.message : 'İşlem tamamlanamadı. Lütfen tekrar deneyin.';
    } finally {
      saving = false;
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key !== 'Enter' || event.isComposing || event.repeat || event.defaultPrevented) return;
    // Buttons retain their native Enter action, including Vazgeç and Kapat.
    if (!(event.target instanceof HTMLElement) || event.target.id !== contentId) return;
    event.preventDefault();
    void confirm();
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<Dialog {title} compact class="confirm-dialog" {confirmLabel} confirmTone="danger" {saving} onClose={close} onConfirm={() => void confirm()}>
  <div id={contentId} class="confirm-dialog__content" tabindex="-1" data-autofocus>
    <slot />
  </div>
  {#if error}<p class="confirm-dialog__error" role="alert">{error}</p>{/if}
</Dialog>
