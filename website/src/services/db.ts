import {
  AppSettings,
  AudioNoteEntity,
  BookmarkEntity,
  DocumentEntity,
  DocumentTagCrossRef,
  FlashcardEntity,
  FolderEntity,
  PageAnnotation,
  PageBackgroundSpec,
  PageLayoutConfig,
  PageOcrEntity,
  PenPresetEntity,
  SavedSignatureEntity,
  StudySessionEntity,
  TagEntity,
  VersionSnapshotEntity,
} from '../types/models';
import { PresetInkPalette, PresetHighlighterPalette, migrateThemeId } from '../theme/themes';

const DB_NAME = 'SlateNotePdfDB';
const DB_VERSION = 1;
const SETTINGS_KEY = 'slate_app_settings_v1';

export const DefaultAppSettings: AppSettings = {
  themeMode: 'LIGHT',
  selectedPaletteId: 'sage', // Android default
  highContrast: false,
  language: 'ENGLISH', // Android default
  defaultPenStyle: 'BALLPOINT',
  defaultPenColor: 0xff2563eb | 0,
  defaultPenWidth: 3.5,
  defaultPenOpacity: 1,
  saveMode: 'EDITABLE',
  autoSaveEnabled: true,
  autoSaveIntervalSec: 15,
  keepBackupBeforeReplace: true,
  palmRejection: true,
  stylusOnlyMode: false,
  stylusButtonAction: 'ERASER',
  handwritingSmoothing: true,
  scribbleToErase: true,
  shapeRecognition: true,
  oneHandedMode: false,
  leftHandedMode: false,
  largeButtonsMode: false,
  fontScale: 1,
  uiScale: 1,
  recycleBinDays: 30,
  maxVersionHistory: 10,
  appLockEnabled: false,
  pinHash: '',
  blockScreenshots: false,
  recentColors: [0xff0f172a | 0, 0xff2563eb | 0, 0xffdc2626 | 0, 0xff16a34a | 0],
  favoriteColors: [0xff0f172a | 0, 0xff2563eb | 0, 0xfffde047 | 0],
  fitMergedPagesSameSize: false,
  pageBgColorArgb: 0xffffffff | 0,
  canvasBgColorArgb: null,
  homeBgColorArgb: null,
  defaultPagePattern: 'RULED',
  defaultPageSize: 'A4',
  defaultPageOrientation: 'PORTRAIT',
  customPageSizes: [],
  editorFullscreen: false,
  verticalScrollMode: false,
  hlMode: 'FREEHAND',
  hlColorArgb: 0xfffde047 | 0,
  hlWidth: 22,
  hlOpacity: 0.42,
  hlWaveAmplitude: 1,
  eraserIsPixel: false,
  eraserSize: 28,
  erasePen: true,
  eraseHighlighter: true,
  eraseShape: true,
  eraseText: true,
  eraseImage: true,
  eraseSticker: true,
  eraseStickyNote: true,
  eraseLink: true,
  eraseStamp: true,
  eraseSignature: true,
  laserColorArgb: 0xffef4444 | 0,
  laserWidth: 6,
  laserFadeSec: 2,
  laserPointOnly: false,
  laserBlink: false,
  shapeKind: 'RECTANGLE',
  shapeColorArgb: 0xff2563eb | 0,
  shapeFillArgb: null,
  shapeFillOpacity: 0.25,
  shapeWidth: 3.5,
  shapeDash: 'SOLID',
  textFont: 'NOTO_SANS_BENGALI',
  textSizeSp: 16,
  textColorArgb: 0xff0f172a | 0,
  textBold: false,
  textItalic: false,
  textUnderline: false,
  textAlign: 'LEFT',
  textVerticalAlign: 'TOP',
  textHighlightColorArgb: null,
  textBoxBgArgb: null,
  textBoxBgOpacity: 0.9,
  textBoxBorderColorArgb: null,
  textBoxBorderWidth: 0,
  selectIsLasso: false,
  pageProportion: 'A4',
  defaultBackgroundColorArgb: 0xffffffff | 0,
  penPalette: [...PresetInkPalette],
  highlighterPalette: [...PresetHighlighterPalette],
  laserPalette: [0xffef4444 | 0, 0xff22c55e | 0, 0xff3b82f6 | 0, 0xfff59e0b | 0],
  pageColorPalette: [0xffffffff | 0, 0xfffaf8f5 | 0, 0xfffef3c7 | 0, 0xffdbeafe | 0, 0xff1b4332 | 0, 0xff0f172a | 0],
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DefaultAppSettings };
    const parsed = JSON.parse(raw);
    const merged = { ...DefaultAppSettings, ...parsed };
    if (!parsed.__androidDesignV1) {
      merged.__androidDesignV1 = true;
      if (parsed.selectedPaletteId === 'cyber-hud' || !parsed.selectedPaletteId) {
        merged.selectedPaletteId = 'sage';
        merged.themeMode = 'LIGHT';
        merged.language = 'ENGLISH';
      } else {
        merged.selectedPaletteId = migrateThemeId(parsed.selectedPaletteId);
      }
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(merged)); } catch { /* ignore */ }
    }
    return merged;
  } catch {
    return { ...DefaultAppSettings };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

export function formatDurationMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function todayDateKey(ts = Date.now()): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const STORES = [
  'folders',
  'documents',
  'pdfBlobs',
  'annotations',
  'pageBackgrounds',
  'pageLayouts',
  'bookmarks',
  'tags',
  'documentTags',
  'penPresets',
  'signatures',
  'audioNotes',
  'flashcards',
  'versions',
  'studySessions',
  'pageOcr',
  'drafts',
] as const;

export type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const storeName of STORES) {
        if (!db.objectStoreNames.contains(storeName)) {
          const keyPath =
            storeName === 'pdfBlobs' ||
            storeName === 'annotations' ||
            storeName === 'pageBackgrounds' ||
            storeName === 'pageLayouts' ||
            storeName === 'drafts'
              ? 'documentId'
              : storeName === 'documentTags'
              ? 'key'
              : 'id';
          db.createObjectStore(storeName, { keyPath });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function getAll<T>(storeName: StoreName): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function getOne<T>(storeName: StoreName, key: string): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error);
  });
}

