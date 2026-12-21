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
  NoteCommentEntity,
  DocumentLinkEntity,
  SmartFolderEntity,
  VaultItemEntity,
  RecordingEntity,
  NotebookTemplateDef,
  TemplatePack,
  ScanFilterKind,
  ScheduledReminder,
  WorkspaceFolderInfo,
} from '../types/models';
import { PresetInkPalette, PresetHighlighterPalette, migrateThemeId } from '../theme/themes';

const DB_NAME = 'SlateNotePdfDB';
const DB_VERSION = 2;
const SETTINGS_KEY = 'slate_app_settings_v1';

export const DefaultAppSettings: AppSettings = {
  themeMode: 'DARK',
  selectedPaletteId: 'ochre', // Abd's actual configured interface (screenshot PDF): Champagne Ochre + Dark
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
  appLockType: 'PIN', pinSalt: '', biometricEnabled: false,
  vaultEnabled: false, vaultSalt: '', vaultVerifier: '', secureLockTimeoutSec: 60,
  autoBackupEnabled: false, wifiOnlyCloudSync: true,
  workspaceFolderName: '', workspacePromptDismissed: false, onboardingCompleted: false,
  overlayEnabled: false, overlayPenColorArgb: 0xff2563eb | 0, overlayPenWidth: 5,
  notificationsEnabled: false, calendarRemindersEnabled: false,
  recordingQuality: 'HD_720', recordingMicEnabled: true,
  scannerDefaultFilter: 'ENHANCE', scannerQuality: 'FULL_HD', scannerAspectGuide: 'AUTO',
  defaultCoverStyle: 'CLASSIC_BLUE', incrementalAutoSaveEnabled: true,
  touchDebugOverlay: false, lastToolName: 'PEN',
  folderStyle: 'MINIMAL_OUTLINE', dockStyle: 'SLIM_RAIL', uiFont: 'SYSTEM_BENGALI',
  topTabsMode: 'ALWAYS_OFF', bgAnimation: 'CALM_VIGNETTE', surfaceStyle: 'AMOLED_PURE',
  buttonStyle: 'NEON_BORDER', borderStyle: 'GLOW', buttonShape: 'ROUNDED_RECT', soundProfile: 'SILENT',
  cardRoundness: 7, buttonRoundness: 7, borderStroke: 1.0, toolbarRoundness: 7, glassBlur: 24,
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
    if (!parsed.__screenshotInterfaceV2) {
      // One-time: match Abd's real Android interface from his screenshot PDF
      // (Champagne Ochre Dark, Slim Edge rail, Minimal Tile folders, tabs Always Off).
      merged.__screenshotInterfaceV2 = true;
      merged.selectedPaletteId = 'ochre';
      merged.themeMode = 'DARK';
      merged.folderStyle = 'MINIMAL_OUTLINE';
      merged.dockStyle = 'SLIM_RAIL';
      merged.topTabsMode = 'ALWAYS_OFF';
      merged.surfaceStyle = 'AMOLED_PURE'; merged.buttonStyle = 'NEON_BORDER';
      merged.borderStyle = 'GLOW'; merged.buttonShape = 'ROUNDED_RECT';
      merged.soundProfile = 'SILENT'; merged.bgAnimation = 'CALM_VIGNETTE';
      merged.cardRoundness = 7; merged.buttonRoundness = 7; merged.borderStroke = 1.0;
      merged.toolbarRoundness = 7; merged.glassBlur = 24;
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
  'comments',
  'documentLinks',
  'smartFolders',
  'vaultItems',
  'recordings',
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

  // Comments (Kotlin note_comments)
  getComments: () => getAll<NoteCommentEntity>('comments'),
  putComment: (c: NoteCommentEntity) => putOne('comments', c),
  deleteComment: (id: string) => deleteOne('comments', id),
  // Document links / smart folders
  getDocumentLinks: () => getAll<DocumentLinkEntity>('documentLinks'),
  putDocumentLink: (l: DocumentLinkEntity) => putOne('documentLinks', l),
  deleteDocumentLink: (id: string) => deleteOne('documentLinks', id),
  getSmartFolders: () => getAll<SmartFolderEntity>('smartFolders'),
  putSmartFolder: (f: SmartFolderEntity) => putOne('smartFolders', f),
  deleteSmartFolder: (id: string) => deleteOne('smartFolders', id),
  // Vault (ciphertext only) / recordings
  getVaultItems: () => getAll<VaultItemEntity>('vaultItems'),
  putVaultItem: (v: VaultItemEntity) => putOne('vaultItems', v),
  deleteVaultItem: (id: string) => deleteOne('vaultItems', id),
  getRecordings: () => getAll<RecordingEntity>('recordings'),
  putRecording: (r: RecordingEntity) => putOne('recordings', r),
  deleteRecording: (id: string) => deleteOne('recordings', id),
  // Generic raw access for backup v2 (owned stores only)
  getAllRaw: (store: StoreName) => getAll<Record<string, unknown>>(store),

  async clearAllData(): Promise<void> {
    for (const s of STORES) {
      await clearStore(s);
    }
  },
};

/* ================= Vault / app-lock crypto (WebCrypto, Kotlin VaultCryptoManager parity) =================
   PBKDF2-SHA256 (210k) -> AES-GCM-256. Password/PIN never stored; verifier = GCM("SLATE_VAULT_OK"). */
const b64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let bin = ''; bytes.forEach((x) => { bin += String.fromCharCode(x); }); return btoa(bin);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const generateSaltB64 = () => b64(crypto.getRandomValues(new Uint8Array(16)));
export function generateRecoveryKey(): string {
  const a = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(a, (x) => x.toString(16).padStart(2, '0')).join('').toUpperCase().replace(/(.{4})/g, '$1-').replace(/-$/, '');
}
async function deriveAesKey(secret: string, saltB64: string): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: unb64(saltB64) as BufferSource, iterations: 210_000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function vaultEncryptBytes(secret: string, saltB64: string, plain: Uint8Array)
  : Promise<{ cipherB64: string; ivB64: string }> {
  const key = await deriveAesKey(secret, saltB64);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, plain as BufferSource);
  return { cipherB64: b64(cipher), ivB64: b64(iv) };
}
export async function vaultDecryptBytes(secret: string, saltB64: string, cipherB64: string, ivB64: string)
  : Promise<Uint8Array | null> {
  try {
    const key = await deriveAesKey(secret, saltB64);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: unb64(ivB64) as BufferSource }, key, unb64(cipherB64) as BufferSource);
    return new Uint8Array(plain);
  } catch { return null; }
}
export async function makeVaultVerifier(secret: string, saltB64: string): Promise<string> {
  const { cipherB64, ivB64 } = await vaultEncryptBytes(secret, saltB64, new TextEncoder().encode('SLATE_VAULT_OK'));
  return `${ivB64}.${cipherB64}`;
}
export async function checkVaultSecret(secret: string, saltB64: string, verifier: string): Promise<boolean> {
  const [ivB64, cipherB64] = verifier.split('.');
  if (!ivB64 || !cipherB64) return false;
  const plain = await vaultDecryptBytes(secret, saltB64, cipherB64, ivB64);
  return !!plain && new TextDecoder().decode(plain) === 'SLATE_VAULT_OK';
}
/** Salted PIN hash (replaces bare sha256 for new PINs; unlock accepts both). */
export async function hashPinSalted(pin: string, saltB64: string): Promise<string> {
  return sha256Hex(`${saltB64}:${pin}`);
}

