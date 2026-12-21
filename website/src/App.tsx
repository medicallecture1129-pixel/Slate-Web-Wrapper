import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark as BookmarkIcon,
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Eraser,
  FilePlus2,
  Hand,
  Highlighter,
  History,
  Home,
  ImagePlus,
  LayoutPanelLeft,
  Layers,
  Link2,
  Loader2,
  Lock,
  Maximize,
  Menu,
  MessageSquare,
  Mic,
  MoreVertical,
  MousePointer2,
  Moon,
  MoveHorizontal,
  PenLine,
  Pencil,
  Plus,
  Presentation,
  Printer,
  Redo2,
  Ruler,
  Save,
  Scissors,
  Search,
  Settings as SettingsIcon,
  Shapes,
  Share2,
  Sparkles,
  Stamp,
  Star,
  StickyNote,
  Trash2,
  Triangle,
  Type,
  Undo2,
  Unlock,
  Video,
  Volume2,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import { PDFDocument, PDFCheckBox, PDFDropdown, PDFRadioGroup, PDFTextField } from 'pdf-lib';
import { AppProvider, useApp, type MainTab } from './context/AppContext';
import { HomeScreen } from './screens/HomeScreen';
import { FavoritesScreen, RecentScreen } from './screens/RecentAndFavoritesScreens';
import { SettingsScreen } from './screens/SettingsScreen';
import { GlobalSearchScreen, RecycleBinScreen } from './screens/GlobalSearchAndRecycleScreens';
import { CameraScanScreen } from './screens/CameraScanScreen';
import { AppLockScreen, SplashOverlay } from './screens/SplashAndLockScreen';
import { ThemeStoreScreen } from './screens/ThemeStoreScreen';
import { EditorSettingsScreen } from './screens/EditorSettingsScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { RecordingStudioDialog, RecordingsLibraryDialog } from './components/RecordingStudio';
import { AnnotationCanvas, type CanvasTextSpan } from './components/AnnotationCanvas';
import { ResourceLibraryPanel } from './components/ResourceLibrary';
import { ThumbnailSidebar } from './components/ThumbnailSidebar';
import {
  BackgroundPanel,
  ClassroomMiniToolsOverlay,
  ColorBoardModal,
  FullscreenObjectEditModal,
  InfiniteWhiteboardCanvas,
  SelectionFloatingBar,
  SharedFloatingToolDock,
  TreasureBoxPanel,
  WhiteboardModeToggle,
} from './components/WhiteboardPanels';
import {
  AiStudyModal,
  BookmarksTocModal,
  CommentsModal,
  ConfirmModal,
  DecorationsModal,
  ExportOptionsModal,
  FileInfoModal,
  FormFieldsModal,
  GoToPageModal,
  ImageEditorModal,
  ImageSourceModal,
  MergeImportModal,
  OcrTextModal,
  PageLayoutModal,
  RecordingSetupModal,
  ShapeEditModal,
  SignaturePadModal,
  SplitDocPickerModal,
  StampStickerModal,
  StudySummaryModal,
  TeleprompterOverlay,
  TextAndStickyModal,
  ToolOptionsPopup,
  VersionHistoryModal,
  VoiceNotesModal,
  type ClassRecordingResult,
  type ColorBoardTarget,
  type EditorPopupType,
  type PdfFormFieldInfo,
} from './components/EditorAndHomeDialogs';
import { db, formatFileSize, uid, type CanvasRecorderHandle } from './services/db';
import {
  addBlankPageAt,
  applyPageDecorations,
  blobToDataUrl,
  createPdfFromImages,
  deletePdfPages,
  duplicatePdfPages,
  exportAnnotatedPageAsPngDataUrl,
  exportPdfWithAnnotations,
  extractPdfPages,
  extractTextFromPdfPage,
  extractTextSpans,
  getPdfInfo,
  insertPdfBytesAt,
  reorderPdfPages,
  resolvePageSizePoints,
  rotatePdfPages,
  searchInPdf,
} from './services/pdfEngine';
import { collectPageNotesText, downloadBlob, speakText, startVoiceDictation, stopSpeaking } from './services/ocrAndStudy';
import { argbToCss } from './theme/themes';
import type {
  DocumentEntity,
  EditorTool,
  PageAnnotation,
  PageBackgroundSpec,
  PageLayoutConfig,
  PdfSearchHit,
  PdfTocEntry,
  VersionSnapshotEntity,
} from './types/models';

/* ------------------------------------------------------------------ */
/* Document editor — web port of Android PdfEditorScreen               */
/* Bottom dock: left small bar (back / main menu / treasure / search / */
/* more), centre tool bar with anchored options popups, right page    */
/* bar (undo / redo / add page / prev / thumbnails / next).           */
/* ------------------------------------------------------------------ */

type DialogKind =
  | null | 'TEXT' | 'IMAGE_EDIT' | 'SIGNATURE' | 'STAMP' | 'IMAGE_SOURCE' | 'VOICE'
  | 'AI' | 'BOOKMARKS' | 'VERSIONS' | 'LAYOUT' | 'EXPORT' | 'GOTO' | 'SPLIT_PICK'
  | 'MERGE' | 'FILE_INFO' | 'COMMENTS' | 'STUDY' | 'FORM' | 'OCR' | 'DECORATIONS'
  | 'SHAPE_EDIT' | 'RECORDING' | 'CLEAR_PAGE' | 'CLEAR_DOC' | 'EXIT_UNSAVED'
  | 'FULLSCREEN_EDIT' | 'DOC_COMMENTS' | 'SAVED_RECORDINGS';

const INSERT_TOOLS: EditorTool[] = ['IMAGE', 'SIGNATURE', 'STAMP', 'STICKER', 'INTERNAL_LINK', 'VOICE_NOTE'];

interface Snapshot {
  anns: PageAnnotation[];
  bgs: Record<number, PageBackgroundSpec>;
}

