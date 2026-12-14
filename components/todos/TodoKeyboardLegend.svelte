<script lang="ts">
  import '../ui/shortcut-hint.css';
  import './todo-keyboard.css';

  export let visible = false;
</script>

{#if visible}
  <p class="todo-keyboard-legend">
    <kbd class="shortcut-hint">j/k</kbd> gez ·
    <kbd class="shortcut-hint">↵</kbd> genişlet ·
    <kbd class="shortcut-hint">x</kbd> tamamla ·
    <kbd class="shortcut-hint">e</kbd> düzenle ·
    <kbd class="shortcut-hint">⌫</kbd> sil ·
    <kbd class="shortcut-hint">/</kbd> ara
  </p>
{/if}
