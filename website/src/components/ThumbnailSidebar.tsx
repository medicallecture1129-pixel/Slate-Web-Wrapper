import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark as BookmarkIcon,
  CheckSquare,
  ClipboardPaste,
  Copy,
  FileOutput,
  FilePlus,
  ImagePlus,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getPdfInfo, renderPdfPageToCanvas } from '../services/pdfEngine';
import { BookmarkEntity, PageBackgroundSpec, PdfTocEntry } from '../types/models';
import { drawPageBackgroundOnCanvas } from '../services/canvasDraw';

interface ThumbnailSidebarProps {
  open: boolean;
  onClose: () => void;
  pdfBytes: Uint8Array;
  pageCount: number;
  currentPage: number;
  onSelectPage: (pageIndex: number) => void;
  backgrounds: Record<number, PageBackgroundSpec>;
  bookmarks: BookmarkEntity[];
  hasClipboardPage: boolean;
  onAddBlankBefore: (pageIndex: number) => void;
  onAddBlankAfter: (pageIndex: number) => void;
  onAddBlankEnd: () => void;
  onDuplicatePages: (indices: number[]) => void;
  onDeletePages: (indices: number[]) => void;
  onRotatePages: (indices: number[], deg: 90 | 180 | 270) => void;
  onMovePage: (fromIndex: number, toIndex: number) => void;
  onCopyPage: (pageIndex: number) => void;
  onCutPage: (pageIndex: number) => void;
  onPastePageAfter: (pageIndex: number) => void;
  onInsertPdfHere: (insertAt: number, file: File) => void;
  onInsertImagePage: (insertAt: number, file: File) => void;
  onExtractPages: (indices: number[]) => void;
  onExportPagePng: (pageIndex: number) => void;
  onToggleBookmark: (pageIndex: number) => void;
  /** Optional extras — wired only when the host screen provides them. */
  onCropPages?: (indices: number[]) => void;
  onExportPagesImages?: (indices: number[]) => void;
  toc?: PdfTocEntry[];
}

function PageThumbCard({
  pdfBytes,
  pageIndex,
  bg,
  isCurrent,
  isSelected,
  multiSelectMode,
  isBookmarked,
  onClick,
  onToggleSelect,
  onRangeSelect,
  onDragStartPage,
  onDropOnPage,
  isDropTarget,
  setDropTarget,
}: {
  pdfBytes: Uint8Array;
  pageIndex: number;
  bg?: PageBackgroundSpec;
  isCurrent: boolean;
  isSelected: boolean;
  multiSelectMode: boolean;
  isBookmarked: boolean;
  onClick: () => void;
  onToggleSelect: () => void;
  onRangeSelect: () => void;
  onDragStartPage: () => void;
  onDropOnPage: () => void;
  isDropTarget: boolean;
  setDropTarget: (idx: number | null) => void;
}) {
  const { resolvedTheme } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  // Lazy-render thumbnails only near the viewport (large PDFs stay smooth).
  useEffect(() => {
    const el = rootRef.current;
    if (!el || visible) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setVisible(true);
      },
      { rootMargin: '600px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderPdfPageToCanvas(pdfBytes, pageIndex, canvas, 180, false)
      .then(() => {
        if (cancelled) return;
        if (bg && bg.kind !== 'NONE' && (bg.kind !== 'SOLID_COLOR' || (bg.colorArgb & 0xffffff) !== 0xffffff)) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            const bgCanvas = document.createElement('canvas');
            bgCanvas.width = canvas.width;
            bgCanvas.height = canvas.height;
            const bctx = bgCanvas.getContext('2d')!;
            drawPageBackgroundOnCanvas(bctx, bg, bgCanvas.width, bgCanvas.height);
            ctx.save();
            ctx.globalAlpha = 0.72;
            ctx.drawImage(bgCanvas, 0, 0);
            ctx.restore();
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [visible, pdfBytes, pageIndex, bg]);

  return (
    <div
      ref={rootRef}
      data-page-index={pageIndex}
      draggable={!multiSelectMode}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(pageIndex));
        onDragStartPage();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setDropTarget(pageIndex);
      }}
      onDragLeave={() => setDropTarget(null)}
      onDrop={(e) => {
        e.preventDefault();
        setDropTarget(null);
        onDropOnPage();
      }}
      onClick={(e) => {
        if (e.shiftKey) onRangeSelect();
        else if (multiSelectMode) onToggleSelect();
        else onClick();
      }}
      className="relative group cursor-pointer rounded-xl p-1.5 transition-all"
      style={{
        background: isCurrent ? resolvedTheme.dockActiveBg : resolvedTheme.surface2,
        border: `2px solid ${isDropTarget ? resolvedTheme.secondary : isSelected ? resolvedTheme.secondary : isCurrent ? resolvedTheme.accent : 'transparent'}`,
        opacity: isDropTarget ? 0.75 : 1,
      }}
    >
      <div className="relative overflow-hidden rounded-lg bg-white shadow-sm aspect-[3/4] flex items-center justify-center">
        <canvas ref={canvasRef} className="w-full h-full object-contain" />
        <span
          className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded text-[11px] font-bold tabular-nums"
          style={{ background: 'rgba(15,23,42,0.75)', color: '#fff' }}
        >
          {pageIndex + 1}
        </span>
        {isBookmarked && (
          <BookmarkIcon
            size={14}
            className="absolute top-1.5 right-1.5"
            style={{ color: resolvedTheme.accent, fill: resolvedTheme.accent }}
          />
        )}
        {multiSelectMode && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect();
            }}
            className="absolute top-1.5 left-1.5 p-0.5 rounded bg-white/90 text-slate-900 shadow"
          >
            {isSelected ? <CheckSquare size={15} /> : <Square size={15} />}
          </button>
        )}
      </div>
    </div>
  );
}