function EditorView() {
  const app = useApp();
  const {
    editingDocId: docId, editingInitialPage, closeEditor, settings, updateSettings,
    resolvedTheme, strings, bookmarks, audioNotes,
    downloadDocumentSlatePackage, downloadDocumentImages, refreshLibrary, notify,
    saveVersionSnapshot, getVersionsForDoc, recordStudySession, updateDocumentMeta,
    toggleFavoriteDocument, toasts, dismissToast, busyProgress, setBusyProgress,
    comments: docComments, addComment, updateComment, deleteComment,
    recordings: savedRecordings, startRecording, finishRecording, deleteRecording,
  } = app;

  const [doc, setDoc] = useState<DocumentEntity | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pageAspects, setPageAspects] = useState<number[]>([]);
  const [toc, setToc] = useState<PdfTocEntry[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [page, setPage] = useState(editingInitialPage);
  const [annotations, setAnnotations] = useState<PageAnnotation[]>([]);
  const [backgrounds, setBackgrounds] = useState<Record<number, PageBackgroundSpec>>({});
  const [tool, setTool] = useState<EditorTool>('PAN_READ');
  const [popup, setPopup] = useState<EditorPopupType>('NONE');
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [mainMenuOpen, setMainMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [treasureOpen, setTreasureOpen] = useState(false);
  const [backgroundOpen, setBackgroundOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [miniTool, setMiniTool] = useState<null | 'TIMER' | 'CALCULATOR'>(null);
  const [teleprompterOpen, setTeleprompterOpen] = useState(false);
  const [colorBoard, setColorBoard] = useState<ColorBoardTarget | null>(null);
  const [editingAnn, setEditingAnn] = useState<PageAnnotation | null>(null);
  const [pendingCoords, setPendingCoords] = useState({ x: 0.5, y: 0.5 });
  const [stampMode, setStampMode] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<PdfSearchHit[]>([]);
  const [activeHit, setActiveHit] = useState<number | null>(null);
  const [nightMode, setNightMode] = useState(false);
  const [readOnlyOverride, setReadOnlyOverride] = useState<boolean | null>(null);
  const [presentation, setPresentation] = useState(false);
  const [verticalScroll, setVerticalScroll] = useState(settings.verticalScrollMode);
  const [gridSnap, setGridSnap] = useState(false);
  const [showRuler, setShowRuler] = useState(false);
  const [showProtractor, setShowProtractor] = useState(false);
  const [orientationLocked, setOrientationLocked] = useState(false);
  const [cleanRecord, setCleanRecord] = useState(false);
  const [recordings, setRecordings] = useState<ClassRecordingResult[]>([]);
  const [versions, setVersions] = useState<VersionSnapshotEntity[]>([]);
  const [layout, setLayout] = useState<PageLayoutConfig>({
    pageSize: settings.defaultPageSize,
    orientation: settings.defaultPageOrientation,
    template: settings.defaultPagePattern,
    pageColorArgb: settings.pageBgColorArgb,
  });
  const [pageText, setPageText] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [formFields, setFormFields] = useState<PdfFormFieldInfo[]>([]);
  const [splitDoc, setSplitDoc] = useState<DocumentEntity | null>(null);
  const [splitBytes, setSplitBytes] = useState<Uint8Array | null>(null);
  const [splitPage, setSplitPage] = useState(0);
  const [splitAspects, setSplitAspects] = useState<number[]>([]);
  const [splitAnns, setSplitAnns] = useState<PageAnnotation[]>([]);
  const [hasClipboardPage, setHasClipboardPage] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [historyTick, setHistoryTick] = useState(0);
  const [dictating, setDictating] = useState(false);
  const [whiteboardMode, setWhiteboardMode] = useState(false);
  const [floatingDockOpen, setFloatingDockOpen] = useState(false);
  const [resourceLibraryOpen, setResourceLibraryOpen] = useState(false);
  const [textSpans, setTextSpans] = useState<CanvasTextSpan[]>([]);
  const [hasAnnClipboard, setHasAnnClipboard] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [canvasRecording, setCanvasRecording] = useState(false);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);

  const docRef = useRef<DocumentEntity | null>(null);
  const bytesRef = useRef<Uint8Array | null>(null);
  const annotationsRef = useRef<PageAnnotation[]>([]);
  const backgroundsRef = useRef<Record<number, PageBackgroundSpec>>({});
  const clipboardBytesRef = useRef<Uint8Array | null>(null);
  const annClipboardRef = useRef<PageAnnotation[]>([]);
  const undoStackRef = useRef<Snapshot[]>([]);
  const redoStackRef = useRef<Snapshot[]>([]);
  const committedRef = useRef<Snapshot>({ anns: [], bgs: {} });
  const openedAtRef = useRef(Date.now());
  const pagesVisitedRef = useRef(new Set<number>());
  const dictationStopRef = useRef<(() => void) | null>(null);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const recorderHandleRef = useRef<CanvasRecorderHandle | null>(null);

  const readOnly = readOnlyOverride ?? doc?.isReadOnly ?? false;

  /* ---------------- load ---------------- */
  useEffect(() => {
    if (!docId) return;
    let cancelled = false;
    setLoaded(false);
    setLoadError(null);
    (async () => {
      try {
        const [entity, bytes, anns, bgs, savedLayout] = await Promise.all([
          db.getDocument(docId),
          db.getPdfBytes(docId),
          db.getAnnotations(docId),
          db.getPageBackgrounds(docId),
          db.getPageLayout(docId),
        ]);
        if (cancelled) return;
        if (!entity || !bytes) {
          setLoadError('Document data could not be found.');
          return;
        }
        const info = await getPdfInfo(bytes);
        if (cancelled) return;
        docRef.current = entity;
        bytesRef.current = bytes;
        annotationsRef.current = anns;
        backgroundsRef.current = bgs;
        committedRef.current = { anns, bgs };
        undoStackRef.current = [];
        redoStackRef.current = [];
        setDoc(entity);
        setPdfBytes(bytes);
        setPageAspects(info.pageAspects);
        setToc(info.toc);
        setPageCount(info.pageCount);
        const start = Math.max(0, Math.min(info.pageCount - 1, editingInitialPage || entity.lastOpenedPage || 0));
        setPage(start);
        pagesVisitedRef.current = new Set([start]);
        setAnnotations(anns);
        setBackgrounds(bgs);
        if (savedLayout) setLayout(savedLayout);
        setLoaded(true);
        setDirty(false);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Failed to open document.');
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId]);

  /* ---------------- persistence ---------------- */
  const persistAll = useCallback(async (announce = false) => {
    if (!docId) return;
    await db.putAnnotations(docId, annotationsRef.current);
    await db.putPageBackgrounds(docId, backgroundsRef.current);
    if (docRef.current) {
      const updated = { ...docRef.current, lastOpenedPage: page, lastOpenedAt: Date.now(), updatedAt: Date.now() };
      docRef.current = updated;
      setDoc(updated);
      await db.putDocument(updated);
    }
    setDirty(false);
    if (announce) notify(strings.saveSuccessInternal, 'success');
    void refreshLibrary();
  }, [docId, page, notify, strings.saveSuccessInternal, refreshLibrary]);

  /* PDF word boxes for text-snap highlighter modes (AnnotationCanvas). */
  useEffect(() => {
    if (!pdfBytes) { setTextSpans([]); return; }
    let cancelled = false;
    extractTextSpans(pdfBytes)
      .then((byPage) => { if (!cancelled) setTextSpans(Object.values(byPage).flat()); })
      .catch(() => { if (!cancelled) setTextSpans([]); });
    return () => { cancelled = true; };
  }, [pdfBytes]);

  useEffect(() => {
    if (!docId || !loaded || !dirty || !settings.autoSaveEnabled) return;
    const t = setTimeout(() => { void persistAll(false); }, Math.max(1, settings.autoSaveIntervalSec) * 1000);
    return () => clearTimeout(t);
  }, [annotations, backgrounds, dirty, docId, loaded, settings.autoSaveEnabled, settings.autoSaveIntervalSec, persistAll]);

  /* ---------------- annotation mutation + history ---------------- */
  const commitSnapshot = useCallback(() => {
    undoStackRef.current = [...undoStackRef.current.slice(-79), committedRef.current];
    redoStackRef.current = [];
    committedRef.current = { anns: annotationsRef.current, bgs: backgroundsRef.current };
    setHistoryTick((t) => t + 1);
  }, []);

  const setAnns = useCallback((next: PageAnnotation[], commit = true) => {
    annotationsRef.current = next;
    setAnnotations(next);
    setDirty(true);
    if (commit) commitSnapshot();
  }, [commitSnapshot]);

  const handleAddAnnotation = useCallback((ann: PageAnnotation) => {
    setAnns([...annotationsRef.current, ann]);
  }, [setAnns]);

  const handleUpdateAnnotations = useCallback(
    (updater: (prev: PageAnnotation[]) => PageAnnotation[], pushHistory?: boolean) => {
      const next = updater(annotationsRef.current);
      annotationsRef.current = next;
      setAnnotations(next);
      setDirty(true);
      if (pushHistory) commitSnapshot();
    },
    [commitSnapshot],
  );

  const handleDeleteAnnotations = useCallback((ids: string[]) => {
    const drop = new Set(ids);
    setAnns(annotationsRef.current.filter((a) => !drop.has(a.id)));
    setSelectedIds((prev) => prev.filter((id) => !drop.has(id)));
  }, [setAnns]);

  const applySnapshot = useCallback((snap: Snapshot) => {
    annotationsRef.current = snap.anns;
    backgroundsRef.current = snap.bgs;
    committedRef.current = snap;
    setAnnotations(snap.anns);
    setBackgrounds(snap.bgs);
    setSelectedIds([]);
    setDirty(true);
    setHistoryTick((t) => t + 1);
  }, []);

  const undo = useCallback(() => {
    const prev = undoStackRef.current[undoStackRef.current.length - 1];
    if (!prev) return;
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current, committedRef.current];
    applySnapshot(prev);
  }, [applySnapshot]);

  const redo = useCallback(() => {
    const next = redoStackRef.current[redoStackRef.current.length - 1];
    if (!next) return;
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current, committedRef.current];
    applySnapshot(next);
  }, [applySnapshot]);

  const canUndo = historyTick >= 0 && undoStackRef.current.length > 0;
  const canRedo = historyTick >= 0 && redoStackRef.current.length > 0;

  /* ---------------- page ops ---------------- */
  const applyPageOp = useCallback(
    async (newBytes: Uint8Array, remap: (old: number) => number | null, focusPage?: number) => {
      if (!docId) return;
      try {
        const info = await getPdfInfo(newBytes);
        bytesRef.current = newBytes;
        setPdfBytes(newBytes);
        await db.putPdfBytes(docId, newBytes);
        setPageAspects(info.pageAspects);
        setToc(info.toc);
        setPageCount(info.pageCount);
        const nextAnns = annotationsRef.current.flatMap((a) => {
          const n = remap(a.pageIndex);
          return n === null ? [] : [{ ...a, pageIndex: n }];
        });
        const nextBgs: Record<number, PageBackgroundSpec> = {};
        Object.entries(backgroundsRef.current).forEach(([k, v]) => {
          const n = remap(Number(k));
          if (n !== null) nextBgs[n] = v;
        });
        annotationsRef.current = nextAnns;
        backgroundsRef.current = nextBgs;
        committedRef.current = { anns: nextAnns, bgs: nextBgs };
        setAnnotations(nextAnns);
        setBackgrounds(nextBgs);
        await db.putAnnotations(docId, nextAnns);
        await db.putPageBackgrounds(docId, nextBgs);
        if (docRef.current) {
          const updated: DocumentEntity = {
            ...docRef.current, pageCount: info.pageCount,
            sizeBytes: newBytes.byteLength, updatedAt: Date.now(),
          };
          docRef.current = updated;
          setDoc(updated);
          await db.putDocument(updated);
        }
        if (focusPage !== undefined) setPage(Math.max(0, Math.min(info.pageCount - 1, focusPage)));
        setDirty(false);
        void refreshLibrary();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Page operation failed.', 'error');
      }
    },
    [docId, notify, refreshLibrary],
  );

  const orderRemap = useCallback((order: Array<number | null>) => (old: number) => {
    const idx = order.indexOf(old);
    return idx === -1 ? null : idx;
  }, []);

  const goToPage = useCallback((i: number) => {
    setPage((prev) => {
      const next = Math.max(0, Math.min(pageCount - 1, i));
      if (next !== prev) pagesVisitedRef.current.add(next);
      return next;
    });
    setPanOffset({ x: 0, y: 0 });
  }, [pageCount]);

  /* ---------------- insert helpers ---------------- */
  const nextLayer = useCallback(
    () => annotationsRef.current.reduce((m, a) => Math.max(m, a.layerOrder), 0) + 1,
    [],
  );

  const makeAnn = useCallback((partial: Partial<PageAnnotation> & { type: PageAnnotation['type'] }): PageAnnotation => {
    const { x, y } = pendingCoords;
    const w = partial.right !== undefined && partial.left !== undefined ? partial.right - partial.left : 0.3;
    const h = partial.bottom !== undefined && partial.top !== undefined ? partial.bottom - partial.top : 0.16;
    const left = partial.left ?? Math.max(0.02, Math.min(0.98 - w, x - w / 2));
    const top = partial.top ?? Math.max(0.02, Math.min(0.98 - h, y - h / 2));
    return {
      id: uid('ann'), pageIndex: page, colorArgb: settings.defaultPenColor,
      strokeWidth: 2, opacity: 1, layerOrder: nextLayer(), createdAt: Date.now(),
      points: [], text: '', left, top, right: left + w, bottom: top + h,
      ...partial,
    } as PageAnnotation;
  }, [pendingCoords, page, settings.defaultPenColor, nextLayer]);

  const openInsertDialog = useCallback((insertTool: EditorTool, coords = { x: 0.5, y: 0.5 }) => {
    setPendingCoords(coords);
    setPopup('NONE');
    if (insertTool === 'IMAGE') setDialog('IMAGE_SOURCE');
    else if (insertTool === 'SIGNATURE') setDialog('SIGNATURE');
    else if (insertTool === 'STAMP') { setStampMode(true); setDialog('STAMP'); }
    else if (insertTool === 'STICKER') { setStampMode(false); setDialog('STAMP'); }
    else if (insertTool === 'INTERNAL_LINK') { setStampMode(false); setDialog('STAMP'); }
    else if (insertTool === 'VOICE_NOTE') setDialog('VOICE');
  }, []);

  const handleRequestPlaceAt = useCallback((x: number, y: number): boolean => {
    if (readOnly) return false;
    if (INSERT_TOOLS.includes(tool)) {
      openInsertDialog(tool, { x, y });
      return true;
    }
    return false;
  }, [tool, readOnly, openInsertDialog]);

  const insertImageFile = useCallback(async (file: File) => {
    const dataUrl = await blobToDataUrl(file);
    const dims = await new Promise<{ w: number; h: number }>((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ w: img.naturalWidth || 4, h: img.naturalHeight || 3 });
      img.onerror = () => resolve({ w: 4, h: 3 });
      img.src = dataUrl;
    });
    const aspect = pageAspects[page] ?? 0.707;
    const wNorm = 0.42;
    const hNorm = Math.min(0.6, (wNorm * aspect * dims.h) / Math.max(1, dims.w));
    const ann = makeAnn({
      type: 'IMAGE', mediaDataUrl: dataUrl,
      left: Math.max(0.02, Math.min(0.98 - wNorm, pendingCoords.x - wNorm / 2)),
      top: Math.max(0.02, Math.min(0.98 - hNorm, pendingCoords.y - hNorm / 2)),
      right: Math.max(0.02, Math.min(0.98 - wNorm, pendingCoords.x - wNorm / 2)) + wNorm,
      bottom: Math.max(0.02, Math.min(0.98 - hNorm, pendingCoords.y - hNorm / 2)) + hNorm,
    });
    handleAddAnnotation(ann);
    setSelectedIds([ann.id]);
    setTool('SELECT');
  }, [makeAnn, pendingCoords, pageAspects, page, handleAddAnnotation]);

  /* ---------------- search ---------------- */
  const runSearch = useCallback((q: string) => {
    setSearchQuery(q);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (!q.trim() || !bytesRef.current) {
      setSearchHits([]);
      setActiveHit(null);
      return;
    }
    searchTimerRef.current = setTimeout(() => {
      void searchInPdf(bytesRef.current as Uint8Array, q).then((hits) => {
        setSearchHits(hits);
        if (hits.length) {
          setActiveHit(hits[0].occurrenceInDoc);
          goToPage(hits[0].pageIndex);
        } else setActiveHit(null);
      });
    }, 350);
  }, [goToPage]);

  const stepSearch = useCallback((dir: 1 | -1) => {
    if (!searchHits.length) return;
    const idx = searchHits.findIndex((h) => h.occurrenceInDoc === activeHit);
    const next = searchHits[(idx + dir + searchHits.length) % searchHits.length];
    setActiveHit(next.occurrenceInDoc);
    goToPage(next.pageIndex);
  }, [searchHits, activeHit, goToPage]);

  /* ---------------- exit / save ---------------- */
  const exitEditor = useCallback(async () => {
    if (recorderHandleRef.current) {
      const handle = recorderHandleRef.current;
      recorderHandleRef.current = null;
      setCanvasRecording(false);
      await finishRecording(handle, 'Class recording', docId).catch(() => undefined);
    }
    stopSpeaking();
    dictationStopRef.current?.();
    await persistAll(false);
    const secs = Math.floor((Date.now() - openedAtRef.current) / 1000);
    if (docId) void recordStudySession(docId, pagesVisitedRef.current.size, secs);
    closeEditor();
  }, [persistAll, docId, recordStudySession, closeEditor, finishRecording]);

  const requestExit = useCallback(() => {
    if (dirty && !settings.autoSaveEnabled) setDialog('EXIT_UNSAVED');
    else void exitEditor();
  }, [dirty, settings.autoSaveEnabled, exitEditor]);

  /* ---------------- keyboard ---------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void persistAll(true); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); setSearchOpen(true); }
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') goToPage(page + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') goToPage(page - 1);
      else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)));
      else if (e.key === '-') setZoom((z) => Math.max(0.4, +(z - 0.25).toFixed(2)));
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length && !readOnly) handleDeleteAnnotations(selectedIds);
      else if (e.key === 'Escape') {
        setPopup('NONE'); setMainMenuOpen(false); setMoreMenuOpen(false);
        setTreasureOpen(false); setPresentation(false); setResourceLibraryOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, persistAll, goToPage, page, selectedIds, readOnly, handleDeleteAnnotations]);

  /* ---------------- derived ---------------- */
  const selectedAnns = useMemo(
    () => annotations.filter((a) => selectedIds.includes(a.id)),
    [annotations, selectedIds],
  );
  const docBookmarks = useMemo(
    () => bookmarks.filter((b) => b.documentId === docId).sort((a, b) => a.pageIndex - b.pageIndex),
    [bookmarks, docId],
  );
  const pageBookmarked = docBookmarks.some((b) => b.pageIndex === page);

  if (!docId) return null;

  if (loadError) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 p-6"
        style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}>
        <p className="text-sm font-semibold text-center">{loadError}</p>
        <button type="button" onClick={closeEditor} className="px-4 py-2 rounded-xl text-sm font-bold"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
          Back
        </button>
      </div>
    );
  }

  if (!loaded || !pdfBytes || !doc) {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center"
        style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}>
        <Loader2 className="animate-spin" size={28} />
      </div>
    );
  }

  /* ---------------- actions ---------------- */
  const toggleBookmark = async (i: number) => {
    const existing = bookmarks.find((b) => b.documentId === docId && b.pageIndex === i);
    if (existing) await db.deleteBookmark(existing.id);
    else await db.putBookmark({ id: uid('bm'), documentId: docId, pageIndex: i, title: `Page ${i + 1}`, createdAt: Date.now() });
    void refreshLibrary();
  };

  const openAi = async () => {
    const [embedded] = await Promise.all([
      extractTextFromPdfPage(pdfBytes, page).catch(() => ''),
    ]);
    const notes = collectPageNotesText(annotations.filter((a) => a.pageIndex === page));
    setPageText([embedded, notes].filter(Boolean).join('\n'));
    setDialog('AI');
  };

  const openOcr = async () => {
    const text = await extractTextFromPdfPage(pdfBytes, page).catch(() => '');
    setOcrText(text);
    await db.putPageOcr({ id: `${docId}:${page}`, documentId: docId, pageIndex: page, extractedText: text, updatedAt: Date.now() });
    setDialog('OCR');
  };

  const readPageAloud = async () => {
    const embedded = await extractTextFromPdfPage(pdfBytes, page).catch(() => '');
    const notes = collectPageNotesText(annotations.filter((a) => a.pageIndex === page));
    const text = [embedded, notes].filter(Boolean).join('. ');
    if (!text.trim()) { notify('No text to read on this page.', 'info'); return; }
    speakText(text, settings.language);
  };

  const openVersions = async () => {
    setVersions(await getVersionsForDoc(docId));
    setDialog('VERSIONS');
  };

  const saveSnapshot = async () => {
    await persistAll(false);
    await saveVersionSnapshot(
      docId, `Snapshot ${new Date().toLocaleString()}`,
      annotationsRef.current, backgroundsRef.current, pageCount, pdfBytes.byteLength,
    );
    notify('Version snapshot saved.', 'success');
  };

  const restoreVersion = (v: VersionSnapshotEntity) => {
    try {
      const anns = JSON.parse(v.annotationsJson) as PageAnnotation[];
      const bgs = JSON.parse(v.pageBackgroundsJson) as Record<number, PageBackgroundSpec>;
      annotationsRef.current = anns;
      backgroundsRef.current = bgs;
      setAnnotations(anns);
      setBackgrounds(bgs);
      commitSnapshot();
      setDirty(true);
      notify('Version restored.', 'success');
    } catch {
      notify('Could not restore this version.', 'error');
    }
  };

  const exportPdfMode = async (mode: 'EDITABLE' | 'FLATTEN' | 'ORIGINAL') => {
    await persistAll(false);
    if (mode === 'ORIGINAL') {
      downloadBlob(new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' }), `${doc.name}.pdf`);
      return;
    }
    setBusyProgress({ label: strings.exportLabel });
    try {
      const out = await exportPdfWithAnnotations(pdfBytes, annotationsRef.current, backgroundsRef.current, mode);
      downloadBlob(new Blob([out as unknown as BlobPart], { type: 'application/pdf' }), `${doc.name}.pdf`);
    } finally {
      setBusyProgress(null);
    }
  };

  const printPdf = async () => {
    await persistAll(false);
    const out = await exportPdfWithAnnotations(pdfBytes, annotationsRef.current, backgroundsRef.current, 'FLATTEN');
    const url = URL.createObjectURL(new Blob([out as unknown as BlobPart], { type: 'application/pdf' }));
    const frame = document.createElement('iframe');
    frame.style.display = 'none';
    frame.src = url;
    document.body.appendChild(frame);
    frame.onload = () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 60000);
    };
  };

  const shareDoc = async () => {
    await persistAll(false);
    const out = await exportPdfWithAnnotations(pdfBytes, annotationsRef.current, backgroundsRef.current, 'FLATTEN');
    const file = new File([out as unknown as BlobPart], `${doc.name}.pdf`, { type: 'application/pdf' });
    const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
    if (nav.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: doc.name }).catch(() => undefined);
    } else {
      downloadBlob(file, `${doc.name}.pdf`);
      notify('Sharing not supported here — PDF downloaded instead.', 'info');
    }
  };

  const applyLayout = async (next: PageLayoutConfig) => {
    setLayout(next);
    await db.putPageLayout(docId, next);
    // Template + page colour become the background of every page.
    const kindMap: Record<string, PageBackgroundSpec['kind']> = {
      BLANK: 'SOLID_COLOR', RULED: 'LINED', FOUR_LINE: 'ENGLISH_FOUR_LINE', GRID: 'GRID',
      GRAPH_FINE: 'PHYSICS_GRID', DOTTED: 'DOTTED', CORNELL: 'CORNELL',
      MUSIC_STAFF: 'MUSIC_STAFF', ISOMETRIC: 'CHEM_HEX', PLANNER_WEEKLY: 'LINED',
    };
    const bg: PageBackgroundSpec = { kind: kindMap[next.template] ?? 'SOLID_COLOR', colorArgb: next.pageColorArgb };
    const nextBgs: Record<number, PageBackgroundSpec> = {};
    for (let i = 0; i < pageCount; i++) nextBgs[i] = bg;
    backgroundsRef.current = nextBgs;
    setBackgrounds(nextBgs);
    setDirty(true);
    commitSnapshot();
    // Resize every page to the chosen size/orientation (content scaled to fit).
    try {
      const src = await PDFDocument.load(pdfBytes);
      const out = await PDFDocument.create();
      const [sizeW, sizeH] = resolvePageSizePoints(next.pageSize, next.orientation);
      for (const srcPage of src.getPages()) {
        const embedded = await out.embedPage(srcPage);
        const p = out.addPage([sizeW, sizeH]);
        const scale = Math.min(sizeW / embedded.width, sizeH / embedded.height);
        const w = embedded.width * scale;
        const h = embedded.height * scale;
        p.drawPage(embedded, { x: (sizeW - w) / 2, y: (sizeH - h) / 2, width: w, height: h });
      }
      await applyPageOp(new Uint8Array(await out.save()), (o) => o, page);
      notify('Page layout applied to all pages.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Layout resize failed.', 'error');
    }
  };

  const openFormFields = async () => {
    try {
      const pdf = await PDFDocument.load(pdfBytes);
      const fields = pdf.getForm().getFields().map((f): PdfFormFieldInfo => {
        if (f instanceof PDFTextField) return { name: f.getName(), kind: 'TEXT', value: f.getText() ?? '' };
        if (f instanceof PDFCheckBox) return { name: f.getName(), kind: 'CHECKBOX', value: f.isChecked() ? 'true' : 'false' };
        if (f instanceof PDFDropdown) return { name: f.getName(), kind: 'DROPDOWN', value: f.getSelected()[0] ?? '', options: f.getOptions() };
        if (f instanceof PDFRadioGroup) return { name: f.getName(), kind: 'RADIO', value: f.getSelected() ?? '', options: f.getOptions() };
        return { name: f.getName(), kind: 'OTHER', value: '' };
      });
      setFormFields(fields);
    } catch {
      setFormFields([]);
    }
    setDialog('FORM');
  };

  const fillFormFields = async (values: Record<string, string>) => {
    try {
      const pdf = await PDFDocument.load(pdfBytes);
      const form = pdf.getForm();
      for (const [name, value] of Object.entries(values)) {
        const field = form.getFieldMaybe(name);
        if (!field) continue;
        if (field instanceof PDFTextField) field.setText(value);
        else if (field instanceof PDFCheckBox) { if (value === 'true') field.check(); else field.uncheck(); }
        else if (field instanceof PDFDropdown && value) field.select(value);
        else if (field instanceof PDFRadioGroup && value) field.select(value);
      }
      await applyPageOp(new Uint8Array(await pdf.save()), (o) => o, page);
      notify('Form filled and saved into the PDF.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Form fill failed.', 'error');
    }
  };

  const openSplit = async (target: DocumentEntity) => {
    const [bytes, anns] = await Promise.all([db.getPdfBytes(target.id), db.getAnnotations(target.id)]);
    if (!bytes) { notify('Reference document data not found.', 'error'); return; }
    const info = await getPdfInfo(bytes);
    setSplitDoc(target);
    setSplitBytes(bytes);
    setSplitAspects(info.pageAspects);
    setSplitAnns(anns);
    setSplitPage(Math.min(target.lastOpenedPage || 0, info.pageCount - 1));
  };

  const playVoiceNote = (ann: PageAnnotation) => {
    if (playingVoiceId === ann.id) {
      voiceAudioRef.current?.pause();
      setPlayingVoiceId(null);
      return;
    }
    const note = audioNotes.find((n) => n.id === ann.audioNoteId)
      ?? audioNotes.find((n) => n.documentId === docId && n.pageIndex === ann.pageIndex);
    if (!note) { setDialog('VOICE'); return; }
    voiceAudioRef.current?.pause();
    const audio = new Audio(note.audioDataUrl);
    voiceAudioRef.current = audio;
    audio.onended = () => setPlayingVoiceId(null);
    void audio.play().then(() => setPlayingVoiceId(ann.id)).catch(() => notify('Could not play voice note.', 'error'));
  };

  const toggleDictation = () => {
    if (dictating) {
      dictationStopRef.current?.();
      dictationStopRef.current = null;
      setDictating(false);
      return;
    }
    setDictating(true);
    dictationStopRef.current = startVoiceDictation(
      settings.language,
      (chunk, isFinal) => {
        if (!isFinal || !chunk.trim()) return;
        const ann = makeAnn({
          type: 'TEXT_BOX', text: chunk.trim(), colorArgb: settings.textColorArgb,
          fontChoice: settings.textFont, fontSizeSp: settings.textSizeSp,
          left: 0.08, right: 0.92, top: 0.08, bottom: 0.2,
        });
        handleAddAnnotation(ann);
        setSelectedIds([ann.id]);
      },
      () => setDictating(false),
      () => { setDictating(false); notify('Voice dictation unavailable in this browser.', 'error'); },
    );
  };

  /* selection operations */
  const mapSelected = (fn: (a: PageAnnotation) => PageAnnotation) => {
    const ids = new Set(selectedIds);
    setAnns(annotationsRef.current.map((a) => (ids.has(a.id) ? fn(a) : a)));
  };
  const duplicateSelected = () => {
    const copies = selectedAnns.map((a) => ({
      ...a, id: uid('ann'), layerOrder: nextLayer() + Math.random(),
      left: Math.min(0.95, a.left + 0.03), right: Math.min(0.98, a.right + 0.03),
      top: Math.min(0.95, a.top + 0.03), bottom: Math.min(0.98, a.bottom + 0.03),
      points: a.points.map((p) => ({ ...p, x: Math.min(1, p.x + 0.03), y: Math.min(1, p.y + 0.03) })),
      createdAt: Date.now(),
    }));
    setAnns([...annotationsRef.current, ...copies]);
    setSelectedIds(copies.map((c) => c.id));
  };
  const copySelected = (cut: boolean) => {
    annClipboardRef.current = selectedAnns.map((a) => ({ ...a, points: a.points.map((p) => ({ ...p })) }));
    setHasAnnClipboard(annClipboardRef.current.length > 0);
    if (cut) handleDeleteAnnotations(selectedIds);
    notify(cut ? 'Selection cut.' : 'Selection copied.', 'success');
  };
  const pasteAnnotationsAt = (nx: number, ny: number) => {
    if (!annClipboardRef.current.length) return;
    const copies = annClipboardRef.current.map((a) => {
      const w = a.right - a.left;
      const h = a.bottom - a.top;
      const left = Math.max(0.01, Math.min(0.99 - w, nx - w / 2));
      const top = Math.max(0.01, Math.min(0.99 - h, ny - h / 2));
      return {
        ...a, id: uid('ann'), pageIndex: page, layerOrder: nextLayer() + Math.random(),
        left, right: left + w, top, bottom: top + h,
        points: a.points.map((pt) => ({ ...pt, x: Math.min(1, Math.max(0, pt.x - a.left + left)), y: Math.min(1, Math.max(0, pt.y - a.top + top)) })),
        createdAt: Date.now(),
      };
    });
    setAnns([...annotationsRef.current, ...copies]);
    setSelectedIds(copies.map((c) => c.id));
  };
  const pasteAnnotations = () => {
    if (!annClipboardRef.current.length) { notify('Nothing copied yet.', 'info'); return; }
    const copies = annClipboardRef.current.map((a) => ({
      ...a, id: uid('ann'), pageIndex: page, layerOrder: nextLayer() + Math.random(),
      left: Math.min(0.95, a.left + 0.03), right: Math.min(0.98, a.right + 0.03),
      top: Math.min(0.95, a.top + 0.03), bottom: Math.min(0.98, a.bottom + 0.03),
      points: a.points.map((p) => ({ ...p, x: Math.min(1, p.x + 0.03), y: Math.min(1, p.y + 0.03) })),
      createdAt: Date.now(),
    }));
    setAnns([...annotationsRef.current, ...copies]);
    setSelectedIds(copies.map((c) => c.id));
  };
  const groupSelected = (group: boolean) => {
    const gid = group ? uid('grp') : null;
    mapSelected((a) => ({ ...a, groupId: gid }));
    notify(group ? 'Selection grouped.' : 'Selection ungrouped.', 'success');
  };
  const editSelected = () => {
    const ann = selectedAnns[0];
    if (!ann) return;
    setEditingAnn(ann);
    if (ann.type === 'TEXT_BOX' || ann.type === 'STICKY_NOTE') setDialog('TEXT');
    else if (ann.type === 'IMAGE' || ann.type === 'SIGNATURE') setDialog('IMAGE_EDIT');
    else if (ann.type === 'SHAPE') setDialog('SHAPE_EDIT');
    else if (ann.type === 'VOICE_NOTE') playVoiceNote(ann);
    else setDialog('FULLSCREEN_EDIT');
  };

  const insertResourceObject = (resourceId: string, colorArgb: number) => {
    if (readOnly) { notify(strings.readOnlyMode, 'info'); return; }
    const ann = makeAnn({
      type: 'RESOURCE_OBJECT', resourceId, colorArgb,
      left: 0.3, right: 0.7, top: 0.3, bottom: 0.62,
    });
    handleAddAnnotation(ann);
    setSelectedIds([ann.id]);
    setTool('SELECT');
  };

  /* Context canvas recording: captures the largest editor canvas (the
     annotation layer) with mic/quality from settings, persisted via
     finishRecording so it survives in Saved recordings. */
  const toggleCanvasRecording = async () => {
    const handle = recorderHandleRef.current;
    if (handle) {
      recorderHandleRef.current = null;
      setCanvasRecording(false);
      try {
        const rec = await finishRecording(handle, `${doc.name} — page ${page + 1}`, docId);
        notify(`Recording saved (${Math.round(rec.durationMs / 1000)}s).`, 'success');
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Could not save recording.', 'error');
      }
      return;
    }
    const canvases = Array.from(workspaceRef.current?.querySelectorAll<HTMLCanvasElement>('canvas') ?? []);
    const canvas = canvases.sort((a, b) => (a.width * a.height) - (b.width * b.height)).pop();
    if (!canvas) { notify('No editor canvas to record.', 'error'); return; }
    try {
      recorderHandleRef.current = await startRecording(canvas, docId);
      setCanvasRecording(true);
      notify('Recording started. Strokes are chapter-marked.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not start recording (mic permission?).', 'error');
    }
  };

  const clearPage = () => {
    setAnns(annotationsRef.current.filter((a) => a.pageIndex !== page || a.isLocked));
    setSelectedIds([]);
    notify(strings.clearPage, 'success');
  };
  const clearDocument = () => {
    setAnns(annotationsRef.current.filter((a) => a.isLocked));
    backgroundsRef.current = {};
    setBackgrounds({});
    setSelectedIds([]);
    notify(strings.clearDocument, 'success');
  };

  const colorBoardValue = (): number => {
    switch (colorBoard) {
      case 'HIGHLIGHTER': return settings.hlColorArgb;
      case 'LASER': return settings.laserColorArgb;
      case 'SHAPE_STROKE': return settings.shapeColorArgb;
      case 'SHAPE_FILL': return settings.shapeFillArgb ?? settings.shapeColorArgb;
      case 'TEXT_COLOR': return settings.textColorArgb;
      case 'TEXT_HIGHLIGHT': return settings.textHighlightColorArgb ?? settings.hlColorArgb;
      case 'TEXT_BG': return settings.textBoxBgArgb ?? (0xfffef08a | 0);
      case 'TEXT_BORDER': return settings.textBoxBorderColorArgb ?? settings.textColorArgb;
      default: return settings.defaultPenColor;
    }
  };
  const applyColorBoard = (argb: number) => {
    const recent = [argb, ...settings.recentColors.filter((c) => c !== argb)].slice(0, 12);
    switch (colorBoard) {
      case 'HIGHLIGHTER': updateSettings({ hlColorArgb: argb, recentColors: recent }); break;
      case 'LASER': updateSettings({ laserColorArgb: argb, recentColors: recent }); break;
      case 'SHAPE_STROKE': updateSettings({ shapeColorArgb: argb, recentColors: recent }); break;
      case 'SHAPE_FILL': updateSettings({ shapeFillArgb: argb, recentColors: recent }); break;
      case 'TEXT_COLOR': updateSettings({ textColorArgb: argb, recentColors: recent }); break;
      case 'TEXT_HIGHLIGHT': updateSettings({ textHighlightColorArgb: argb, recentColors: recent }); break;
      case 'TEXT_BG': updateSettings({ textBoxBgArgb: argb, recentColors: recent }); break;
      case 'TEXT_BORDER': updateSettings({ textBoxBorderColorArgb: argb, recentColors: recent }); break;
      default: updateSettings({ defaultPenColor: argb, recentColors: recent });
    }
  };

  const tapTool = (next: EditorTool, pop: EditorPopupType) => {
    setMainMenuOpen(false); setMoreMenuOpen(false); setTreasureOpen(false);
    if (tool === next && popup !== pop) setPopup(pop);
    else if (tool === next && popup === pop) setPopup('NONE');
    else { setTool(next); setPopup('NONE'); }
  };

  const toolButtons: Array<{ id: EditorTool; pop: EditorPopupType; label: string; Icon: LucideIcon; color?: number }> = [
    { id: 'SELECT', pop: 'SELECT', label: 'Select', Icon: MousePointer2 },
    { id: 'PEN', pop: 'PEN', label: 'Pen', Icon: Pencil, color: settings.defaultPenColor },
    { id: 'HIGHLIGHTER', pop: 'HIGHLIGHTER', label: 'Highlighter', Icon: Highlighter, color: settings.hlColorArgb },
    { id: 'ERASER', pop: 'ERASER', label: 'Eraser', Icon: Eraser },
    { id: 'LASER_POINTER', pop: 'LASER', label: 'Laser', Icon: Sparkles, color: settings.laserColorArgb },
    { id: 'TEXT_BOX', pop: 'TEXT', label: 'Text', Icon: Type, color: settings.textColorArgb },
    { id: 'SHAPE', pop: 'SHAPE', label: 'Shape', Icon: Shapes, color: settings.shapeColorArgb },
  ];

  const menuItemCls = 'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-left transition active:scale-[0.98]';
  const iconBtn = (active = false): React.CSSProperties => ({
    background: active ? resolvedTheme.dockActiveBg : resolvedTheme.surface2,
    color: active ? resolvedTheme.accent : resolvedTheme.text,
  });

  const canvasForPage = (i: number) => (
    <AnnotationCanvas
      pdfBytes={pdfBytes}
      pageIndex={i}
      aspectRatio={pageAspects[i] ?? 0.707}
      annotations={annotations}
      background={backgrounds[i]}
      searchHits={searchHits.filter((h) => h.pageIndex === i)}
      activeSearchOccurrence={activeHit}
      activeTool={tool}
      settings={settings}
      readOnly={readOnly || presentation}
      nightMode={nightMode}
      gridSnap={gridSnap}
      showRuler={showRuler}
      showProtractor={showProtractor}
      zoom={zoom}
      panOffset={i === page ? panOffset : { x: 0, y: 0 }}
      onPanOffsetChange={setPanOffset}
      selectedIds={i === page ? selectedIds : []}
      onSelectIds={(ids) => { if (i !== page) goToPage(i); setSelectedIds(ids); }}
      onAddAnnotation={handleAddAnnotation}
      onUpdateAnnotations={handleUpdateAnnotations}
      onDeleteAnnotationsById={handleDeleteAnnotations}
      onEditTextAnnotation={(ann) => { setEditingAnn(ann); setDialog('TEXT'); }}
      onEditImageAnnotation={(ann) => { setEditingAnn(ann); setDialog('IMAGE_EDIT'); }}
      onActivateLink={(ann) => {
        if (ann.targetPageIndex !== null && ann.targetPageIndex !== undefined) goToPage(ann.targetPageIndex);
        else if (ann.targetUrl) window.open(ann.targetUrl, '_blank', 'noopener');
        else if (ann.text && /^https?:\/\//.test(ann.text)) window.open(ann.text, '_blank', 'noopener');
      }}
      onPlayVoiceNote={playVoiceNote}
      onEyedropColor={(argb) => {
        updateSettings({ defaultPenColor: argb, recentColors: [argb, ...settings.recentColors.filter((c) => c !== argb)].slice(0, 12) });
        notify(`Pen color picked: ${argbToCss(argb)}`, 'success');
        setTool('PEN');
      }}
      onRequestPlaceAt={i === page ? handleRequestPlaceAt : undefined}
      presentationMode={presentation}
      textSpans={textSpans}
      hasAnnotationClipboard={hasAnnClipboard}
      onPasteAtPosition={i === page ? pasteAnnotationsAt : undefined}
      onUndo={undo}
      onRedo={redo}
      onZoomChange={(z) => setZoom(Math.min(4, Math.max(0.4, z)))}
      audioOffsetProvider={() => (recorderHandleRef.current
        ? Date.now() - recorderHandleRef.current.startedAt : null)}
      onStrokeCreated={(audioOffsetMs) => {
        if (audioOffsetMs !== null) recorderHandleRef.current?.addChapter(`Stroke — page ${i + 1}`);
      }}
    />
  );

  const hideBars = presentation || cleanRecord;

  return (
    <div className="fixed inset-0 z-40 flex flex-col"
      style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}>
      {/* Blueprint TopTabsBar (3 modes, dirty dot #F59E0B) */}
      {!hideBars && settings.topTabsMode !== 'ALWAYS_OFF' && (
        <div className="flex items-center gap-1.5 px-2 py-1.5 border-b overflow-x-auto no-scrollbar shrink-0"
          style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.dockBorder }}>
          {(() => {
            let tabs: string[] = [];
            try { tabs = JSON.parse(localStorage.getItem('slate_open_tabs_v1') ?? '[]'); } catch { tabs = []; }
            if (!tabs.includes(docId)) { tabs = [...tabs, docId].slice(-8); try { localStorage.setItem('slate_open_tabs_v1', JSON.stringify(tabs)); } catch { /* quota */ } }
            return tabs.map(id => {
              const d = app.documents.find(x => x.id === id);
              if (!d) return null;
              const active = id === docId;
              return (
                <span key={id} className="flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0"
                  style={active ? { background: resolvedTheme.accent, color: resolvedTheme.accentFg } : { background: resolvedTheme.surface2, color: resolvedTheme.text }}>
                  <button type="button" onClick={() => { if (!active) app.openDocumentEditor(id, 0); }} className="max-w-36 truncate">{d.name}</button>
                  {active && dirty && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: '#F59E0B' }} />}
                  <button type="button" aria-label="Close tab" className="p-0.5 rounded-full"
                    onClick={() => { const next = tabs.filter(t => t !== id); try { localStorage.setItem('slate_open_tabs_v1', JSON.stringify(next)); } catch { /* quota */ } if (active) requestExit(); }}>
                    <X size={12} />
                  </button>
                </span>
              );
            });
          })()}
          {!dirty && settings.autoSaveEnabled && (
            <span className="ml-auto px-2.5 py-1 rounded-full text-[11px] font-bold text-white whitespace-nowrap shrink-0" style={{ background: '#15803D' }}>✓ Auto-Saved</span>
          )}
        </div>
      )}
      {!hideBars && settings.limitedMode && (
        <div className="px-3 py-1.5 text-[11px] font-semibold shrink-0" style={{ background: '#FEF3C7', color: '#92400E' }}>
          Limited Mode — no sync folder connected. Connect one in Settings to sync and replace originals.
        </div>
      )}
      {/* Top bar */}
      {!hideBars && (
        <header className="flex items-center gap-1.5 px-2.5 py-2 border-b backdrop-blur-xl shrink-0"
          style={{ background: resolvedTheme.dockBg, borderColor: resolvedTheme.dockBorder }}>
          <button type="button" onClick={requestExit} className="p-2 rounded-xl transition active:scale-95"
            style={iconBtn()} aria-label="Back to library">
            <ChevronLeft size={18} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="font-bold text-sm truncate">{doc.name}</div>
            <div className="text-[11px] tabular-nums" style={{ color: resolvedTheme.muted }}>
              Page {page + 1} / {pageCount} • {formatFileSize(doc.sizeBytes)}
              {dirty ? ` • ${strings.saveStatusUnsaved}` : ` • ${strings.saveStatusSaved}`}
              {readOnly ? ` • ${strings.readOnlyMode}` : ''}
            </div>
          </div>
          <button type="button" title={pageBookmarked ? 'Remove bookmark' : strings.addBookmark}
            onClick={() => void toggleBookmark(page)}
            className="p-2 rounded-xl transition active:scale-95" style={iconBtn(pageBookmarked)}>
            <BookmarkIcon size={17} fill={pageBookmarked ? 'currentColor' : 'none'} />
          </button>
          <button type="button" title={doc.isFavorite ? strings.unfavorite : strings.favorite}
            onClick={() => { void toggleFavoriteDocument(docId); setDoc({ ...doc, isFavorite: !doc.isFavorite }); }}
            className="p-2 rounded-xl transition active:scale-95" style={iconBtn(doc.isFavorite)}>
            <Star size={17} fill={doc.isFavorite ? 'currentColor' : 'none'} />
          </button>
          <button type="button" title={strings.save} onClick={() => void persistAll(true)}
            className="p-2 rounded-xl transition active:scale-95" style={iconBtn(dirty)}>
            <Save size={17} />
          </button>
          <button type="button" title={strings.share} onClick={() => void shareDoc()}
            className="p-2 rounded-xl transition active:scale-95 hidden sm:block" style={iconBtn()}>
            <Share2 size={17} />
          </button>
          <button type="button" title={strings.exportLabel} onClick={() => setDialog('EXPORT')}
            className="p-2 rounded-xl transition active:scale-95" style={iconBtn()}>
            <Download size={17} />
          </button>
        </header>
      )}

      {/* Search strip */}
      {searchOpen && !hideBars && (
        <div className="flex items-center gap-1.5 px-2.5 py-2 border-b shrink-0"
          style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.dockBorder }}>
          <Search size={16} style={{ color: resolvedTheme.muted }} />
          <input
            autoFocus value={searchQuery} onChange={(e) => runSearch(e.target.value)}
            placeholder={strings.searchInPdf}
            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border text-xs outline-none"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
          />
          <span className="text-[11px] font-bold tabular-nums whitespace-nowrap" style={{ color: resolvedTheme.muted }}>
            {searchHits.length
              ? `${searchHits.findIndex((h) => h.occurrenceInDoc === activeHit) + 1}/${searchHits.length}`
              : '0/0'}
          </span>
          <button type="button" onClick={() => stepSearch(-1)} className="p-1.5 rounded-lg" style={iconBtn()} aria-label="Previous match">
            <ChevronLeft size={15} />
          </button>
          <button type="button" onClick={() => stepSearch(1)} className="p-1.5 rounded-lg" style={iconBtn()} aria-label="Next match">
            <ChevronRight size={15} />
          </button>
          <button type="button" onClick={() => { setSearchOpen(false); runSearch(''); }} className="p-1.5 rounded-lg" style={iconBtn()} aria-label={strings.close}>
            <X size={15} />
          </button>
        </div>
      )}

      {/* Workspace */}
      <div className="flex-1 flex min-h-0 relative">
        <div ref={workspaceRef} className="flex-1 overflow-auto relative min-w-0">
          {whiteboardMode ? (
            <InfiniteWhiteboardCanvas
              strokes={annotations.filter((a) => a.pageIndex === page)}
              activeTool={readOnly || presentation ? 'PAN_READ' : tool}
              pageIndex={page}
              backgroundColor={backgrounds[page] ? argbToCss(backgrounds[page].colorArgb) : undefined}
              onAddAnnotation={readOnly || presentation ? undefined : handleAddAnnotation}
              onDeleteAnnotationsById={readOnly || presentation ? undefined : handleDeleteAnnotations}
            />
          ) : verticalScroll ? (
            <div className="flex flex-col items-center gap-4 py-4">
              {Array.from({ length: pageCount }, (_, i) => (
                <div key={i} className="w-full" onClick={() => { if (i !== page) goToPage(i); }}>
                  {Math.abs(i - page) <= 2 ? canvasForPage(i) : (
                    <div className="mx-auto flex items-center justify-center text-xs font-bold"
                      style={{
                        width: 'min(92vw, 760px)', aspectRatio: String(pageAspects[i] ?? 0.707),
                        background: resolvedTheme.surface2, color: resolvedTheme.muted,
                      }}>
                      Page {i + 1}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            canvasForPage(page)
          )}
          {whiteboardMode && !hideBars && (
            <div className="absolute top-2 left-2 z-20 shadow-xl rounded-xl">
              <WhiteboardModeToggle infinite={whiteboardMode} onChange={setWhiteboardMode} />
            </div>
          )}
          {canvasRecording && (
            <button type="button" onClick={() => void toggleCanvasRecording()}
              className="absolute top-2 right-2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold shadow-xl bg-rose-600 text-white">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" /> Stop recording
            </button>
          )}
          {presentation && (
            <>
              <button type="button" aria-label="Previous page" onClick={() => goToPage(page - 1)}
                className="absolute left-2 top-1/2 -translate-y-1/2 p-2.5 rounded-full shadow-xl"
                style={{ background: resolvedTheme.dockBg, color: resolvedTheme.text }}>
                <ChevronLeft size={20} />
              </button>
              <button type="button" aria-label="Next page" onClick={() => goToPage(page + 1)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2.5 rounded-full shadow-xl"
                style={{ background: resolvedTheme.dockBg, color: resolvedTheme.text }}>
                <ChevronRight size={20} />
              </button>
              <button type="button" onClick={() => setPresentation(false)}
                className="absolute top-2 right-2 px-3 py-1.5 rounded-full text-xs font-bold shadow-xl"
                style={{ background: resolvedTheme.dockBg, color: resolvedTheme.text }}>
                {page + 1}/{pageCount} • Exit
              </button>
            </>
          )}
        </div>

        {/* Split reference pane */}
        {splitDoc && splitBytes && (
          <div className="w-[42%] min-w-56 border-l flex flex-col shrink-0"
            style={{ borderColor: resolvedTheme.dockBorder, background: resolvedTheme.surface }}>
            <div className="flex items-center gap-1 px-2 py-1.5 border-b" style={{ borderColor: resolvedTheme.border }}>
              <BookOpen size={14} style={{ color: resolvedTheme.accent }} />
              <span className="flex-1 min-w-0 truncate text-xs font-bold">{splitDoc.name}</span>
              <button type="button" onClick={() => setSplitPage((p) => Math.max(0, p - 1))} className="p-1 rounded-lg" style={iconBtn()} aria-label="Reference previous page">
                <ChevronLeft size={14} />
              </button>
              <span className="text-[11px] font-bold tabular-nums">{splitPage + 1}/{splitAspects.length}</span>
              <button type="button" onClick={() => setSplitPage((p) => Math.min(splitAspects.length - 1, p + 1))} className="p-1 rounded-lg" style={iconBtn()} aria-label="Reference next page">
                <ChevronRight size={14} />
              </button>
              <button type="button" onClick={() => { setSplitDoc(null); setSplitBytes(null); }} className="p-1 rounded-lg" style={iconBtn()} aria-label="Close split view">
                <X size={14} />
              </button>
            </div>
            <div className="flex-1 overflow-auto">
              <AnnotationCanvas
                pdfBytes={splitBytes} pageIndex={splitPage}
                aspectRatio={splitAspects[splitPage] ?? 0.707}
                annotations={splitAnns} searchHits={[]} activeSearchOccurrence={null}
                activeTool="PAN_READ" settings={settings} readOnly
                nightMode={nightMode} gridSnap={false} showRuler={false} showProtractor={false}
                zoom={1} panOffset={{ x: 0, y: 0 }} onPanOffsetChange={() => undefined}
                selectedIds={[]} onSelectIds={() => undefined}
                onAddAnnotation={() => undefined} onUpdateAnnotations={() => undefined}
                onDeleteAnnotationsById={() => undefined}
                onEditTextAnnotation={() => undefined} onEditImageAnnotation={() => undefined}
                onActivateLink={() => undefined} onPlayVoiceNote={() => undefined}
                onEyedropColor={() => undefined}
              />
            </div>
          </div>
        )}
      </div>

      {/* Selection bar + extra selection ops */}
      {!hideBars && selectedAnns.length > 0 && (
        <>
          <SelectionFloatingBar
            selectedAnns={selectedAnns}
            onBringForward={() => mapSelected((a) => ({ ...a, layerOrder: a.layerOrder + 1 }))}
            onSendBackward={() => mapSelected((a) => ({ ...a, layerOrder: a.layerOrder - 1 }))}
            onDuplicate={duplicateSelected}
            onRotate90={() => mapSelected((a) => ({ ...a, rotationDeg: ((a.rotationDeg ?? 0) + 90) % 360 }))}
            onFlipH={() => mapSelected((a) => ({ ...a, flipX: !a.flipX }))}
            onFlipV={() => mapSelected((a) => ({ ...a, flipY: !a.flipY }))}
            onToggleLock={() => mapSelected((a) => ({ ...a, isLocked: !a.isLocked }))}
            onToggleShapeHelper={(helper) => mapSelected((a) => helper === 'CENTER'
              ? { ...a, showCenterPoint: !a.showCenterPoint }
              : helper === 'INCIRCLE'
                ? { ...a, showIncircle: !a.showIncircle }
                : { ...a, showCircumcircle: !a.showCircumcircle })}
            onEditSelected={editSelected}
            onEditFullscreen={() => setDialog('FULLSCREEN_EDIT')}
            onGroup={() => groupSelected(true)}
            onUngroup={() => groupSelected(false)}
            onDelete={() => handleDeleteAnnotations(selectedIds)}
          />
          <div className="fixed top-[7.5rem] left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2 py-1 rounded-2xl shadow-xl border backdrop-blur-xl max-w-[95vw] overflow-x-auto"
            style={{ background: resolvedTheme.dockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}>
            {([
              ['Copy', () => copySelected(false)],
              ['Cut', () => copySelected(true)],
              ['Paste', pasteAnnotations],
              ['Group', () => groupSelected(true)],
              ['Ungroup', () => groupSelected(false)],
              ['Select all', () => setSelectedIds(annotations.filter((a) => a.pageIndex === page).map((a) => a.id))],
              ['Deselect', () => setSelectedIds([])],
            ] as Array<[string, () => void]>).map(([label, fn]) => (
              <button key={label} type="button" onClick={fn}
                className="px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap" style={iconBtn()}>
                {label}
              </button>
            ))}
          </div>
        </>
      )}

      {/* Bottom dock (Android 3-tier: left bar / centre tools / right page bar) */}
      {!hideBars && (
        <footer className="relative shrink-0 px-1.5 pb-1.5 pt-1" style={{ background: 'transparent' }}>
          <ToolOptionsPopup
            popup={popup}
            onClose={() => setPopup('NONE')}
            onInsertTool={(t) => {
              if (INSERT_TOOLS.includes(t)) { setTool(t); openInsertDialog(t); }
              else { setTool(t); setPopup('NONE'); }
            }}
            onClearPage={() => { setPopup('NONE'); setDialog('CLEAR_PAGE'); }}
            onClearDocument={() => { setPopup('NONE'); setDialog('CLEAR_DOC'); }}
            onSelectAllOnPage={() => {
              setSelectedIds(annotations.filter((a) => a.pageIndex === page).map((a) => a.id));
              setPopup('NONE');
            }}
            onOpenColorBoard={(target) => setColorBoard(target)}
            onStartClassRecording={() => { setPopup('NONE'); setDialog('RECORDING'); }}
            onOpenBackground={() => { setPopup('NONE'); setBackgroundOpen(true); }}
            onOpenTreasureBox={() => { setPopup('NONE'); setTreasureOpen(true); }}
          />

          {/* Main menu popup */}
          {mainMenuOpen && (
            <div className="absolute bottom-full left-2 mb-2 z-40 w-64 max-h-[70vh] overflow-y-auto rounded-2xl border shadow-2xl p-2 space-y-0.5"
              style={{ background: resolvedTheme.solidPopupBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}>
              {([
                [FilePlus2, strings.addPdfMerge, () => setDialog('MERGE')],
                [Download, strings.exportLabel, () => setDialog('EXPORT')],
                [Download, `PDF (${strings.withNotesLabel})`, () => void exportPdfMode('FLATTEN')],
                [Save, strings.save, () => void persistAll(true)],
                [Share2, strings.sendToDevice, () => void downloadDocumentSlatePackage(docId)],
                [Share2, strings.share, () => void shareDoc()],
                [Printer, strings.printPdf, () => void printPdf()],
                [LayoutPanelLeft, strings.pageLayoutTitle, () => setDialog('LAYOUT')],
                [Maximize, strings.fullscreenModeLabel, () => {
                  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
                  else void document.documentElement.requestFullscreen().catch(() => notify('Fullscreen unavailable.', 'info'));
                  updateSettings({ editorFullscreen: !settings.editorFullscreen });
                }],
                [Presentation, strings.presentationMode, () => setPresentation(true)],
              ] as Array<[LucideIcon, string, () => void]>).map(([Icon, label, fn]) => (
                <button key={label} type="button" className={menuItemCls}
                  onClick={() => { setMainMenuOpen(false); fn(); }}>
                  <Icon size={16} style={{ color: resolvedTheme.accent }} /> {label}
                </button>
              ))}
              <div className="flex items-center justify-between px-3 py-2 text-xs font-semibold">
                <span>{strings.saveModeLabel}</span>
                <span className="flex gap-1">
                  {(['EDITABLE', 'FLATTEN'] as const).map((m) => (
                    <button key={m} type="button" onClick={() => updateSettings({ saveMode: m })}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold"
                      style={settings.saveMode === m
                        ? { background: resolvedTheme.accent, color: resolvedTheme.accentFg }
                        : iconBtn()}>
                      {m === 'EDITABLE' ? strings.saveModeEditable : strings.saveModeFlatten}
                    </button>
                  ))}
                </span>
              </div>
            </div>
          )}

          {/* More menu popup */}
          {moreMenuOpen && (
            <div className="absolute bottom-full left-2 mb-2 z-40 w-72 max-h-[74vh] overflow-y-auto rounded-2xl border shadow-2xl p-2 space-y-0.5"
              style={{ background: resolvedTheme.solidPopupBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}>
              <div className="px-3 pt-1.5 pb-0.5 text-[11px] font-extrabold uppercase tracking-wide" style={{ color: resolvedTheme.accent }}>
                View & layout
              </div>
              {([
                [MoveHorizontal, verticalScroll ? 'Horizontal page flip' : 'Vertical scroll', verticalScroll,
                  () => { setVerticalScroll((v) => !v); updateSettings({ verticalScrollMode: !verticalScroll }); }],
                [Moon, strings.nightMode, nightMode, () => setNightMode((v) => !v)],
                [readOnly ? Lock : Unlock, strings.readOnlyMode, readOnly, () => setReadOnlyOverride(!readOnly)],
                [Presentation, strings.presentationMode, presentation, () => setPresentation(true)],
                [BookOpen, strings.splitScreenMode, Boolean(splitDoc), () => setDialog('SPLIT_PICK')],
                [Ruler, strings.ruler, showRuler, () => setShowRuler((v) => !v)],
                [Triangle, strings.protractor, showProtractor, () => setShowProtractor((v) => !v)],
                [Shapes, strings.gridSnap, gridSnap, () => setGridSnap((v) => !v)],
                [Presentation, strings.whiteboardMode, whiteboardMode, () => setWhiteboardMode((v) => !v)],
                [MoveHorizontal, 'Floating tool dock', floatingDockOpen, () => setFloatingDockOpen((v) => !v)],
              ] as Array<[LucideIcon, string, boolean, () => void]>).map(([Icon, label, on, fn]) => (
                <button key={label} type="button" className={menuItemCls}
                  onClick={() => { setMoreMenuOpen(false); fn(); }}>
                  <Icon size={16} style={{ color: resolvedTheme.accent }} />
                  <span className="flex-1">{label}</span>
                  {on && <span className="text-[11px] font-extrabold" style={{ color: resolvedTheme.accent }}>✓</span>}
                </button>
              ))}
              <div className="flex items-center justify-between px-3 py-2 text-xs font-semibold">
                <span>{strings.whiteboardMode}</span>
                <WhiteboardModeToggle infinite={whiteboardMode} onChange={setWhiteboardMode} />
              </div>
              <button type="button" className={menuItemCls}
                onClick={async () => {
                  setMoreMenuOpen(false);
                  try {
                    const orient = screen.orientation as ScreenOrientation & {
                      lock?: (o: string) => Promise<void>; unlock?: () => void;
                    };
                    if (orientationLocked) { orient.unlock?.(); setOrientationLocked(false); }
                    else if (orient.lock) { await orient.lock('portrait'); setOrientationLocked(true); }
                    else notify('Orientation lock is not supported in this browser.', 'info');
                  } catch {
                    notify('Orientation lock needs fullscreen in this browser.', 'info');
                  }
                }}>
                <Lock size={16} style={{ color: resolvedTheme.accent }} />
                <span className="flex-1">Orientation lock</span>
                {orientationLocked && <span className="text-[11px] font-extrabold" style={{ color: resolvedTheme.accent }}>✓</span>}
              </button>
              <div className="px-3 pt-2 pb-0.5 text-[11px] font-extrabold uppercase tracking-wide" style={{ color: resolvedTheme.accent }}>
                Document tools
              </div>
              {([
                [BookmarkIcon, strings.bookmarksAndToc, () => setDialog('BOOKMARKS')],
                [History, strings.versionHistory, () => void openVersions()],
                [Save, 'Save version snapshot', () => void saveSnapshot()],
                [Sparkles, strings.aiAssistant, () => void openAi()],
                [Camera, strings.ocrPage, () => void openOcr()],
                [Volume2, strings.readAloudTts, () => void readPageAloud()],
                [Mic, dictating ? 'Stop voice typing' : strings.voiceTyping, () => toggleDictation()],
                [Mic, strings.audioNotes, () => setDialog('VOICE')],
                [MessageSquare, 'Comments & notes', () => setDialog('COMMENTS')],
                [MessageSquare, 'Document comments', () => setDialog('DOC_COMMENTS')],
                [Shapes, 'Resource library', () => setResourceLibraryOpen(true)],
                [BookOpen, strings.studySummary, () => setDialog('STUDY')],
                [Type, 'PDF form fields', () => void openFormFields()],
                [PenLine, 'Header, footer & watermark', () => setDialog('DECORATIONS')],
                [Video, strings.classRecordingLabel, () => setDialog('RECORDING')],
                [Video, canvasRecording ? 'Stop & save recording' : 'Record canvas (saved)', () => void toggleCanvasRecording()],
                [Video, 'Saved recordings', () => setDialog('SAVED_RECORDINGS')],
                [Type, 'Teleprompter', () => setTeleprompterOpen(true)],
                [Download, strings.exportImages, () => void downloadDocumentImages(docId)],
                [Copy, strings.duplicate, () => void app.duplicateDocument(docId).then(() => notify('Document duplicated in library.', 'success'))],
                [Scissors, strings.splitPdf, () => {
                  void app.splitDocumentByRangesAction(docId, [[0, page], [page + 1, pageCount - 1]])
                    .then(() => notify('Split parts saved to library.', 'success'));
                }],
                [LayoutPanelLeft, strings.pageProperties, () => setDialog('FILE_INFO')],
              ] as Array<[LucideIcon, string, () => void]>).map(([Icon, label, fn]) => (
                <button key={label} type="button" className={menuItemCls}
                  onClick={() => { setMoreMenuOpen(false); fn(); }}>
                  <Icon size={16} style={{ color: resolvedTheme.accent }} /> {label}
                </button>
              ))}
              <button type="button" className={`${menuItemCls} text-rose-500`}
                onClick={() => { setMoreMenuOpen(false); setDialog('CLEAR_DOC'); }}>
                <Trash2 size={16} /> {strings.clearDocument}
              </button>
            </div>
          )}

          <div className="flex items-stretch gap-1.5">
            {/* Left small bar */}
            <div className="flex items-center gap-0.5 shrink-0 border px-1.5 py-1" style={{ background: '#0B0C11', borderColor: resolvedTheme.dockBorder, borderRadius: 10 }}>
              <button type="button" onClick={requestExit} title="Back" className="p-2 rounded-xl transition active:scale-95" style={iconBtn()}>
                <ChevronLeft size={20} color="#38BDF8" />
              </button>
              <button type="button" title="Main menu"
                onClick={() => { setMainMenuOpen((v) => !v); setMoreMenuOpen(false); setTreasureOpen(false); setPopup('NONE'); }}
                className="p-2 rounded-xl transition active:scale-95" style={iconBtn(mainMenuOpen)}>
                <Menu size={20} color="#D4B059" />
              </button>
              <button type="button" title={strings.treasureBoxTitle}
                onClick={() => { setTreasureOpen((v) => !v); setMainMenuOpen(false); setMoreMenuOpen(false); setPopup('NONE'); }}
                className="p-2 rounded-xl transition active:scale-95" style={iconBtn(treasureOpen)}>
                <Layers size={20} color="#F5F0E1" />
              </button>
              <button type="button" title={strings.searchInPdf}
                onClick={() => { setSearchOpen((v) => !v); setMainMenuOpen(false); setMoreMenuOpen(false); }}
                className="p-2 rounded-xl transition active:scale-95" style={iconBtn(searchOpen)}>
                <Search size={20} color="#38BDF8" />
              </button>
              <button type="button" title={strings.moreOptions}
                onClick={() => { setMoreMenuOpen((v) => !v); setMainMenuOpen(false); setTreasureOpen(false); setPopup('NONE'); }}
                className="p-2 rounded-xl transition active:scale-95" style={iconBtn(moreMenuOpen)}>
                <span className="flex flex-col items-center gap-[3px] px-1" aria-hidden><span className="w-[5px] h-[5px] rounded-full bg-sky-400"/><span className="w-[5px] h-[5px] rounded-full bg-amber-400"/><span className="w-[5px] h-[5px] rounded-full bg-teal-300"/></span>
              </button>
            </div>

            {/* Centre tool bar */}
            <div className="flex items-center gap-0.5 overflow-x-auto flex-1 min-w-40 justify-start sm:justify-center border px-1.5 py-1" style={{ background: '#0B0C11', borderColor: resolvedTheme.dockBorder, borderRadius: 10 }}>
              <button type="button" title="Read / Pan"
                onClick={() => { setTool('PAN_READ'); setPopup('NONE'); }}
                className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-bold shrink-0 transition active:scale-95"
                style={iconBtn(tool === 'PAN_READ')}>
                <Hand size={20} color="#E5E7EB" />
              </button>
              {toolButtons.map(({ id, pop, label, Icon, color }) => (
                <button key={id} type="button" title={`${label} (tap again for options)`}
                  onClick={() => tapTool(id, pop)}
                  className="relative flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-bold shrink-0 transition active:scale-95"
                  style={iconBtn(tool === id || popup === pop)}>
                  <Icon size={20} />
                  {color !== undefined && (
                    <span className="absolute bottom-1 w-4 h-1 rounded-full" style={{ backgroundColor: argbToCss(color) }} />
                  )}
                </button>
              ))}
              <button type="button" title="Insert"
                onClick={() => { setPopup(popup === 'INSERT' ? 'NONE' : 'INSERT'); setMainMenuOpen(false); setMoreMenuOpen(false); }}
                className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-bold shrink-0 transition active:scale-95"
                style={iconBtn(popup === 'INSERT')}>
                <Plus size={20} />
              </button>
              <button type="button" title="Sticky note" hidden
                onClick={() => { setTool('STICKY_NOTE'); setPopup('NONE'); }}
                className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-bold shrink-0 transition active:scale-95"
                style={iconBtn(tool === 'STICKY_NOTE')}>
                <StickyNote size={18} /> Sticky
              </button>
              <button type="button" title="Image" hidden
                onClick={() => { setTool('IMAGE'); openInsertDialog('IMAGE'); }}
                className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-bold shrink-0 transition active:scale-95"
                style={iconBtn(tool === 'IMAGE')}>
                <ImagePlus size={18} /> Image
              </button>
              <button type="button" title="Signature" hidden
                onClick={() => { setTool('SIGNATURE'); openInsertDialog('SIGNATURE'); }}
                className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-bold shrink-0 transition active:scale-95"
                style={iconBtn(tool === 'SIGNATURE')}>
                <PenLine size={18} /> Sign
              </button>
              <button type="button" title="Stamp / sticker / link" hidden
                onClick={() => { setTool('STAMP'); openInsertDialog('STAMP'); }}
                className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-bold shrink-0 transition active:scale-95"
                style={iconBtn(tool === 'STAMP' || tool === 'STICKER' || tool === 'INTERNAL_LINK')}>
                <Stamp size={18} /> Stamp
              </button>
              <button type="button" title={strings.voiceNoteLabel} hidden
                onClick={() => { setTool('VOICE_NOTE'); openInsertDialog('VOICE_NOTE'); }}
                className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-bold shrink-0 transition active:scale-95"
                style={iconBtn(tool === 'VOICE_NOTE')}>
                <Mic size={18} /> Voice
              </button>
              <button type="button" title="Internal page link" hidden
                onClick={() => { setTool('INTERNAL_LINK'); openInsertDialog('INTERNAL_LINK'); }}
                className="flex flex-col items-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-bold shrink-0 transition active:scale-95"
                style={iconBtn(tool === 'INTERNAL_LINK')}>
                <Link2 size={18} /> Link
              </button>
            </div>

            {/* Right page bar */}
            <div className="flex items-center gap-0.5 shrink-0 border px-1.5 py-1" style={{ background: '#0B0C11', borderColor: resolvedTheme.dockBorder, borderRadius: 10 }}>
              <button type="button" title={strings.undo} disabled={!canUndo} onClick={undo}
                className="p-2 rounded-xl transition active:scale-95 disabled:opacity-35" style={iconBtn()}>
                <Undo2 size={19} color="#7DD3FC" />
              </button>
              <button type="button" title={strings.redo} disabled={!canRedo} onClick={redo}
                className="p-2 rounded-xl transition active:scale-95 disabled:opacity-35" style={iconBtn()}>
                <Redo2 size={19} color="#7DD3FC" />
              </button>
              <button type="button" title={strings.addPageAfter} disabled={readOnly}
                onClick={() => void addBlankPageAt(pdfBytes, page + 1)
                  .then((b) => applyPageOp(b, (o) => (o > page ? o + 1 : o), page + 1))}
                className="p-2 rounded-xl transition active:scale-95 disabled:opacity-35" style={iconBtn()}>
                <FilePlus2 size={19} color="#F5F0E1" />
              </button>
              <button type="button" title="Previous page" disabled={page <= 0} onClick={() => goToPage(page - 1)}
                className="p-2 rounded-xl transition active:scale-95 disabled:opacity-35" style={iconBtn()}>
                <ChevronLeft size={19} />
              </button>
              <button type="button" title={strings.goToPage} onClick={() => setDialog('GOTO')}
                className="px-2 py-2 rounded-xl text-[11px] font-extrabold tabular-nums transition active:scale-95" style={iconBtn()}>
                <span aria-hidden>▦</span> {page + 1}/{pageCount}
              </button>
              <button type="button" title={strings.thumbnailSidebar} hidden onClick={() => setSidebarOpen(true)}
                className="p-2 rounded-xl transition active:scale-95" style={iconBtn(sidebarOpen)}>
                <LayoutPanelLeft size={16} />
              </button>
              <button type="button" title="Next page" disabled={page >= pageCount - 1} onClick={() => goToPage(page + 1)}
                className="p-2 rounded-xl transition active:scale-95 disabled:opacity-35" style={iconBtn()}>
                <ChevronRight size={19} />
              </button>
              <span className="hidden">
                <button type="button" title="Zoom out" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.25).toFixed(2)))}
                  className="p-2 rounded-xl transition active:scale-95" style={iconBtn()}>
                  <ZoomOut size={15} />
                </button>
                <button type="button" title={strings.fitPageToScreen} onClick={() => { setZoom(1); setPanOffset({ x: 0, y: 0 }); }}
                  className="px-1.5 py-2 rounded-xl text-[11px] font-bold tabular-nums" style={iconBtn()}>
                  {Math.round(zoom * 100)}%
                </button>
                <button type="button" title="Zoom in" onClick={() => setZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))}
                  className="p-2 rounded-xl transition active:scale-95" style={iconBtn()}>
                  <ZoomIn size={15} />
                </button>
              </span>
            </div>
          </div>
        </footer>
      )}

      {/* Panels */}
      <BackgroundPanel
        open={backgroundOpen}
        onClose={() => setBackgroundOpen(false)}
        currentBg={backgrounds[page] ?? { kind: 'NONE', colorArgb: settings.pageBgColorArgb }}
        onApplyPage={(bg) => {
          const next = { ...backgroundsRef.current, [page]: bg };
          backgroundsRef.current = next;
          setBackgrounds(next);
          setDirty(true);
          commitSnapshot();
        }}
        onApplyAllPages={(bg) => {
          const next: Record<number, PageBackgroundSpec> = {};
          for (let i = 0; i < pageCount; i++) next[i] = bg;
          backgroundsRef.current = next;
          setBackgrounds(next);
          setDirty(true);
          commitSnapshot();
          notify('Background applied to all pages.', 'success');
        }}
      />
      <TreasureBoxPanel
        open={treasureOpen}
        onClose={() => setTreasureOpen(false)}
        onInsertResource={(resourceId, colorArgb) => {
          insertResourceObject(resourceId, colorArgb);
          setTreasureOpen(false);
        }}
        onToggleSpotlight={() => setSpotlightOpen((v) => !v)}
        spotlightActive={spotlightOpen}
        onOpenMiniTool={(t) => { setMiniTool(t); setTreasureOpen(false); }}
      />
      <ClassroomMiniToolsOverlay
        spotlightOpen={spotlightOpen}
        onCloseSpotlight={() => setSpotlightOpen(false)}
        miniTool={miniTool}
        onCloseMiniTool={() => setMiniTool(null)}
      />
      <TeleprompterOverlay open={teleprompterOpen} onClose={() => setTeleprompterOpen(false)} />
      {floatingDockOpen && !hideBars && (
        <SharedFloatingToolDock
          activeTool={tool}
          onSelectTool={(t) => { setTool(t); setPopup('NONE'); }}
          editingEnabled={!readOnly}
          onToggleEditing={() => setReadOnlyOverride(!readOnly)}
          canUndo={canUndo}
          canRedo={canRedo}
          onUndo={undo}
          onRedo={redo}
          onClear={() => setDialog('CLEAR_PAGE')}
          showPageArrows
          currentPageIndex={page}
          pageCount={pageCount}
          onPrevPage={() => goToPage(page - 1)}
          onNextPage={() => goToPage(page + 1)}
          onClose={() => setFloatingDockOpen(false)}
          onOpenColorBoard={(target) => setColorBoard(target)}
        />
      )}
      <ResourceLibraryPanel
        open={resourceLibraryOpen}
        onClose={() => setResourceLibraryOpen(false)}
        language={settings.language}
        onInsertResource={insertResourceObject}
      />
      <ColorBoardModal
        open={colorBoard !== null}
        title={strings.colorBoardTitle}
        currentArgb={colorBoardValue()}
        onSelect={(argb) => { applyColorBoard(argb); setColorBoard(null); }}
        onClose={() => setColorBoard(null)}
      />

      {/* Dialogs */}
      <TextAndStickyModal
        open={dialog === 'TEXT'}
        annotation={editingAnn}
        onSave={(updated) => {
          if (annotationsRef.current.some((a) => a.id === updated.id)) {
            setAnns(annotationsRef.current.map((a) => (a.id === updated.id ? updated : a)));
          } else handleAddAnnotation(updated);
          setEditingAnn(null);
        }}
        onClose={() => { setDialog(null); setEditingAnn(null); }}
      />
      <ImageEditorModal
        open={dialog === 'IMAGE_EDIT'}
        annotation={editingAnn}
        onSave={(updated) => {
          setAnns(annotationsRef.current.map((a) => (a.id === updated.id ? updated : a)));
          setEditingAnn(null);
        }}
        onClose={() => { setDialog(null); setEditingAnn(null); }}
      />
      <ShapeEditModal
        open={dialog === 'SHAPE_EDIT'}
        annotation={editingAnn}
        onSave={(updated) => {
          setAnns(annotationsRef.current.map((a) => (a.id === updated.id ? updated : a)));
          setEditingAnn(null);
        }}
        onClose={() => { setDialog(null); setEditingAnn(null); }}
      />
      <SignaturePadModal
        open={dialog === 'SIGNATURE'}
        onClose={() => setDialog(null)}
        onInsertSignature={(dataUrl) => {
          const ann = makeAnn({
            type: 'SIGNATURE', mediaDataUrl: dataUrl,
            left: Math.max(0.02, pendingCoords.x - 0.17), right: Math.min(0.98, pendingCoords.x + 0.17),
            top: Math.max(0.02, pendingCoords.y - 0.07), bottom: Math.min(0.98, pendingCoords.y + 0.07),
          });
          handleAddAnnotation(ann);
          setSelectedIds([ann.id]);
          setTool('SELECT');
        }}
      />
      <StampStickerModal
        open={dialog === 'STAMP'}
        onClose={() => setDialog(null)}
        onSelectStamp={(kind, colorArgb, text) => {
          const ann = makeAnn({
            type: 'STAMP', stampKind: kind, colorArgb, text,
            left: Math.max(0.02, pendingCoords.x - 0.16), right: Math.min(0.98, pendingCoords.x + 0.16),
            top: Math.max(0.02, pendingCoords.y - 0.045), bottom: Math.min(0.98, pendingCoords.y + 0.045),
          });
          handleAddAnnotation(ann);
          setSelectedIds([ann.id]);
          setTool('SELECT');
        }}
        onSelectSticker={(emoji) => {
          const ann = makeAnn({
            type: 'STICKER', text: emoji, stickerIconName: emoji, fontSizeSp: 36,
            left: Math.max(0.02, pendingCoords.x - 0.05), right: Math.min(0.98, pendingCoords.x + 0.05),
            top: Math.max(0.02, pendingCoords.y - 0.04), bottom: Math.min(0.98, pendingCoords.y + 0.04),
          });
          handleAddAnnotation(ann);
          setSelectedIds([ann.id]);
          setTool('SELECT');
        }}
        onSelectLink={(label, targetPage) => {
          const ann = makeAnn({
            type: 'INTERNAL_LINK', text: label, targetPageIndex: Math.min(pageCount - 1, targetPage),
            colorArgb: 0xff2563eb | 0, isUnderline: true,
            left: Math.max(0.02, pendingCoords.x - 0.14), right: Math.min(0.98, pendingCoords.x + 0.14),
            top: Math.max(0.02, pendingCoords.y - 0.03), bottom: Math.min(0.98, pendingCoords.y + 0.03),
          });
          handleAddAnnotation(ann);
          setSelectedIds([ann.id]);
          setTool('SELECT');
          notify(`Link to page ${Math.min(pageCount - 1, targetPage) + 1} inserted. Tap it in Read mode to jump.`, 'success');
        }}
      />
      <ImageSourceModal
        open={dialog === 'IMAGE_SOURCE'}
        onPickFile={(file) => void insertImageFile(file)}
        onClose={() => setDialog(null)}
      />
      <VoiceNotesModal
        open={dialog === 'VOICE'}
        documentId={docId}
        pageIndex={page}
        notes={audioNotes}
        onAddVoiceNote={async (title, dataUrl, durationMs) => {
          const note = {
            id: uid('audio'), documentId: docId, pageIndex: page,
            audioDataUrl: dataUrl, title, durationMs, createdAt: Date.now(),
          };
          await db.putAudioNote(note);
          const ann = makeAnn({
            type: 'VOICE_NOTE', text: title, audioNoteId: note.id, audioDurationMs: durationMs,
            colorArgb: 0xff7c3aed | 0,
            left: Math.max(0.02, pendingCoords.x - 0.09), right: Math.min(0.98, pendingCoords.x + 0.09),
            top: Math.max(0.02, pendingCoords.y - 0.035), bottom: Math.min(0.98, pendingCoords.y + 0.035),
          });
          handleAddAnnotation(ann);
          setSelectedIds([ann.id]);
          void refreshLibrary();
          notify('Voice note pinned to this page.', 'success');
        }}
        onDeleteVoiceNote={async (id) => {
          await db.deleteAudioNote(id);
          setAnns(annotationsRef.current.filter((a) => a.audioNoteId !== id));
          void refreshLibrary();
        }}
        onClose={() => setDialog(null)}
      />
      <AiStudyModal
        open={dialog === 'AI'} documentId={docId} pageIndex={page} pageText={pageText}
        onClose={() => setDialog(null)}
      />
      <BookmarksTocModal
        open={dialog === 'BOOKMARKS'}
        bookmarks={docBookmarks}
        toc={toc}
        onJumpToPage={goToPage}
        onAddCurrentBookmark={() => void toggleBookmark(page)}
        onDeleteBookmark={(id) => { void db.deleteBookmark(id).then(() => refreshLibrary()); }}
        onClose={() => setDialog(null)}
      />
      <VersionHistoryModal
        open={dialog === 'VERSIONS'} versions={versions}
        onRestoreVersion={restoreVersion} onClose={() => setDialog(null)}
      />
      <PageLayoutModal
        open={dialog === 'LAYOUT'} layout={layout}
        onSave={(next) => void applyLayout(next)} onClose={() => setDialog(null)}
      />
      <ExportOptionsModal
        open={dialog === 'EXPORT'} docName={doc.name}
        onExportPdf={(mode) => void exportPdfMode(mode)}
        onExportSlate={() => void downloadDocumentSlatePackage(docId)}
        onExportPngPage={() => {
          void exportAnnotatedPageAsPngDataUrl(pdfBytes, page, annotations, backgrounds[page]).then((dataUrl) => {
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = `${doc.name}-page-${page + 1}.png`;
            a.click();
          });
        }}
        onPrint={() => void printPdf()}
        onClose={() => setDialog(null)}
      />
      <GoToPageModal
        open={dialog === 'GOTO'} pageCount={pageCount} currentPage={page}
        onGo={goToPage} onClose={() => setDialog(null)}
      />
      <SplitDocPickerModal
        open={dialog === 'SPLIT_PICK'} excludeDocId={docId}
        onPick={(target) => void openSplit(target)} onClose={() => setDialog(null)}
      />
      <MergeImportModal
        open={dialog === 'MERGE'} pageCount={pageCount} currentPage={page}
        onImport={(file, insertAt) => {
          void (async () => {
            try {
              if (file.type.startsWith('image/')) {
                const dataUrl = await blobToDataUrl(file);
                const imgPdf = await createPdfFromImages([{ dataUrl }]);
                const next = await insertPdfBytesAt(pdfBytes, imgPdf, insertAt);
                await applyPageOp(next, (o) => (o >= insertAt ? o + 1 : o), insertAt);
              } else {
                const insertBytes = new Uint8Array(await file.arrayBuffer());
                const info = await getPdfInfo(insertBytes);
                const next = await insertPdfBytesAt(pdfBytes, insertBytes, insertAt);
                await applyPageOp(next, (o) => (o >= insertAt ? o + info.pageCount : o), insertAt);
              }
              notify('Merged into document.', 'success');
            } catch (err) {
              notify(err instanceof Error ? err.message : 'Merge failed.', 'error');
            }
          })();
        }}
        onClose={() => setDialog(null)}
      />
      <FileInfoModal
        open={dialog === 'FILE_INFO'} doc={doc} annotationCount={annotations.length}
        onSaveMeta={(patch) => {
          void updateDocumentMeta(docId, patch);
          const updated = { ...doc, ...patch };
          docRef.current = updated;
          setDoc(updated);
          notify('Document details saved.', 'success');
        }}
        onClose={() => setDialog(null)}
      />
      <CommentsModal
        open={dialog === 'COMMENTS'} annotations={annotations}
        onJump={(ann) => { goToPage(ann.pageIndex); setSelectedIds([ann.id]); }}
        onEdit={(ann) => { goToPage(ann.pageIndex); setEditingAnn(ann); setDialog('TEXT'); }}
        onDelete={(id) => handleDeleteAnnotations([id])}
        onClose={() => setDialog(null)}
      />
      <StudySummaryModal
        open={dialog === 'STUDY'} documentId={docId}
        annotationCount={annotations.length} bookmarkCount={docBookmarks.length}
        onClose={() => setDialog(null)}
      />
      <FormFieldsModal
        open={dialog === 'FORM'} fields={formFields}
        onFill={(values) => void fillFormFields(values)} onClose={() => setDialog(null)}
      />
      <OcrTextModal
        open={dialog === 'OCR'} pageIndex={page} text={ocrText}
        onClose={() => setDialog(null)}
      />
      <DecorationsModal
        open={dialog === 'DECORATIONS'}
        onApply={(opts) => {
          void applyPageDecorations(pdfBytes, opts)
            .then((b) => applyPageOp(b, (o) => o, page))
            .then(() => notify('Decorations applied to all pages.', 'success'))
            .catch((err: unknown) => notify(err instanceof Error ? err.message : 'Failed.', 'error'));
        }}
        onClose={() => setDialog(null)}
      />
      <RecordingStudioDialog
        open={dialog === 'RECORDING'}
        documentId={docId}
        cleanMode={cleanRecord}
        onCleanModeChange={setCleanRecord}
        onClose={() => setDialog(null)}
      />
      {dialog === 'FULLSCREEN_EDIT' && selectedAnns.length > 0 && (
        <FullscreenObjectEditModal
          selectedAnnotations={selectedAnns}
          totalPages={pageCount}
          onApply={(updated) => {
            const byId = new Map(updated.map((a) => [a.id, a]));
            setAnns(annotationsRef.current.map((a) => byId.get(a.id) ?? a));
            setDialog(null);
          }}
          onDismiss={() => setDialog(null)}
          onDelete={() => { handleDeleteAnnotations(selectedIds); setDialog(null); }}
        />
      )}
      {dialog === 'DOC_COMMENTS' && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3"
          onClick={() => setDialog(null)}>
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border shadow-2xl p-4 space-y-3"
            style={{ background: resolvedTheme.solidPopupBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">Document comments</span>
              <button type="button" onClick={() => setDialog(null)} className="p-1.5 rounded-lg" style={iconBtn()} aria-label={strings.close}>
                <X size={15} />
              </button>
            </div>
            <div className="flex gap-1.5">
              <input
                value={commentDraft}
                onChange={(e) => setCommentDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && commentDraft.trim()) {
                    void addComment(docId, page, commentDraft).then(() => setCommentDraft(''));
                  }
                }}
                placeholder={`Comment on page ${page + 1}…`}
                className="flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs outline-none"
                style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
              />
              <button type="button" disabled={!commentDraft.trim()}
                onClick={() => void addComment(docId, page, commentDraft).then(() => setCommentDraft(''))}
                className="px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-40"
                style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
                Add
              </button>
            </div>
            {docComments.filter((c) => c.documentId === docId).length === 0 && (
              <p className="text-xs text-center py-4" style={{ color: resolvedTheme.muted }}>No document comments yet</p>
            )}
            {docComments.filter((c) => c.documentId === docId).map((c) => (
              <div key={c.id} className="p-2.5 rounded-xl space-y-1" style={{ background: resolvedTheme.surface2, opacity: c.resolved ? 0.6 : 1 }}>
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <button type="button" className="flex-1 text-left" style={{ color: resolvedTheme.accent }}
                    onClick={() => { goToPage(c.pageIndex); setDialog(null); }}>
                    {c.authorName} • Page {c.pageIndex + 1}
                  </button>
                  <button type="button" className="px-2 py-1 rounded-lg" style={iconBtn()}
                    onClick={() => void updateComment(c.id, { resolved: !c.resolved })}>
                    {c.resolved ? 'Reopen' : 'Resolve'}
                  </button>
                  <button type="button" className="p-1 text-rose-500" aria-label="Delete comment"
                    onClick={() => void deleteComment(c.id)}>
                    <Trash2 size={13} />
                  </button>
                </div>
                <p className="text-xs whitespace-pre-wrap break-words">{c.body}</p>
                {c.mentions.length > 0 && (
                  <p className="text-[11px]" style={{ color: resolvedTheme.muted }}>@{c.mentions.join(' @')}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      <RecordingsLibraryDialog open={dialog === 'SAVED_RECORDINGS'} onClose={() => setDialog(null)} />
      {false && dialog === 'SAVED_RECORDINGS' && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3"
          onClick={() => setDialog(null)}>
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-2xl border shadow-2xl p-4 space-y-3"
            style={{ background: resolvedTheme.solidPopupBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">Saved recordings</span>
              <button type="button" onClick={() => setDialog(null)} className="p-1.5 rounded-lg" style={iconBtn()} aria-label={strings.close}>
                <X size={15} />
              </button>
            </div>
            {savedRecordings.filter((r) => r.documentId === docId).length === 0 && (
              <p className="text-xs text-center py-4" style={{ color: resolvedTheme.muted }}>
                No saved recordings for this document. Use “Record canvas (saved)” in the More menu.
              </p>
            )}
            {savedRecordings.filter((r) => r.documentId === docId).map((r) => (
              <div key={r.id} className="p-2.5 rounded-xl space-y-2" style={{ background: resolvedTheme.surface2 }}>
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className="flex-1 min-w-0 truncate">{r.title}</span>
                  <span className="tabular-nums" style={{ color: resolvedTheme.muted }}>
                    {Math.round(r.durationMs / 1000)}s
                  </span>
                  <a href={r.dataUrl} download={`${r.title.replace(/\W+/g, '_')}.webm`}
                    className="px-2 py-1 rounded-lg text-[11px]" style={iconBtn()}>
                    Download
                  </a>
                  <button type="button" className="p-1 text-rose-500" aria-label="Delete recording"
                    onClick={() => void deleteRecording(r.id)}>
                    <Trash2 size={13} />
                  </button>
                </div>
                {r.kind === 'canvas-video'
                  ? <video controls src={r.dataUrl} className="w-full rounded-lg" />
                  : <audio controls src={r.dataUrl} className="w-full" />}
                {r.chapters.length > 0 && (
                  <p className="text-[11px]" style={{ color: resolvedTheme.muted }}>
                    {r.chapters.map((ch) => `${ch.label} @ ${Math.round(ch.atMs / 1000)}s`).join(' • ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      <ConfirmModal
        open={dialog === 'CLEAR_PAGE'} title={strings.clearPage} danger
        message={`Remove all unlocked annotations on page ${page + 1}?`}
        confirmLabel={strings.clearPage} onConfirm={clearPage} onClose={() => setDialog(null)}
      />
      <ConfirmModal
        open={dialog === 'CLEAR_DOC'} title={strings.clearDocument} danger
        message="Remove all unlocked annotations and page backgrounds from the whole document?"
        confirmLabel={strings.clearDocument} onConfirm={clearDocument} onClose={() => setDialog(null)}
      />
      <ConfirmModal
        open={dialog === 'EXIT_UNSAVED'} title={strings.unsavedExitTitle}
        message={strings.unsavedExitMessage}
        confirmLabel="Save & exit"
        onConfirm={() => void exitEditor()}
        onClose={() => setDialog(null)}
      />

      {/* Thumbnail sidebar */}
      <ThumbnailSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        pdfBytes={pdfBytes}
        pageCount={pageCount}
        currentPage={page}
        onSelectPage={(i) => { goToPage(i); setSidebarOpen(false); }}
        backgrounds={backgrounds}
        bookmarks={docBookmarks}
        hasClipboardPage={hasClipboardPage}
        onAddBlankBefore={(i) => void addBlankPageAt(pdfBytes, i).then((b) => applyPageOp(b, (o) => (o >= i ? o + 1 : o), i))}
        onAddBlankAfter={(i) => void addBlankPageAt(pdfBytes, i + 1).then((b) => applyPageOp(b, (o) => (o > i ? o + 1 : o), i + 1))}
        onAddBlankEnd={() => void addBlankPageAt(pdfBytes, pageCount).then((b) => applyPageOp(b, (o) => o, pageCount))}
        onDuplicatePages={(indices) => {
          const sorted = [...indices].sort((a, b) => a - b);
          const order: Array<number | null> = Array.from({ length: pageCount }, (_, i) => i);
          let shift = 0;
          for (const idx of sorted) { order.splice(idx + shift + 1, 0, null); shift++; }
          void duplicatePdfPages(pdfBytes, indices).then((b) => applyPageOp(b, orderRemap(order)));
        }}
        onDeletePages={(indices) => {
          const drop = new Set(indices);
          const order: Array<number | null> = Array.from({ length: pageCount }, (_, i) => i).filter((i) => !drop.has(i));
          void deletePdfPages(pdfBytes, indices).then((b) =>
            applyPageOp(b, orderRemap(order), Math.min(page, pageCount - indices.length - 1)));
        }}
        onRotatePages={(indices, deg) => void rotatePdfPages(pdfBytes, indices, deg).then((b) => applyPageOp(b, (o) => o))}
        onMovePage={(from, to) => {
          const order: Array<number | null> = Array.from({ length: pageCount }, (_, i) => i);
          const [moved] = order.splice(from, 1);
          order.splice(to, 0, moved);
          const newOrder = order.filter((v): v is number => v !== null);
          void reorderPdfPages(pdfBytes, newOrder).then((b) => applyPageOp(b, orderRemap(order), to));
        }}
        onCopyPage={(i) => {
          void extractPdfPages(pdfBytes, [i]).then((b) => {
            clipboardBytesRef.current = b;
            setHasClipboardPage(true);
            notify('Page copied.', 'success');
          });
        }}
        onCutPage={(i) => {
          void extractPdfPages(pdfBytes, [i]).then(async (b) => {
            clipboardBytesRef.current = b;
            setHasClipboardPage(true);
            const order: Array<number | null> = Array.from({ length: pageCount }, (_, x) => x).filter((x) => x !== i);
            const next = await deletePdfPages(pdfBytes, [i]);
            await applyPageOp(next, orderRemap(order), Math.min(page, pageCount - 2));
          });
        }}
        onPastePageAfter={(i) => {
          const clip = clipboardBytesRef.current;
          if (!clip) return;
          void insertPdfBytesAt(pdfBytes, clip, i + 1).then((b) => applyPageOp(b, (o) => (o > i ? o + 1 : o), i + 1));
        }}
        onInsertPdfHere={(insertAt, file) => {
          void (async () => {
            const insertBytes = new Uint8Array(await file.arrayBuffer());
            const info = await getPdfInfo(insertBytes);
            const next = await insertPdfBytesAt(pdfBytes, insertBytes, insertAt);
            await applyPageOp(next, (o) => (o >= insertAt ? o + info.pageCount : o), insertAt);
          })();
        }}
        onInsertImagePage={(insertAt, file) => {
          void (async () => {
            const dataUrl = await blobToDataUrl(file);
            const imgPdf = await createPdfFromImages([{ dataUrl }]);
            const next = await insertPdfBytesAt(pdfBytes, imgPdf, insertAt);
            await applyPageOp(next, (o) => (o >= insertAt ? o + 1 : o), insertAt);
          })();
        }}
        onExtractPages={(indices) => {
          void extractPdfPages(pdfBytes, indices).then((b) => {
            downloadBlob(new Blob([b as unknown as BlobPart], { type: 'application/pdf' }), `${doc.name}-pages.pdf`);
          });
        }}
        onExportPagePng={(i) => {
          void exportAnnotatedPageAsPngDataUrl(pdfBytes, i, annotations, backgrounds[i]).then((dataUrl) => {
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = `${doc.name}-page-${i + 1}.png`;
            a.click();
          });
        }}
        onToggleBookmark={(i) => void toggleBookmark(i)}
        toc={toc}
        onCropPages={(indices) => {
          void (async () => {
            try {
              const pdf = await PDFDocument.load(pdfBytes);
              let cropped = 0;
              for (const i of indices) {
                const anns = annotationsRef.current.filter((a) => a.pageIndex === i);
                if (!anns.length) continue;
                const pageObj = pdf.getPage(i);
                const { width, height } = pageObj.getSize();
                const minX = Math.max(0, Math.min(...anns.map((a) => a.left)) - 0.04);
                const maxX = Math.min(1, Math.max(...anns.map((a) => a.right)) + 0.04);
                const minY = Math.max(0, Math.min(...anns.map((a) => a.top)) - 0.04);
                const maxY = Math.min(1, Math.max(...anns.map((a) => a.bottom)) + 0.04);
                pageObj.setCropBox(minX * width, (1 - maxY) * height, (maxX - minX) * width, (maxY - minY) * height);
                cropped++;
              }
              if (!cropped) { notify('No annotations on the selected pages to crop to.', 'info'); return; }
              await applyPageOp(new Uint8Array(await pdf.save()), (o) => o, page);
              notify(`Cropped ${cropped} page(s) to annotation bounds.`, 'success');
            } catch (err) {
              notify(err instanceof Error ? err.message : 'Crop failed.', 'error');
            }
          })();
        }}
        onExportPagesImages={(indices) => {
          void (async () => {
            const JSZip = (await import('jszip')).default;
            const zip = new JSZip();
            for (const i of indices) {
              const png = await exportAnnotatedPageAsPngDataUrl(pdfBytes, i, annotations, backgrounds[i], 1400);
              zip.file(`page_${String(i + 1).padStart(3, '0')}.png`, png.split(',')[1] ?? '', { base64: true });
            }
            downloadBlob(await zip.generateAsync({ type: 'blob' }), `${doc.name}_pages.zip`);
          })();
        }}
      />

      {/* Busy + toasts (editor covers the shell, so render them here too) */}
      {busyProgress && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full border px-4 py-2 shadow-xl text-xs font-semibold"
          style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}>
          <Loader2 className="animate-spin" size={14} />
          {busyProgress.label}
          {busyProgress.total ? ` ${busyProgress.current ?? 0}/${busyProgress.total}` : ''}
        </div>
      )}
      <div className="fixed top-3 right-3 z-[60] flex flex-col gap-2 max-w-xs w-[calc(100vw-1.5rem)] sm:w-80">
        {toasts.map((t) => (
          <div key={t.id}
            className="flex items-start gap-2 rounded-2xl border px-3 py-2.5 shadow-xl text-xs font-semibold"
            style={{
              background: resolvedTheme.solidDockBg,
              borderColor: t.kind === 'error' ? '#ef4444' : resolvedTheme.dockBorder,
              color: resolvedTheme.text,
            }}>
            <span className="flex-1">{t.message}</span>
            <button type="button" onClick={() => dismissToast(t.id)} className="p-0.5" aria-label="Dismiss">
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main shell                                                          */
/* ------------------------------------------------------------------ */

const TABS: Array<{ id: MainTab; labelKey: 'navHome' | 'navRecent' | 'navFavorites' | 'navSettings'; Icon: LucideIcon; color: string }> = [
  { id: 'HOME', labelKey: 'navHome', Icon: Home, color: '#34D399' },
  { id: 'RECENT', labelKey: 'navRecent', Icon: Clock, color: '#38BDF8' },
  { id: 'FAVORITES', labelKey: 'navFavorites', Icon: Star, color: '#F59E0B' },
  { id: 'SETTINGS', labelKey: 'navSettings', Icon: SettingsIcon, color: '#EAB308' },
];

function Shell() {
  const {
    appReady, unlocked, activeTab, setActiveTab, overlayScreen, setOverlayScreen,
    editingDocId, resolvedTheme, strings, toasts, dismissToast, busyProgress,
    settings, lockAppNow, refreshLibrary, recentDocuments, openDocumentEditor, createNotebookOrWhiteboard,
  } = useApp();
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 600);
  useEffect(() => {
    const onResize = () => setWide(window.innerWidth >= 600);
    window.addEventListener('resize', onResize);
    // ON_RESUME workspace rescan + ON_STOP lock timeout (blueprint)
    let hiddenAt = 0;
    const onVis = () => {
      if (document.hidden) hiddenAt = Date.now();
      else {
        void refreshLibrary();
        const timeout = settings.secureLockTimeoutSec ?? 60;
        if (settings.appLockEnabled && hiddenAt && Date.now() - hiddenAt >= timeout * 1000) lockAppNow();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    // FLAG_SECURE bridge
    try { (window as never as { SlateNative?: { setBlockScreenshots?: (b: boolean) => void } }).SlateNative?.setBlockScreenshots?.(!!settings.blockScreenshots); } catch { /* web */ }
    return () => { window.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', onVis); };
  }, [settings.appLockEnabled, settings.secureLockTimeoutSec, settings.blockScreenshots, lockAppNow, refreshLibrary]);

  useEffect(() => {
    // Native widget/shortcuts/intents contract
    try {
      const native = (window as never as { SlateNative?: { updateWidgetRecents?: (j: string) => void } }).SlateNative;
      native?.updateWidgetRecents?.(JSON.stringify(recentDocuments.slice(0, 2).map(d => ({ id: d.id, title: d.name }))));
    } catch { /* web */ }
    const handle = (detail: { action?: string; docId?: string }) => {
      if (!detail?.action) return;
      if (detail.action === 'scan') setOverlayScreen('SCANNER');
      else if (detail.action === 'open_last' && recentDocuments[0]) openDocumentEditor(recentDocuments[0].id, 0);
      else if (detail.action === 'open_doc' && detail.docId) openDocumentEditor(detail.docId, 0);
      else if (detail.action === 'new_pdf') {
        void createNotebookOrWhiteboard({ title: 'Untitled Notebook', pageCount: 1, pageSize: settings.defaultPageSize, orientation: settings.defaultPageOrientation, template: settings.defaultPagePattern, coverStyle: 'NONE', pageColorArgb: settings.pageBgColorArgb, openImmediately: true });
      } else if (detail.action === 'page_prev' || detail.action === 'page_next') {
        window.dispatchEvent(new CustomEvent('slate-editor-page-nav', { detail: detail.action }));
      }
    };
    const onAction = (e: Event) => handle((e as CustomEvent).detail ?? {});
    window.addEventListener('slate-pending-action', onAction);
    try {
      const pending = localStorage.getItem('slate_pending_action');
      if (pending) { localStorage.removeItem('slate_pending_action'); handle(JSON.parse(pending)); }
    } catch { /* ignore */ }
    return () => window.removeEventListener('slate-pending-action', onAction);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appReady]);
  if (!appReady) return <SplashOverlay />;
  if (!unlocked) return <AppLockScreen />;
  if (editingDocId) return <EditorView key={editingDocId} />;

  return (
    <div className="min-h-full w-full"
      style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}>
      <OnboardingScreen />
      {wide && (
        <nav aria-label="Navigation rail" className="fixed left-0 top-0 bottom-0 z-30 w-[86px] flex flex-col items-center gap-2.5 py-3 border-r"
          style={{ background: resolvedTheme.isDark ? '#0B0B09' : resolvedTheme.dockBg, borderColor: resolvedTheme.dockBorder }}>
          {TABS.map(({ id, labelKey, Icon, color }) => {
            const selected = activeTab === id;
            return (
              <button key={id} type="button" onClick={() => setActiveTab(id)}
                className="w-[76px] flex flex-col items-center gap-1 py-1 text-[12px] transition active:scale-95"
                style={{ color: selected ? '#E7D9AE' : resolvedTheme.muted, fontWeight: selected ? 600 : 500 }}>
                <span className="flex items-center justify-center w-[62px] h-[34px] rounded-full" style={selected ? { background: 'rgba(212,176,89,0.20)' } : undefined}><Icon size={25} color={color} fill={id==='FAVORITES' ? color : 'none'} /></span>
                {strings[labelKey]}
              </button>
            );
          })}
        </nav>
      )}
      <main className={wide ? 'pb-10 pl-[86px]' : 'pb-28'}>
        {activeTab === 'HOME' && <HomeScreen />}
        {activeTab === 'RECENT' && <RecentScreen />}
        {activeTab === 'FAVORITES' && <FavoritesScreen />}
        {activeTab === 'SETTINGS' && <SettingsScreen />}
      </main>

      {!wide && (
      <nav
        className={settings.dockStyle === 'CLASSIC_BAR'
          ? 'fixed bottom-0 left-0 right-0 z-30 flex items-stretch border-t backdrop-blur-xl'
          : settings.dockStyle === 'SLIM_RAIL'
            ? 'fixed bottom-2 left-8 right-8 z-30 flex items-stretch border shadow-xl backdrop-blur-xl max-w-md mx-auto'
            : 'fixed bottom-2.5 left-3 right-3 z-30 flex items-stretch border shadow-2xl backdrop-blur-xl max-w-7xl mx-auto'}
        style={{
          background: resolvedTheme.dockBg,
          borderColor: resolvedTheme.dockBorder,
          borderRadius: settings.dockStyle === 'CLASSIC_BAR' ? 0 : (settings.toolbarRoundness ?? resolvedTheme.preset.radii.dockPx),
        }}
      >
        {TABS.map(({ id, labelKey, Icon, color }) => {
          const selected = activeTab === id;
          return (
            <button key={id} type="button" onClick={() => setActiveTab(id)}
              className="flex-1 flex flex-col items-center gap-0.5 py-2 text-xs transition active:scale-95"
              style={{
                color: selected ? resolvedTheme.accent : resolvedTheme.muted,
                fontWeight: selected ? 700 : 500,
              }}>
              <span className="flex items-center justify-center w-16 h-8 rounded-full"
                style={selected ? { background: resolvedTheme.dockActiveBg } : undefined}>
                <Icon size={24} color={color} fill={id==='FAVORITES' ? color : 'none'} />
              </span>
              {strings[labelKey]}
            </button>
          );
        })}
      </nav>
      )}

      {overlayScreen === 'THEME_STORE' && <ThemeStoreScreen onClose={() => setOverlayScreen(null)} />}
      {overlayScreen === 'EDITOR_SETTINGS' && <EditorSettingsScreen onClose={() => setOverlayScreen(null)} />}
      {overlayScreen === 'SEARCH' && <GlobalSearchScreen onClose={() => setOverlayScreen(null)} />}
      {overlayScreen === 'RECYCLE_BIN' && <RecycleBinScreen onClose={() => setOverlayScreen(null)} />}
      {overlayScreen === 'SCANNER' && <CameraScanScreen onClose={() => setOverlayScreen(null)} />}

      {busyProgress && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-full border px-4 py-2 shadow-xl text-xs font-semibold"
          style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}>
          <Loader2 className="animate-spin" size={14} />
          {busyProgress.label}
          {busyProgress.total ? ` ${busyProgress.current ?? 0}/${busyProgress.total}` : ''}
        </div>
      )}

      <div className="fixed top-3 right-3 z-50 flex flex-col gap-2 max-w-xs w-[calc(100vw-1.5rem)] sm:w-80">
        {toasts.map((t) => (
          <div key={t.id}
            className="flex items-start gap-2 rounded-2xl border px-3 py-2.5 shadow-xl text-xs font-semibold"
            style={{
              background: resolvedTheme.solidDockBg,
              borderColor: t.kind === 'error' ? '#ef4444' : resolvedTheme.dockBorder,
              color: resolvedTheme.text,
            }}>
            <span className="flex-1">{t.message}</span>
            <button type="button" onClick={() => dismissToast(t.id)} className="p-0.5" aria-label="Dismiss">
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
