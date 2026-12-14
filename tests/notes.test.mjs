import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

async function createNotesHarness(local = {}) {
  globalThis.__pageCanStorageTestState = {
    local: structuredClone(local),
    sync: {},
    bookmarks: { recent: [], tree: [] },
    calls: { getRecent: 0, getTree: 0 },
    storageGets: { local: [], sync: [] },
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
  const notes = await server.ssrLoadModule('/lib/notes-store.ts');
  return { notes, state: globalThis.__pageCanStorageTestState, close: () => server.close() };
}

test('not deposu', async (t) => {
  const harness = await createNotesHarness();
  const { notes } = harness;
  t.after(() => harness.close());

  await t.test('başlık ilk dolu satırdan gelir, boş not "Yeni not" olur', () => {
    assert.equal(notes.noteTitle({ body: '\n\n  # Alışveriş  \nsüt\nekmek' }), 'Alışveriş');
    assert.equal(notes.noteTitle({ body: '   \n' }), 'Yeni not');
    assert.equal(notes.notePreview({ body: 'Başlık\nsüt\n\nekmek' }), 'süt ekmek');
  });

  await t.test('aynı başlıklı notlar çakışmaz: kimlik id ile tutulur', () => {
    let store = structuredClone(notes.EMPTY_NOTES_STORE);
    const first = notes.createNote(store, { body: 'Plan', now: 1 });
    store = first.store;
    const second = notes.createNote(store, { body: 'Plan', now: 2 });
    store = second.store;
    assert.notEqual(first.note.id, second.note.id);
    assert.equal(store.notes.length, 2);
    store = notes.updateNote(store, first.note.id, { body: 'Plan v2' }, 3);
    assert.deepEqual(store.notes.map((note) => note.body).sort(), ['Plan', 'Plan v2']);
  });

  await t.test('sabitlenenler önce, sonra en son düzenlenen', () => {
    const list = [
      { id: 'a', body: 'a', folderId: null, pinned: false, createdAt: 1, updatedAt: 30 },
      { id: 'b', body: 'b', folderId: null, pinned: true, createdAt: 1, updatedAt: 10 },
      { id: 'c', body: 'c', folderId: null, pinned: false, createdAt: 1, updatedAt: 20 },
    ];
    assert.deepEqual(notes.sortNotes(list).map((note) => note.id), ['b', 'a', 'c']);
  });

  await t.test('sabitleme sırayı tarih açısından değiştirmez', () => {
    let { store, note } = notes.createNote(structuredClone(notes.EMPTY_NOTES_STORE), { body: 'x', now: 5 });
    store = notes.updateNote(store, note.id, { pinned: true }, 99);
    assert.equal(store.notes[0].updatedAt, 5);
    assert.equal(store.notes[0].pinned, true);
  });

  await t.test('klasör silinince notlar silinmez, klasörsüze geçer', () => {
    let store = structuredClone(notes.EMPTY_NOTES_STORE);
    const folder = notes.createFolder(store, '  İş  ');
    store = folder.store;
    assert.equal(folder.folder.name, 'İş');
    store = notes.createNote(store, { body: 'toplantı', folderId: folder.folder.id }).store;
    store = notes.deleteFolder(store, folder.folder.id);
    assert.equal(store.folders.length, 0);
    assert.equal(store.notes[0].folderId, null);
  });

  await t.test('bozuk veriyi güvenli biçimde normalize eder', () => {
    const store = notes.normalizeNotesStore({
      notes: [
        { id: 'n1', body: 'a\r\nb', folderId: 'yok', createdAt: 'x' },
        { id: 'n1', body: 'kopya' },
        { body: 'id yok' },
        null,
      ],
      folders: [{ id: 'f1', name: '', color: 'mor' }],
      lastNoteId: 'silinmiş',
    });
    assert.equal(store.notes.length, 1);
    assert.equal(store.notes[0].body, 'a\nb');
    assert.equal(store.notes[0].folderId, null);
    assert.deepEqual(store.folders, [{ id: 'f1', name: 'Yeni klasör', color: 'neutral' }]);
    assert.equal(store.lastNoteId, null);
  });

  await t.test('başka sekmeden gelen değişiklikte, yazılan not korunur', () => {
    const base = { version: 1, folders: [], lastNoteId: null };
    const local = { ...base, notes: [{ id: 'a', body: 'yerel', folderId: null, pinned: false, createdAt: 1, updatedAt: 20 }] };
    const remote = {
      ...base,
      notes: [
        { id: 'a', body: 'uzak', folderId: null, pinned: false, createdAt: 1, updatedAt: 10 },
        { id: 'b', body: 'yeni', folderId: null, pinned: false, createdAt: 1, updatedAt: 15 },
      ],
    };
    const merged = notes.mergeRemoteStore(remote, local, 'a');
    assert.equal(merged.notes.find((note) => note.id === 'a').body, 'yerel');
    assert.ok(merged.notes.some((note) => note.id === 'b'));
    assert.equal(notes.mergeRemoteStore(remote, local, null), remote);
  });

  await t.test('dışa aktarmada aynı başlıklar benzersiz dosya adı alır', () => {
    let store = structuredClone(notes.EMPTY_NOTES_STORE);
    const folder = notes.createFolder(store, 'İş/Özel');
    store = folder.store;
    store = notes.createNote(store, { body: 'Plan', now: 1 }).store;
    store = notes.createNote(store, { body: 'plan', now: 2 }).store;
    store = notes.createNote(store, { body: 'a:b?', folderId: folder.folder.id, now: 3 }).store;
    const plan = notes.exportPlan(store);
    const loose = plan.filter((item) => !item.folder).map((item) => item.fileName).sort();
    assert.deepEqual(loose, ['Plan (2).md', 'plan.md']);
    const inFolder = plan.find((item) => item.folder);
    assert.equal(inFolder.folder, 'İş Özel');
    assert.equal(inFolder.fileName, 'a b.md');
  });

  await t.test('kaydeder ve tekrar yükler', async () => {
    const { store } = notes.createNote(structuredClone(notes.EMPTY_NOTES_STORE), { body: 'kalıcı' });
    await notes.saveNotesStore(store);
    assert.ok(harness.state.local.notesStore);
    const loaded = await notes.loadNotesStore();
    assert.equal(loaded.notes[0].body, 'kalıcı');
    assert.equal(loaded.lastNoteId, store.notes[0].id);
  });
});

test('not ağacı', async (t) => {
  const server = await createServer({
    configFile: false,
    appType: 'custom',
    resolve: { alias: { 'wxt/browser': fileURLToPath(new URL('./browser.mock.mjs', import.meta.url)) } },
    server: { middlewareMode: true, hmr: false, ws: false },
  });
  t.after(() => server.close());
  const { buildNotesTree } = await server.ssrLoadModule('/lib/notes-tree.ts');
  const note = (id, body, folderId = null, updatedAt = 1, pinned = false) =>
    ({ id, body, folderId, pinned, createdAt: 1, updatedAt });
  const store = {
    folders: [{ id: 'f2', name: 'Zeta', color: 'neutral' }, { id: 'f1', name: 'Alfa', color: 'blue' }],
    notes: [
      note('a', 'Alfa notu', 'f1', 5),
      note('b', 'Beta', 'f1', 9),
      note('c', 'Gevşek not', null, 3),
      note('d', 'Zeta içi', 'f2', 4),
      note('e', 'Sabit', null, 1, true),
    ],
  };
  const shape = (rows) => rows.map((row) => (row.kind === 'folder'
    ? `[${row.folder.name}${row.expanded ? ' v' : ' >'} ${row.count}]`
    : `${'  '.repeat(row.depth)}${row.note.id}`));

  await t.test('klasörler önce ve alfabetik; kapalı klasörün notları görünmez', () => {
    assert.deepEqual(shape(buildNotesTree(store, new Set())), ['[Alfa > 2]', '[Zeta > 1]', 'e', 'c']);
  });

  await t.test('açık klasörde notlar sabitlenen ve en yeni önce, girintili', () => {
    assert.deepEqual(shape(buildNotesTree(store, new Set(['f1']))), ['[Alfa v 2]', '  b', '  a', '[Zeta > 1]', 'e', 'c']);
  });

  await t.test('arama eşleşen klasörleri açar, eşleşmeyenleri gizler', () => {
    assert.deepEqual(shape(buildNotesTree(store, new Set(), 'ici')), ['[Zeta v 1]', '  d']);
    assert.deepEqual(shape(buildNotesTree(store, new Set(), 'alfa')), ['[Alfa v 2]', '  b', '  a']);
    assert.deepEqual(shape(buildNotesTree(store, new Set(), 'gevsek')), ['c']);
  });
});
