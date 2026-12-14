import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

async function createBackupHarness(initialState = {}) {
  const state = {
    local: structuredClone(initialState.local ?? {}),
    sync: structuredClone(initialState.sync ?? {}),
    storageGets: { local: [], sync: [] },
  };
  const assets = new Map();
  if (initialState.wallpaper) assets.set('wallpaper', initialState.wallpaper);
  const previousIndexedDB = globalThis.indexedDB;
  globalThis.__pageCanStorageTestState = state;
  globalThis.indexedDB = {
    open(name) {
      assert.equal(name, 'page-can-assets');
      const request = {};
      queueMicrotask(() => {
        request.result = {
          transaction(storeName) {
            assert.equal(storeName, 'assets');
            const transaction = {
              objectStore() {
                return {
                  get(key) {
                    const result = {};
                    queueMicrotask(() => {
                      result.result = assets.get(key);
                      result.onsuccess();
                    });
                    return result;
                  },
                  put(value, key) {
                    assets.set(key, value);
                    queueMicrotask(() => transaction.oncomplete());
                  },
                  delete(key) {
                    assets.delete(key);
                    queueMicrotask(() => transaction.oncomplete());
                  },
                };
              },
            };
            return transaction;
          },
          close() {},
        };
        request.onsuccess();
      });
      return request;
    },
  };

  const server = await createServer({
    configFile: false,
    appType: 'custom',
    resolve: {
      alias: {
        'wxt/browser': fileURLToPath(new URL('./browser.mock.mjs', import.meta.url)),
      },
    },
    server: { middlewareMode: true, hmr: false, ws: false },
  });
  const backup = await server.ssrLoadModule('/lib/backup.ts');
  return {
    state,
    assets,
    backup,
    async close() {
      await server.close();
      delete globalThis.__pageCanStorageTestState;
      if (previousIndexedDB === undefined) {
        delete globalThis.indexedDB;
      } else {
        globalThis.indexedDB = previousIndexedDB;
      }
    },
  };
}

