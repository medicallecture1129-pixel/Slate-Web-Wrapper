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
} from '../types/models';
import { AppStrings, getStrings } from '../i18n/strings';
import { ResolvedSlateTheme, resolveSlateTheme } from '../theme/themes';
import { db, loadSettings, saveSettings, sha256Hex, todayDateKey, uid } from '../services/db';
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
export type OverlayScreen = null | 'SEARCH' | 'RECYCLE_BIN' | 'SCANNER';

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
      const hashed = await sha256Hex(pin);
      if (hashed === settings.pinHash) {
        setUnlocked(true);
        return true;
      }
      return false;
    },
    [settings.appLockEnabled, settings.pinHash],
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
      const hashed = await sha256Hex(pin);
      if (hashed === settings.pinHash) {
        setUnlockedFolders((prev) => new Set(prev).add(folderId));
        return true;
      }
      return false;
    },
    [settings.pinHash],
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
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