export function ThumbnailSidebar(props: ThumbnailSidebarProps) {
  const { open, onClose, pdfBytes, pageCount, currentPage, onSelectPage, backgrounds, bookmarks } = props;
  const { resolvedTheme, strings } = useApp();
  const [multiMode, setMultiMode] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [tab, setTab] = useState<'pages' | 'toc' | 'bookmarks'>('pages');
  const [fetchedToc, setFetchedToc] = useState<PdfTocEntry[]>([]);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<number | null>(null);
  const lastClickedRef = useRef<number>(currentPage);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  const toc = props.toc ?? fetchedToc;

  useEffect(() => {
    if (!open || props.toc) return;
    let cancelled = false;
    getPdfInfo(pdfBytes)
      .then((info) => {
        if (!cancelled) setFetchedToc(info.toc);
      })
      .catch(() => {
        if (!cancelled) setFetchedToc([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, pdfBytes, props.toc]);

  useEffect(() => {
    if (!open || tab !== 'pages') return;
    gridRef.current
      ?.querySelector(`[data-page-index="${currentPage}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open, tab, currentPage]);

  if (!open) return null;

  const activeIndices = multiMode && selected.size > 0 ? Array.from(selected).sort((a, b) => a - b) : [currentPage];

  const toggleIdx = (idx: number) => {
    lastClickedRef.current = idx;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const rangeSelect = (idx: number) => {
    const anchor = lastClickedRef.current;
    const [lo, hi] = anchor <= idx ? [anchor, idx] : [idx, anchor];
    setMultiMode(true);
    setSelected((prev) => {
      const next = new Set(prev);
      for (let i = lo; i <= hi; i++) next.add(i);
      return next;
    });
    lastClickedRef.current = idx;
  };

  return (
    <aside
      className="fixed inset-y-0 right-0 z-40 w-72 max-w-[85vw] flex flex-col shadow-2xl border-l backdrop-blur-xl"
      style={{
        background: resolvedTheme.solidDockBg,
        borderColor: resolvedTheme.dockBorder,
        color: resolvedTheme.text,
      }}
    >
      <div className="flex items-center justify-between px-3 py-2.5 border-b" style={{ borderColor: resolvedTheme.border }}>
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm">{strings.thumbnailSidebar}</span>
          <span className="text-xs px-1.5 py-0.5 rounded-md tabular-nums font-semibold" style={{ background: resolvedTheme.surface2, color: resolvedTheme.muted }}>
            {pageCount}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setMultiMode((v) => !v);
              setSelected(new Set([currentPage]));
            }}
            className="text-xs px-2 py-1 rounded-md font-semibold"
            style={{
              background: multiMode ? resolvedTheme.accent : resolvedTheme.surface2,
              color: multiMode ? resolvedTheme.accentFg : resolvedTheme.text,
            }}
          >
            {multiMode ? strings.doneLabel : 'Multi'}
          </button>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:opacity-80">
            <X size={16} />
          </button>
        </div>
      </div>

      {multiMode && (
        <div className="flex items-center gap-1 px-2.5 py-1.5 border-b text-xs" style={{ borderColor: resolvedTheme.border }}>
          <button
            type="button"
            onClick={() => setSelected(new Set(Array.from({ length: pageCount }, (_, i) => i)))}
            className="px-2 py-1 rounded font-medium"
            style={{ background: resolvedTheme.surface2 }}
          >
            {strings.selectAll}
          </button>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="px-2 py-1 rounded font-medium"
            style={{ background: resolvedTheme.surface2 }}
          >
            {strings.deselectAll}
          </button>
          <button
            type="button"
            onClick={() => {
              const next = new Set<number>();
              for (let i = 0; i < pageCount; i++) if (!selected.has(i)) next.add(i);
              setSelected(next);
            }}
            className="px-2 py-1 rounded font-medium"
            style={{ background: resolvedTheme.surface2 }}
          >
            {strings.invertSelection}
          </button>
          <button
            type="button"
            onClick={() =>
              setSelected(new Set(Array.from({ length: pageCount }, (_, i) => i).filter((i) => i % 2 === 0)))
            }
            className="px-2 py-1 rounded font-medium"
            style={{ background: resolvedTheme.surface2 }}
          >
            Odd
          </button>
          <button
            type="button"
            onClick={() =>
              setSelected(new Set(Array.from({ length: pageCount }, (_, i) => i).filter((i) => i % 2 === 1)))
            }
            className="px-2 py-1 rounded font-medium"
            style={{ background: resolvedTheme.surface2 }}
          >
            Even
          </button>
        </div>
      )}

      {/* Pages / TOC / Bookmarks tabs */}
      <div className="flex gap-1 px-2.5 py-1.5 border-b text-xs" style={{ borderColor: resolvedTheme.border }}>
        {(
          [
            ['pages', strings.thumbnailSidebar],
            ['toc', `TOC${toc.length ? ` (${toc.length})` : ''}`],
            ['bookmarks', `Bookmarks${bookmarks.length ? ` (${bookmarks.length})` : ''}`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className="px-2 py-1 rounded-md font-semibold"
            style={{
              background: tab === id ? resolvedTheme.accent : resolvedTheme.surface2,
              color: tab === id ? resolvedTheme.accentFg : resolvedTheme.text,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Quick Page Actions */}
      <div className="grid grid-cols-4 gap-1 p-2 border-b text-[11px]" style={{ borderColor: resolvedTheme.border }}>
        <button
          type="button"
          onClick={() => props.onAddBlankAfter(currentPage)}
          title={strings.addPageAfter}
          className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg hover:opacity-80"
          style={{ background: resolvedTheme.surface2 }}
        >
          <Plus size={14} />
          <span className="truncate w-full text-center">+ Page</span>
        </button>
        <button
          type="button"
          onClick={() => props.onDuplicatePages(activeIndices)}
          title={strings.duplicatePage}
          className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg hover:opacity-80"
          style={{ background: resolvedTheme.surface2 }}
        >
          <Copy size={14} />
          <span className="truncate w-full text-center">Dup</span>
        </button>
        <button
          type="button"
          onClick={() => props.onRotatePages(activeIndices, 90)}
          title={strings.rotate90}
          className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg hover:opacity-80"
          style={{ background: resolvedTheme.surface2 }}
        >
          <RotateCw size={14} />
          <span className="truncate w-full text-center">90°</span>
        </button>
        <button
          type="button"
          onClick={() => props.onDeletePages(activeIndices)}
          title={strings.delete}
          className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-rose-500 hover:opacity-80"
          style={{ background: resolvedTheme.surface2 }}
        >
          <Trash2 size={14} />
          <span className="truncate w-full text-center">Del</span>
        </button>
      </div>

      {/* Extended Page Actions */}
      <div className="flex flex-wrap gap-1 px-2 py-1.5 border-b text-[11px]" style={{ borderColor: resolvedTheme.border }}>
        <button
          type="button"
          disabled={currentPage <= 0}
          onClick={() => props.onMovePage(currentPage, currentPage - 1)}
          className="px-2 py-1 rounded flex items-center gap-1 disabled:opacity-40"
          style={{ background: resolvedTheme.surface2 }}
        >
          <ArrowUp size={12} /> Move Up
        </button>
        <button
          type="button"
          disabled={currentPage >= pageCount - 1}
          onClick={() => props.onMovePage(currentPage, currentPage + 1)}
          className="px-2 py-1 rounded flex items-center gap-1 disabled:opacity-40"
          style={{ background: resolvedTheme.surface2 }}
        >
          <ArrowDown size={12} /> Move Down
        </button>
        <button
          type="button"
          onClick={() => props.onAddBlankBefore(currentPage)}
          className="px-2 py-1 rounded flex items-center gap-1"
          style={{ background: resolvedTheme.surface2 }}
        >
          <FilePlus size={12} /> Before
        </button>
        <button
          type="button"
          onClick={() => props.onCopyPage(currentPage)}
          className="px-2 py-1 rounded flex items-center gap-1"
          style={{ background: resolvedTheme.surface2 }}
        >
          <Copy size={12} /> Copy
        </button>
        <button
          type="button"
          onClick={() => props.onCutPage(currentPage)}
          className="px-2 py-1 rounded flex items-center gap-1"
          style={{ background: resolvedTheme.surface2 }}
        >
          <Scissors size={12} /> Cut
        </button>
        {props.hasClipboardPage && (
          <button
            type="button"
            onClick={() => props.onPastePageAfter(currentPage)}
            className="px-2 py-1 rounded flex items-center gap-1 font-semibold"
            style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
          >
            <ClipboardPaste size={12} /> Paste
          </button>
        )}
        <button
          type="button"
          onClick={() => pdfInputRef.current?.click()}
          className="px-2 py-1 rounded flex items-center gap-1"
          style={{ background: resolvedTheme.surface2 }}
        >
          <FilePlus size={12} /> +PDF
        </button>
        <button
          type="button"
          onClick={() => imgInputRef.current?.click()}
          className="px-2 py-1 rounded flex items-center gap-1"
          style={{ background: resolvedTheme.surface2 }}
        >
          <ImagePlus size={12} /> +Img
        </button>
        <button
          type="button"
          onClick={() => props.onExtractPages(activeIndices)}
          className="px-2 py-1 rounded flex items-center gap-1"
          style={{ background: resolvedTheme.surface2 }}
        >
          <FileOutput size={12} /> {strings.extractPdf}
        </button>
        <button
          type="button"
          onClick={() => props.onExportPagePng(currentPage)}
          className="px-2 py-1 rounded flex items-center gap-1"
          style={{ background: resolvedTheme.surface2 }}
        >
          PNG
        </button>
        <button
          type="button"
          onClick={() => props.onToggleBookmark(currentPage)}
          className="px-2 py-1 rounded flex items-center gap-1"
          style={{ background: resolvedTheme.surface2 }}
        >
          <BookmarkIcon size={12} /> Bookmark
        </button>
        <button
          type="button"
          onClick={() => props.onRotatePages(activeIndices, 270)}
          title="Rotate counter-clockwise"
          className="px-2 py-1 rounded flex items-center gap-1"
          style={{ background: resolvedTheme.surface2 }}
        >
          <RotateCcw size={12} /> -90°
        </button>
        <button
          type="button"
          onClick={() => props.onRotatePages(activeIndices, 180)}
          title="Rotate 180 degrees"
          className="px-2 py-1 rounded flex items-center gap-1"
          style={{ background: resolvedTheme.surface2 }}
        >
          <RotateCw size={12} /> 180°
        </button>
        <button
          type="button"
          onClick={() => props.onAddBlankEnd()}
          className="px-2 py-1 rounded flex items-center gap-1"
          style={{ background: resolvedTheme.surface2 }}
        >
          <Plus size={12} /> End Page
        </button>
        {props.onCropPages && (
          <button
            type="button"
            onClick={() => props.onCropPages?.(activeIndices)}
            className="px-2 py-1 rounded flex items-center gap-1"
            style={{ background: resolvedTheme.surface2 }}
          >
            <Scissors size={12} /> Crop
          </button>
        )}
        {props.onExportPagesImages && (
          <button
            type="button"
            onClick={() => props.onExportPagesImages?.(activeIndices)}
            className="px-2 py-1 rounded flex items-center gap-1"
            style={{ background: resolvedTheme.surface2 }}
          >
            <ImagePlus size={12} /> Images
          </button>
        )}
      </div>

      {/* Page Grid / TOC / Bookmarks */}
      {tab === 'pages' && (
        <div ref={gridRef} className="flex-1 overflow-y-auto p-2.5 grid grid-cols-2 gap-2.5 content-start">
          {Array.from({ length: pageCount }, (_, i) => (
            <PageThumbCard
              key={i}
              pdfBytes={pdfBytes}
              pageIndex={i}
              bg={backgrounds[i]}
              isCurrent={i === currentPage}
              isSelected={selected.has(i)}
              multiSelectMode={multiMode}
              isBookmarked={bookmarks.some((b) => b.pageIndex === i)}
              onClick={() => {
                lastClickedRef.current = i;
                onSelectPage(i);
              }}
              onToggleSelect={() => toggleIdx(i)}
              onRangeSelect={() => rangeSelect(i)}
              onDragStartPage={() => setDragFrom(i)}
              onDropOnPage={() => {
                if (dragFrom !== null && dragFrom !== i) props.onMovePage(dragFrom, i);
                setDragFrom(null);
              }}
              isDropTarget={dropTarget === i && dragFrom !== null && dragFrom !== i}
              setDropTarget={setDropTarget}
            />
          ))}
        </div>
      )}
      {tab === 'toc' && (
        <div className="flex-1 overflow-y-auto p-2">
          {toc.length === 0 && (
            <p className="text-xs px-2 py-3" style={{ color: resolvedTheme.muted }}>
              No table of contents in this PDF.
            </p>
          )}
          {toc.map((entry, i) => (
            <button
              key={`${entry.pageIndex}-${i}`}
              type="button"
              onClick={() => onSelectPage(Math.min(pageCount - 1, Math.max(0, entry.pageIndex)))}
              className="w-full text-left px-2 py-1.5 rounded-lg text-xs flex items-baseline gap-2 hover:opacity-80"
              style={{
                paddingLeft: 8 + entry.level * 14,
                background: entry.pageIndex === currentPage ? resolvedTheme.dockActiveBg : 'transparent',
                color: resolvedTheme.text,
              }}
            >
              <span className="flex-1 truncate">{entry.title}</span>
              <span className="tabular-nums font-semibold" style={{ color: resolvedTheme.muted }}>
                {entry.pageIndex + 1}
              </span>
            </button>
          ))}
        </div>
      )}
      {tab === 'bookmarks' && (
        <div className="flex-1 overflow-y-auto p-2">
          {bookmarks.length === 0 && (
            <p className="text-xs px-2 py-3" style={{ color: resolvedTheme.muted }}>
              No bookmarks yet.
            </p>
          )}
          {[...bookmarks]
            .sort((a, b) => a.pageIndex - b.pageIndex)
            .map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => onSelectPage(Math.min(pageCount - 1, Math.max(0, b.pageIndex)))}
                className="w-full text-left px-2 py-1.5 rounded-lg text-xs flex items-center gap-2 hover:opacity-80"
                style={{
                  background: b.pageIndex === currentPage ? resolvedTheme.dockActiveBg : 'transparent',
                  color: resolvedTheme.text,
                }}
              >
                <BookmarkIcon size={12} style={{ color: resolvedTheme.accent, fill: resolvedTheme.accent }} />
                <span className="flex-1 truncate">{b.title || `Page ${b.pageIndex + 1}`}</span>
                <span className="tabular-nums font-semibold" style={{ color: resolvedTheme.muted }}>
                  {b.pageIndex + 1}
                </span>
              </button>
            ))}
        </div>
      )}

      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) props.onInsertPdfHere(currentPage + 1, f);
          e.target.value = '';
        }}
      />
      <input
        ref={imgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) props.onInsertImagePage(currentPage + 1, f);
          e.target.value = '';
        }}
      />
    </aside>
  );
}
