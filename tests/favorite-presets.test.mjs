import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

test('hızlı favori ekleme', async (t) => {
  const server = await createServer({
    configFile: false,
    appType: 'custom',
    resolve: { alias: { 'wxt/browser': fileURLToPath(new URL('./browser.mock.mjs', import.meta.url)) } },
    server: { middlewareMode: true, hmr: false, ws: false },
  });
  t.after(() => server.close());
  const presets = await server.ssrLoadModule('/lib/favorite-presets.ts');
  const { FAVORITE_PRESETS, addPresetFavorites, hasPresetSite, iconOverrideFor } = presets;
  const site = (id, url) => ({ kind: 'site', id, name: id, url, shortcut: '', createdAt: 1 });

  await t.test('istenen 9 site sırasıyla tanımlı', () => {
    assert.deepEqual(FAVORITE_PRESETS.map((p) => p.name),
      ['YouTube', 'YT Music', 'Reddit', 'GitHub', 'Claude', 'ChatGPT', 'Drive', 'Gmail', 'Outlook']);
  });

  await t.test('aynı alan adı zaten varsa (klasör içinde bile) tekrar eklemez', () => {
    const existing = [
      site('gh', 'https://github.com/settings'),
      { kind: 'folder', id: 'f', name: 'Google', shortcut: '', createdAt: 1, apps: [{ id: 'a', name: 'Gmail', url: 'https://mail.google.com/mail/u/0', createdAt: 1 }] },
    ];
    const github = FAVORITE_PRESETS.find((p) => p.id === 'github');
    const gmail = FAVORITE_PRESETS.find((p) => p.id === 'gmail');
    assert.equal(hasPresetSite(existing, github), true);
    assert.equal(hasPresetSite(existing, gmail), true);
    const next = addPresetFavorites(existing, FAVORITE_PRESETS);
    assert.equal(next.length, existing.length + 7);
    assert.equal(next.filter((f) => f.kind === 'site' && f.url.includes('github.com')).length, 1);
  });

  await t.test('15 favori sınırını aşmaz', () => {
    const many = Array.from({ length: 13 }, (_, i) => site(`s${i}`, `https://site${i}.example/`));
    assert.equal(addPresetFavorites(many, FAVORITE_PRESETS).length, 15);
  });

  await t.test('Outlook için kalıcı ikon adresi kullanılır', () => {
    assert.equal(iconOverrideFor('https://outlook.live.com/mail/0/'), 'https://outlook.live.com/owa/favicon.ico');
    assert.equal(iconOverrideFor('https://github.com/'), '');
  });
});
