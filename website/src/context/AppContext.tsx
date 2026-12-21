import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppSettings,
  AudioNoteEntity,
  BookmarkEntity,
  CustomPageSizeSpec,
  DocumentEntity,
  DocumentTagCrossRef,
  FlashcardEntity,
  FolderEntity,
  NotebookCoverStyle,
  PageAnnotation,
  PageBackgroundSpec,
  PageLayoutConfig,
  PageOcrEntity,
  PageOrientation,
  PageSizeOption,
  PageTemplate,
  PenPresetEntity,
  SavedSignatureEntity,
  SmartFilter,
  SortField,
  SortOrder,
  StudySessionEntity,
  TagEntity,
  VersionSnapshotEntity,
  NoteCommentEntity,
  DocumentLinkEntity,
  SmartFolderEntity,
  VaultItemEntity,
  RecordingEntity,
  NotebookTemplateDef,
  BUILTIN_NOTEBOOK_TEMPLATES,
  WorkspaceFolderInfo,
} from '../types/models';
import { AppStrings, getStrings } from '../i18n/strings';
import { ResolvedSlateTheme, resolveSlateTheme } from '../theme/themes';
import {
  db, loadSettings, saveSettings, sha256Hex, todayDateKey, uid,
  generateSaltB64, makeVaultVerifier, checkVaultSecret, vaultEncryptBytes, vaultDecryptBytes,
  hashPinSalted, connectWorkspaceFolder, workspaceFolderInfo, listWorkspaceFiles, writeWorkspaceFile,
  toggleNativeOverlay, stopNativeOverlay, scheduleReminder, cancelReminder, loadReminders, rearmReminders,
  requestNotificationPermission, showNotification, addToCalendar, exportBackupV2Json, importBackupV2Json,
  startCanvasRecording, startAudioRecording, blobToDataUrlLocal, CanvasRecorderHandle, getSlateNative,
} from '../services/db';
import {
  createBlankOrNotebookPdf,
  createPdfFromImages,
  exportAnnotatedPageAsPngDataUrl,
  exportPdfWithAnnotations,
  exportSlatePackageBlob,
  generateThumbnailDataUrl,
  getPdfInfo,
  importExternalFileToDocumentBytes,
  mergePdfBytesList,
  parseSlatePackageBytes,
  splitPdfByRanges,
} from '../services/pdfEngine';
import { downloadBlob } from '../services/ocrAndStudy';

export type MainTab = 'HOME' | 'RECENT' | 'FAVORITES' | 'SETTINGS';
export type OverlayScreen = null | 'SEARCH' | 'RECYCLE_BIN' | 'SCANNER' | 'THEME_STORE' | 'EDITOR_SETTINGS';
/** Blueprint 11 routes */
export type SlateRoute = 'SplashRoute'|'HomeRoute'|'RecentRoute'|'FavoritesRoute'|'SettingsRoute'|'EditorSettingsRoute'|'ThemeStoreRoute'|'SearchRoute'|'RecycleBinRoute'|'ScannerRoute'|'EditorRoute';

export interface BusyProgressState {
  label: string;
  current?: number;
  total?: number;
}

export interface BannerToast {
  id: string;
  message: string;
  kind: 'info' | 'success' | 'error';
}

interface AppContextValue {
  appReady: boolean;
  settings: AppSettings;
  updateSettings: (updater: Partial<AppSettings> | ((prev: AppSettings) => AppSettings)) => void;
  resolvedTheme: ResolvedSlateTheme;
  strings: AppStrings;
  unlocked: boolean;
  unlockApp: (pin: string) => Promise<boolean>;
  lockAppNow: () => void;
  unlockedFolders: Set<string>;
  unlockFolderWithPin: (folderId: string, pin: string) => Promise<boolean>;

  // Navigation
  activeTab: MainTab;
  setActiveTab: (tab: MainTab) => void;
  overlayScreen: OverlayScreen;
  setOverlayScreen: (s: OverlayScreen) => void;
  editingDocId: string | null;
  editingInitialPage: number;
  openDocumentEditor: (docId: string, pageIndex?: number) => void;
  closeEditor: () => void;

  // Library Data
  folders: FolderEntity[];
  documents: DocumentEntity[];
  recentDocuments: DocumentEntity[];
  favoriteDocuments: DocumentEntity[];
  deletedDocuments: DocumentEntity[];
  tags: TagEntity[];
  docTagRefs: DocumentTagCrossRef[];
  penPresets: PenPresetEntity[];
  signatures: SavedSignatureEntity[];
  flashcards: FlashcardEntity[];
  studySessions: StudySessionEntity[];
  bookmarks: BookmarkEntity[];
  audioNotes: AudioNoteEntity[];
  pageOcrList: PageOcrEntity[];

  // Home Browser Controls
  currentFolderId: string | null;
  setCurrentFolderId: (id: string | null) => void;
  smartFilter: SmartFilter;
  setSmartFilter: (f: SmartFilter) => void;
  selectedTagFilterId: string | null;
  setSelectedTagFilterId: (id: string | null) => void;
  sortField: SortField;
  setSortField: (f: SortField) => void;
  sortOrder: SortOrder;
  setSortOrder: (o: SortOrder) => void;
  isGridView: boolean;
  setIsGridView: (v: boolean) => void;

  // Status
  busyProgress: BusyProgressState | null;
  setBusyProgress: (b: BusyProgressState | null) => void;
  toasts: BannerToast[];
  notify: (message: string, kind?: BannerToast['kind']) => void;
  dismissToast: (id: string) => void;

  // Library Operations
  refreshLibrary: () => Promise<void>;
  createFolder: (name: string, parentId: string | null, colorHex?: string) => Promise<FolderEntity>;
  renameFolder: (id: string, name: string) => Promise<void>;
  updateFolderColor: (id: string, colorHex: string) => Promise<void>;
  togglePinFolder: (id: string) => Promise<void>;
  toggleLockFolder: (id: string) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;

  createNotebookOrWhiteboard: (opts: {
    title: string;
    pageCount: number;
    pageSize: PageSizeOption;
    orientation: PageOrientation;
    template: PageTemplate;
    coverStyle: NotebookCoverStyle;
    pageColorArgb: number;
    folderId?: string | null;
    customSize?: CustomPageSizeSpec | null;
    openImmediately?: boolean;
  }) => Promise<DocumentEntity>;
  importExternalFiles: (files: FileList | File[], folderId?: string | null) => Promise<void>;
  createPdfFromCapturedImages: (
    title: string,
    items: Array<{ dataUrl: string; enhanceBw?: boolean; contrastBoost?: boolean }>,
    folderId?: string | null,
  ) => Promise<DocumentEntity>;

  renameDocument: (id: string, name: string) => Promise<void>;
  moveDocuments: (ids: string[], targetFolderId: string | null) => Promise<void>;
  duplicateDocument: (id: string) => Promise<void>;
  toggleFavoriteDocument: (id: string) => Promise<void>;
  updateDocumentMeta: (id: string, patch: Partial<DocumentEntity>) => Promise<void>;
  softDeleteDocuments: (ids: string[]) => Promise<void>;
  restoreDocuments: (ids: string[]) => Promise<void>;
  permanentlyDeleteDocuments: (ids: string[]) => Promise<void>;
  emptyRecycleBin: () => Promise<void>;

  createTag: (name: string, colorHex: string) => Promise<TagEntity>;
  toggleDocumentTag: (documentId: string, tagId: string) => Promise<void>;
  mergeSelectedDocuments: (ids: string[], outputName: string) => Promise<void>;
  splitDocumentByRangesAction: (docId: string, ranges: Array<[number, number]>) => Promise<void>;
  downloadDocumentPdf: (docId: string, flattened?: boolean) => Promise<void>;
  downloadDocumentSlatePackage: (docId: string) => Promise<void>;
  downloadDocumentImages: (docId: string) => Promise<void>;