/* ================= Native wrapper bridge (SlateNative) + web fallbacks ================= */
export interface SlateNativeBridge {
  connectFolder?: () => void; folderName?: () => string; listFiles?: () => string;
  saveText?: (name: string, text: string) => void; readText?: (name: string) => string;
  writeBase64?: (name: string, b64data: string) => boolean; readBase64?: (name: string) => string;
  deleteFile?: (name: string) => boolean; toggleOverlay?: () => void; stopOverlay?: () => void;
  overlayState?: () => string; notify?: (title: string, body: string) => void;
  scheduleReminder?: (title: string, body: string, atMs: number) => void;
  addCalendarEvent?: (title: string, atMs: number) => void;
  setBlockScreenshots?: (block: boolean) => void; keepScreenOn?: (on: boolean) => void;
  vibrate?: (ms: number) => void; shareText?: (text: string) => void; appVersion?: () => string;
}
export const getSlateNative = (): SlateNativeBridge | null =>
  (typeof window !== 'undefined' && (window as unknown as { SlateNative?: SlateNativeBridge }).SlateNative) || null;
export const isNativeWrapper = () => !!getSlateNative();

// File System Access handle kept in-memory for the browser folder-connect path.
let webDirHandle: FileSystemDirectoryHandle | null = null;
export async function connectWorkspaceFolder(): Promise<WorkspaceFolderInfo> {
  const native = getSlateNative();
  if (native?.connectFolder) { native.connectFolder(); return { name: native.folderName?.() ?? '', connected: true, via: 'native' }; }
  const picker = (window as unknown as { showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle> }).showDirectoryPicker;
  if (picker) { webDirHandle = await picker(); return { name: webDirHandle.name, connected: true, via: 'file-system-access' }; }
  return { name: '', connected: false, via: 'none' };
}
export function workspaceFolderInfo(): WorkspaceFolderInfo {
  const native = getSlateNative();
  if (native?.folderName) { const name = native.folderName(); return { name, connected: !!name, via: 'native' }; }
  if (webDirHandle) return { name: webDirHandle.name, connected: true, via: 'file-system-access' };
  return { name: '', connected: false, via: 'none' };
}
export async function listWorkspaceFiles(): Promise<string[]> {
  const native = getSlateNative();
  if (native?.listFiles) { try { return JSON.parse(native.listFiles()) as string[]; } catch { return []; } }
  if (webDirHandle) {
    const names: string[] = [];
    for await (const entry of (webDirHandle as unknown as { values(): AsyncIterable<{ name: string }> }).values()) names.push(entry.name);
    return names.sort();
  }
  return [];
}
export async function writeWorkspaceFile(name: string, data: Blob | string): Promise<boolean> {
  const native = getSlateNative();
  if (native?.writeBase64 && typeof data !== 'string') {
    return native.writeBase64(name, b64(new Uint8Array(await data.arrayBuffer())));
  }
  if (native?.saveText && typeof data === 'string') { native.saveText(name, data); return true; }
  if (webDirHandle) {
    const fh = await webDirHandle.getFileHandle(name, { create: true });
    const w = await fh.createWritable(); await w.write(data); await w.close(); return true;
  }
  return false;
}
export async function readWorkspaceText(name: string): Promise<string | null> {
  const native = getSlateNative();
  if (native?.readText) return native.readText(name) || null;
  if (webDirHandle) {
    try { return await (await (await webDirHandle.getFileHandle(name)).getFile()).text(); } catch { return null; }
  }
  return null;
}
export function toggleNativeOverlay(): 'native' | 'unavailable' {
  const native = getSlateNative();
  if (native?.toggleOverlay) { native.toggleOverlay(); return 'native'; }
  return 'unavailable';
}
export const stopNativeOverlay = () => getSlateNative()?.stopOverlay?.();
export const nativeOverlayState = () => getSlateNative()?.overlayState?.() ?? 'unavailable';

