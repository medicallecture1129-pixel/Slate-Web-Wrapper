import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eraser,
  Hand,
  Highlighter,
  Home,
  LayoutPanelLeft,
  Loader2,
  MousePointer2,
  Pencil,
  Settings as SettingsIcon,
  Shapes,
  Sparkles,
  Star,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from 'lucide-react';
import { AppProvider, useApp, type MainTab } from './context/AppContext';
import { HomeScreen } from './screens/HomeScreen';
import { FavoritesScreen, RecentScreen } from './screens/RecentAndFavoritesScreens';
import { SettingsScreen } from './screens/SettingsScreen';
import { GlobalSearchScreen, RecycleBinScreen } from './screens/GlobalSearchAndRecycleScreens';
import { CameraScanScreen } from './screens/CameraScanScreen';
import { AppLockScreen, SplashOverlay } from './screens/SplashAndLockScreen';
import { AnnotationCanvas } from './components/AnnotationCanvas';
import { ThumbnailSidebar } from './components/ThumbnailSidebar';
import { db, uid } from './services/db';
import {
  addBlankPageAt,
  blobToDataUrl,
  createPdfFromImages,
  deletePdfPages,
  duplicatePdfPages,
  exportAnnotatedPageAsPngDataUrl,
  extractPdfPages,
  getPdfInfo,
  insertPdfBytesAt,
  reorderPdfPages,
  rotatePdfPages,
} from './services/pdfEngine';
import { downloadBlob } from './services/ocrAndStudy';
import type {
  DocumentEntity,
  EditorTool,
  PageAnnotation,
  PageBackgroundSpec,
} from './types/models';

/* ------------------------------------------------------------------ */
/* Document editor (web composition)                                   */
/*                                                                     */
/* The repo has no dedicated Editor screen file. This view composes   */
/* the existing AnnotationCanvas + ThumbnailSidebar components over   */
/* the IndexedDB/pdfEngine services. It supports viewing, pen /       */
/* highlighter / eraser / shape / laser annotation, page management   */
/* via the thumbnail sidebar, bookmarks and PNG export. The richer    */
/* modal-based tools (text/sticky/signature/stamp/AI study panels     */
/* from EditorAndHomeDialogs) are not wired in this web shell yet.    */
/* ------------------------------------------------------------------ */

const EDITOR_TOOLS: Array<{ id: EditorTool; label: string; Icon: LucideIcon }> = [
  { id: 'SELECT', label: 'Select', Icon: MousePointer2 },
  { id: 'PAN_READ', label: 'Read / Pan', Icon: Hand },
  { id: 'PEN', label: 'Pen', Icon: Pencil },
  { id: 'HIGHLIGHTER', label: 'Highlighter', Icon: Highlighter },
  { id: 'ERASER', label: 'Eraser', Icon: Eraser },
  { id: 'SHAPE', label: 'Shape', Icon: Shapes },
  { id: 'LASER_POINTER', label: 'Laser', Icon: Sparkles },
];

