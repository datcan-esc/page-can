<script lang="ts">
  import type { AppSettings, Favorite } from '../../lib/types';
  import { formatShortcut } from '../../lib/utils';
  import Dialog from '../ui/Dialog.svelte';
  import './shortcuts-help.css';

  let {
    settings,
    favorites,
    notesKey,
    onClose,
  }: {
    settings: AppSettings;
    favorites: Favorite[];
    notesKey: string;
    onClose: () => void;
  } = $props();

  type Row = { keys: string[]; label: string };

  const mod = navigator.platform.toLowerCase().includes('mac') ? '⌘' : 'Ctrl';
  const optionKey = navigator.platform.toLowerCase().includes('mac') ? '⌥' : 'Alt';
  const key = (shortcut: string) => (shortcut ? formatShortcut(shortcut) : '');

  const general = $derived<Row[]>([
    { keys: [`${mod} K`, '/'], label: 'Komut paleti: her şeyi ara, görev/not ekle' },
    { keys: ['?'], label: 'Bu rehber' },
    { keys: [key(settings.shortcuts.todoFocus)], label: 'Görev ekle' },
    { keys: [notesKey], label: 'Hızlı not' },
    { keys: [key(settings.pomodoro.shortcut)], label: 'Odak sayacını başlat / duraklat' },
    { keys: [key(settings.media.shortcut)], label: 'Medyayı oynat / duraklat' },
    { keys: [key(settings.shortcuts.revealKey)], label: 'Basılı tut: ekrandaki kısayolları göster' },
  ].filter((row) => row.keys.every(Boolean)));

  const todos: Row[] = [
    { keys: ['↓'], label: 'Boş görev girişinden listeye geç' },
    { keys: ['J', 'K'], label: 'Sonraki / önceki görev' },
    { keys: ['X'], label: 'Tamamla' },
    { keys: ['E', '↵'], label: 'Düzenle' },
    { keys: ['#'], label: 'Etiket ekle' },
    { keys: ['⌫'], label: 'Sil' },
    { keys: [`${mod} Z`], label: 'Silmeyi geri al' },
    { keys: [`${optionKey} ←`, `${optionKey} →`], label: 'Etiket filtresini değiştir' },
    { keys: ['Esc'], label: 'Görev girişine dön' },
  ];

  const notes: Row[] = [
    { keys: ['↵'], label: 'Hızlı notu kaydet' },
    { keys: [`${mod} ↵`], label: 'Hızlı notu pencerede aç' },
    { keys: [`${mod} N`], label: 'Not penceresinde yeni not' },
    { keys: [`${mod} F`], label: 'Notlarda ara' },
    { keys: ['↑', '↓'], label: 'Not listesinde gez' },
    { keys: [`${mod} ⇧ P`], label: 'Notu başa sabitle' },
    { keys: ['Esc'], label: 'Editörden listeye dön' },
  ];

  const favoriteRows = $derived<Row[]>(favorites
    .filter((favorite) => favorite.shortcut)
    .map((favorite) => ({ keys: [key(favorite.shortcut)], label: favorite.name || 'Favori' })));
</script>

{#snippet table(title: string, rows: Row[])}
  <section class="shortcuts-help__group">
    <h3>{title}</h3>
    <dl>
      {#each rows as row (row.label)}
        <dt>
          {#each row.keys as item, index (item)}
            {#if index > 0}<span class="shortcuts-help__or">/</span>{/if}
            <kbd>{item}</kbd>
          {/each}
        </dt>
        <dd>{row.label}</dd>
      {/each}
    </dl>
  </section>
{/snippet}

<Dialog title="Klavye kısayolları" subtitle="Yazı alanı odakta değilken çalışır" wide {onClose}>
  <div class="shortcuts-help">
    {@render table('Genel', general)}
    {@render table('Görevler', todos)}
    {@render table('Notlar', notes)}
    {#if favoriteRows.length}
      {@render table('Favoriler', favoriteRows)}
    {/if}
  </div>
</Dialog>