/* ================= Notifications + calendar (web APIs, native when present) ================= */
const REMINDERS_KEY = 'slate_reminders_v1';
const reminderTimers = new Map<string, number>();
export function loadReminders(): ScheduledReminder[] {
  try { return JSON.parse(localStorage.getItem(REMINDERS_KEY) ?? '[]') as ScheduledReminder[]; } catch { return []; }
}
function persistReminders(list: ScheduledReminder[]) {
  try { localStorage.setItem(REMINDERS_KEY, JSON.stringify(list)); } catch { /* quota */ }
}
export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (getSlateNative()?.notify) return 'granted';
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.requestPermission();
}
export function showNotification(title: string, body: string): boolean {
  const native = getSlateNative();
  if (native?.notify) { native.notify(title, body); return true; }
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    new Notification(title, { body }); return true;
  }
  return false;
}
export function scheduleReminder(reminder: ScheduledReminder): void {
  const list = [...loadReminders().filter((r) => r.id !== reminder.id), reminder];
  persistReminders(list);
  const native = getSlateNative();
  if (native?.scheduleReminder) { native.scheduleReminder(reminder.title, reminder.body, reminder.atMs); return; }
  const delay = reminder.atMs - Date.now();
  if (delay > 0 && delay < 2_147_483_647) {
    reminderTimers.set(reminder.id, window.setTimeout(() => {
      showNotification(reminder.title, reminder.body);
      persistReminders(loadReminders().filter((r) => r.id !== reminder.id));
    }, delay));
  }
}
export function cancelReminder(id: string): void {
  persistReminders(loadReminders().filter((r) => r.id !== id));
  const t = reminderTimers.get(id); if (t) window.clearTimeout(t);
}
/** Re-arm persisted reminders on app start (web timers don't survive reload). */
export function rearmReminders(): void { loadReminders().forEach(scheduleReminder); }
export function buildIcsEvent(title: string, atMs: number, durationMin = 30): string {
  const fmt = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Slate//EN', 'BEGIN:VEVENT',
    `UID:${uid('evt')}@slate`, `DTSTAMP:${fmt(Date.now())}`, `DTSTART:${fmt(atMs)}`,
    `DTEND:${fmt(atMs + durationMin * 60000)}`, `SUMMARY:${title.replace(/\n/g, ' ')}`,
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
export function addToCalendar(title: string, atMs: number): 'native' | 'ics' {
  const native = getSlateNative();
  if (native?.addCalendarEvent) { native.addCalendarEvent(title, atMs); return 'native'; }
  const url = URL.createObjectURL(new Blob([buildIcsEvent(title, atMs)], { type: 'text/calendar' }));
  const a = document.createElement('a'); a.href = url; a.download = `${title.replace(/\W+/g, '_')}.ics`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'ics';
}

/* ================= Recording (MediaRecorder: canvas capture + mic, Kotlin CanvasClassRecorder parity) ================= */
export interface CanvasRecorderHandle {
  stop: () => Promise<{ blob: Blob; durationMs: number; chapters: Array<{ label: string; atMs: number }> }>;
  pause: () => void; resume: () => void; addChapter: (label: string) => void;
  setMicMuted: (muted: boolean) => void; startedAt: number;
}
export async function startCanvasRecording(
  canvas: HTMLCanvasElement,
  opts: { withMic?: boolean; fps?: number; videoBitsPerSecond?: number } = {},
): Promise<CanvasRecorderHandle> {
  if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
    throw new Error('MediaRecorder/canvas capture not supported in this browser');
  }
  const stream = canvas.captureStream(opts.fps ?? 30);
  let micStream: MediaStream | null = null;
  if (opts.withMic) {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    micStream.getAudioTracks().forEach((t) => stream.addTrack(t));
  }
  const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
    .find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
  const recorder = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: opts.videoBitsPerSecond ?? 4_000_000 });
  const chunks: Blob[] = []; const chapters: Array<{ label: string; atMs: number }> = [];
  const startedAt = Date.now(); let pausedTotal = 0; let pauseStart = 0;
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  recorder.start(1000);
  return {
    startedAt,
    pause: () => { if (recorder.state === 'recording') { recorder.pause(); pauseStart = Date.now(); } },
    resume: () => { if (recorder.state === 'paused') { recorder.resume(); pausedTotal += Date.now() - pauseStart; } },
    addChapter: (label) => chapters.push({ label, atMs: Date.now() - startedAt - pausedTotal }),
    setMicMuted: (muted) => micStream?.getAudioTracks().forEach((t) => { t.enabled = !muted; }),
    stop: () => new Promise((resolve) => {
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        resolve({ blob: new Blob(chunks, { type: recorder.mimeType || 'video/webm' }),
          durationMs: Date.now() - startedAt - pausedTotal, chapters });
      };
      recorder.stop();
    }),
  };
}
/** Audio recording audio API: returns handle whose stop() resolves the finished blob. */
export async function startAudioRecording(): Promise<{ stop: () => Promise<{ blob: Blob; durationMs: number }>; pause: () => void; resume: () => void }> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = []; const startedAt = Date.now();
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  recorder.start(500);
  return {
    pause: () => recorder.state === 'recording' && recorder.pause(),
    resume: () => recorder.state === 'paused' && recorder.resume(),
    stop: () => new Promise((resolve) => {
      recorder.onstop = () => { stream.getTracks().forEach((t) => t.stop());
        resolve({ blob: new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }), durationMs: Date.now() - startedAt }); };
      recorder.stop();
    }),
  };
}
export const blobToDataUrlLocal = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
  const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(r.error); r.readAsDataURL(blob);
});

