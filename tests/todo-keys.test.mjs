import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';

const keyEvent = (key, overrides = {}) => ({
  key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
  isComposing: false, repeat: false, ...overrides,
});

test('todo klavye eşlemeleri', async (t) => {
  const server = await createServer({
    configFile: false,
    appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: false },
  });
  try {
    const { todoKeyAction } = await server.ssrLoadModule('/lib/todo-keys.ts');
    const mappings = {
      j: 'next', ArrowDown: 'next', k: 'previous', ArrowUp: 'previous',
      Home: 'first', End: 'last', x: 'toggle', ' ': 'toggle',
      e: 'edit', Enter: 'edit', Backspace: 'delete', Delete: 'delete',
      '#': 'tag', Escape: 'composer',
    };

    await t.test('satır komutlarını eşler; Enter düzenler, Space tamamlar', () => {
      for (const [key, action] of Object.entries(mappings)) {
        assert.equal(todoKeyAction(keyEvent(key), 'row'), action, key);
      }
      for (const key of ['Tab', 'a', 'J', 'ArrowLeft', 'Unidentified', 'toString']) {
        assert.equal(todoKeyAction(keyEvent(key), 'row'), null, key);
      }
    });

    await t.test('yazı alanlarında, IME sırasında ve değiştirici tuşlarla çalışmaz', () => {
      for (const key of Object.keys(mappings)) {
        assert.equal(todoKeyAction(keyEvent(key), 'row', true), null, key);
        assert.equal(todoKeyAction(keyEvent(key), 'scope'), null, key);
        for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey', 'isComposing']) {
          // '#' itself is typed with Shift/Option, so those don't block it.
          if (key === '#' && (modifier === 'altKey' || modifier === 'shiftKey')) continue;
          assert.equal(todoKeyAction(keyEvent(key, { [modifier]: true }), 'row'), null, `${modifier}: ${key}`);
        }
      }
    });

    await t.test('basılı tutma yalnızca gezinmeyi tekrarlar', () => {
      for (const [key, action] of Object.entries(mappings)) {
        const expected = ['next', 'previous', 'first', 'last'].includes(action) ? action : null;
        assert.equal(todoKeyAction(keyEvent(key, { repeat: true }), 'row'), expected, key);
      }
    });

    await t.test('yalnızca boş composer üzerinde aşağı ok listeye geçer', () => {
      assert.equal(todoKeyAction(keyEvent('ArrowDown'), 'composer', true, true), 'first');
      assert.equal(todoKeyAction(keyEvent('ArrowDown'), 'composer', true, false), null);
      for (const key of Object.keys(mappings).filter((key) => key !== 'ArrowDown')) {
        assert.equal(todoKeyAction(keyEvent(key), 'composer', true, true), null, key);
      }
      for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey', 'isComposing']) {
        assert.equal(todoKeyAction(keyEvent('ArrowDown', { [modifier]: true }), 'composer', true, true), null);
      }
    });

    await t.test('Ctrl/Cmd+Z geri alır; yazı alanlarının yerel geri almasını korur', () => {
      for (const modifier of ['ctrlKey', 'metaKey']) {
        const event = keyEvent('z', { [modifier]: true });
        assert.equal(todoKeyAction(event, 'scope'), 'undo');
        assert.equal(todoKeyAction(event, 'row'), 'undo');
        assert.equal(todoKeyAction({ ...event, key: 'Z' }, 'scope'), 'undo');
        assert.equal(todoKeyAction(event, 'scope', true), null);
        assert.equal(todoKeyAction(event, 'composer', true, true), null);
        for (const blocked of ['altKey', 'shiftKey', 'isComposing', 'repeat']) {
          assert.equal(todoKeyAction({ ...event, [blocked]: true }, 'scope'), null, blocked);
        }
      }
      assert.equal(todoKeyAction(keyEvent('z'), 'scope'), null);
      assert.equal(todoKeyAction(keyEvent('z', { ctrlKey: true, metaKey: true }), 'scope'), null);
    });

    await t.test('# tuşu Shift veya Option ile basılsa da etiket düzenlemeyi açar', () => {
      assert.equal(todoKeyAction(keyEvent('#', { shiftKey: true }), 'row'), 'tag');
      assert.equal(todoKeyAction(keyEvent('#', { altKey: true }), 'row'), 'tag');
      assert.equal(todoKeyAction(keyEvent('x', { shiftKey: true }), 'row'), null);
    });

    await t.test('varsayılan t kısayolu uygulamanın tuş biçimiyle eşleşir', async () => {
      const { DEFAULT_SETTINGS } = await server.ssrLoadModule('/lib/defaults.ts');
      const { eventShortcut } = await server.ssrLoadModule('/lib/utils.ts');
      assert.equal(DEFAULT_SETTINGS.shortcuts.todoFocus, eventShortcut(keyEvent('t')));
    });
  } finally {
    await server.close();
  }
});
