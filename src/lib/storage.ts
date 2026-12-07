import {
  ApplicationStatus,
  MasterProfile,
  TailoredApplication,
  WorkspaceState,
} from '../types/cv';
import {
  MAX_UPLOAD_BYTES,
  normalizeCVData,
  safeJsonParse,
  sanitizeHexColor,
} from './sanitize';

const VALID_STATUSES = new Set<ApplicationStatus>(['draft', 'applied', 'interview', 'offer', 'archived']);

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
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1500);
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
      if (file.size > MAX_UPLOAD_BYTES) {
        throw new Error('Workspace file exceeds the 10 MB size limit.');
      }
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
      if (file.size > MAX_UPLOAD_BYTES) {
        reject(new Error('Workspace file exceeds the 10 MB size limit.'));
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
  const parsed = safeJsonParse<Partial<WorkspaceState>>(rawText);
  if (!parsed || !Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
    throw new Error('Invalid Rest CV workspace file: missing profiles array.');
  }

  const now = new Date().toISOString();
  const normalizedProfiles: MasterProfile[] = parsed.profiles
    .filter((p) => p && typeof p === 'object')
    .slice(0, 50)
    .map((p, idx) => ({
      id: typeof p.id === 'string' && p.id.trim() ? p.id.slice(0, 64) : `prof-${idx + 1}`,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.slice(0, 80) : `Career Profile ${idx + 1}`,
      focusRole: typeof p.focusRole === 'string' ? p.focusRole.slice(0, 140) : '',
      createdAt: typeof p.createdAt === 'string' ? p.createdAt : now,
      updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : now,
      cv: normalizeCVData(p.cv),
    }));

  if (normalizedProfiles.length === 0) {
    throw new Error('Invalid Rest CV workspace file: no valid profiles found.');
  }

  const profileIds = new Set(normalizedProfiles.map((p) => p.id));
  const rawApps = Array.isArray(parsed.applications) ? parsed.applications : [];
  const normalizedApps: TailoredApplication[] = rawApps
    .filter((a) => a && typeof a === 'object')
    .slice(0, 200)
    .map((a, idx) => {
      const normalizedCV = normalizeCVData(a.cv);
      const validStatus =
        typeof a.status === 'string' && VALID_STATUSES.has(a.status as ApplicationStatus)
          ? (a.status as ApplicationStatus)
          : 'draft';
      const safeVersions = Array.isArray(a.versions)
        ? a.versions.slice(0, 50).map((v, vIdx) => ({
            id: typeof v?.id === 'string' && v.id ? v.id.slice(0, 64) : `ver-${vIdx + 1}`,
            label: typeof v?.label === 'string' ? v.label.slice(0, 120) : `Version ${vIdx + 1}`,
            createdAt: typeof v?.createdAt === 'string' ? v.createdAt : now,
            templateId: typeof v?.templateId === 'string' ? v.templateId.slice(0, 60) : 'swiss-minimal',
            atsScore: typeof v?.atsScore === 'number' && Number.isFinite(v.atsScore) ? v.atsScore : 0,
            cv: normalizeCVData(v?.cv),
            source: (v?.source === 'ai' || v?.source === 'manual' || v?.source === 'restore' ? v.source : 'auto') as
              | 'auto'
              | 'manual'
              | 'ai'
              | 'restore',
          }))
        : [];

      return {
        id: typeof a.id === 'string' && a.id.trim() ? a.id.slice(0, 64) : `app-${idx + 1}`,
        profileId:
          typeof a.profileId === 'string' && profileIds.has(a.profileId)
            ? a.profileId
            : normalizedProfiles[0].id,
        company: typeof a.company === 'string' ? a.company.slice(0, 140) : 'Target Company',
        roleTitle: typeof a.roleTitle === 'string' ? a.roleTitle.slice(0, 160) : 'Target Role',
        jobDescription: typeof a.jobDescription === 'string' ? a.jobDescription.slice(0, 20000) : '',
        status: validStatus,
        appliedAt: typeof a.appliedAt === 'string' ? a.appliedAt : undefined,
        notes: typeof a.notes === 'string' ? a.notes.slice(0, 5000) : '',
        templateId: typeof a.templateId === 'string' ? a.templateId.slice(0, 60) : 'swiss-minimal',
        paperSize: a.paperSize === 'letter' ? 'letter' : 'a4',
        pageMode: a.pageMode === 'single' ? 'single' : 'multi',
        accentColor: sanitizeHexColor(a.accentColor),
        fontScale:
          a.fontScale === 'compact' || a.fontScale === 'relaxed' ? a.fontScale : 'standard',
        tailoringMode: a.tailoringMode === 'ai' ? 'ai' : 'offline',
        cv: normalizedCV,
        atsReport:
          a.atsReport && typeof a.atsReport === 'object' && typeof a.atsReport.overallScore === 'number'
            ? a.atsReport
            : {
                overallScore: 0,
                keywordCoverage: 0,
                quantifiedBulletRatio: 0,
                actionVerbRatio: 0,
                matchedKeywords: [],
                missingKeywords: [],
                sectionScores: [],
                tips: [],
                jdWordCount: 0,
                analyzedAt: now,
              },
        coverLetter:
          a.coverLetter && typeof a.coverLetter === 'object'
            ? {
                recipient:
                  typeof a.coverLetter.recipient === 'string'
                    ? a.coverLetter.recipient.slice(0, 140)
                    : 'Hiring Team',
                subject: typeof a.coverLetter.subject === 'string' ? a.coverLetter.subject.slice(0, 240) : '',
                body: typeof a.coverLetter.body === 'string' ? a.coverLetter.body.slice(0, 10000) : '',
                tone:
                  a.coverLetter.tone === 'narrative' || a.coverLetter.tone === 'formal'
                    ? a.coverLetter.tone
                    : 'concise',
                updatedAt: typeof a.coverLetter.updatedAt === 'string' ? a.coverLetter.updatedAt : now,
              }
            : {
                recipient: 'Hiring Team',
                subject: '',
                body: '',
                tone: 'concise',
                updatedAt: now,
              },
        versions: safeVersions,
        createdAt: typeof a.createdAt === 'string' ? a.createdAt : now,
        updatedAt: typeof a.updatedAt === 'string' ? a.updatedAt : now,
      };
    });

  const activeProfileId =
    typeof parsed.activeProfileId === 'string' && profileIds.has(parsed.activeProfileId)
      ? parsed.activeProfileId
      : normalizedProfiles[0].id;
  const activeApplicationId =
    typeof parsed.activeApplicationId === 'string' &&
    normalizedApps.some((a) => a.id === parsed.activeApplicationId)
      ? parsed.activeApplicationId
      : normalizedApps[0]?.id || null;

  return {
    schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : 1,
    profiles: normalizedProfiles,
    applications: normalizedApps,
    activeProfileId,
    activeApplicationId,
    aiPreference: parsed.aiPreference === 'ai' ? 'ai' : 'offline',
    lastSavedAt: typeof parsed.lastSavedAt === 'string' ? parsed.lastSavedAt : now,
  };
}
