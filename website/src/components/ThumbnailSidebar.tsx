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
  RotateCw,
  Scissors,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { renderPdfPageToCanvas } from '../services/pdfEngine';
import { BookmarkEntity, PageBackgroundSpec } from '../types/models';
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
}) {
  const { resolvedTheme } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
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
  }, [pdfBytes, pageIndex, bg]);

  return (
    <div
      onClick={multiSelectMode ? onToggleSelect : onClick}
      className="relative group cursor-pointer rounded-xl p-1.5 transition-all"
      style={{
        background: isCurrent ? resolvedTheme.dockActiveBg : resolvedTheme.surface2,
        border: `2px solid ${isSelected ? resolvedTheme.secondary : isCurrent ? resolvedTheme.accent : 'transparent'}`,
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
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const activeIndices = multiMode && selected.size > 0 ? Array.from(selected).sort((a, b) => a - b) : [currentPage];

  const toggleIdx = (idx: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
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
        </div>
      )}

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
      </div>

      {/* Page Grid */}
      <div className="flex-1 overflow-y-auto p-2.5 grid grid-cols-2 gap-2.5 content-start">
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
            onClick={() => onSelectPage(i)}
            onToggleSelect={() => toggleIdx(i)}
          />
        ))}
      </div>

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