function EditorView() {
  const {
    editingDocId: docId,
    editingInitialPage,
    closeEditor,
    settings,
    updateSettings,
    resolvedTheme,
    bookmarks,
    downloadDocumentPdf,
    refreshLibrary,
    notify,
  } = useApp();

  const [doc, setDoc] = useState<DocumentEntity | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pageAspects, setPageAspects] = useState<number[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [page, setPage] = useState(editingInitialPage);
  const [annotations, setAnnotations] = useState<PageAnnotation[]>([]);
  const [backgrounds, setBackgrounds] = useState<Record<number, PageBackgroundSpec>>({});
  const [tool, setTool] = useState<EditorTool>('PAN_READ');
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const docRef = useRef<DocumentEntity | null>(null);
  const bytesRef = useRef<Uint8Array | null>(null);
  const annotationsRef = useRef<PageAnnotation[]>([]);
  const backgroundsRef = useRef<Record<number, PageBackgroundSpec>>({});
  const clipboardBytesRef = useRef<Uint8Array | null>(null);
  const [hasClipboardPage, setHasClipboardPage] = useState(false);

  /* Load document, PDF bytes, annotations and backgrounds */
  useEffect(() => {
    if (!docId) return;
    let cancelled = false;
    setLoaded(false);
    setLoadError(null);
    (async () => {
      try {
        const [entity, bytes, anns, bgs] = await Promise.all([
          db.getDocument(docId),
          db.getPdfBytes(docId),
          db.getAnnotations(docId),
          db.getPageBackgrounds(docId),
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
        setDoc(entity);
        setPdfBytes(bytes);
        setPageAspects(info.pageAspects);
        setPageCount(info.pageCount);
        setPage(Math.max(0, Math.min(info.pageCount - 1, editingInitialPage || entity.lastOpenedPage || 0)));
        setAnnotations(anns);
        setBackgrounds(bgs);
        setLoaded(true);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Failed to open document.');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId]);

  /* Autosave annotations + backgrounds (debounced) */
  useEffect(() => {
    if (!docId || !loaded) return;
    const t = setTimeout(() => {
      void db.putAnnotations(docId, annotationsRef.current);
      void db.putPageBackgrounds(docId, backgroundsRef.current);
    }, 500);
    return () => clearTimeout(t);
  }, [annotations, backgrounds, docId, loaded]);

  const handleAddAnnotation = useCallback((ann: PageAnnotation) => {
    annotationsRef.current = [...annotationsRef.current, ann];
    setAnnotations(annotationsRef.current);
  }, []);

  const handleUpdateAnnotations = useCallback(
    (updater: (prev: PageAnnotation[]) => PageAnnotation[]) => {
      annotationsRef.current = updater(annotationsRef.current);
      setAnnotations(annotationsRef.current);
    },
    [],
  );

  const handleDeleteAnnotations = useCallback((ids: string[]) => {
    const drop = new Set(ids);
    annotationsRef.current = annotationsRef.current.filter((a) => !drop.has(a.id));
    setAnnotations(annotationsRef.current);
    setSelectedIds((prev) => prev.filter((id) => !drop.has(id)));
  }, []);

  const handleEditTextAnnotation = useCallback(
    (ann: PageAnnotation) => {
      const text = window.prompt('Edit text', ann.text ?? '');
      if (text === null) return;
      annotationsRef.current = annotationsRef.current.map((a) => (a.id === ann.id ? { ...a, text } : a));
      setAnnotations(annotationsRef.current);
    },
    [],
  );

  /* Apply a structural page operation: persist new bytes and remap
     annotation / background page indices through `remap`. */
  const applyPageOp = useCallback(
    async (newBytes: Uint8Array, remap: (old: number) => number | null, focusPage?: number) => {
      if (!docId) return;
      try {
        const info = await getPdfInfo(newBytes);
        bytesRef.current = newBytes;
        setPdfBytes(newBytes);
        await db.putPdfBytes(docId, newBytes);
        setPageAspects(info.pageAspects);
        setPageCount(info.pageCount);

        const nextAnns = annotationsRef.current.flatMap((a) => {
          const n = remap(a.pageIndex);
          return n === null ? [] : [{ ...a, pageIndex: n }];
        });
        annotationsRef.current = nextAnns;
        setAnnotations(nextAnns);
        await db.putAnnotations(docId, nextAnns);

        const nextBgs: Record<number, PageBackgroundSpec> = {};
        Object.entries(backgroundsRef.current).forEach(([k, v]) => {
          const n = remap(Number(k));
          if (n !== null) nextBgs[n] = v;
        });
        backgroundsRef.current = nextBgs;
        setBackgrounds(nextBgs);
        await db.putPageBackgrounds(docId, nextBgs);

        if (docRef.current) {
          const updated: DocumentEntity = {
            ...docRef.current,
            pageCount: info.pageCount,
            sizeBytes: newBytes.byteLength,
            updatedAt: Date.now(),
          };
          docRef.current = updated;
          setDoc(updated);
          await db.putDocument(updated);
        }
        if (focusPage !== undefined) {
          setPage(Math.max(0, Math.min(info.pageCount - 1, focusPage)));
        }
        void refreshLibrary();
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Page operation failed.', 'error');
      }
    },
    [docId, notify, refreshLibrary],
  );

  const orderRemap = useCallback((order: Array<number | null>) => {
    return (old: number) => {
      const idx = order.indexOf(old);
      return idx === -1 ? null : idx;
    };
  }, []);

  if (!docId) return null;

  if (loadError) {
    return (
      <div
        className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 p-6"
        style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}
      >
        <p className="text-sm font-semibold text-center">{loadError}</p>
        <button
          type="button"
          onClick={closeEditor}
          className="px-4 py-2 rounded-xl text-sm font-bold"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
        >
          Back
        </button>
      </div>
    );
  }

  if (!loaded || !pdfBytes || !doc) {
    return (
      <div
        className="fixed inset-0 z-40 flex items-center justify-center"
        style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}
      >
        <Loader2 className="animate-spin" size={28} />
      </div>
    );
  }

  const aspectRatio = pageAspects[page] ?? 0.707;

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col"
      style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}
    >
      {/* Top bar */}
      <header
        className="flex items-center gap-2 px-3 py-2 border-b backdrop-blur-xl shrink-0"
        style={{ background: resolvedTheme.dockBg, borderColor: resolvedTheme.dockBorder }}
      >
        <button
          type="button"
          onClick={closeEditor}
          className="p-2 rounded-xl transition active:scale-95"
          style={{ background: resolvedTheme.surface2 }}
          aria-label="Back to library"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="font-bold text-sm truncate">{doc.name}</div>
          <div className="text-[11px]" style={{ color: resolvedTheme.muted }}>
            Page {page + 1} / {pageCount}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="p-2 rounded-xl transition active:scale-95"
          style={{ background: resolvedTheme.surface2 }}
          aria-label="Pages"
        >
          <LayoutPanelLeft size={18} />
        </button>
        <button
          type="button"
          onClick={() => void downloadDocumentPdf(docId, false)}
          className="p-2 rounded-xl transition active:scale-95"
          style={{ background: resolvedTheme.surface2 }}
          aria-label="Download PDF"
        >
          <Download size={18} />
        </button>
      </header>

      {/* Tool bar */}
      <div
        className="flex items-center gap-1.5 px-3 py-2 overflow-x-auto shrink-0"
        style={{ background: resolvedTheme.surface }}
      >
        {EDITOR_TOOLS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTool(id)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition active:scale-95"
            style={
              tool === id
                ? { background: resolvedTheme.dockActiveBg, color: resolvedTheme.accent }
                : { background: resolvedTheme.surface2, color: resolvedTheme.text }
            }
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
        <div className="flex items-center gap-1 ml-auto shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
            className="p-1.5 rounded-lg"
            style={{ background: resolvedTheme.surface2 }}
            aria-label="Zoom out"
          >
            <ZoomOut size={15} />
          </button>
          <span className="text-xs font-semibold w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
            className="p-1.5 rounded-lg"
            style={{ background: resolvedTheme.surface2 }}
            aria-label="Zoom in"
          >
            <ZoomIn size={15} />
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 overflow-auto">
        <AnnotationCanvas
          pdfBytes={pdfBytes}
          pageIndex={page}
          aspectRatio={aspectRatio}
          annotations={annotations}
          background={backgrounds[page]}
          searchHits={[]}
          activeSearchOccurrence={null}
          activeTool={tool}
          settings={settings}
          readOnly={doc.isReadOnly}
          nightMode={resolvedTheme.isDark}
          gridSnap={false}
          showRuler={false}
          showProtractor={false}
          zoom={zoom}
          panOffset={panOffset}
          onPanOffsetChange={setPanOffset}
          selectedIds={selectedIds}
          onSelectIds={setSelectedIds}
          onAddAnnotation={handleAddAnnotation}
          onUpdateAnnotations={handleUpdateAnnotations}
          onDeleteAnnotationsById={handleDeleteAnnotations}
          onEditTextAnnotation={handleEditTextAnnotation}
          onEditImageAnnotation={() => notify('Image editing tools are not wired in the web editor yet.', 'info')}
          onActivateLink={(ann) => {
            if (ann.text) window.open(ann.text, '_blank', 'noopener');
          }}
          onPlayVoiceNote={() => notify('Voice notes are not wired in the web editor yet.', 'info')}
          onEyedropColor={(argb) => updateSettings({ defaultPenColor: argb })}
        />
      </div>

      {/* Page navigation */}
      <footer
        className="flex items-center justify-center gap-3 px-3 py-2 border-t shrink-0"
        style={{ background: resolvedTheme.dockBg, borderColor: resolvedTheme.dockBorder }}
      >
        <button
          type="button"
          disabled={page <= 0}
          onClick={() => setPage((p) => Math.max(0, p - 1))}
          className="p-2 rounded-xl disabled:opacity-40 transition active:scale-95"
          style={{ background: resolvedTheme.surface2 }}
          aria-label="Previous page"
        >
          <ChevronLeft size={18} />
        </button>
        <span className="text-xs font-bold">
          {page + 1} / {pageCount}
        </span>
        <button
          type="button"
          disabled={page >= pageCount - 1}
          onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
          className="p-2 rounded-xl disabled:opacity-40 transition active:scale-95"
          style={{ background: resolvedTheme.surface2 }}
          aria-label="Next page"
        >
          <ChevronRight size={18} />
        </button>
      </footer>

      <ThumbnailSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        pdfBytes={pdfBytes}
        pageCount={pageCount}
        currentPage={page}
        onSelectPage={(i) => {
          setPage(i);
          setSidebarOpen(false);
        }}
        backgrounds={backgrounds}
        bookmarks={bookmarks.filter((b) => b.documentId === docId)}
        hasClipboardPage={hasClipboardPage}
        onAddBlankBefore={(i) => void addBlankPageAt(pdfBytes, i).then((b) => applyPageOp(b, (o) => (o >= i ? o + 1 : o), i))}
        onAddBlankAfter={(i) => void addBlankPageAt(pdfBytes, i + 1).then((b) => applyPageOp(b, (o) => (o > i ? o + 1 : o), i + 1))}
        onAddBlankEnd={() => void addBlankPageAt(pdfBytes, pageCount).then((b) => applyPageOp(b, (o) => o, pageCount))}
        onDuplicatePages={(indices) => {
          const sorted = [...indices].sort((a, b) => a - b);
          const order: Array<number | null> = Array.from({ length: pageCount }, (_, i) => i);
          let shift = 0;
          for (const idx of sorted) {
            order.splice(idx + shift + 1, 0, null);
            shift++;
          }
          void duplicatePdfPages(pdfBytes, indices).then((b) => applyPageOp(b, orderRemap(order)));
        }}
        onDeletePages={(indices) => {
          const drop = new Set(indices);
          const order: Array<number | null> = Array.from({ length: pageCount }, (_, i) => i).filter((i) => !drop.has(i));
          void deletePdfPages(pdfBytes, indices).then((b) =>
            applyPageOp(b, orderRemap(order), Math.min(page, pageCount - indices.length - 1)),
          );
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
        onToggleBookmark={(i) => {
          const existing = bookmarks.find((b) => b.documentId === docId && b.pageIndex === i);
          void (async () => {
            if (existing) await db.deleteBookmark(existing.id);
            else
              await db.putBookmark({
                id: uid('bm'),
                documentId: docId,
                pageIndex: i,
                title: `Page ${i + 1}`,
                createdAt: Date.now(),
              });
            void refreshLibrary();
          })();
        }}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Main shell                                                          */
/* ------------------------------------------------------------------ */

const TABS: Array<{ id: MainTab; labelKey: 'navHome' | 'navRecent' | 'navFavorites' | 'navSettings'; Icon: LucideIcon }> = [
  { id: 'HOME', labelKey: 'navHome', Icon: Home },
  { id: 'RECENT', labelKey: 'navRecent', Icon: Clock },
  { id: 'FAVORITES', labelKey: 'navFavorites', Icon: Star },
  { id: 'SETTINGS', labelKey: 'navSettings', Icon: SettingsIcon },
];

function Shell() {
  const {
    appReady,
    unlocked,
    activeTab,
    setActiveTab,
    overlayScreen,
    setOverlayScreen,
    editingDocId,
    resolvedTheme,
    strings,
    toasts,
    dismissToast,
    busyProgress,
  } = useApp();

  if (!appReady) return <SplashOverlay />;
  if (!unlocked) return <AppLockScreen />;
  if (editingDocId) return <EditorView key={editingDocId} />;

  return (
    <div
      className="min-h-full w-full"
      style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}
    >
      <main className="pb-28">
        {activeTab === 'HOME' && <HomeScreen />}
        {activeTab === 'RECENT' && <RecentScreen />}
        {activeTab === 'FAVORITES' && <FavoritesScreen />}
        {activeTab === 'SETTINGS' && <SettingsScreen />}
      </main>

      {/* Bottom dock navigation */}
      {/* Android FLOATING_PILL dock: full width, 12dp sides, 10dp bottom, 22dp radius */}
      <nav
        className="fixed bottom-2.5 left-3 right-3 z-30 flex items-stretch border shadow-2xl backdrop-blur-xl max-w-7xl mx-auto"
        style={{
          background: resolvedTheme.dockBg,
          borderColor: resolvedTheme.dockBorder,
          borderRadius: resolvedTheme.preset.radii.dockPx,
        }}
      >
        {TABS.map(({ id, labelKey, Icon }) => {
          const selected = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className="flex-1 flex flex-col items-center gap-0.5 py-2 text-xs transition active:scale-95"
              style={{
                color: selected ? resolvedTheme.accent : resolvedTheme.muted,
                fontWeight: selected ? 700 : 500,
              }}
            >
              <span
                className="flex items-center justify-center w-16 h-8 rounded-full"
                style={selected ? { background: resolvedTheme.dockActiveBg } : undefined}
              >
                <Icon size={24} />
              </span>
              {strings[labelKey]}
            </button>
          );
        })}
      </nav>

      {/* Overlay screens */}
      {overlayScreen === 'SEARCH' && <GlobalSearchScreen onClose={() => setOverlayScreen(null)} />}
      {overlayScreen === 'RECYCLE_BIN' && <RecycleBinScreen onClose={() => setOverlayScreen(null)} />}
      {overlayScreen === 'SCANNER' && <CameraScanScreen onClose={() => setOverlayScreen(null)} />}

      {/* Busy progress */}
      {busyProgress && (
        <div
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 rounded-full border px-4 py-2 shadow-xl text-xs font-semibold"
          style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
        >
          <Loader2 className="animate-spin" size={14} />
          {busyProgress.label}
          {busyProgress.total ? ` ${busyProgress.current ?? 0}/${busyProgress.total}` : ''}
        </div>
      )}

      {/* Toasts */}
      <div className="fixed top-3 right-3 z-50 flex flex-col gap-2 max-w-xs w-[calc(100vw-1.5rem)] sm:w-80">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flex items-start gap-2 rounded-2xl border px-3 py-2.5 shadow-xl text-xs font-semibold"
            style={{
              background: resolvedTheme.solidDockBg,
              borderColor: t.kind === 'error' ? '#ef4444' : resolvedTheme.dockBorder,
              color: resolvedTheme.text,
            }}
          >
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
