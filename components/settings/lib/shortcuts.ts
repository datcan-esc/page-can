import { DEFAULT_SETTINGS } from '../../../lib/defaults';
import type { AppSettings, ShortcutPreferences } from '../../../lib/types';

export type ShortcutDraft = ShortcutPreferences & { pomodoro: string; media: string };
export type ShortcutId = keyof ShortcutDraft;

export const shortcutRows: Array<{ id: ShortcutId; label: string; description: string }> = [
  { id: 'palette', label: 'Komut paleti', description: 'Eylemleri, favorileri ve içerikleri arayın.' },
  { id: 'todoFocus', label: 'Görev ekle', description: 'Görev girişine doğrudan geçin.' },
  { id: 'notesFocus', label: 'Hızlı not', description: 'Ana sayfadaki not alanına odaklanın.' },
  { id: 'help', label: 'Kısayol rehberi', description: 'Bu kısayollar bölümünü açın.' },
  { id: 'pomodoro', label: 'Odak sayacı', description: 'Sayacı başlatın veya duraklatın.' },
  { id: 'media', label: 'Medya oynat/duraklat', description: 'YouTube veya YouTube Music’i kontrol edin.' },
  { id: 'revealKey', label: 'Kısayolları göster (basılı tut)', description: 'Tuşu basılı tutarken sayfadaki ipuçlarını görün.' },
];

export function shortcutDraftFrom(settings: AppSettings = DEFAULT_SETTINGS): ShortcutDraft {
  return { ...settings.shortcuts, pomodoro: settings.pomodoro.shortcut, media: settings.media.shortcut };
}

export function withShortcuts(settings: AppSettings, draft: ShortcutDraft): AppSettings {
  const { pomodoro, media, ...shortcuts } = draft;
  return {
    ...settings,
    shortcuts,
    pomodoro: { ...settings.pomodoro, shortcut: pomodoro },
    media: { ...settings.media, shortcut: media },
  };
}

export function shortcutErrors(
  draft: ShortcutDraft,
  favorites: string[] = [],
  reserved: string[] = [],
): Partial<Record<ShortcutId, string>> {
  const errors: Partial<Record<ShortcutId, string>> = {};
  for (const row of shortcutRows) {
    const value = draft[row.id];
    if (!value) continue;
    const conflict = shortcutRows.find((other) => other.id !== row.id && draft[other.id] === value);
    if (conflict) errors[row.id] = `Bu tuş “${conflict.label}” için de atanmış. Farklı bir kısayol seçin.`;
    else if (favorites.includes(value)) errors[row.id] = 'Bu kısayol bir favoride kullanılıyor.';
    else if (reserved.includes(value)) errors[row.id] = 'Bu kısayol başka bir sayfa eylemi için ayrılmış.';
    else if (row.id === 'revealKey' && /^[1-9]$/.test(value)) {
      errors[row.id] = '1–9 tuşları uygulama klasörlerindeki siteler için ayrılmıştır.';
    }
  }
  return errors;
}

export function displayShortcut(value: string, mac: boolean): string {
  return value.split('+').map((key) => ({
    Meta: mac ? '⌘' : 'Ctrl', Ctrl: 'Ctrl', Alt: mac ? '⌥' : 'Alt',
    Shift: '⇧', Space: 'Boşluk', ArrowLeft: '←', ArrowRight: '→',
    ArrowUp: '↑', ArrowDown: '↓', Enter: '↵', Escape: 'Esc',
  })[key] ?? key).join(mac ? '' : '+');
}

export function shortcutGuides(mac: boolean) {
  const command = mac ? '⌘' : 'Ctrl+';
  const alt = mac ? '⌥' : 'Alt+';
  return [
    { title: 'Görevler', rows: [
      ['↓', 'Listeye geç'], ['J / K', 'Listede gez'], ['X', 'Tamamla'],
      ['↵', 'Tamamını göster'], ['E', 'Düzenle'], ['#', 'Etiketle düzenle'], ['⌫', 'Sil'],
      [`${command}Z`, 'Geri al'], [`${alt}← / →`, 'Etiket filtresi'],
      ['Esc', 'Girişe dön'], ['/', 'Ara'],
    ] },
    { title: 'Notlar', rows: [
      ['↵', 'Hızlı notu kaydet'], [`${command}↵`, 'Pencerede aç'],
      [`${command}N`, 'Yeni not'], [`${command}${mac ? '⇧' : 'Shift+'}N`, 'Yeni klasör'],
      [`${command}F`, 'Ara'], ['↑ / ↓', 'Gezginde gez'], ['→ / ←', 'Klasörü aç / kapat'],
      ['F2', 'Klasörü yeniden adlandır'], [`${command}${mac ? '⇧' : 'Shift+'}P`, 'Sabitle'],
      ['Esc', 'Gezgine dön'],
    ] },
    { title: 'Komut paleti', rows: [['↑ / ↓', 'Seç'], ['↵', 'Çalıştır'], ['Esc', 'Temizle / kapat']] },
  ];
}
