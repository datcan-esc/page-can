import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

const site = (id) => ({ kind: 'site', id, name: `Site ${id}`, url: `https://${id}.example/`, shortcut: id, createdAt: 123 });
const folder = { kind: 'folder', id: 'folder', name: 'İş', shortcut: 'W', apps: [], createdAt: 456 };

test('favori adresleri ve klasöre atomik taşıma', async (t) => {
  const server = await createServer({
    configFile: false,
    appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: false },
  });
  try {
    const { favoriteSiteDetails, moveSitesIntoFavoriteFolder } = await server.ssrLoadModule('/lib/utils.ts');

    await t.test('yazılan ve yapıştırılan web adreslerinden önizleme ve kısa ad çıkarır', () => {
      assert.deepEqual(favoriteSiteDetails(' www.youtube.com/watch?v=123 '), {
        url: 'https://www.youtube.com/watch?v=123', name: 'youtube.com',
      });
      assert.deepEqual(favoriteSiteDetails('HTTP://Example.COM:8080/a?q=b#c'), {
        url: 'http://example.com:8080/a?q=b#c', name: 'example.com',
      });
      for (const value of ['localhost:3000', 'http://127.0.0.1:8080', 'https://[::1]/', 'https://örnek.com']) {
        assert.ok(favoriteSiteDetails(value), value);
      }
      assert.equal(favoriteSiteDetails(`${'a'.repeat(40)}.com`).name.length, 32);
    });

    await t.test('eksik, hatalı veya web dışı adresler için öneri üretmez', () => {
      for (const value of ['', '   ', 'youtube', 'https://', 'www.', 'example..com', '-example.com',
        'https://exa mple.com', 'https://user:pass@example.com', 'javascript:alert(1)', 'mailto:me@example.com',
        'file:///tmp/a', 'ftp://example.com', 'https://example.com:99999']) {
        assert.equal(favoriteSiteDetails(value), null, value);
      }
    });

    await t.test('seçilen siteleri sıraları ve kimlikleriyle taşır, kaynak veriyi değiştirmez', () => {
      const original = [site('a'), site('b'), site('c')];
      const snapshot = structuredClone(original);
      const result = moveSitesIntoFavoriteFolder(original, folder, ['c', 'a', 'a']);
      assert.deepEqual(original, snapshot);
      assert.deepEqual(result.map((item) => item.id), ['b', 'folder']);
      assert.deepEqual(result[1].apps, [
        { id: 'a', name: 'Site a', url: 'https://a.example/', createdAt: 123 },
        { id: 'c', name: 'Site c', url: 'https://c.example/', createdAt: 123 },
      ]);
      assert.equal(result[1].shortcut, 'W');
      assert.deepEqual(folder.apps, []);
    });

    await t.test('9 site sınırını uygular; eski veya klasör seçimlerini reddeder', () => {
      const sites = Array.from({ length: 10 }, (_, index) => site(String(index)));
      assert.equal(moveSitesIntoFavoriteFolder(sites, folder, sites.slice(0, 9).map((item) => item.id))[1].apps.length, 9);
      assert.throws(() => moveSitesIntoFavoriteFolder(sites, folder, sites.map((item) => item.id)), /9/);
      assert.throws(() => moveSitesIntoFavoriteFolder(sites, folder, ['missing']), /değişti/);
      assert.throws(() => moveSitesIntoFavoriteFolder([...sites, folder], folder, ['folder']), /değişti/);
      assert.deepEqual(moveSitesIntoFavoriteFolder(sites, folder, []), [...sites, folder]);
    });
  } finally {
    await server.close();
  }
});
