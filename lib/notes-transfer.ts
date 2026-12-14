import { exportPlan, type NotesStore } from './notes-store';

/**
 * Folder export. This is the only place that touches the real file system and
 * it is always an explicit user action, so the browser's directory permission
 * prompt only appears when the user asks for it.
 */

type PickerWindow = Window & {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: 'documents';
  }) => Promise<FileSystemDirectoryHandle>;
};

export function supportsFolderAccess(): boolean {
  return typeof (window as PickerWindow).showDirectoryPicker === 'function';
}

export async function pickFolder(mode: 'read' | 'readwrite', id: string): Promise<FileSystemDirectoryHandle | null> {
  const picker = (window as PickerWindow).showDirectoryPicker;
  if (!picker) throw new Error('Bu tarayıcı klasör erişimini desteklemiyor.');
  try {
    return await picker.call(window, { id, mode, startIn: 'documents' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return null;
    throw error;
  }
}

async function writeFile(directory: FileSystemDirectoryHandle, name: string, text: string) {
  const handle = await directory.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  try {
    await writable.write(text);
    await writable.close();
  } catch (error) {
    await writable.abort().catch(() => undefined);
    throw error;
  }
}

/**
 * Writes every note into `<chosen>/page-can-notlar-YYYY-MM-DD/`, so an export
 * never overwrites the user's other files or a previous export.
 */
export async function exportNotesToFolder(
  root: FileSystemDirectoryHandle,
  store: NotesStore,
  now = new Date(),
): Promise<{ folderName: string; count: number }> {
  const stamp = now.toISOString().slice(0, 10);
  let folderName = `page-can-notlar-${stamp}`;
  for (let index = 2; await hasEntry(root, folderName); index += 1) {
    folderName = `page-can-notlar-${stamp} (${index})`;
  }
  const target = await root.getDirectoryHandle(folderName, { create: true });
  const subfolders = new Map<string, FileSystemDirectoryHandle>();
  const plan = exportPlan(store);
  for (const item of plan) {
    let directory = target;
    if (item.folder) {
      directory = subfolders.get(item.folder)
        ?? await target.getDirectoryHandle(item.folder, { create: true });
      subfolders.set(item.folder, directory);
    }
    await writeFile(directory, item.fileName, item.body);
  }
  return { folderName, count: plan.length };
}

async function hasEntry(directory: FileSystemDirectoryHandle, name: string): Promise<boolean> {
  try {
    await directory.getDirectoryHandle(name);
    return true;
  } catch {
    return false;
  }
}