/* ================= Scanner filter baking + template packs + backup v2 ================= */
export async function bakeScanFilter(dataUrl: string, filter: ScanFilterKind,
  opts: { brightness?: number; contrast?: number; cropInsetPct?: number; maxDim?: number } = {}): Promise<string> {
  const { SCAN_FILTERS } = await import('../types/models');
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = dataUrl;
  });
  const inset = Math.min(0.3, Math.max(0, (opts.cropInsetPct ?? 0) / 100));
  const sx = img.naturalWidth * inset, sy = img.naturalHeight * inset;
  const sw = img.naturalWidth - sx * 2, sh = img.naturalHeight - sy * 2;
  const scale = Math.min(1, (opts.maxDim ?? 2400) / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * scale)); c.height = Math.max(1, Math.round(sh * scale));
  const ctx = c.getContext('2d')!;
  const css = SCAN_FILTERS.find((f) => f.id === filter)?.css ?? 'none';
  const extra = `brightness(${100 + (opts.brightness ?? 0)}%) contrast(${100 + (opts.contrast ?? 0)}%)`;
  ctx.filter = css === 'none' ? extra : `${css} ${extra}`;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  if (filter === 'BW') { // true threshold, not just CSS grayscale
    const data = ctx.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < data.data.length; i += 4) {
      const v = 0.299 * data.data[i] + 0.587 * data.data[i + 1] + 0.114 * data.data[i + 2] > 165 ? 255 : 0;
      data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
    }
    ctx.putImageData(data, 0, 0);
  }
  return c.toDataURL('image/jpeg', 0.92);
}
export function templatePackToJson(pack: TemplatePack): string { return JSON.stringify(pack, null, 2); }
export function parseTemplatePackJson(text: string): TemplatePack {
  const parsed = JSON.parse(text) as TemplatePack;
  if (parsed.format !== 'slate-template-pack-v1' || !Array.isArray(parsed.templates)) {
    throw new Error('Not a Slate template pack');
  }
  return parsed;
}
export type { NotebookTemplateDef };
/** Full backup v2: everything v1 had (via caller zip) plus comments/links/smart folders/vault ciphertext/recordings/settings. */
export async function exportBackupV2Json(): Promise<string> {
  const [comments, documentLinks, smartFolders, vaultItems, recordings, penPresets, versions] = await Promise.all([
    db.getComments(), db.getDocumentLinks(), db.getSmartFolders(), db.getVaultItems(),
    db.getRecordings(), db.getPenPresets(), db.getVersions(),
  ]);
  return JSON.stringify({ format: 'slate-backup-v2-extras', exportedAt: Date.now(),
    settings: loadSettings(), comments, documentLinks, smartFolders, vaultItems, recordings, penPresets, versions }, null, 2);
}
export async function importBackupV2Json(text: string): Promise<number> {
  const data = JSON.parse(text) as Record<string, unknown[]>;
  let count = 0;
  for (const c of (data.comments ?? []) as NoteCommentEntity[]) { await db.putComment(c); count++; }
  for (const l of (data.documentLinks ?? []) as DocumentLinkEntity[]) { await db.putDocumentLink(l); count++; }
  for (const f of (data.smartFolders ?? []) as SmartFolderEntity[]) { await db.putSmartFolder(f); count++; }
  for (const v of (data.vaultItems ?? []) as VaultItemEntity[]) { await db.putVaultItem(v); count++; }
  for (const r of (data.recordings ?? []) as RecordingEntity[]) { await db.putRecording(r); count++; }
  for (const p of (data.penPresets ?? []) as PenPresetEntity[]) { await db.putPenPreset(p); count++; }
  for (const v of (data.versions ?? []) as VersionSnapshotEntity[]) { await db.putVersion(v); count++; }
  return count;
}