  saveSignature: (name: string, imageDataUrl: string) => Promise<SavedSignatureEntity>;
  deleteSignature: (id: string) => Promise<void>;
  addPenPreset: (preset: Omit<PenPresetEntity, 'id'>) => Promise<void>;
  deletePenPreset: (id: string) => Promise<void>;
  addFlashcard: (card: Omit<FlashcardEntity, 'id' | 'createdAt'>) => Promise<void>;
  updateFlashcardStatus: (id: string, status: FlashcardEntity['status']) => Promise<void>;
  recordStudySession: (documentId: string, pagesRead: number, durationSeconds: number) => Promise<void>;
  saveVersionSnapshot: (docId: string, label: string, annotations: PageAnnotation[], backgrounds: Record<number, PageBackgroundSpec>, pageCount: number, sizeBytes: number) => Promise<void>;
  getVersionsForDoc: (docId: string) => Promise<VersionSnapshotEntity[]>;
  // Editor-adjacent port (additive)
  comments: NoteCommentEntity[];
  addComment: (documentId: string, pageIndex: number, body: string, authorName?: string) => Promise<NoteCommentEntity>;
  updateComment: (id: string, patch: Partial<NoteCommentEntity>) => Promise<void>;
  deleteComment: (id: string) => Promise<void>;
  documentLinks: DocumentLinkEntity[];
  addDocumentLink: (sourceDocumentId: string, targetDocumentId: string, pageIndex?: number, label?: string) => Promise<void>;
  deleteDocumentLink: (id: string) => Promise<void>;
  smartFolders: SmartFolderEntity[];
  addSmartFolder: (f: Omit<SmartFolderEntity, 'id' | 'createdAt'>) => Promise<void>;
  deleteSmartFolder: (id: string) => Promise<void>;
  toggleBookmark: (documentId: string, pageIndex: number, title?: string) => Promise<boolean>;
  renameBookmark: (id: string, title: string) => Promise<void>;
  deleteBookmarkById: (id: string) => Promise<void>;
  updatePenPreset: (preset: PenPresetEntity) => Promise<void>;
  renameSignature: (id: string, name: string) => Promise<void>;
  deleteVersionSnapshot: (id: string) => Promise<void>;
  restoreVersionSnapshot: (versionId: string) => Promise<boolean>;
  notebookTemplates: NotebookTemplateDef[];
  createFromTemplate: (t: NotebookTemplateDef, title?: string) => Promise<DocumentEntity>;
  exportTemplatePack: () => Promise<void>;
  importTemplatePackFile: (file: File) => Promise<number>;
  vaultItems: VaultItemEntity[];
  vaultUnlocked: boolean;
  setupVault: (secret: string) => Promise<string>;
  unlockVault: (secret: string) => Promise<boolean>;
  lockVault: () => void;
  addVaultText: (name: string, text: string) => Promise<boolean>;
  addVaultDocument: (docId: string) => Promise<boolean>;
  readVaultItem: (id: string) => Promise<Uint8Array | null>;
  deleteVaultItem: (id: string) => Promise<void>;
  setAppPin: (pin: string) => Promise<string>;
  unlockWithRecoveryKey: (key: string) => Promise<boolean>;
  unlockBiometric: () => Promise<boolean>;
  workspaceInfo: WorkspaceFolderInfo;
  connectWorkspace: () => Promise<WorkspaceFolderInfo>;
  listWorkspace: () => Promise<string[]>;
  syncDocumentToWorkspace: (docId: string) => Promise<boolean>;
  toggleOverlay: () => 'native' | 'unavailable';
  stopOverlay: () => void;
  enableNotifications: () => Promise<string>;
  scheduleDocumentReminder: (docId: string, atMs: number) => void;
  cancelDocumentReminder: (docId: string) => void;
  addDocumentToCalendar: (docId: string, atMs: number) => 'native' | 'ics';
  recordings: RecordingEntity[];
  startRecording: (canvas: HTMLCanvasElement, documentId?: string | null) => Promise<CanvasRecorderHandle>;
  finishRecording: (handle: CanvasRecorderHandle, title: string, documentId?: string | null) => Promise<RecordingEntity>;
  recordVoiceNote: (documentId: string, pageIndex: number) => Promise<{ stop: () => Promise<void> }>;
  deleteRecording: (id: string) => Promise<void>;
  exportBackupV2: () => Promise<void>;
  importBackupV2File: (file: File) => Promise<number>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettingsState] = useState<AppSettings>(() => loadSettings());
  const [appReady, setAppReady] = useState(false);
  const [unlocked, setUnlocked] = useState(() => !loadSettings().appLockEnabled);
  const [unlockedFolders, setUnlockedFolders] = useState<Set<string>>(() => new Set());

  const [activeTab, setActiveTab] = useState<MainTab>('HOME');
  const [overlayScreen, setOverlayScreen] = useState<OverlayScreen>(null);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [editingInitialPage, setEditingInitialPage] = useState(0);

  const [folders, setFolders] = useState<FolderEntity[]>([]);
  const [documents, setDocuments] = useState<DocumentEntity[]>([]);
  const [tags, setTags] = useState<TagEntity[]>([]);
  const [docTagRefs, setDocTagRefs] = useState<DocumentTagCrossRef[]>([]);
  const [penPresets, setPenPresets] = useState<PenPresetEntity[]>([]);
  const [signatures, setSignatures] = useState<SavedSignatureEntity[]>([]);
  const [flashcards, setFlashcards] = useState<FlashcardEntity[]>([]);
  const [studySessions, setStudySessions] = useState<StudySessionEntity[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkEntity[]>([]);
  const [audioNotes, setAudioNotes] = useState<AudioNoteEntity[]>([]);
  const [pageOcrList, setPageOcrList] = useState<PageOcrEntity[]>([]);
  const [comments, setComments] = useState<NoteCommentEntity[]>([]);
  const [documentLinks, setDocumentLinks] = useState<DocumentLinkEntity[]>([]);
  const [smartFolders, setSmartFolders] = useState<SmartFolderEntity[]>([]);
  const [vaultItems, setVaultItems] = useState<VaultItemEntity[]>([]);
  const [recordings, setRecordings] = useState<RecordingEntity[]>([]);
  const [customTemplates, setCustomTemplates] = useState<NotebookTemplateDef[]>(() => {
    try { return JSON.parse(localStorage.getItem('slate_custom_templates_v1') ?? '[]'); } catch { return []; }
  });
  const [vaultSecret, setVaultSecret] = useState<string | null>(null);
  const [workspaceInfo, setWorkspaceInfo] = useState<WorkspaceFolderInfo>(() => workspaceFolderInfo());

  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [smartFilter, setSmartFilter] = useState<SmartFilter>('NONE');
  const [selectedTagFilterId, setSelectedTagFilterId] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SortField>('DATE');
  const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');
  const [isGridView, setIsGridView] = useState(true);

  const [busyProgress, setBusyProgress] = useState<BusyProgressState | null>(null);
  const [toasts, setToasts] = useState<BannerToast[]>([]);

  const [systemPrefersDark, setSystemPrefersDark] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches,
  );

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    rearmReminders();
    void import('../services/syncEngines').then(m => new m.AutoBackupManager().checkOnStart()).catch(() => undefined);
    const onFolder = () => { setWorkspaceInfo(workspaceFolderInfo()); notify('Workspace folder connected', 'success'); };
    window.addEventListener('slate-folder-connected', onFolder);
    return () => window.removeEventListener('slate-folder-connected', onFolder);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resolvedTheme = useMemo(
    () => resolveSlateTheme(settings.selectedPaletteId, settings.themeMode, settings.highContrast),
    [settings.selectedPaletteId, settings.themeMode, settings.highContrast, systemPrefersDark],
  );

  useEffect(() => {
    const root = document.documentElement;
    if (resolvedTheme.isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    root.style.fontSize = `${Math.round(16 * settings.fontScale)}px`;
  }, [resolvedTheme.isDark, settings.fontScale]);

  const strings = useMemo(() => getStrings(settings.language), [settings.language]);

  const notify = useCallback((message: string, kind: BannerToast['kind'] = 'info') => {
    const id = uid('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, kind }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updateSettings = useCallback(
    (updater: Partial<AppSettings> | ((prev: AppSettings) => AppSettings)) => {
      setSettingsState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        saveSettings(next);
        return next;
      });
    },
    [],
  );

  const refreshLibrary = useCallback(async () => {
    const [
      fList,
      dList,
      tList,
      dtList,
      ppList,
      sigList,
      fcList,
      ssList,
      bmList,
      anList,
      ocrList,
    ] = await Promise.all([
      db.getFolders(),
      db.getDocuments(),
      db.getTags(),
      db.getDocumentTagRefs(),
      db.getPenPresets(),
      db.getSignatures(),
      db.getFlashcards(),
      db.getStudySessions(),
      db.getBookmarks(),
      db.getAudioNotes(),
      db.getPageOcrAll(),
    ]);
    const [cList, linkList, sfList, vaultList, recList] = await Promise.all([
      db.getComments(), db.getDocumentLinks(), db.getSmartFolders(), db.getVaultItems(), db.getRecordings(),
    ]);
    setComments(cList.sort((a, b) => b.createdAt - a.createdAt));
    setDocumentLinks(linkList); setSmartFolders(sfList);
    setVaultItems(vaultList.sort((a, b) => b.createdAt - a.createdAt));
    setRecordings(recList.sort((a, b) => b.createdAt - a.createdAt));
    setWorkspaceInfo(workspaceFolderInfo());
    setFolders(fList);
    setDocuments(dList);
    setTags(tList);
    setDocTagRefs(dtList);
    setPenPresets(ppList.sort((a, b) => a.sortOrder - b.sortOrder));
    setSignatures(sigList.sort((a, b) => b.createdAt - a.createdAt));
    setFlashcards(fcList.sort((a, b) => b.createdAt - a.createdAt));
    setStudySessions(ssList);
    setBookmarks(bmList);
    setAudioNotes(anList);
    setPageOcrList(ocrList);
  }, []);

  // Initial load & seed starter workspace once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const existingDocs = await db.getDocuments();
        const existingFolders = await db.getFolders();
        if (
          existingDocs.length === 0 &&
          existingFolders.length === 0 &&
          !localStorage.getItem('slate_workspace_initialized_v1')
        ) {
          const now = Date.now();
          const folder: FolderEntity = {
            id: uid('fld'),
            name: 'Lecture Notes',
            parentId: null,
            colorHex: '#3B5BDB',
            iconName: 'folder',
            iconColorHex: '#3B5BDB',
            isPinned: true,
            isLocked: false,
            createdAt: now,
            updatedAt: now,
          };
          await db.putFolder(folder);

          const { bytes, defaultBackgrounds } = await createBlankOrNotebookPdf({
            title: 'SLATE Quick Start Notebook',
            pageCount: 2,
            pageSize: 'A4',
            orientation: 'PORTRAIT',
            template: 'RULED',
            coverStyle: 'CLASSIC_BLUE',
            pageColorArgb: 0xffffffff | 0,
          });
          const docId = uid('doc');
          const thumb = await generateThumbnailDataUrl(bytes, 0).catch(() => null);
          const doc: DocumentEntity = {
            id: docId,
            name: 'SLATE Quick Start Notebook',
            folderId: folder.id,
            thumbDataUrl: thumb,
            pageCount: 3,
            sizeBytes: bytes.byteLength,
            isFavorite: true,
            isReadOnly: false,
            lastOpenedPage: 0,
            lastOpenedAt: now,
            notes: 'Editable notebook with ruled pages. Try Pen, Highlighter, Shapes, Treasure Box, and Study Tools.',
            reminderAt: null,
            deletedAt: null,
            originType: 'WORKSPACE',
            mimeType: 'application/pdf',
            canWriteBack: true,
            lastSavedAt: now,
            createdAt: now,
            updatedAt: now,
          };
          await db.putDocument(doc);
          await db.putPdfBytes(docId, bytes);
          await db.putPageBackgrounds(docId, defaultBackgrounds);
          await db.putAnnotations(docId, [
            {
              id: uid('ann'),
              pageIndex: 1,
              type: 'TEXT_BOX',
              colorArgb: 0xff1e293b | 0,
              strokeWidth: 2,
              opacity: 1,
              layerOrder: 1,
              createdAt: now,
              points: [],
              left: 0.1,
              top: 0.1,
              right: 0.9,
              bottom: 0.25,
              text: 'SLATE Studio — বাংলা + English অফলাইন নোট ও PDF এডিটর\nটুল ডক থেকে কলম, হাইলাইটার, শেপ, বা ট্রেজার বক্স ব্যবহার করুন।',
              fontChoice: 'NOTO_SANS_BENGALI',
              fontSizeSp: 16,
              isBold: true,
              textAlign: 'LEFT',
              boxBgColorArgb: 0xffdbeafe | 0,
              boxBgOpacity: 0.65,
              boxBorderColorArgb: 0xff2563eb | 0,
              boxBorderWidth: 1.5,
            },
          ]);
          const tag1: TagEntity = { id: uid('tag'), name: 'Study', colorHex: '#2563EB' };
          const tag2: TagEntity = { id: uid('tag'), name: 'Bangla', colorHex: '#0D9488' };
          await db.putTag(tag1);
          await db.putTag(tag2);
          await db.putDocumentTagRef({ documentId: docId, tagId: tag1.id });
          localStorage.setItem('slate_workspace_initialized_v1', '1');
        } else {
          // Purge expired recycle bin items
          const cutoff = Date.now() - settings.recycleBinDays * 86400 * 1000;
          for (const d of existingDocs) {
            if (d.deletedAt && d.deletedAt < cutoff) {
              await db.deleteDocument(d.id);
              await db.deletePdfBytes(d.id);
              await db.deleteAnnotations(d.id);
              await db.deletePageBackgrounds(d.id);
            }
          }
        }
        await refreshLibrary();
      } finally {
        if (!cancelled) setAppReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshLibrary, settings.recycleBinDays]);

  const unlockApp = useCallback(
    async (pin: string) => {
      if (!settings.appLockEnabled || !settings.pinHash) {
        setUnlocked(true);
        return true;
      }
      const hashed = settings.pinSalt ? await hashPinSalted(pin, settings.pinSalt) : await sha256Hex(pin);
      if (hashed === settings.pinHash || (await sha256Hex(pin)) === settings.pinHash) {
        setUnlocked(true);
        return true;
      }
      return false;
    },
    [settings.appLockEnabled, settings.pinHash, settings.pinSalt],
  );

  const lockAppNow = useCallback(() => {
    if (settings.appLockEnabled && settings.pinHash) setUnlocked(false);
  }, [settings.appLockEnabled, settings.pinHash]);

  const unlockFolderWithPin = useCallback(
    async (folderId: string, pin: string) => {
      if (!settings.pinHash) {
        setUnlockedFolders((prev) => new Set(prev).add(folderId));
        return true;
      }
      const hashed = settings.pinSalt ? await hashPinSalted(pin, settings.pinSalt) : await sha256Hex(pin);
      if (hashed === settings.pinHash || (await sha256Hex(pin)) === settings.pinHash) {
        setUnlockedFolders((prev) => new Set(prev).add(folderId));
        return true;
      }
      return false;
    },
    [settings.pinHash, settings.pinSalt],
  );

  const openDocumentEditor = useCallback((docId: string, pageIndex = 0) => {
    setEditingInitialPage(pageIndex);
    setEditingDocId(docId);
    setOverlayScreen(null);
  }, []);

  const closeEditor = useCallback(() => {
    setEditingDocId(null);
    refreshLibrary();
  }, [refreshLibrary]);

  const recentDocuments = useMemo(
    () =>
      documents
        .filter((d) => !d.deletedAt)
        .sort((a, b) => b.lastOpenedAt - a.lastOpenedAt)
        .slice(0, 30),
    [documents],
  );

  const favoriteDocuments = useMemo(
    () =>
      documents
        .filter((d) => !d.deletedAt && d.isFavorite)
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [documents],
  );

  const deletedDocuments = useMemo(
    () =>
      documents
        .filter((d) => d.deletedAt != null)
        .sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0)),
    [documents],
  );

  // Library operations
  const createFolder = useCallback(
    async (name: string, parentId: string | null, colorHex = '#3B5BDB') => {
      const now = Date.now();
      const folder: FolderEntity = {
        id: uid('fld'),
        name: name.trim() || 'New Folder',
        parentId,
        colorHex,
        iconName: 'folder',
        iconColorHex: colorHex,
        isPinned: false,
        isLocked: false,
        createdAt: now,
        updatedAt: now,
      };
      await db.putFolder(folder);
      await refreshLibrary();
      return folder;
    },
    [refreshLibrary],
  );

  const renameFolder = useCallback(
    async (id: string, name: string) => {
      const f = folders.find((x) => x.id === id);
      if (!f) return;
      await db.putFolder({ ...f, name: name.trim() || f.name, updatedAt: Date.now() });
      await refreshLibrary();
    },
    [folders, refreshLibrary],
  );

  const updateFolderColor = useCallback(
    async (id: string, colorHex: string) => {
      const f = folders.find((x) => x.id === id);
      if (!f) return;
      await db.putFolder({ ...f, colorHex, iconColorHex: colorHex, updatedAt: Date.now() });
      await refreshLibrary();
    },
    [folders, refreshLibrary],
  );

  const togglePinFolder = useCallback(
    async (id: string) => {
      const f = folders.find((x) => x.id === id);
      if (!f) return;
      await db.putFolder({ ...f, isPinned: !f.isPinned, updatedAt: Date.now() });
      await refreshLibrary();
    },
    [folders, refreshLibrary],
  );

  const toggleLockFolder = useCallback(
    async (id: string) => {
      const f = folders.find((x) => x.id === id);
      if (!f) return;
      if (!settings.pinHash && !f.isLocked) {
        notify(
          settings.language === 'BANGLA'
            ? 'ফোল্ডার লক করতে আগে সেটিংস থেকে ৪-সংখ্যার পিন সেট করুন'
            : 'Set a 4-digit PIN in Settings first to lock folders',
          'error',
        );
        return;
      }
      await db.putFolder({ ...f, isLocked: !f.isLocked, updatedAt: Date.now() });
      await refreshLibrary();
    },
    [folders, notify, refreshLibrary, settings.language, settings.pinHash],
  );

  const deleteFolder = useCallback(
    async (id: string) => {
      const now = Date.now();
      for (const d of documents.filter((x) => x.folderId === id && !x.deletedAt)) {
        await db.putDocument({ ...d, folderId: null, deletedAt: now, updatedAt: now });
      }
      for (const child of folders.filter((x) => x.parentId === id)) {
        await db.putFolder({ ...child, parentId: null, updatedAt: now });
      }
      await db.deleteFolder(id);
      if (currentFolderId === id) setCurrentFolderId(null);
      await refreshLibrary();
    },
    [currentFolderId, documents, folders, refreshLibrary],
  );

  const createNotebookOrWhiteboard = useCallback(
    async (opts: {
      title: string;
      pageCount: number;
      pageSize: PageSizeOption;
      orientation: PageOrientation;
      template: PageTemplate;
      coverStyle: NotebookCoverStyle;
      pageColorArgb: number;
      folderId?: string | null;
      customSize?: CustomPageSizeSpec | null;
      openImmediately?: boolean;
    }) => {
      setBusyProgress({ label: strings.importingFileWait });
      try {
        const { bytes, defaultBackgrounds } = await createBlankOrNotebookPdf(opts);
        const info = await getPdfInfo(bytes);
        const thumb = await generateThumbnailDataUrl(bytes, 0).catch(() => null);
        const now = Date.now();
        const doc: DocumentEntity = {
          id: uid('doc'),
          name: opts.title.trim() || 'Untitled Note',
          folderId: opts.folderId !== undefined ? opts.folderId : currentFolderId,
          thumbDataUrl: thumb,
          pageCount: info.pageCount,
          sizeBytes: bytes.byteLength,
          isFavorite: false,
          isReadOnly: false,
          lastOpenedPage: 0,
          lastOpenedAt: now,
          notes: '',
          reminderAt: null,
          deletedAt: null,
          originType: 'WORKSPACE',
          mimeType: 'application/pdf',
          canWriteBack: true,
          lastSavedAt: now,
          createdAt: now,
          updatedAt: now,
        };
        const layout: PageLayoutConfig = {
          pageSize: opts.pageSize,
          orientation: opts.orientation,
          template: opts.template,
          pageColorArgb: opts.pageColorArgb,
          customSizeLabel: opts.customSize?.name ?? null,
        };
        await db.putDocument(doc);
        await db.putPdfBytes(doc.id, bytes);
        await db.putPageBackgrounds(doc.id, defaultBackgrounds);
        await db.putPageLayout(doc.id, layout);
        await refreshLibrary();
        if (opts.openImmediately) {
          openDocumentEditor(doc.id, 0);
        }
        return doc;
      } finally {
        setBusyProgress(null);
      }
    },
    [currentFolderId, openDocumentEditor, refreshLibrary, strings.importingFileWait],
  );

  const importExternalFiles = useCallback(
    async (files: FileList | File[], folderId?: string | null) => {
      const list = Array.from(files);
      if (list.length === 0) return;
      const targetFolder = folderId !== undefined ? folderId : currentFolderId;
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        setBusyProgress({ label: `${strings.importingFileWait} (${f.name})`, current: i + 1, total: list.length });
        try {
          const parsed = await importExternalFileToDocumentBytes(f);
          const now = Date.now();
          if (parsed.kind === 'SLATE') {
            const pkg = await parseSlatePackageBytes(parsed.slateBytes);
            const info = await getPdfInfo(pkg.pdfBytes);
            const thumb = await generateThumbnailDataUrl(pkg.pdfBytes, 0).catch(() => null);
            const newId = uid('doc');
            const doc: DocumentEntity = {
              id: newId,
              name: pkg.documentMeta.name || f.name.replace(/\.slate$/i, ''),
              folderId: targetFolder,
              thumbDataUrl: thumb,
              pageCount: info.pageCount,
              sizeBytes: pkg.pdfBytes.byteLength,
              isFavorite: Boolean(pkg.documentMeta.isFavorite),
              isReadOnly: false,
              lastOpenedPage: 0,
              lastOpenedAt: now,
              notes: pkg.documentMeta.notes || '',
              reminderAt: null,
              deletedAt: null,
              originType: 'IMPORTED',
              mimeType: 'application/pdf',
              canWriteBack: true,
              lastSavedAt: now,
              createdAt: now,
              updatedAt: now,
            };
            await db.putDocument(doc);
            await db.putPdfBytes(newId, pkg.pdfBytes);
            await db.putAnnotations(
              newId,
              pkg.annotations.map((a) => ({ ...a, id: uid('ann') })),
            );
            await db.putPageBackgrounds(newId, pkg.backgrounds);
            if (pkg.layout) await db.putPageLayout(newId, pkg.layout);
          } else {
            const info = await getPdfInfo(parsed.pdfBytes);
            const thumb = await generateThumbnailDataUrl(parsed.pdfBytes, 0).catch(() => null);
            const newId = uid('doc');
            const doc: DocumentEntity = {
              id: newId,
              name: parsed.name || 'Imported PDF',
              folderId: targetFolder,
              thumbDataUrl: thumb,
              pageCount: info.pageCount,
              sizeBytes: parsed.pdfBytes.byteLength,
              isFavorite: false,
              isReadOnly: false,
              lastOpenedPage: 0,
              lastOpenedAt: now,
              notes: '',
              reminderAt: null,
              deletedAt: null,
              originType: 'IMPORTED',
              mimeType: 'application/pdf',
              canWriteBack: true,
              lastSavedAt: now,
              createdAt: now,
              updatedAt: now,
            };
            await db.putDocument(doc);
            await db.putPdfBytes(newId, parsed.pdfBytes);
          }
        } catch (err) {
          notify(`Import failed (${f.name}): ${(err as Error).message}`, 'error');
        }
      }
      setBusyProgress(null);
      await refreshLibrary();
      notify(strings.saveSuccessInternal, 'success');
    },
    [currentFolderId, notify, refreshLibrary, strings.importingFileWait, strings.saveSuccessInternal],
  );

  const createPdfFromCapturedImages = useCallback(
    async (
      title: string,
      items: Array<{ dataUrl: string; enhanceBw?: boolean; contrastBoost?: boolean }>,
      folderId?: string | null,
    ) => {
      setBusyProgress({ label: strings.importingFileWait });
      try {
        const bytes = await createPdfFromImages(items);
        const info = await getPdfInfo(bytes);
        const thumb = await generateThumbnailDataUrl(bytes, 0).catch(() => null);
        const now = Date.now();
        const doc: DocumentEntity = {
          id: uid('doc'),
          name: title.trim() || `Scan ${todayDateKey()}`,
          folderId: folderId !== undefined ? folderId : currentFolderId,
          thumbDataUrl: thumb,
          pageCount: info.pageCount,
          sizeBytes: bytes.byteLength,
          isFavorite: false,
          isReadOnly: false,
          lastOpenedPage: 0,
          lastOpenedAt: now,
          notes: '',
          reminderAt: null,
          deletedAt: null,
          originType: 'WORKSPACE',
          mimeType: 'application/pdf',
          canWriteBack: true,
          lastSavedAt: now,
          createdAt: now,
          updatedAt: now,
        };
        await db.putDocument(doc);
        await db.putPdfBytes(doc.id, bytes);
        await refreshLibrary();
        return doc;
      } finally {
        setBusyProgress(null);
      }
    },
    [currentFolderId, refreshLibrary, strings.importingFileWait],
  );

  const renameDocument = useCallback(
    async (id: string, name: string) => {
      const d = documents.find((x) => x.id === id);
      if (!d) return;
      await db.putDocument({ ...d, name: name.trim() || d.name, updatedAt: Date.now() });
      await refreshLibrary();
    },
    [documents, refreshLibrary],
  );

  const moveDocuments = useCallback(
    async (ids: string[], targetFolderId: string | null) => {
      const now = Date.now();
      for (const id of ids) {
        const d = documents.find((x) => x.id === id);
        if (d) await db.putDocument({ ...d, folderId: targetFolderId, updatedAt: now });
      }
      await refreshLibrary();
    },
    [documents, refreshLibrary],
  );

  const duplicateDocument = useCallback(
    async (id: string) => {
      const d = documents.find((x) => x.id === id);
      const bytes = await db.getPdfBytes(id);
      if (!d || !bytes) return;
      const newId = uid('doc');
      const now = Date.now();
      await db.putDocument({
        ...d,
        id: newId,
        name: `${d.name} (Copy)`,
        createdAt: now,
        updatedAt: now,
      });
      await db.putPdfBytes(newId, bytes.slice());
      const anns = await db.getAnnotations(id);
      await db.putAnnotations(
        newId,
        anns.map((a) => ({ ...a, id: uid('ann') })),
      );
      await db.putPageBackgrounds(newId, await db.getPageBackgrounds(id));
      await refreshLibrary();
    },
    [documents, refreshLibrary],
  );

  const toggleFavoriteDocument = useCallback(
    async (id: string) => {
      const d = documents.find((x) => x.id === id);
      if (!d) return;
      await db.putDocument({ ...d, isFavorite: !d.isFavorite, updatedAt: Date.now() });
      await refreshLibrary();
    },
    [documents, refreshLibrary],
  );

  const updateDocumentMeta = useCallback(
    async (id: string, patch: Partial<DocumentEntity>) => {
      const d = documents.find((x) => x.id === id);
      if (!d) return;
      await db.putDocument({ ...d, ...patch, updatedAt: Date.now() });
      await refreshLibrary();
    },
    [documents, refreshLibrary],
  );

  const softDeleteDocuments = useCallback(
    async (ids: string[]) => {
      const now = Date.now();
      for (const id of ids) {
        const d = documents.find((x) => x.id === id);
        if (d) await db.putDocument({ ...d, deletedAt: now, updatedAt: now });
      }
      await refreshLibrary();
    },
    [documents, refreshLibrary],
  );

  const restoreDocuments = useCallback(
    async (ids: string[]) => {
      const now = Date.now();
      for (const id of ids) {
        const d = documents.find((x) => x.id === id);
        if (d) await db.putDocument({ ...d, deletedAt: null, updatedAt: now });
      }
      await refreshLibrary();
    },
    [documents, refreshLibrary],
  );

  const permanentlyDeleteDocuments = useCallback(
    async (ids: string[]) => {
      for (const id of ids) {
        await db.deleteDocument(id);
        await db.deletePdfBytes(id);
        await db.deleteAnnotations(id);
        await db.deletePageBackgrounds(id);
        await db.deletePageLayout(id);
        await db.deleteDraft(id);
      }
      await refreshLibrary();
    },
    [refreshLibrary],
  );

  const emptyRecycleBin = useCallback(async () => {
    const ids = documents.filter((d) => d.deletedAt != null).map((d) => d.id);
    await permanentlyDeleteDocuments(ids);
  }, [documents, permanentlyDeleteDocuments]);

  const createTag = useCallback(
    async (name: string, colorHex: string) => {
      const t: TagEntity = { id: uid('tag'), name: name.trim() || 'Tag', colorHex };
      await db.putTag(t);
      await refreshLibrary();
      return t;
    },
    [refreshLibrary],
  );

  const toggleDocumentTag = useCallback(
    async (documentId: string, tagId: string) => {
      const exists = docTagRefs.some((r) => r.documentId === documentId && r.tagId === tagId);
      if (exists) await db.deleteDocumentTagRef(documentId, tagId);
      else await db.putDocumentTagRef({ documentId, tagId });
      await refreshLibrary();
    },
    [docTagRefs, refreshLibrary],
  );

  const mergeSelectedDocuments = useCallback(
    async (ids: string[], outputName: string) => {
      setBusyProgress({ label: strings.mergePdfs });
      try {
        const list: Uint8Array[] = [];
        for (const id of ids) {
          const b = await db.getPdfBytes(id);
          if (b) list.push(b);
        }
        if (list.length < 2) return;
        const merged = await mergePdfBytesList(list, settings.fitMergedPagesSameSize);
        const info = await getPdfInfo(merged);
        const thumb = await generateThumbnailDataUrl(merged, 0).catch(() => null);
        const now = Date.now();
        const doc: DocumentEntity = {
          id: uid('doc'),
          name: outputName.trim() || 'Merged PDF',
          folderId: currentFolderId,
          thumbDataUrl: thumb,
          pageCount: info.pageCount,
          sizeBytes: merged.byteLength,
          isFavorite: false,
          isReadOnly: false,
          lastOpenedPage: 0,
          lastOpenedAt: now,
          notes: '',
          reminderAt: null,
          deletedAt: null,
          originType: 'WORKSPACE',
          mimeType: 'application/pdf',
          canWriteBack: true,
          lastSavedAt: now,
          createdAt: now,
          updatedAt: now,
        };
        await db.putDocument(doc);
        await db.putPdfBytes(doc.id, merged);
        await refreshLibrary();
        notify(strings.saveSuccessInternal, 'success');
      } finally {
        setBusyProgress(null);
      }
    },
    [currentFolderId, notify, refreshLibrary, settings.fitMergedPagesSameSize, strings.mergePdfs, strings.saveSuccessInternal],
  );

  const splitDocumentByRangesAction = useCallback(
    async (docId: string, ranges: Array<[number, number]>) => {
      const doc = documents.find((d) => d.id === docId);
      const bytes = await db.getPdfBytes(docId);
      if (!doc || !bytes) return;
      setBusyProgress({ label: strings.splitPdf });
      try {
        const parts = await splitPdfByRanges(bytes, ranges);
        const now = Date.now();
        for (let i = 0; i < parts.length; i++) {
          const partBytes = parts[i];
          const info = await getPdfInfo(partBytes);
          const thumb = await generateThumbnailDataUrl(partBytes, 0).catch(() => null);
          const partDoc: DocumentEntity = {
            ...doc,
            id: uid('doc'),
            name: `${doc.name} - Part ${i + 1}`,
            thumbDataUrl: thumb,
            pageCount: info.pageCount,
            sizeBytes: partBytes.byteLength,
            lastOpenedPage: 0,
            createdAt: now + i,
            updatedAt: now + i,
          };
          await db.putDocument(partDoc);
          await db.putPdfBytes(partDoc.id, partBytes);
        }
        await refreshLibrary();
        notify(strings.saveSuccessInternal, 'success');
      } finally {
        setBusyProgress(null);
      }
    },
    [documents, notify, refreshLibrary, strings.saveSuccessInternal, strings.splitPdf],
  );

  const downloadDocumentPdf = useCallback(
    async (docId: string, flattened = settings.saveMode === 'FLATTEN') => {
      const doc = documents.find((d) => d.id === docId);
      const bytes = await db.getPdfBytes(docId);
      if (!doc || !bytes) return;
      setBusyProgress({ label: strings.exportLabel });
      try {
        const anns = await db.getAnnotations(docId);
        const bgs = await db.getPageBackgrounds(docId);
        const out = await exportPdfWithAnnotations(bytes, anns, bgs, flattened ? 'FLATTEN' : 'EDITABLE');
        const copy = new Uint8Array(out.byteLength);
        copy.set(out);
        downloadBlob(new Blob([copy], { type: 'application/pdf' }), `${doc.name}.pdf`);
      } finally {
        setBusyProgress(null);
      }
    },
    [documents, settings.saveMode, strings.exportLabel],
  );

  const downloadDocumentSlatePackage = useCallback(
    async (docId: string) => {
      const doc = documents.find((d) => d.id === docId);
      if (!doc) return;
      setBusyProgress({ label: strings.sendToDevice });
      try {
        const blob = await exportSlatePackageBlob(doc);
        downloadBlob(blob, `${doc.name}.slate`);
      } finally {
        setBusyProgress(null);
      }
    },
    [documents, strings.sendToDevice],
  );

  const downloadDocumentImages = useCallback(
    async (docId: string) => {
      const doc = documents.find((d) => d.id === docId);
      const bytes = await db.getPdfBytes(docId);
      if (!doc || !bytes) return;
      setBusyProgress({ label: strings.exportImages });
      try {
        const anns = await db.getAnnotations(docId);
        const bgs = await db.getPageBackgrounds(docId);
        const JSZip = (await import('jszip')).default;
        const zip = new JSZip();
        for (let i = 0; i < doc.pageCount; i++) {
          setBusyProgress({ label: strings.exportImages, current: i + 1, total: doc.pageCount });
          const png = await exportAnnotatedPageAsPngDataUrl(bytes, i, anns, bgs[i], 1400);
          const b64 = png.split(',')[1] ?? '';
          zip.file(`page_${String(i + 1).padStart(3, '0')}.png`, b64, { base64: true });
        }
        const blob = await zip.generateAsync({ type: 'blob' });
        downloadBlob(blob, `${doc.name}_pages.zip`);
      } finally {
        setBusyProgress(null);
      }
    },
    [documents, strings.exportImages],
  );

  const saveSignature = useCallback(
    async (name: string, imageDataUrl: string) => {
      const sig: SavedSignatureEntity = {
        id: uid('sig'),
        name: name.trim() || 'Signature',
        imageDataUrl,
        createdAt: Date.now(),
      };
      await db.putSignature(sig);
      await refreshLibrary();
      return sig;
    },
    [refreshLibrary],
  );

  const deleteSignature = useCallback(
    async (id: string) => {
      await db.deleteSignature(id);
      await refreshLibrary();
    },
    [refreshLibrary],
  );

  const addPenPreset = useCallback(
    async (preset: Omit<PenPresetEntity, 'id'>) => {
      await db.putPenPreset({ id: uid('pre'), ...preset });
      await refreshLibrary();
    },
    [refreshLibrary],
  );

  const deletePenPreset = useCallback(
    async (id: string) => {
      await db.deletePenPreset(id);
      await refreshLibrary();
    },
    [refreshLibrary],
  );

  const addFlashcard = useCallback(
    async (card: Omit<FlashcardEntity, 'id' | 'createdAt'>) => {
      await db.putFlashcard({ id: uid('fc'), createdAt: Date.now(), ...card });
      await refreshLibrary();
    },
    [refreshLibrary],
  );

  const updateFlashcardStatus = useCallback(
    async (id: string, status: FlashcardEntity['status']) => {
      const card = flashcards.find((c) => c.id === id);
      if (!card) return;
      const delayMs = status === 'KNOWN' ? 86400 * 1000 * 3 : 3600 * 1000;
      await db.putFlashcard({ ...card, status, nextReviewAt: Date.now() + delayMs });
      await refreshLibrary();
    },
    [flashcards, refreshLibrary],
  );

  const recordStudySession = useCallback(
    async (documentId: string, pagesRead: number, durationSeconds: number) => {
      if (durationSeconds < 3 && pagesRead < 1) return;
      await db.putStudySession({
        id: uid('ss'),
        documentId,
        dateKey: todayDateKey(),
        pagesRead,
        durationSeconds,
        createdAt: Date.now(),
      });
      await refreshLibrary();
    },
    [refreshLibrary],
  );

  const saveVersionSnapshot = useCallback(
    async (
      docId: string,
      label: string,
      annotations: PageAnnotation[],
      backgrounds: Record<number, PageBackgroundSpec>,
      pageCount: number,
      sizeBytes: number,
    ) => {
      await db.putVersion({
        id: uid('ver'),
        documentId: docId,
        annotationsJson: JSON.stringify(annotations),
        pageBackgroundsJson: JSON.stringify(backgrounds),
        pageCount,
        sizeBytes,
        label,
        createdAt: Date.now(),
      });
      const all = (await db.getVersions())
        .filter((v) => v.documentId === docId)
        .sort((a, b) => b.createdAt - a.createdAt);
      for (const extra of all.slice(settings.maxVersionHistory)) {
        await db.deleteVersion(extra.id);
      }
    },
    [settings.maxVersionHistory],
  );

  const getVersionsForDoc = useCallback(async (docId: string) => {
    const all = await db.getVersions();
    return all.filter((v) => v.documentId === docId).sort((a, b) => b.createdAt - a.createdAt);
  }, []);

  /* ---- Editor-adjacent implementations ---- */
  const addComment = useCallback(async (documentId: string, pageIndex: number, body: string, authorName = 'Me') => {
    const now = Date.now();
    const mentions = Array.from(body.matchAll(/@([\w\u0980-\u09FF]+)/g)).map((m) => m[1]);
    const c: NoteCommentEntity = { id: uid('cmt'), documentId, pageIndex, authorName, body: body.trim(), mentions, resolved: false, createdAt: now, updatedAt: now };
    await db.putComment(c); await refreshLibrary(); return c;
  }, [refreshLibrary]);
  const updateComment = useCallback(async (id: string, patch: Partial<NoteCommentEntity>) => {
    const c = comments.find((x) => x.id === id); if (!c) return;
    await db.putComment({ ...c, ...patch, updatedAt: Date.now() }); await refreshLibrary();
  }, [comments, refreshLibrary]);
  const deleteComment = useCallback(async (id: string) => { await db.deleteComment(id); await refreshLibrary(); }, [refreshLibrary]);
  const addDocumentLink = useCallback(async (sourceDocumentId: string, targetDocumentId: string, pageIndex = 0, label = '') => {
    await db.putDocumentLink({ id: uid('lnk'), sourceDocumentId, targetDocumentId, pageIndex, label, createdAt: Date.now() });
    await refreshLibrary();
  }, [refreshLibrary]);
  const deleteDocumentLink = useCallback(async (id: string) => { await db.deleteDocumentLink(id); await refreshLibrary(); }, [refreshLibrary]);
  const addSmartFolder = useCallback(async (f: Omit<SmartFolderEntity, 'id' | 'createdAt'>) => {
    await db.putSmartFolder({ ...f, id: uid('smf'), createdAt: Date.now() }); await refreshLibrary();
  }, [refreshLibrary]);
  const deleteSmartFolder = useCallback(async (id: string) => { await db.deleteSmartFolder(id); await refreshLibrary(); }, [refreshLibrary]);
  const toggleBookmark = useCallback(async (documentId: string, pageIndex: number, title?: string) => {
    const existing = bookmarks.find((b) => b.documentId === documentId && b.pageIndex === pageIndex);
    if (existing) { await db.deleteBookmark(existing.id); await refreshLibrary(); return false; }
    await db.putBookmark({ id: uid('bm'), documentId, pageIndex, title: title || `Page ${pageIndex + 1}`, createdAt: Date.now() });
    await refreshLibrary(); return true;
  }, [bookmarks, refreshLibrary]);
  const renameBookmark = useCallback(async (id: string, title: string) => {
    const b = bookmarks.find((x) => x.id === id); if (!b) return;
    await db.putBookmark({ ...b, title: title.trim() || b.title }); await refreshLibrary();
  }, [bookmarks, refreshLibrary]);
  const deleteBookmarkById = useCallback(async (id: string) => { await db.deleteBookmark(id); await refreshLibrary(); }, [refreshLibrary]);
  const updatePenPreset = useCallback(async (preset: PenPresetEntity) => { await db.putPenPreset(preset); await refreshLibrary(); }, [refreshLibrary]);
  const renameSignature = useCallback(async (id: string, name: string) => {
    const sig = signatures.find((x) => x.id === id); if (!sig) return;
    await db.putSignature({ ...sig, name: name.trim() || sig.name }); await refreshLibrary();
  }, [signatures, refreshLibrary]);
  const deleteVersionSnapshot = useCallback(async (id: string) => { await db.deleteVersion(id); }, []);
  const restoreVersionSnapshot = useCallback(async (versionId: string) => {
    const v = (await db.getVersions()).find((x) => x.id === versionId); if (!v) return false;
    await db.putAnnotations(v.documentId, JSON.parse(v.annotationsJson) as PageAnnotation[]);
    await db.putPageBackgrounds(v.documentId, JSON.parse(v.pageBackgroundsJson) as Record<number, PageBackgroundSpec>);
    await refreshLibrary(); return true;
  }, [refreshLibrary]);
  const notebookTemplates = useMemo(() => [...BUILTIN_NOTEBOOK_TEMPLATES, ...customTemplates], [customTemplates]);
  const createFromTemplate = useCallback(async (t: NotebookTemplateDef, title?: string) =>
    createNotebookOrWhiteboard({ title: title || t.name, pageCount: t.pageCount, pageSize: t.pageSize,
      orientation: t.orientation, template: t.template, coverStyle: t.coverStyle, pageColorArgb: t.pageColorArgb, openImmediately: true }),
  [createNotebookOrWhiteboard]);
  const exportTemplatePack = useCallback(async () => {
    const pack = { format: 'slate-template-pack-v1' as const, name: 'My Slate Templates', templates: notebookTemplates, exportedAt: Date.now() };
    downloadBlob(new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' }), 'slate-templates.json');
  }, [notebookTemplates]);
  const importTemplatePackFile = useCallback(async (file: File) => {
    const { parseTemplatePackJson } = await import('../services/db');
    const pack = parseTemplatePackJson(await file.text());
    const merged = [...customTemplates, ...pack.templates.filter((t) => !BUILTIN_NOTEBOOK_TEMPLATES.some((b) => b.id === t.id))];
    setCustomTemplates(merged);
    try { localStorage.setItem('slate_custom_templates_v1', JSON.stringify(merged)); } catch { /* quota */ }
    return pack.templates.length;
  }, [customTemplates]);
  const setupVault = useCallback(async (secret: string) => {
    const salt = generateSaltB64();
    const verifier = await makeVaultVerifier(secret, salt);
    updateSettings({ vaultEnabled: true, vaultSalt: salt, vaultVerifier: verifier });
    setVaultSecret(secret);
    const { generateRecoveryKey } = await import('../services/db');
    return generateRecoveryKey();
  }, [updateSettings]);
  const unlockVault = useCallback(async (secret: string) => {
    if (!settings.vaultSalt || !settings.vaultVerifier) return false;
    const ok = await checkVaultSecret(secret, settings.vaultSalt, settings.vaultVerifier);
    if (ok) setVaultSecret(secret);
    return ok;
  }, [settings.vaultSalt, settings.vaultVerifier]);
  const lockVault = useCallback(() => setVaultSecret(null), []);
  const addVaultText = useCallback(async (name: string, text: string) => {
    if (!vaultSecret || !settings.vaultSalt) return false;
    const plain = new TextEncoder().encode(text);
    const { cipherB64, ivB64 } = await vaultEncryptBytes(vaultSecret, settings.vaultSalt, plain);
    const now = Date.now();
    await db.putVaultItem({ id: uid('vlt'), name, kind: 'text', mimeType: 'text/plain', cipherB64, ivB64, saltB64: settings.vaultSalt, sizeBytes: plain.byteLength, createdAt: now, updatedAt: now });
    await refreshLibrary(); return true;
  }, [vaultSecret, settings.vaultSalt, refreshLibrary]);
  const addVaultDocument = useCallback(async (docId: string) => {
    if (!vaultSecret || !settings.vaultSalt) return false;
    const doc = documents.find((d) => d.id === docId); const bytes = await db.getPdfBytes(docId);
    if (!doc || !bytes) return false;
    const { cipherB64, ivB64 } = await vaultEncryptBytes(vaultSecret, settings.vaultSalt, bytes);
    const now = Date.now();
    await db.putVaultItem({ id: uid('vlt'), name: doc.name, kind: 'document', documentId: docId, mimeType: 'application/pdf', cipherB64, ivB64, saltB64: settings.vaultSalt, sizeBytes: bytes.byteLength, createdAt: now, updatedAt: now });
    await refreshLibrary(); return true;
  }, [vaultSecret, settings.vaultSalt, documents, refreshLibrary]);
  const readVaultItem = useCallback(async (id: string) => {
    if (!vaultSecret) return null;
    const item = vaultItems.find((v) => v.id === id); if (!item) return null;
    return vaultDecryptBytes(vaultSecret, item.saltB64, item.cipherB64, item.ivB64);
  }, [vaultSecret, vaultItems]);
  const deleteVaultItem = useCallback(async (id: string) => { await db.deleteVaultItem(id); await refreshLibrary(); }, [refreshLibrary]);
  const setAppPin = useCallback(async (pin: string) => {
    const salt = generateSaltB64();
    const { generateRecoveryKey } = await import('../services/db');
    const recoveryKey = generateRecoveryKey();
    updateSettings({ appLockEnabled: true, appLockType: 'PIN', pinSalt: salt, pinHash: await hashPinSalted(pin, salt), recoveryKeyHash: await sha256Hex(recoveryKey.replace(/[^A-Za-z0-9]/g, '').toUpperCase()) });
    getSlateNative()?.setBlockScreenshots?.(settings.blockScreenshots);
    return recoveryKey;
  }, [updateSettings, settings.blockScreenshots]);
  const unlockWithRecoveryKey = useCallback(async (key: string) => {
    if (!settings.recoveryKeyHash) return false;
    const ok = (await sha256Hex(key.replace(/[^A-Za-z0-9]/g, '').toUpperCase())) === settings.recoveryKeyHash;
    if (ok) setUnlocked(true);
    return ok;
  }, [settings.recoveryKeyHash]);
  const unlockBiometric = useCallback(async () => {
    const native = getSlateNative() as unknown as { biometricAuthenticate?: (title?: string) => boolean } | null;
    if (native?.biometricAuthenticate) {
      // Native BiometricPrompt resolves via slate-biometric-result event; optimistic bridge returns availability.
      return new Promise<boolean>((resolve) => {
        const handler = (e: Event) => { window.removeEventListener('slate-biometric-result', handler); const ok = !!(e as CustomEvent).detail?.success; if (ok) setUnlocked(true); resolve(ok); };
        window.addEventListener('slate-biometric-result', handler);
        if (!native.biometricAuthenticate!('Unlock SLATE')) { window.removeEventListener('slate-biometric-result', handler); resolve(false); }
        setTimeout(() => { window.removeEventListener('slate-biometric-result', handler); resolve(false); }, 60000);
      });
    }
    return false;
  }, []);
  const connectWorkspace = useCallback(async () => {
    const info = await connectWorkspaceFolder();
    setWorkspaceInfo(info);
    if (info.name) updateSettings({ workspaceFolderName: info.name });
    return info;
  }, [updateSettings]);
  const listWorkspace = useCallback(() => listWorkspaceFiles(), []);
  const syncDocumentToWorkspace = useCallback(async (docId: string) => {
    const doc = documents.find((d) => d.id === docId); if (!doc) return false;
    const blob = await exportSlatePackageBlob(doc);
    const ok = await writeWorkspaceFile(`${doc.name}.slate`, blob);
    if (ok) notify(`Synced "${doc.name}.slate" to workspace folder`, 'success');
    else notify('Connect a workspace folder first (Settings)', 'error');
    return ok;
  }, [documents, notify]);
  const toggleOverlay = useCallback(() => toggleNativeOverlay(), []);
  const stopOverlay = useCallback(() => stopNativeOverlay(), []);
  const enableNotifications = useCallback(async () => {
    const perm = await requestNotificationPermission();
    updateSettings({ notificationsEnabled: perm === 'granted' });
    if (perm === 'granted') showNotification('Slate', 'Notifications enabled');
    return perm;
  }, [updateSettings]);
  const scheduleDocumentReminder = useCallback((docId: string, atMs: number) => {
    const doc = documents.find((d) => d.id === docId);
    scheduleReminder({ id: `doc-${docId}`, title: 'Slate reminder', body: doc?.name ?? 'Document', atMs, documentId: docId });
    void updateDocumentMeta(docId, { reminderAt: atMs });
  }, [documents, updateDocumentMeta]);
  const cancelDocumentReminder = useCallback((docId: string) => {
    cancelReminder(`doc-${docId}`); void updateDocumentMeta(docId, { reminderAt: null });
  }, [updateDocumentMeta]);
  const addDocumentToCalendar = useCallback((docId: string, atMs: number) => {
    const doc = documents.find((d) => d.id === docId);
    return addToCalendar(`Slate: ${doc?.name ?? 'Document'}`, atMs);
  }, [documents]);
  void loadReminders;
  const startRecording = useCallback(async (canvas: HTMLCanvasElement, _documentId?: string | null) =>
    startCanvasRecording(canvas, { withMic: settings.recordingMicEnabled !== false,
      videoBitsPerSecond: settings.recordingQuality === 'FHD_1080' ? 8_000_000 : settings.recordingQuality === 'SD_480' ? 1_500_000 : 4_000_000 }),
  [settings.recordingMicEnabled, settings.recordingQuality]);
  const finishRecording = useCallback(async (handle: CanvasRecorderHandle, title: string, documentId?: string | null) => {
    const { blob, durationMs, chapters } = await handle.stop();
    const rec: RecordingEntity = { id: uid('rec'), documentId: documentId ?? null, title: title || 'Class recording',
      kind: 'canvas-video', mimeType: blob.type, dataUrl: await blobToDataUrlLocal(blob), durationMs, chapters, createdAt: Date.now() };
    await db.putRecording(rec); await refreshLibrary(); return rec;
  }, [refreshLibrary]);
  const recordVoiceNote = useCallback(async (documentId: string, pageIndex: number) => {
    const handle = await startAudioRecording();
    return { stop: async () => {
      const { blob, durationMs } = await handle.stop();
      await db.putAudioNote({ id: uid('aud'), documentId, pageIndex, audioDataUrl: await blobToDataUrlLocal(blob),
        title: `Voice note ${new Date().toLocaleTimeString()}`, durationMs, createdAt: Date.now() });
      await refreshLibrary();
    } };
  }, [refreshLibrary]);
  const deleteRecording = useCallback(async (id: string) => { await db.deleteRecording(id); await refreshLibrary(); }, [refreshLibrary]);
  const exportBackupV2 = useCallback(async () => {
    downloadBlob(new Blob([await exportBackupV2Json()], { type: 'application/json' }),
      `slate_backup_v2_${todayDateKey()}.json`);
  }, []);
  const importBackupV2File = useCallback(async (file: File) => {
    const n = await importBackupV2Json(await file.text()); await refreshLibrary(); return n;
  }, [refreshLibrary]);


  const value: AppContextValue = {
    appReady,
    settings,
    updateSettings,
    resolvedTheme,
    strings,
    unlocked,
    unlockApp,
    lockAppNow,
    unlockedFolders,
    unlockFolderWithPin,
    activeTab,
    setActiveTab,
    overlayScreen,
    setOverlayScreen,
    editingDocId,
    editingInitialPage,
    openDocumentEditor,
    closeEditor,
    folders,
    documents,
    recentDocuments,
    favoriteDocuments,
    deletedDocuments,
    tags,
    docTagRefs,
    penPresets,
    signatures,
    flashcards,
    studySessions,
    bookmarks,
    audioNotes,
    pageOcrList,
    currentFolderId,
    setCurrentFolderId,
    smartFilter,
    setSmartFilter,
    selectedTagFilterId,
    setSelectedTagFilterId,
    sortField,
    setSortField,
    sortOrder,
    setSortOrder,
    isGridView,
    setIsGridView,
    busyProgress,
    setBusyProgress,
    toasts,
    notify,
    dismissToast,
    refreshLibrary,
    createFolder,
    renameFolder,
    updateFolderColor,
    togglePinFolder,
    toggleLockFolder,
    deleteFolder,
    createNotebookOrWhiteboard,
    importExternalFiles,
    createPdfFromCapturedImages,
    renameDocument,
    moveDocuments,
    duplicateDocument,
    toggleFavoriteDocument,
    updateDocumentMeta,
    softDeleteDocuments,
    restoreDocuments,
    permanentlyDeleteDocuments,
    emptyRecycleBin,
    createTag,
    toggleDocumentTag,
    mergeSelectedDocuments,
    splitDocumentByRangesAction,
    downloadDocumentPdf,
    downloadDocumentSlatePackage,
    downloadDocumentImages,
    saveSignature,
    deleteSignature,
    addPenPreset,
    deletePenPreset,
    addFlashcard,
    updateFlashcardStatus,
    recordStudySession,
    saveVersionSnapshot,
    getVersionsForDoc,
    comments, addComment, updateComment, deleteComment,
    documentLinks, addDocumentLink, deleteDocumentLink,
    smartFolders, addSmartFolder, deleteSmartFolder,
    toggleBookmark, renameBookmark, deleteBookmarkById,
    updatePenPreset, renameSignature, deleteVersionSnapshot, restoreVersionSnapshot,
    notebookTemplates, createFromTemplate, exportTemplatePack, importTemplatePackFile,
    vaultItems, vaultUnlocked: !!vaultSecret, setupVault, unlockVault, lockVault,
    addVaultText, addVaultDocument, readVaultItem, deleteVaultItem, setAppPin, unlockWithRecoveryKey, unlockBiometric,
    workspaceInfo, connectWorkspace, listWorkspace, syncDocumentToWorkspace,
    toggleOverlay, stopOverlay, enableNotifications,
    scheduleDocumentReminder, cancelDocumentReminder, addDocumentToCalendar,
    recordings, startRecording, finishRecording, recordVoiceNote, deleteRecording,
    exportBackupV2, importBackupV2File,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
