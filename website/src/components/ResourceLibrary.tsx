import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { argbToCss } from '../theme/themes';
import {
  drawResourceOnCanvas,
  ResourceCatalog,
  ResourceCatalogItem,
  ResourceCategory,
} from '../services/resourceDraw';
import type { StampKind } from '../types/models';

export function ResourceCanvasPreview({
  item,
  size = 44,
  colorCss,
}: {
  item: ResourceCatalogItem;
  size?: number;
  colorCss?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);
    drawResourceOnCanvas(ctx, item.id, 2, 2, size - 4, size - 4, colorCss || argbToCss(item.defaultColorArgb));
  }, [item, size, colorCss]);

  return <canvas ref={ref} style={{ width: size, height: size }} className="shrink-0" />;
}

const CATEGORY_LABELS: Record<'ALL' | ResourceCategory, { en: string; bn: string }> = {
  ALL: { en: 'All', bn: 'সব' },
  CHEMISTRY: { en: 'Chemistry', bn: 'রসায়ন' },
  PHYSICS: { en: 'Physics', bn: 'পদার্থবিজ্ঞান' },
  MATH: { en: 'Math', bn: 'গণিত' },
  ENGLISH: { en: 'English', bn: 'ইংরেজি' },
};

/**
 * Resource library panel (Android TreasureBox resource grid): search +
 * discipline tabs + live vector previews; tapping inserts the object.
 */
export function ResourceLibraryPanel({
  open,
  onClose,
  onInsertResource,
  language = 'ENGLISH',
}: {
  open: boolean;
  onClose: () => void;
  onInsertResource: (resourceId: string, colorArgb: number) => void;
  language?: 'BANGLA' | 'ENGLISH';
}) {
  const [cat, setCat] = useState<'ALL' | ResourceCategory>('ALL');
  const [query, setQuery] = useState('');
  const filtered = useMemo(
    () =>
      ResourceCatalog.filter((item) => {
        if (cat !== 'ALL' && item.category !== cat) return false;
        if (!query.trim()) return true;
        const q = query.toLowerCase();
        return (
          item.titleEn.toLowerCase().includes(q) ||
          item.titleBn.includes(query.trim()) ||
          item.id.toLowerCase().includes(q)
        );
      }),
    [cat, query],
  );
  if (!open) return null;
  const bn = language === 'BANGLA';
  return (
    <div className="fixed inset-y-0 left-0 z-40 w-80 max-w-[92vw] shadow-2xl border-r flex flex-col bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-50">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-700">
        <span className="font-bold text-sm">{bn ? 'রিসোর্স লাইব্রেরি' : 'Resource Library'}</span>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:opacity-75" aria-label="Close">
          <X size={16} />
        </button>
      </div>
      <div className="p-2.5 space-y-2 border-b border-slate-200 dark:border-slate-700">
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-2.5 opacity-60" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={bn ? 'খুঁজুন: বিকার, প্রিজম…' : 'Search beaker, prism, axes…'}
            className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs outline-none border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />
        </div>
        <div className="flex gap-1 overflow-x-auto pb-0.5">
          {(Object.keys(CATEGORY_LABELS) as Array<'ALL' | ResourceCategory>).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                cat === c ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'
              }`}
            >
              {bn ? CATEGORY_LABELS[c].bn : CATEGORY_LABELS[c].en}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-2.5 grid grid-cols-2 gap-2 content-start">
        {filtered.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onInsertResource(item.id, item.defaultColorArgb);
              onClose();
            }}
            className="flex flex-col items-center p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-center hover:scale-[1.02] transition bg-slate-50 dark:bg-slate-800/60"
          >
            <ResourceCanvasPreview item={item} size={52} />
            <div className="text-[11px] font-bold mt-1 line-clamp-1">{bn ? item.titleBn : item.titleEn}</div>
            <div className="text-[10px] opacity-60 line-clamp-1">{bn ? item.titleEn : item.titleBn}</div>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-2 text-center text-xs opacity-60 py-6">
            {bn ? 'কোনো রিসোর্স পাওয়া যায়নি' : 'No resources found'}
          </div>
        )}
      </div>
    </div>
  );
}

/** Stamp choices — Android StampKind entries with their placement colours. */
export const STAMP_OPTIONS: Array<{ kind: StampKind; label: string; colorArgb: number }> = [
  { kind: 'APPROVED', label: 'APPROVED', colorArgb: 0xff16a34a | 0 },
  { kind: 'DRAFT', label: 'DRAFT', colorArgb: 0xffdc2626 | 0 },
  { kind: 'CONFIDENTIAL', label: 'CONFIDENTIAL', colorArgb: 0xffdc2626 | 0 },
  { kind: 'IMPORTANT', label: 'IMPORTANT', colorArgb: 0xffdc2626 | 0 },
  { kind: 'DATE', label: 'DATE', colorArgb: 0xffdc2626 | 0 },
];

/** Sticker choices — Android StampAndStickerDialog lists, verbatim. */
export const STICKER_BADGES: string[] = [
  'IMPORTANT', 'PRIORITY', 'PINNED', 'VERIFIED', 'HOMEWORK', 'TIP', 'QUESTION',
  'A+', '100%', 'EXCELLENT', 'GOOD JOB', 'REVIEW', 'EXAM', 'VIVA', 'FORMULA',
  'REVISE', 'DEADLINE', 'NOTE',
];
export const STICKER_SYMBOLS: string[] = [
  '→', '←', '↑', '↓', '⇄', '⇒', '⇔', '↗', '↘',
  '⭐', '🔥', '💡', '👍', '✅', '❌', '❗', '❓', '📌',
];
export const STICKER_MATH_SYMBOLS: string[] = [
  '+', '-', '×', '÷', '=', '≈', '≠', '≤', '≥', '±',
  'π', '∑', '∫', '∂', '√', '∞', '°', 'Δ', 'λ', 'μ',
  'Ω', 'α', 'β', 'θ', '∴', '∵', '∠', '⊥', '∥', 'H₂O',
];

/** True for emoji stickers, which Android stores untinted (colorArgb = 0). */
export function isEmojiSticker(sym: string): boolean {
  return [...sym].some((ch) => (ch.codePointAt(0) ?? 0) > 0x2600);
}