async function putOne<T>(storeName: StoreName, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function deleteOne(storeName: StoreName, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function clearStore(storeName: StoreName): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export interface DocumentAnnotationsRecord {
  documentId: string;
  items: PageAnnotation[];
  updatedAt: number;
}

export interface DocumentBackgroundsRecord {
  documentId: string;
  backgrounds: Record<number, PageBackgroundSpec>;
  updatedAt: number;
}

export interface DocumentLayoutRecord {
  documentId: string;
  layout: PageLayoutConfig;
  updatedAt: number;
}

export interface DraftRecord {
  documentId: string;
  items: PageAnnotation[];
  backgrounds: Record<number, PageBackgroundSpec>;
  savedAt: number;
}

export const db = {
  // Folders
  getFolders: () => getAll<FolderEntity>('folders'),
  putFolder: (f: FolderEntity) => putOne('folders', f),
  deleteFolder: (id: string) => deleteOne('folders', id),

  // Documents
  getDocuments: () => getAll<DocumentEntity>('documents'),
  getDocument: (id: string) => getOne<DocumentEntity>('documents', id),
  putDocument: (d: DocumentEntity) => putOne('documents', d),
  deleteDocument: (id: string) => deleteOne('documents', id),

  // PDF binary blobs
  async getPdfBytes(documentId: string): Promise<Uint8Array | null> {
    const rec = await getOne<{ documentId: string; bytes: Uint8Array }>('pdfBlobs', documentId);
    if (!rec?.bytes) return null;
    return rec.bytes instanceof Uint8Array ? rec.bytes : new Uint8Array(rec.bytes);
  },
  putPdfBytes: (documentId: string, bytes: Uint8Array) =>
    putOne('pdfBlobs', { documentId, bytes }),
  deletePdfBytes: (documentId: string) => deleteOne('pdfBlobs', documentId),

  // Annotations per document
  async getAnnotations(documentId: string): Promise<PageAnnotation[]> {
    const rec = await getOne<DocumentAnnotationsRecord>('annotations', documentId);
    return rec?.items ?? [];
  },
  getAllAnnotationRecords: () => getAll<DocumentAnnotationsRecord>('annotations'),
  putAnnotations: (documentId: string, items: PageAnnotation[]) =>
    putOne<DocumentAnnotationsRecord>('annotations', { documentId, items, updatedAt: Date.now() }),
  deleteAnnotations: (documentId: string) => deleteOne('annotations', documentId),

  // Page backgrounds per document
  async getPageBackgrounds(documentId: string): Promise<Record<number, PageBackgroundSpec>> {
    const rec = await getOne<DocumentBackgroundsRecord>('pageBackgrounds', documentId);
    return rec?.backgrounds ?? {};
  },
  putPageBackgrounds: (documentId: string, backgrounds: Record<number, PageBackgroundSpec>) =>
    putOne<DocumentBackgroundsRecord>('pageBackgrounds', {
      documentId,
      backgrounds,
      updatedAt: Date.now(),
    }),
  deletePageBackgrounds: (documentId: string) => deleteOne('pageBackgrounds', documentId),

  // Page layout per document
  async getPageLayout(documentId: string): Promise<PageLayoutConfig | null> {
    const rec = await getOne<DocumentLayoutRecord>('pageLayouts', documentId);
    return rec?.layout ?? null;
  },
  putPageLayout: (documentId: string, layout: PageLayoutConfig) =>
    putOne<DocumentLayoutRecord>('pageLayouts', { documentId, layout, updatedAt: Date.now() }),
  deletePageLayout: (documentId: string) => deleteOne('pageLayouts', documentId),

  // Bookmarks
  getBookmarks: () => getAll<BookmarkEntity>('bookmarks'),
  putBookmark: (b: BookmarkEntity) => putOne('bookmarks', b),
  deleteBookmark: (id: string) => deleteOne('bookmarks', id),

  // Tags & Document-Tag refs
  getTags: () => getAll<TagEntity>('tags'),
  putTag: (t: TagEntity) => putOne('tags', t),
  deleteTag: (id: string) => deleteOne('tags', id),

  async getDocumentTagRefs(): Promise<DocumentTagCrossRef[]> {
    const rows = await getAll<{ key: string; documentId: string; tagId: string }>('documentTags');
    return rows.map((r) => ({ documentId: r.documentId, tagId: r.tagId }));
  },
  putDocumentTagRef: (ref: DocumentTagCrossRef) =>
    putOne('documentTags', { key: `${ref.documentId}::${ref.tagId}`, ...ref }),
  deleteDocumentTagRef: (documentId: string, tagId: string) =>
    deleteOne('documentTags', `${documentId}::${tagId}`),

  // Pen Presets
  getPenPresets: () => getAll<PenPresetEntity>('penPresets'),
  putPenPreset: (p: PenPresetEntity) => putOne('penPresets', p),
  deletePenPreset: (id: string) => deleteOne('penPresets', id),

  // Signatures
  getSignatures: () => getAll<SavedSignatureEntity>('signatures'),
  putSignature: (s: SavedSignatureEntity) => putOne('signatures', s),
  deleteSignature: (id: string) => deleteOne('signatures', id),

  // Audio Notes
  getAudioNotes: () => getAll<AudioNoteEntity>('audioNotes'),
  putAudioNote: (a: AudioNoteEntity) => putOne('audioNotes', a),
  deleteAudioNote: (id: string) => deleteOne('audioNotes', id),

  // Flashcards
  getFlashcards: () => getAll<FlashcardEntity>('flashcards'),
  putFlashcard: (f: FlashcardEntity) => putOne('flashcards', f),
  deleteFlashcard: (id: string) => deleteOne('flashcards', id),

  // Versions
  getVersions: () => getAll<VersionSnapshotEntity>('versions'),
  putVersion: (v: VersionSnapshotEntity) => putOne('versions', v),
  deleteVersion: (id: string) => deleteOne('versions', id),

  // Study Sessions
  getStudySessions: () => getAll<StudySessionEntity>('studySessions'),
  putStudySession: (s: StudySessionEntity) => putOne('studySessions', s),

  // Page OCR
  getPageOcrAll: () => getAll<PageOcrEntity>('pageOcr'),
  putPageOcr: (o: PageOcrEntity) => putOne('pageOcr', o),
  deletePageOcr: (id: string) => deleteOne('pageOcr', id),

  // Drafts (auto-recovery)
  getDraft: (documentId: string) => getOne<DraftRecord>('drafts', documentId),
  putDraft: (d: DraftRecord) => putOne('drafts', d),
  deleteDraft: (documentId: string) => deleteOne('drafts', documentId),

  async clearAllData(): Promise<void> {
    for (const s of STORES) {
      await clearStore(s);
    }
  },
};
