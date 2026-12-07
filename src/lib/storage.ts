import { WorkspaceState } from '../types/cv';

const DB_NAME = 'rest_cv_workspace_db';
const STORE_NAME = 'workspace_store';
const STATE_KEY = 'rest_cv_state_v1';
const LS_FALLBACK_KEY = 'rest_cv_state_fallback_v1';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

export async function loadWorkspaceFromBrowser(): Promise<WorkspaceState | null> {
  try {
    const db = await openDB();
    const result = await new Promise<WorkspaceState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve((req.result as WorkspaceState) || null);
      req.onerror = () => reject(req.error);
    });
    if (result && Array.isArray(result.profiles)) {
      return result;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceState;
      if (parsed && Array.isArray(parsed.profiles)) {
        return parsed;
      }
    }
  } catch {
    // Ignore parse errors
  }

  return null;
}

export async function saveWorkspaceToBrowser(state: WorkspaceState): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Fallback handled below
  }

  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in fallback
  }
}

// PC Local Disk Storage via File System Access API (with universal file fallback)
export interface FileSystemFileHandleLike {
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<{
    write: (data: string) => Promise<void>;
    close: () => Promise<void>;
  }>;
}

interface WindowWithFS extends Window {
  showSaveFilePicker?: (options?: unknown) => Promise<FileSystemFileHandleLike>;
  showOpenFilePicker?: (options?: unknown) => Promise<FileSystemFileHandleLike[]>;
}

export function supportsDirectPCFileSync(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as WindowWithFS;
  return typeof w.showSaveFilePicker === 'function' && typeof w.showOpenFilePicker === 'function';
}

export async function pickAndSavePCWorkspaceFile(
  state: WorkspaceState
): Promise<{ handle: FileSystemFileHandleLike | null; fileName: string; method: 'fs-api' | 'download' }> {
  const payload = JSON.stringify(state, null, 2);
  const w = window as WindowWithFS;

  if (typeof w.showSaveFilePicker === 'function') {
    try {
      const handle = await w.showSaveFilePicker({
        suggestedName: 'rest-cv-workspace.restcv.json',
        types: [
          {
            description: 'Rest CV Workspace File',
            accept: { 'application/json': ['.json', '.restcv.json'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(payload);
      await writable.close();
      return { handle, fileName: handle.name, method: 'fs-api' };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      // Fall back to standard download if iframe blocks FS Access API
    }
  }

  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `rest-cv-workspace-${new Date().toISOString().slice(0, 10)}.restcv.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return { handle: null, fileName: a.download, method: 'download' };
}

export async function writeToLinkedPCFile(
  handle: FileSystemFileHandleLike,
  state: WorkspaceState
): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify(state, null, 2));
  await writable.close();
}

export async function openPCWorkspaceFile(): Promise<{
  state: WorkspaceState;
  handle: FileSystemFileHandleLike | null;
  fileName: string;
}> {
  const w = window as WindowWithFS;
  if (typeof w.showOpenFilePicker === 'function') {
    try {
      const [handle] = await w.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'Rest CV Workspace JSON',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });
      const file = await handle.getFile();
      const text = await file.text();
      const parsed = validateWorkspaceJson(text);
      return { state: parsed, handle, fileName: file.name };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      // Fall back to input file picker below
    }
  }

  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        reject(new DOMException('File selection cancelled', 'AbortError'));
        return;
      }
      try {
        const text = await file.text();
        const parsed = validateWorkspaceJson(text);
        resolve({ state: parsed, handle: null, fileName: file.name });
      } catch (e) {
        reject(e);
      }
    };
    input.click();
  });
}

export function validateWorkspaceJson(rawText: string): WorkspaceState {
  const parsed = JSON.parse(rawText) as Partial<WorkspaceState>;
  if (!parsed || !Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
    throw new Error('Invalid Rest CV workspace file: missing profiles array.');
  }
  return {
    schemaVersion: parsed.schemaVersion || 1,
    profiles: parsed.profiles,
    applications: Array.isArray(parsed.applications) ? parsed.applications : [],
    activeProfileId: parsed.activeProfileId || parsed.profiles[0].id,
    activeApplicationId: parsed.activeApplicationId || null,
    aiPreference: parsed.aiPreference === 'ai' ? 'ai' : 'offline',
    lastSavedAt: parsed.lastSavedAt || new Date().toISOString(),
  };
}