test('JSON yedekleme ve geri yükleme', async (t) => {
  await t.test('tüm storage anahtarlarını ve duvar kâğıdını kayıpsız geri yükler', async () => {
    const bytes = Uint8Array.from({ length: 2_000_000 }, (_, index) => index % 256);
    const initialState = {
      sync: { settings: { theme: { mode: 'dark' } }, futureSetting: [true, null, 3] },
      local: {
        favorites: [{ id: 'site', name: 'Türkçe ıİşğüöç', url: 'https://example.com' }],
        todos: [{ id: 'legacy', title: 'Eski görev' }],
        activeTodos: [{ id: 'active', title: 'Açık görev' }],
        completedTodos: [{ id: 'done', title: 'Tamamlandı', completed: true }],
        todoTags: [{ id: 'tag', name: 'İş' }],
        pomodoroState: { mode: 'focus', remainingSec: 120 },
        dailyStats: [{ date: '2020-01-01', focusSeconds: 90 }],
        scratchpadText: 'Birinci satır\nİkinci satır',
        notesUiState: { lastCategory: 'Notlar', futureField: true },
        'notes:future': { nested: ['Değiştirmeden sakla', null, false] },
        futureData: { version: 9 },
      },
      wallpaper: new Blob([bytes], { type: 'image/webp' }),
    };
    const harness = await createBackupHarness(initialState);
    try {
      const file = await harness.backup.createBackup();
      assert.equal(file.app, 'page-can');
      assert.equal(file.format, 1);
      assert.equal(new Date(file.createdAt).toISOString(), file.createdAt);
      assert.deepEqual(file.sync, initialState.sync);
      assert.deepEqual(file.local, initialState.local);
      assert.equal(file.wallpaper, `data:image/webp;base64,${Buffer.from(bytes).toString('base64')}`);

      const parsed = harness.backup.parseBackup(JSON.stringify(file));
      assert.deepEqual(parsed, file);
      harness.state.sync = { staleSetting: true };
      harness.state.local = { staleData: true, 'notes:stale': 'sil' };
      harness.assets.set('wallpaper', new Blob(['Eski görsel']));
      harness.assets.set('unrelated', 'koru');
      await harness.backup.restoreBackup(parsed);

      assert.deepEqual(harness.state.sync, initialState.sync);
      assert.deepEqual(harness.state.local, initialState.local);
      const restoredWallpaper = harness.assets.get('wallpaper');
      assert.equal(restoredWallpaper.type, 'image/webp');
      assert.deepEqual(new Uint8Array(await restoredWallpaper.arrayBuffer()), bytes);
      assert.equal(harness.assets.get('unrelated'), 'koru');
      const roundTrip = await harness.backup.createBackup();
      assert.deepEqual({ ...roundTrip, createdAt: file.createdAt }, file);
    } finally {
      await harness.close();
    }
  });

  await t.test('boş yedek storage alanlarını ve mevcut duvar kâğıdını temizler', async () => {
    const harness = await createBackupHarness();
    try {
      const file = harness.backup.parseBackup(JSON.stringify(await harness.backup.createBackup()));
      assert.equal(Object.hasOwn(file, 'wallpaper'), false);
      harness.state.sync = { old: true };
      harness.state.local = { old: true };
      harness.assets.set('wallpaper', new Blob(['Eski görsel']));
      harness.assets.set('unrelated', 'koru');

      await harness.backup.restoreBackup(file);
      assert.deepEqual(harness.state.sync, {});
      assert.deepEqual(harness.state.local, {});
      assert.equal(harness.assets.has('wallpaper'), false);
      assert.equal(harness.assets.get('unrelated'), 'koru');
    } finally {
      await harness.close();
    }
  });

  await t.test('geçersiz JSON, üst alanlar, sürüm, tarih ve görsel verisini reddeder', async () => {
    const harness = await createBackupHarness();
    try {
      const valid = await harness.backup.createBackup();
      const invalidValues = [
        null, [], true, 'page-can', {},
        { ...valid, app: 'other-app' },
        { ...valid, app: undefined },
        { ...valid, format: 2 },
        { ...valid, format: '1' },
        { ...valid, createdAt: undefined },
        { ...valid, createdAt: 123 },
        { ...valid, createdAt: 'bugün' },
        { ...valid, createdAt: '2026-02-30T00:00:00.000Z' },
        { ...valid, sync: undefined },
        { ...valid, sync: null },
        { ...valid, sync: [] },
        { ...valid, sync: 'settings' },
        { ...valid, local: undefined },
        { ...valid, local: null },
        { ...valid, local: [] },
        { ...valid, local: 1 },
        { ...valid, unexpected: true },
        { ...valid, wallpaper: null },
        { ...valid, wallpaper: {} },
        { ...valid, wallpaper: '' },
        { ...valid, wallpaper: 'https://example.com/image.webp' },
        { ...valid, wallpaper: 'data:image/webp,plain-text' },
        { ...valid, wallpaper: 'data:image/webp;base64,!!!=' },
        { ...valid, wallpaper: 'data:image/webp;base64,YQ=' },
        { ...valid, wallpaper: 'data:image/webp;base64,YR==' },
      ];
      for (const value of invalidValues) {
        assert.throws(() => harness.backup.parseBackup(JSON.stringify(value)), /Geçersiz|geçersiz/);
      }
      for (const text of ['', '{', '{"app":', 'undefined']) {
        assert.throws(() => harness.backup.parseBackup(text), /Geçerli bir JSON dosyası seçin/);
      }
      assert.throws(
        () => harness.backup.parseBackup(JSON.stringify({ ...valid, local: { huge: 'NUMBER' } })
          .replace('"NUMBER"', '1e400')),
        /Geçersiz/,
      );
    } finally {
      await harness.close();
    }
  });

  await t.test('doğrudan geçersiz geri yükleme mevcut veriye dokunmaz', async () => {
    const harness = await createBackupHarness({
      sync: { settings: { theme: 'dark' } },
      local: { notesData: 'koru' },
      wallpaper: new Blob(['Görsel'], { type: 'image/webp' }),
    });
    try {
      const before = await harness.backup.createBackup();
      await assert.rejects(
        harness.backup.restoreBackup({ ...before, wallpaper: 'geçersiz' }),
        /geçersiz/,
      );
      await assert.rejects(harness.backup.restoreBackup({ ...before, local: [] }), /Geçersiz/);
      assert.deepEqual(harness.state.sync, before.sync);
      assert.deepEqual(harness.state.local, before.local);
      assert.equal(await harness.assets.get('wallpaper').text(), 'Görsel');
    } finally {
      await harness.close();
    }
  });
});
