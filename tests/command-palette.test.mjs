import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

test('komut paleti sıralaması', async (t) => {
  const server = await createServer({
    configFile: false,
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false },
  });
  const { rankPalette, scoreItem, normalizeSearch } = await server.ssrLoadModule('/lib/command-palette.ts');
  const item = (group, title, extra = {}) => ({ id: `${group}:${title}`, group, title, icon: 'x', run() {}, ...extra });
  t.after(() => server.close());

  await t.test('Türkçe karakterleri ve büyük/küçük harfi yok sayar', () => {
    assert.equal(normalizeSearch('İŞ Günlüğü'), 'is gunlugu');
    assert.ok(scoreItem({ title: 'Alışveriş listesi' }, 'alisveris') > 0);
    assert.ok(scoreItem({ title: 'Odak sayacını başlat', keywords: 'pomodoro' }, 'pomo') > 0);
  });

  await t.test('başlangıç eşleşmesi içerik eşleşmesinden önce gelir', () => {
    assert.ok(scoreItem({ title: 'Notlar' }, 'not') > scoreItem({ title: 'Yeni not' }, 'not'));
    assert.ok(scoreItem({ title: 'Yeni not' }, 'not') > scoreItem({ title: 'Ayarlar', subtitle: 'not' }, 'not'));
    assert.equal(scoreItem({ title: 'GitHub' }, 'zzz'), 0);
  });

  await t.test('en iyi eşleşmenin grubu öne çıkar', () => {
    const groups = rankPalette([
      item('Eylemler', 'Ayarları aç'),
      item('Yer imleri', 'GitHub', { subtitle: 'github.com' }),
      item('Hızlı ekle', 'Görev ekle: github'),
    ], 'github');
    assert.deepEqual(groups.map((group) => group.group), ['Yer imleri', 'Hızlı ekle']);
  });

  await t.test('cümle yazınca hızlı ekle, zayıf eşleşmelerin önüne geçer', () => {
    const groups = rankPalette([
      item('Eylemler', 'Yeni görev ekle'),
      item('Hızlı ekle', 'Görev ekle: ygek'),
    ], 'ygek');
    assert.equal(scoreItem({ title: 'Yeni görev ekle' }, 'ygek'), 15);
    assert.deepEqual(groups.map((group) => group.group), ['Hızlı ekle', 'Eylemler']);
  });

  await t.test('boş sorguda yalnızca eylemler, favoriler ve notlar görünür', () => {
    const groups = rankPalette([
      item('Eylemler', 'Ayarlar'),
      item('Yer imleri', 'GitHub'),
      item('Görevler', 'Rapor'),
      ...Array.from({ length: 6 }, (_, index) => item('Notlar', `Not ${index}`)),
    ], '');
    assert.deepEqual(groups.map((group) => group.group), ['Eylemler', 'Notlar']);
    assert.equal(groups[1].items.length, 3);
  });
});
