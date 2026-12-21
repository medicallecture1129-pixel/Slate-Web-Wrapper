import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  Clock,
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  Lock,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Search,
  Sparkles,
  Flashlight,
  Trash2,
  Unlock,
  X,
  ChevronLeft,
  ChevronRight,
  Eraser,
  GripVertical,
  Highlighter,
  Pencil,
  Redo2,
  Sparkles as LaserIcon,
  Undo2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  EditorTool,
  HighlighterMode,
  PageAnnotation,
  PageBackgroundKind,
  PageBackgroundSpec,
  PenStyle,
  ShapeGeometryRules,
  ShapeKind,
  StampKind,
  StrokeDashStyle,
  StrokePoint,
  TextAlignChoice,
  TextFontChoice,
  TextVerticalAlign,
} from '../types/models';
import { drawSingleAnnotationOnCanvas } from '../services/canvasDraw';
import { uid } from '../services/db';
import { MozaBoardSwatches, argbToCss, hexToArgb } from '../theme/themes';
import { ResourceCatalog, ResourceCategory } from '../services/resourceDraw';
import { ResourceCanvasPreview } from './ResourceLibrary';
import { blobToDataUrl } from '../services/pdfEngine';

const BG_TEMPLATES: Array<{ kind: PageBackgroundKind; labelEn: string; labelBn: string }> = [
  { kind: 'NONE', labelEn: 'Original PDF', labelBn: 'মূল PDF' },
  { kind: 'SOLID_COLOR', labelEn: 'Solid Color', labelBn: 'এক রঙের' },
  { kind: 'LINED', labelEn: 'Ruled Lines', labelBn: 'লাইন টানা' },
  { kind: 'ENGLISH_FOUR_LINE', labelEn: '4-Line Copy', labelBn: '৪-লাইন খাতা' },
  { kind: 'GRID', labelEn: 'Square Grid', labelBn: 'গ্রিড' },
  { kind: 'DOTTED', labelEn: 'Dotted', labelBn: 'ডটেড' },
  { kind: 'CORNELL', labelEn: 'Cornell Notes', labelBn: 'কর্নেল নোট' },
  { kind: 'CHALKBOARD_GREEN', labelEn: 'Green Board', labelBn: 'গ্রিন বোর্ড' },
  { kind: 'CHALKBOARD_DARK', labelEn: 'Dark Slate', labelBn: 'ডার্ক স্লেট' },
  { kind: 'MUSIC_STAFF', labelEn: 'Music Staff', labelBn: 'সঙ্গীত স্টাফ' },
  { kind: 'CHEM_HEX', labelEn: 'Chem Hex Grid', labelBn: 'রসায়ন হেক্স' },
  { kind: 'PHYSICS_GRID', labelEn: 'Fine Physics Grid', labelBn: 'পদার্থ গ্রিড' },
  { kind: 'MATH_COORDINATES', labelEn: 'Math Axes', labelBn: 'গণিত অক্ষ' },
];

export function BackgroundPanel({
  open,
  onClose,
  currentBg,
  onApplyPage,
  onApplyAllPages,
}: {
  open: boolean;
  onClose: () => void;
  currentBg: PageBackgroundSpec;
  onApplyPage: (bg: PageBackgroundSpec) => void;
  onApplyAllPages: (bg: PageBackgroundSpec) => void;
}) {
  const { resolvedTheme, strings, settings } = useApp();
  const [draft, setDraft] = useState<PageBackgroundSpec>(currentBg);

  useEffect(() => {
    setDraft(currentBg);
  }, [currentBg, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-y-0 left-0 z-40 w-80 max-w-[90vw] shadow-2xl border-r flex flex-col backdrop-blur-xl"
      style={{
        background: resolvedTheme.solidDockBg,
        borderColor: resolvedTheme.dockBorder,
        color: resolvedTheme.text,
      }}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: resolvedTheme.border }}>
        <span className="font-bold text-sm">{strings.backgroundPanelTitle}</span>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:opacity-75">
          <X size={16} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <div>
          <div className="text-xs font-semibold mb-2" style={{ color: resolvedTheme.muted }}>
            {strings.pageColorLabel}
          </div>
          <div className="flex flex-wrap gap-2">
            {MozaBoardSwatches.slice(0, 14).map((c) => {
              const active = draft.colorArgb === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    const next = { ...draft, colorArgb: c, kind: draft.kind === 'NONE' ? 'SOLID_COLOR' : draft.kind };
                    setDraft(next);
                    onApplyPage(next);
                  }}
                  className="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110"
                  style={{
                    backgroundColor: argbToCss(c),
                    borderColor: active ? resolvedTheme.accent : resolvedTheme.border,
                  }}
                />
              );
            })}
          </div>
        </div>

        <div>
          <div className="text-xs font-semibold mb-2" style={{ color: resolvedTheme.muted }}>
            {strings.pageTemplateLabel}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {BG_TEMPLATES.map((t) => {
              const active = draft.kind === t.kind;
              return (
                <button
                  key={t.kind}
                  type="button"
                  onClick={() => {
                    const next: PageBackgroundSpec = {
                      ...draft,
                      kind: t.kind,
                      colorArgb:
                        t.kind === 'CHALKBOARD_GREEN'
                          ? 0xff1b4332 | 0
                          : t.kind === 'CHALKBOARD_DARK'
                          ? 0xff0f172a | 0
                          : draft.colorArgb,
                    };
                    setDraft(next);
                    onApplyPage(next);
                  }}
                  className="px-2.5 py-2 rounded-xl text-xs font-semibold text-left border transition"
                  style={{
                    background: active ? resolvedTheme.dockActiveBg : resolvedTheme.surface2,
                    borderColor: active ? resolvedTheme.accent : 'transparent',
                    color: active ? resolvedTheme.accent : resolvedTheme.text,
                  }}
                >
                  {settings.language === 'BANGLA' ? t.labelBn : t.labelEn}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl text-xs font-semibold cursor-pointer border"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
          >
            <ImagePlus size={15} />
            <span>{settings.language === 'BANGLA' ? 'কাস্টম ছবি ব্যাকগ্রাউন্ড' : 'Custom Image Background'}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const url = await blobToDataUrl(f);
                const next: PageBackgroundSpec = { kind: 'CUSTOM_IMAGE', colorArgb: 0xffffffff | 0, imageDataUrl: url };
                setDraft(next);
                onApplyPage(next);
                e.target.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {(draft.kind === 'CUSTOM_IMAGE' || draft.kind !== 'NONE') && (
        <div className="px-3 pb-2 flex gap-2">
          {draft.kind === 'CUSTOM_IMAGE' && (
            <button
              type="button"
              onClick={() => {
                const next: PageBackgroundSpec = { kind: 'SOLID_COLOR', colorArgb: 0xffffffff | 0, imageDataUrl: null };
                setDraft(next);
                onApplyPage(next);
              }}
              className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold text-rose-500"
              style={{ background: resolvedTheme.surface2 }}
            >
              {settings.language === 'BANGLA' ? 'ছবির ব্যাকগ্রাউন্ড সরান' : 'Remove Image Background'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const next: PageBackgroundSpec = { kind: 'NONE', colorArgb: 0xffffffff | 0, imageDataUrl: null };
              setDraft(next);
              onApplyPage(next);
            }}
            className="flex-1 py-2 px-3 rounded-xl text-xs font-semibold text-rose-500"
            style={{ background: resolvedTheme.surface2 }}
          >
            {settings.language === 'BANGLA' ? 'রিসেট' : 'Reset'}
          </button>
        </div>
      )}
      <div className="p-3 border-t flex gap-2" style={{ borderColor: resolvedTheme.border }}>
        <button
          type="button"
          onClick={() => {
            onApplyAllPages(draft);
            onClose();
          }}
          className="flex-1 py-2 px-3 rounded-xl text-xs font-bold"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
        >
          {settings.language === 'BANGLA' ? 'সব পেজে প্রয়োগ করুন' : 'Apply to All Pages'}
        </button>
      </div>
    </div>
  );
}

export function TreasureBoxPanel({
  open,
  onClose,
  onInsertResource,
  onToggleSpotlight,
  spotlightActive,
  onOpenMiniTool,
}: {
  open: boolean;
  onClose: () => void;
  onInsertResource: (resourceId: string, colorArgb: number) => void;
  onToggleSpotlight: () => void;
  spotlightActive: boolean;
  onOpenMiniTool: (tool: 'TIMER' | 'CALCULATOR') => void;
}) {
  const { resolvedTheme, strings, settings } = useApp();
  const [cat, setCat] = useState<'ALL' | ResourceCategory>('ALL');
  const [query, setQuery] = useState('');

  if (!open) return null;

  const filtered = ResourceCatalog.filter((item) => {
    if (cat !== 'ALL' && item.category !== cat) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      item.titleEn.toLowerCase().includes(q) ||
      item.titleBn.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q)
    );
  });

  return (
    <div
      className="fixed inset-y-0 left-0 z-40 w-80 max-w-[92vw] shadow-2xl border-r flex flex-col backdrop-blur-xl"
      style={{
        background: resolvedTheme.solidDockBg,
        borderColor: resolvedTheme.dockBorder,
        color: resolvedTheme.text,
      }}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: resolvedTheme.border }}>
        <div className="flex items-center gap-2">
          <Sparkles size={16} style={{ color: resolvedTheme.accent }} />
          <span className="font-bold text-sm">{strings.treasureBoxTitle}</span>
        </div>
        <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:opacity-75">
          <X size={16} />
        </button>
      </div>

      {/* Interactive Classroom Mini-Tools */}
      <div className="grid grid-cols-3 gap-1.5 p-2.5 border-b" style={{ borderColor: resolvedTheme.border }}>
        <button
          type="button"
          onClick={onToggleSpotlight}
          className="flex flex-col items-center gap-1 py-2 px-1 rounded-xl text-[11px] font-semibold border"
          style={{
            background: spotlightActive ? resolvedTheme.dockActiveBg : resolvedTheme.surface2,
            borderColor: spotlightActive ? resolvedTheme.accent : 'transparent',
          }}
        >
          <Flashlight size={16} />
          <span>Spotlight</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenMiniTool('TIMER')}
          className="flex flex-col items-center gap-1 py-2 px-1 rounded-xl text-[11px] font-semibold"
          style={{ background: resolvedTheme.surface2 }}
        >
          <Clock size={16} />
          <span>Timer</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenMiniTool('CALCULATOR')}
          className="flex flex-col items-center gap-1 py-2 px-1 rounded-xl text-[11px] font-semibold"
          style={{ background: resolvedTheme.surface2 }}
        >
          <Calculator size={16} />
          <span>Calc</span>
        </button>
      </div>

      <div className="p-2.5 space-y-2 border-b" style={{ borderColor: resolvedTheme.border }}>
        <div className="relative">
          <Search size={14} className="absolute left-2.5 top-2.5 opacity-60" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search beaker, circuit, axes..."
            className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs outline-none border"
            style={{
              background: resolvedTheme.surface2,
              borderColor: resolvedTheme.border,
              color: resolvedTheme.text,
            }}
          />
        </div>
        <div className="flex gap-1 overflow-x-auto pb-0.5">
          {(['ALL', 'CHEMISTRY', 'PHYSICS', 'MATH', 'ENGLISH'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
              style={{
                background: cat === c ? resolvedTheme.accent : resolvedTheme.surface2,
                color: cat === c ? resolvedTheme.accentFg : resolvedTheme.text,
              }}
            >
              {c}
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
            className="flex flex-col items-center p-2.5 rounded-xl border text-center hover:scale-[1.02] transition"
            style={{
              background: resolvedTheme.surface2,
              borderColor: resolvedTheme.border,
            }}
          >
            <ResourceCanvasPreview item={item} size={44} />
            <div className="text-[11px] font-bold mt-1 line-clamp-1">
              {settings.language === 'BANGLA' ? item.titleBn : item.titleEn}
            </div>
            <div className="text-[10px] opacity-65 line-clamp-1">{item.subtitle}</div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function ClassroomMiniToolsOverlay({
  spotlightOpen,
  onCloseSpotlight,
  miniTool,
  onCloseMiniTool,
}: {
  spotlightOpen: boolean;
  onCloseSpotlight: () => void;
  miniTool: null | 'TIMER' | 'CALCULATOR';
  onCloseMiniTool: () => void;
}) {
  const { resolvedTheme } = useApp();
  const [spotPos, setSpotPos] = useState({ x: 50, y: 45, radius: 130 });
  const [timerSec, setTimerSec] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);
  const [calcExpr, setCalcExpr] = useState('');
  const [calcRes, setCalcRes] = useState('0');

  useEffect(() => {
    if (!timerRunning) return;
    const t = setInterval(() => {
      setTimerSec((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [timerRunning]);

  const evalCalc = (expr: string) => {
    try {
      const sanitized = expr
        .replace(/π/g, String(Math.PI))
        .replace(/sin\(/g, 'Math.sin(')
        .replace(/cos\(/g, 'Math.cos(')
        .replace(/tan\(/g, 'Math.tan(')
        .replace(/sqrt\(/g, 'Math.sqrt(')
        .replace(/\^/g, '**');
      if (!/^[0-9+\-*/().\sMathsincortqp*]+$/.test(sanitized)) return 'Err';
      const val = Function(`"use strict"; return (${sanitized})`)();
      return typeof val === 'number' && Number.isFinite(val) ? String(Number(val.toFixed(6))) : 'Err';
    } catch {
      return 'Err';
    }
  };

  return (
    <>
      {spotlightOpen && (
        <div
          className="fixed inset-0 z-30 pointer-events-auto"
          onPointerMove={(e) => {
            if (e.buttons === 1) {
              setSpotPos((p) => ({
                ...p,
                x: (e.clientX / window.innerWidth) * 100,
                y: (e.clientY / window.innerHeight) * 100,
              }));
            }
          }}
          style={{
            background: `radial-gradient(circle ${spotPos.radius}px at ${spotPos.x}% ${spotPos.y}%, transparent 80%, rgba(2,6,23,0.82) 100%)`,
          }}
        >
          <div
            className="fixed top-4 right-4 flex items-center gap-2 px-3 py-1.5 rounded-xl shadow-xl border"
            style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
          >
            <span className="text-xs font-semibold">Drag to move • Size:</span>
            <input
              type="range"
              min={70}
              max={280}
              value={spotPos.radius}
              onChange={(e) => setSpotPos((p) => ({ ...p, radius: Number(e.target.value) }))}
            />
            <button type="button" onClick={onCloseSpotlight} className="p-1 rounded-lg hover:opacity-75">
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {miniTool === 'TIMER' && (
        <div
          className="fixed bottom-24 right-6 z-40 w-64 rounded-2xl p-4 shadow-2xl border backdrop-blur-xl"
          style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Clock size={14} /> Classroom Timer
            </span>
            <button type="button" onClick={onCloseMiniTool} className="p-1">
              <X size={14} />
            </button>
          </div>
          <div className="text-3xl font-mono font-bold text-center py-2 tabular-nums">
            {String(Math.floor(timerSec / 60)).padStart(2, '0')}:{String(timerSec % 60).padStart(2, '0')}
          </div>
          <div className="flex justify-center gap-1.5 mb-3">
            {[60, 180, 300, 600].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerSec(s);
                }}
                className="px-2 py-0.5 rounded text-[11px] font-semibold"
                style={{ background: resolvedTheme.surface2 }}
              >
                {s / 60}m
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="flex-1 py-1.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              {timerRunning ? <Pause size={13} /> : <Play size={13} />}
              {timerRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setTimerSec(300);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold"
              style={{ background: resolvedTheme.surface2 }}
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>
      )}

      {miniTool === 'CALCULATOR' && (
        <div
          className="fixed bottom-24 right-6 z-40 w-72 rounded-2xl p-3.5 shadow-2xl border backdrop-blur-xl"
          style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Calculator size={14} /> Scientific Calculator
            </span>
            <button type="button" onClick={onCloseMiniTool} className="p-1">
              <X size={14} />
            </button>
          </div>
          <div className="p-2.5 rounded-xl mb-2 text-right font-mono" style={{ background: resolvedTheme.surface2 }}>
            <div className="text-xs opacity-70 truncate min-h-[1rem]">{calcExpr || '0'}</div>
            <div className="text-lg font-bold tabular-nums">{calcRes}</div>
          </div>
          <div className="grid grid-cols-4 gap-1.5 text-xs font-mono font-bold">
            {['sin(', 'cos(', 'sqrt(', 'C', '7', '8', '9', '/', '4', '5', '6', '*', '1', '2', '3', '-', '0', '.', 'π', '+', '(', ')', '^', '='].map(
              (btn) => (
                <button
                  key={btn}
                  type="button"
                  onClick={() => {
                    if (btn === 'C') {
                      setCalcExpr('');
                      setCalcRes('0');
                    } else if (btn === '=') {
                      setCalcRes(evalCalc(calcExpr));
                    } else {
                      setCalcExpr((prev) => prev + btn);
                    }
                  }}
                  className="py-2 rounded-lg transition hover:opacity-85"
                  style={{
                    background: btn === '=' ? resolvedTheme.accent : resolvedTheme.surface2,
                    color: btn === '=' ? resolvedTheme.accentFg : resolvedTheme.text,
                  }}
                >
                  {btn}
                </button>
              ),
            )}
          </div>
        </div>
      )}
    </>
  );
}

export function ColorBoardModal({
  open,
  title,
  currentArgb,
  onSelect,
  onClose,
}: {
  open: boolean;
  title?: string;
  currentArgb: number;
  onSelect: (argb: number) => void;
  onClose: () => void;
}) {
  const { resolvedTheme, strings, settings, updateSettings } = useApp();
  const [hex, setHex] = useState('#2563eb');

  useEffect(() => {
    const r = ((currentArgb >> 16) & 0xff).toString(16).padStart(2, '0');
    const g = ((currentArgb >> 8) & 0xff).toString(16).padStart(2, '0');
    const b = (currentArgb & 0xff).toString(16).padStart(2, '0');
    setHex(`#${r}${g}${b}`);
  }, [currentArgb, open]);

  if (!open) return null;

  const commitColor = (argb: number) => {
    const nextRecents = [argb, ...settings.recentColors.filter((c) => c !== argb)].slice(0, 8);
    updateSettings({ recentColors: nextRecents });
    onSelect(argb);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl p-4 shadow-2xl border space-y-3"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">{title || strings.colorBoardTitle}</span>
          <button type="button" onClick={onClose} className="p-1">
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-2">
          {MozaBoardSwatches.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => commitColor(c)}
              className="w-8 h-8 rounded-full border-2 transition hover:scale-110"
              style={{
                backgroundColor: argbToCss(c),
                borderColor: c === currentArgb ? resolvedTheme.accent : resolvedTheme.border,
              }}
            />
          ))}
        </div>

        {settings.recentColors.length > 0 && (
          <div>
            <div className="text-[11px] font-semibold mb-1.5" style={{ color: resolvedTheme.muted }}>
              {settings.language === 'BANGLA' ? 'সাম্প্রতিক' : 'Recent'}
            </div>
            <div className="flex flex-wrap gap-2">
              {settings.recentColors.map((c) => (
                <button key={c} type="button" onClick={() => commitColor(c)}
                  className="w-7 h-7 rounded-full border-2 hover:scale-110 transition"
                  style={{ backgroundColor: argbToCss(c), borderColor: resolvedTheme.border }} />
              ))}
            </div>
          </div>
        )}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[11px] font-semibold" style={{ color: resolvedTheme.muted }}>
              {settings.language === 'BANGLA' ? 'পছন্দের রঙ' : 'Favourites'}
            </span>
            <button
              type="button"
              className="text-[11px] font-bold"
              style={{ color: resolvedTheme.accent }}
              onClick={() => {
                const favs = settings.favoriteColors.includes(currentArgb)
                  ? settings.favoriteColors.filter((c) => c !== currentArgb)
                  : [currentArgb, ...settings.favoriteColors].slice(0, 14);
                updateSettings({ favoriteColors: favs });
              }}
            >
              {settings.favoriteColors.includes(currentArgb) ? '★' : '☆'} {settings.language === 'BANGLA' ? 'বর্তমান রঙ' : 'Current colour'}
            </button>
          </div>
          {settings.favoriteColors.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {settings.favoriteColors.map((c) => (
                <button key={c} type="button" onClick={() => commitColor(c)}
                  className="w-7 h-7 rounded-full border-2 hover:scale-110 transition"
                  style={{ backgroundColor: argbToCss(c), borderColor: resolvedTheme.border }} />
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: resolvedTheme.border }}>
          <input
            type="color"
            value={hex}
            onChange={(e) => setHex(e.target.value)}
            className="w-10 h-9 rounded cursor-pointer bg-transparent"
          />
          <input
            type="text"
            value={hex}
            onChange={(e) => setHex(e.target.value)}
            className="flex-1 px-2.5 py-1.5 rounded-lg text-xs font-mono border outline-none"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
          />
          <button
            type="button"
            onClick={() => {
              if (/^#[0-9a-fA-F]{6}$/.test(hex)) commitColor(hexToArgb(hex));
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-bold"
            style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
          >
            {strings.ok}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SelectionFloatingBar({
  selectedAnns,
  onBringForward,
  onSendBackward,
  onDuplicate,
  onRotate90,
  onFlipH,
  onFlipV,
  onToggleLock,
  onToggleShapeHelper,
  onEditSelected,
  onDelete,
  onGroup,
  onUngroup,
  onEditFullscreen,
}: {
  selectedAnns: PageAnnotation[];
  onBringForward: () => void;
  onSendBackward: () => void;
  onDuplicate: () => void;
  onRotate90: () => void;
  onFlipH: () => void;
  onFlipV: () => void;
  onToggleLock: () => void;
  onToggleShapeHelper: (helper: 'CENTER' | 'INCIRCLE' | 'CIRCUMCIRCLE') => void;
  onEditSelected: () => void;
  onDelete: () => void;
  onGroup?: () => void;
  onUngroup?: () => void;
  onEditFullscreen?: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  if (selectedAnns.length === 0) return null;

  const first = selectedAnns[0];
  const isShape = selectedAnns.length === 1 && first.type === 'SHAPE' && first.shapeKind;
  const isEditable =
    selectedAnns.length === 1 &&
    (first.type === 'TEXT_BOX' || first.type === 'STICKY_NOTE' || first.type === 'IMAGE');

  return (
    <div
      className="fixed top-16 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 px-2.5 py-1.5 rounded-2xl shadow-xl border backdrop-blur-xl max-w-[95vw] overflow-x-auto"
      style={{ background: resolvedTheme.dockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
    >
      <span className="text-[11px] font-bold px-1.5 tabular-nums whitespace-nowrap">
        {selectedAnns.length} sel
      </span>
      {isEditable && (
        <button
          type="button"
          onClick={onEditSelected}
          className="px-2 py-1 rounded-lg text-xs font-bold whitespace-nowrap"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
        >
          Edit
        </button>
      )}
      <button type="button" onClick={onBringForward} title={strings.bringForward} className="p-1.5 rounded-lg hover:opacity-75">
        <ArrowUp size={15} />
      </button>
      <button type="button" onClick={onSendBackward} title={strings.sendBackward} className="p-1.5 rounded-lg hover:opacity-75">
        <ArrowDown size={15} />
      </button>
      <button type="button" onClick={onRotate90} title={strings.rotate90} className="p-1.5 rounded-lg hover:opacity-75">
        <RotateCw size={15} />
      </button>
      <button type="button" onClick={onFlipH} title={strings.flipHorizontal} className="p-1.5 rounded-lg hover:opacity-75">
        <FlipHorizontal2 size={15} />
      </button>
      <button type="button" onClick={onFlipV} title={strings.flipVertical} className="p-1.5 rounded-lg hover:opacity-75">
        <FlipVertical2 size={15} />
      </button>
      <button type="button" onClick={onDuplicate} title={strings.duplicate} className="p-1.5 rounded-lg hover:opacity-75">
        <Copy size={15} />
      </button>
      <button type="button" onClick={onToggleLock} title="Lock / Unlock" className="p-1.5 rounded-lg hover:opacity-75">
        {first.isLocked ? <Unlock size={15} /> : <Lock size={15} />}
      </button>

      {isShape && first.shapeKind && (
        <>
          {ShapeGeometryRules.supportsCenterPoint(first.shapeKind) && (
            <button
              type="button"
              onClick={() => onToggleShapeHelper('CENTER')}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
              style={{ background: first.showCenterPoint ? resolvedTheme.dockActiveBg : resolvedTheme.surface2 }}
            >
              {strings.centerPointLabel}
            </button>
          )}
          {ShapeGeometryRules.supportsIncircle(first.shapeKind) && (
            <button
              type="button"
              onClick={() => onToggleShapeHelper('INCIRCLE')}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
              style={{ background: first.showIncircle ? resolvedTheme.dockActiveBg : resolvedTheme.surface2 }}
            >
              {strings.incircleLabel}
            </button>
          )}
          {ShapeGeometryRules.supportsCircumcircle(first.shapeKind) && (
            <button
              type="button"
              onClick={() => onToggleShapeHelper('CIRCUMCIRCLE')}
              className="px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
              style={{ background: first.showCircumcircle ? resolvedTheme.dockActiveBg : resolvedTheme.surface2 }}
            >
              {strings.circumcircleLabel}
            </button>
          )}
        </>
      )}

      {onEditFullscreen && (
        <button type="button" onClick={onEditFullscreen} className="px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
          style={{ background: resolvedTheme.surface2 }}>
          Full edit
        </button>
      )}
      {onGroup && selectedAnns.length > 1 && (
        <button type="button" onClick={onGroup} className="px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
          style={{ background: resolvedTheme.surface2 }}>
          Group
        </button>
      )}
      {onUngroup && selectedAnns.some((a) => a.groupId) && (
        <button type="button" onClick={onUngroup} className="px-2 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap"
          style={{ background: resolvedTheme.surface2 }}>
          Ungroup
        </button>
      )}
      <button type="button" onClick={onDelete} title={strings.delete} className="p-1.5 rounded-lg text-rose-500 hover:opacity-75">
        <Trash2 size={15} />
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Infinite whiteboard (Android InfiniteWhiteboard.kt, feature 19)     */
/* ------------------------------------------------------------------ */

export function WhiteboardModeToggle({
  infinite,
  onChange,
}: {
  infinite: boolean;
  onChange: (infinite: boolean) => void;
}) {
  const { resolvedTheme, settings } = useApp();
  const bn = settings.language === 'BANGLA';
  return (
    <div
      className="inline-flex rounded-xl p-0.5 border"
      style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
    >
      {[
        { v: false, label: bn ? 'পেজ' : 'Paged' },
        { v: true, label: bn ? 'অসীম বোর্ড' : 'Infinite' },
      ].map((opt) => (
        <button
          key={String(opt.v)}
          type="button"
          onClick={() => onChange(opt.v)}
          className="px-3 py-1.5 rounded-lg text-xs font-bold transition"
          style={
            infinite === opt.v
              ? { background: resolvedTheme.accent, color: resolvedTheme.accentFg }
              : { color: resolvedTheme.text }
          }
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Unbounded pan/zoom whiteboard. Normalized 0..1 annotation coordinates map
 * onto a `worldSizePx` world plane (Android model); pan/zoom are unbounded
 * (scale clamped 0.05..10). With `onAddAnnotation` + a pen/highlighter tool
 * it also draws new strokes in world coordinates (points may leave 0..1 —
 * that is the point of an infinite board). Eraser deletes touched strokes.
 */
export function InfiniteWhiteboardCanvas({
  strokes,
  worldSizePx = 2400,
  backgroundColor = '#FCFCF7',
  gridDotColor = '#C9C9BE',
  activeTool = 'PAN_READ',
  pageIndex = 0,
  onAddAnnotation,
  onDeleteAnnotationsById,
  onViewportChanged,
  className,
}: {
  strokes: PageAnnotation[];
  worldSizePx?: number;
  backgroundColor?: string;
  gridDotColor?: string;
  activeTool?: EditorTool;
  pageIndex?: number;
  onAddAnnotation?: (ann: PageAnnotation) => void;
  onDeleteAnnotationsById?: (ids: string[]) => void;
  onViewportChanged?: (scale: number, offset: { x: number; y: number }) => void;
  className?: string;
}) {
  const { settings } = useApp();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [scale, setScale] = useState(0.32);
  const [offset, setOffset] = useState({ x: 40, y: 40 });
  const [size, setSize] = useState({ w: 800, h: 600 });
  const dragRef = useRef<
    | { kind: 'PAN'; sx: number; sy: number; ox: number; oy: number }
    | { kind: 'DRAW'; points: StrokePoint[] }
    | { kind: 'ERASE' }
    | null
  >(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; scale: number; cx: number; cy: number; ox: number; oy: number } | null>(null);
  const [, setTick] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setSize({ w: Math.max(50, r.width), h: Math.max(50, r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  useEffect(() => {
    for (const a of strokes) {
      if (a.mediaDataUrl && !imageCacheRef.current.has(a.mediaDataUrl)) {
        const img = new Image();
        img.onload = () => setTick((t) => t + 1);
        img.src = a.mediaDataUrl;
        imageCacheRef.current.set(a.mediaDataUrl, img);
      }
    }
  }, [strokes]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size.w * dpr;
    canvas.height = size.h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, size.w, size.h);
    // Grid dots (Android: 48 world-unit spacing, radius clamped 0.8..3.2)
    const spacing = 48;
    const tlX = (0 - offset.x) / scale;
    const tlY = (0 - offset.y) / scale;
    const brX = (size.w - offset.x) / scale;
    const brY = (size.h - offset.y) / scale;
    const dotR = Math.min(3.2, Math.max(0.8, 1.6 * scale));
    ctx.fillStyle = gridDotColor;
    for (let gx = Math.floor(tlX / spacing) * spacing; gx <= brX; gx += spacing) {
      for (let gy = Math.floor(tlY / spacing) * spacing; gy <= brY; gy += spacing) {
        ctx.beginPath();
        ctx.arc(gx * scale + offset.x, gy * scale + offset.y, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // World border (the original page) for orientation
    ctx.strokeStyle = 'rgba(100,116,139,0.35)';
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(offset.x, offset.y, worldSizePx * scale, worldSizePx * scale);
    ctx.setLineDash([]);
    // Annotations through the viewport transform
    ctx.save();
    ctx.translate(offset.x, offset.y);
    ctx.scale(scale, scale);
    for (const ann of [...strokes].sort((a, b) => a.layerOrder - b.layerOrder)) {
      drawSingleAnnotationOnCanvas(ctx, ann, worldSizePx, worldSizePx, imageCacheRef.current);
    }
    const drag = dragRef.current;
    if (drag?.kind === 'DRAW' && drag.points.length > 0) {
      const isHl = activeTool === 'HIGHLIGHTER';
      drawSingleAnnotationOnCanvas(
        ctx,
        {
          id: '__wb_preview', pageIndex, type: isHl ? 'HIGHLIGHTER' : 'INK_STROKE',
          colorArgb: isHl ? settings.hlColorArgb : settings.defaultPenColor,
          strokeWidth: (isHl ? settings.hlWidth : settings.defaultPenWidth) / Math.max(0.2, scale) * 0.32,
          opacity: isHl ? settings.hlOpacity : settings.defaultPenOpacity,
          layerOrder: 9999, createdAt: 0, points: drag.points,
          penStyle: settings.defaultPenStyle, highlighterMode: settings.hlMode,
          isSmooth: settings.handwritingSmoothing,
          left: 0, top: 0, right: 1, bottom: 1, text: '',
        },
        worldSizePx, worldSizePx,
      );
    }
    ctx.restore();
  });

  const toWorldNorm = (clientX: number, clientY: number) => {
    const rect = wrapRef.current!.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offset.x) / scale / worldSizePx,
      y: (clientY - rect.top - offset.y) / scale / worldSizePx,
    };
  };

  const eraseAt = (clientX: number, clientY: number) => {
    if (!onDeleteAnnotationsById) return;
    const p = toWorldNorm(clientX, clientY);
    const tol = 14 / scale / worldSizePx;
    const victims = strokes
      .filter((a) => !a.isLocked && a.points.some((pt) => Math.hypot(pt.x - p.x, pt.y - p.y) <= tol))
      .map((a) => a.id);
    if (victims.length) onDeleteAnnotationsById(victims);
  };

  return (
    <div ref={wrapRef} className={`relative w-full h-full overflow-hidden ${className ?? ''}`} style={{ background: backgroundColor, touchAction: 'none' }}>
      <canvas
        ref={canvasRef}
        style={{ width: size.w, height: size.h, cursor: activeTool === 'PAN_READ' ? 'grab' : 'crosshair' }}
        onWheel={(e) => {
          const rect = wrapRef.current!.getBoundingClientRect();
          const cx = e.clientX - rect.left;
          const cy = e.clientY - rect.top;
          const next = Math.min(10, Math.max(0.05, scale * (e.deltaY < 0 ? 1.12 : 0.89)));
          const no = {
            x: cx - ((cx - offset.x) / scale) * next,
            y: cy - ((cy - offset.y) / scale) * next,
          };
          setScale(next);
          setOffset(no);
          onViewportChanged?.(next, no);
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pointersRef.current.size === 2) {
            const pts = [...pointersRef.current.values()];
            pinchRef.current = {
              dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
              scale, cx: (pts[0].x + pts[1].x) / 2, cy: (pts[0].y + pts[1].y) / 2,
              ox: offset.x, oy: offset.y,
            };
            dragRef.current = null;
            return;
          }
          const canDraw = !!onAddAnnotation && (activeTool === 'PEN' || activeTool === 'HIGHLIGHTER');
          if (canDraw) {
            const p = toWorldNorm(e.clientX, e.clientY);
            dragRef.current = { kind: 'DRAW', points: [{ ...p, pressure: e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5 }] };
          } else if (activeTool === 'ERASER' || activeTool === 'ERASER_STROKE' || activeTool === 'ERASER_PIXEL') {
            dragRef.current = { kind: 'ERASE' };
            eraseAt(e.clientX, e.clientY);
          } else {
            dragRef.current = { kind: 'PAN', sx: e.clientX, sy: e.clientY, ox: offset.x, oy: offset.y };
          }
        }}
        onPointerMove={(e) => {
          if (pointersRef.current.has(e.pointerId)) pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          if (pinchRef.current && pointersRef.current.size >= 2) {
            const pts = [...pointersRef.current.values()];
            const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
            const next = Math.min(10, Math.max(0.05, pinchRef.current.scale * (dist / Math.max(1, pinchRef.current.dist))));
            const rect = wrapRef.current!.getBoundingClientRect();
            const cx = (pts[0].x + pts[1].x) / 2 - rect.left;
            const cy = (pts[0].y + pts[1].y) / 2 - rect.top;
            const pcx = pinchRef.current.cx - rect.left;
            const pcy = pinchRef.current.cy - rect.top;
            const no = {
              x: cx - ((pcx - pinchRef.current.ox) / pinchRef.current.scale) * next,
              y: cy - ((pcy - pinchRef.current.oy) / pinchRef.current.scale) * next,
            };
            setScale(next);
            setOffset(no);
            onViewportChanged?.(next, no);
            return;
          }
          const drag = dragRef.current;
          if (!drag) return;
          if (drag.kind === 'PAN') {
            const no = { x: drag.ox + (e.clientX - drag.sx), y: drag.oy + (e.clientY - drag.sy) };
            setOffset(no);
            onViewportChanged?.(scale, no);
          } else if (drag.kind === 'DRAW') {
            const p = toWorldNorm(e.clientX, e.clientY);
            drag.points.push({ ...p, pressure: e.pointerType === 'pen' ? e.pressure || 0.5 : 0.5 });
            setTick((t) => t + 1);
          } else if (drag.kind === 'ERASE') {
            eraseAt(e.clientX, e.clientY);
          }
        }}
        onPointerUp={(e) => {
          pointersRef.current.delete(e.pointerId);
          if (pointersRef.current.size < 2) pinchRef.current = null;
          const drag = dragRef.current;
          dragRef.current = null;
          if (drag?.kind === 'DRAW' && onAddAnnotation && drag.points.length >= 1) {
            const isHl = activeTool === 'HIGHLIGHTER';
            const xs = drag.points.map((p) => p.x);
            const ys = drag.points.map((p) => p.y);
            onAddAnnotation({
              id: uid('ann'), pageIndex, type: isHl ? 'HIGHLIGHTER' : 'INK_STROKE',
              colorArgb: isHl ? settings.hlColorArgb : settings.defaultPenColor,
              strokeWidth: isHl ? settings.hlWidth : settings.defaultPenWidth,
              opacity: isHl ? settings.hlOpacity : settings.defaultPenOpacity,
              layerOrder: Math.max(0, ...strokes.map((a) => a.layerOrder)) + 1,
              createdAt: Date.now(), points: drag.points,
              penStyle: settings.defaultPenStyle, highlighterMode: settings.hlMode,
              highlighterWaveAmplitude: settings.hlWaveAmplitude,
              isSmooth: settings.handwritingSmoothing,
              left: Math.min(...xs), top: Math.min(...ys),
              right: Math.max(...xs), bottom: Math.max(...ys), text: '',
            });
          }
          setTick((t) => t + 1);
        }}
        onPointerCancel={(e) => {
          pointersRef.current.delete(e.pointerId);
          dragRef.current = null;
          pinchRef.current = null;
        }}
        onContextMenu={(e) => e.preventDefault()}
      />
      <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
        <button
          type="button"
          className="px-2.5 py-1 rounded-lg bg-white/90 shadow text-[11px] font-bold text-slate-700"
          onClick={() => {
            setScale(0.32);
            setOffset({ x: 40, y: 40 });
            onViewportChanged?.(0.32, { x: 40, y: 40 });
          }}
        >
          Reset
        </button>
        <span className="px-2.5 py-1 rounded-lg bg-white/90 shadow text-[11px] font-bold text-slate-700 tabular-nums">
          {Math.round(scale * 100)}%
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shared floating tool dock (Android SharedFloatingToolDock.kt)       */
/* ------------------------------------------------------------------ */

export type DockEdge = 'LEFT' | 'RIGHT' | 'TOP' | 'BOTTOM';

const PEN_STYLES: Array<{ id: PenStyle; label: string }> = [
  { id: 'BALLPOINT', label: 'Ballpoint' },
  { id: 'HARD_TIPPED', label: 'Hard-Tip' },
  { id: 'FOUNTAIN', label: 'Fountain' },
  { id: 'PENCIL', label: 'Pencil' },
  { id: 'MARKER', label: 'Marker' },
  { id: 'BRUSH', label: 'Brush' },
  { id: 'CALLIGRAPHY', label: 'Calligraphy' },
];

const HL_MODES: Array<{ id: HighlighterMode; label: string }> = [
  { id: 'FREEHAND', label: 'Free' },
  { id: 'STRAIGHT', label: 'Line' },
  { id: 'TEXT_HIGHLIGHT', label: 'Text' },
  { id: 'UNDERLINE', label: 'U-Line' },
  { id: 'STRIKEOUT', label: 'Strike' },
  { id: 'SQUIGGLY', label: 'Squiggle' },
  { id: 'WAVE_UNDERLINE', label: 'Wave' },
];

function DockSlider({
  label, value, min, max, step, format, onChange,
}: {
  label: string; value: number; min: number; max: number; step: number;
  format: (v: number) => string; onChange: (v: number) => void;
}) {
  const { resolvedTheme } = useApp();
  return (
    <div className="flex items-center gap-2">
      <span className="text-[11px] font-semibold w-20 shrink-0" style={{ color: resolvedTheme.text }}>
        {label} {format(value)}
      </span>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="flex-1 accent-blue-600"
      />
    </div>
  );
}

/** Tool options popup (Android SharedToolOptionsPopup): pen / highlighter /
 *  eraser / laser settings, all live-bound to AppSettings. */
export function SharedToolOptionsPopup({
  tool,
  onClose,
  onOpenColorBoard,
}: {
  tool: EditorTool;
  onClose: () => void;
  onOpenColorBoard?: (target: 'PEN' | 'HIGHLIGHTER' | 'LASER') => void;
}) {
  const { resolvedTheme, settings, updateSettings } = useApp();
  const bn = settings.language === 'BANGLA';
  const title =
    tool === 'PEN' ? 'Pen Options'
    : tool === 'HIGHLIGHTER' ? 'Highlighter Options'
    : tool === 'LASER_POINTER' ? 'Laser Options'
    : 'Eraser Options';
  const chip = (active: boolean) => ({
    background: active ? resolvedTheme.dockActiveBg : resolvedTheme.surface2,
    color: active ? resolvedTheme.accent : resolvedTheme.text,
    borderColor: active ? resolvedTheme.accent : 'transparent',
  });
  const colorRow = (argb: number, target: 'PEN' | 'HIGHLIGHTER' | 'LASER', apply: (c: number) => void) => (
    <div className="flex items-center gap-2">
      <span className="text-[11px] font-semibold w-20">{bn ? 'রঙ' : 'Colour'}</span>
      <button
        type="button"
        className="w-7 h-7 rounded-full border-2"
        style={{ background: argbToCss(argb), borderColor: resolvedTheme.border }}
        onClick={() => onOpenColorBoard?.(target)}
        aria-label="Open colour board"
      />
      <input
        type="color"
        value={argbToCss(argb).startsWith('#') ? argbToCss(argb) : '#2563eb'}
        onChange={(e) => apply(hexToArgb(e.target.value))}
        className="w-9 h-7 rounded cursor-pointer bg-transparent"
        aria-label="Pick colour"
      />
    </div>
  );

  return (
    <div
      className="absolute z-40 w-72 max-w-[92vw] rounded-2xl border shadow-2xl p-3 space-y-2.5 backdrop-blur-xl"
      style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold">{title}</span>
        <button type="button" onClick={onClose} className="p-1 rounded-lg hover:opacity-75"><X size={14} /></button>
      </div>

      {tool === 'PEN' && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {PEN_STYLES.map((st) => (
              <button key={st.id} type="button"
                onClick={() => updateSettings({ defaultPenStyle: st.id })}
                className="px-2 py-1.5 rounded-lg text-[11px] font-semibold border"
                style={chip(settings.defaultPenStyle === st.id)}>
                {st.label}
              </button>
            ))}
          </div>
          {colorRow(settings.defaultPenColor, 'PEN', (c) => updateSettings({ defaultPenColor: c }))}
          <DockSlider label={bn ? 'আকার' : 'Size'} value={settings.defaultPenWidth} min={1} max={40} step={0.5}
            format={(v) => `${v.toFixed(1)}px`} onChange={(v) => updateSettings({ defaultPenWidth: v })} />
          <DockSlider label={bn ? 'অস্বচ্ছতা' : 'Opacity'} value={settings.defaultPenOpacity} min={0.1} max={1} step={0.05}
            format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateSettings({ defaultPenOpacity: v })} />
          <label className="flex items-center gap-2 text-[11px] font-semibold">
            <input type="checkbox" checked={settings.handwritingSmoothing}
              onChange={(e) => updateSettings({ handwritingSmoothing: e.target.checked })} />
            {bn ? 'মসৃণ হাতের লেখা' : 'Handwriting smoothing'}
          </label>
          <label className="flex items-center gap-2 text-[11px] font-semibold">
            <input type="checkbox" checked={settings.shapeRecognition}
              onChange={(e) => updateSettings({ shapeRecognition: e.target.checked })} />
            {bn ? 'আকৃতি চেনা' : 'Shape recognition'}
          </label>
          <label className="flex items-center gap-2 text-[11px] font-semibold">
            <input type="checkbox" checked={settings.scribbleToErase}
              onChange={(e) => updateSettings({ scribbleToErase: e.target.checked })} />
            {bn ? 'আঁকিবুঁকি করে মোছা' : 'Scribble to erase'}
          </label>
        </>
      )}

      {tool === 'HIGHLIGHTER' && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {HL_MODES.map((m) => (
              <button key={m.id} type="button"
                onClick={() => updateSettings({ hlMode: m.id })}
                className="px-2 py-1.5 rounded-lg text-[11px] font-semibold border"
                style={chip(settings.hlMode === m.id)}>
                {m.label}
              </button>
            ))}
          </div>
          {(settings.hlMode === 'SQUIGGLY' || settings.hlMode === 'WAVE_UNDERLINE') && (
            <DockSlider label={bn ? 'ঢেউয়ের উচ্চতা' : 'Wave'} value={settings.hlWaveAmplitude} min={0.4} max={2.5} step={0.1}
              format={(v) => `${v.toFixed(1)}x`} onChange={(v) => updateSettings({ hlWaveAmplitude: v })} />
          )}
          {colorRow(settings.hlColorArgb, 'HIGHLIGHTER', (c) => updateSettings({ hlColorArgb: c }))}
          <DockSlider label={bn ? 'প্রস্থ' : 'Width'} value={settings.hlWidth} min={4} max={60} step={1}
            format={(v) => `${Math.round(v)}px`} onChange={(v) => updateSettings({ hlWidth: v })} />
          <DockSlider label={bn ? 'অস্বচ্ছতা' : 'Opacity'} value={settings.hlOpacity} min={0.1} max={1} step={0.05}
            format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => updateSettings({ hlOpacity: v })} />
        </>
      )}

      {(tool === 'ERASER' || tool === 'ERASER_STROKE' || tool === 'ERASER_PIXEL') && (
        <>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => updateSettings({ eraserIsPixel: false })}
              className="flex-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(!settings.eraserIsPixel)}>
              {bn ? 'স্ট্রোক মোছা' : 'Stroke eraser'}
            </button>
            <button type="button" onClick={() => updateSettings({ eraserIsPixel: true })}
              className="flex-1 px-2 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(settings.eraserIsPixel)}>
              {bn ? 'পিক্সেল মোছা' : 'Pixel eraser'}
            </button>
          </div>
          <DockSlider label={bn ? 'আকার' : 'Size'} value={settings.eraserSize} min={6} max={80} step={1}
            format={(v) => `${Math.round(v)}px`} onChange={(v) => updateSettings({ eraserSize: v })} />
          <div className="text-[11px] font-semibold">{bn ? 'যা মুছবে' : 'Erase'}</div>
          <div className="grid grid-cols-2 gap-1">
            {(
              [
                ['erasePen', 'Pen'], ['eraseHighlighter', 'Highlighter'], ['eraseShape', 'Shape'],
                ['eraseText', 'Text'], ['eraseImage', 'Image'], ['eraseSticker', 'Sticker'],
                ['eraseStickyNote', 'Sticky'], ['eraseLink', 'Link'], ['eraseStamp', 'Stamp'],
                ['eraseSignature', 'Signature'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-1.5 text-[11px] font-medium">
                <input type="checkbox" checked={settings[key]}
                  onChange={(e) => updateSettings({ [key]: e.target.checked })} />
                {label}
              </label>
            ))}
          </div>
        </>
      )}

      {tool === 'LASER_POINTER' && (
        <>
          {colorRow(settings.laserColorArgb, 'LASER', (c) => updateSettings({ laserColorArgb: c }))}
          <DockSlider label={bn ? 'আকার' : 'Size'} value={settings.laserWidth} min={2} max={20} step={0.5}
            format={(v) => `${v.toFixed(1)}px`} onChange={(v) => updateSettings({ laserWidth: v })} />
          <DockSlider label={bn ? 'মিলিয়ে যাওয়া' : 'Fade'} value={settings.laserFadeSec} min={0.4} max={5} step={0.1}
            format={(v) => `${v.toFixed(1)}s`} onChange={(v) => updateSettings({ laserFadeSec: v })} />
          <label className="flex items-center gap-2 text-[11px] font-semibold">
            <input type="checkbox" checked={settings.laserPointOnly}
              onChange={(e) => updateSettings({ laserPointOnly: e.target.checked })} />
            {bn ? 'শুধু বিন্দু' : 'Point only'}
          </label>
          <label className="flex items-center gap-2 text-[11px] font-semibold">
            <input type="checkbox" checked={settings.laserBlink}
              onChange={(e) => updateSettings({ laserBlink: e.target.checked })} />
            {bn ? 'ঝলকানি' : 'Blink'}
          </label>
        </>
      )}
    </div>
  );
}

/**
 * Draggable floating dock (Android SharedFloatingToolDock): snaps to the
 * nearest screen edge, orientation toggle, pen/highlighter/eraser/laser with
 * colour dots, undo/redo/clear, page arrows, editing ON/OFF, close. Tapping
 * the active tool again opens its options popup. Edge/offset/orientation
 * persist in localStorage (Android SharedDockPrefs).
 */
export function SharedFloatingToolDock({
  activeTool,
  onSelectTool,
  editingEnabled,
  onToggleEditing,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onClear,
  showPageArrows = false,
  currentPageIndex = 0,
  pageCount = 1,
  onPrevPage,
  onNextPage,
  onClose,
  onOpenColorBoard,
}: {
  activeTool: EditorTool;
  onSelectTool: (tool: EditorTool) => void;
  editingEnabled: boolean;
  onToggleEditing: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  showPageArrows?: boolean;
  currentPageIndex?: number;
  pageCount?: number;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  onClose: () => void;
  onOpenColorBoard?: (target: 'PEN' | 'HIGHLIGHTER' | 'LASER') => void;
}) {
  const { resolvedTheme, settings } = useApp();
  const [edge, setEdge] = useState<DockEdge>(() => {
    try { return (localStorage.getItem('slateDockEdge') as DockEdge) || 'RIGHT'; } catch { return 'RIGHT'; }
  });
  const [offsetFrac, setOffsetFrac] = useState(() => {
    try { return Math.min(1, Math.max(0, Number(localStorage.getItem('slateDockOffset') ?? 0.45))); } catch { return 0.45; }
  });
  const [isHorizontal, setIsHorizontal] = useState(() => {
    try {
      const v = localStorage.getItem('slateDockHorizontal');
      return v != null ? v === '1' : edge === 'TOP' || edge === 'BOTTOM';
    } catch { return false; }
  });
  const [expandedTool, setExpandedTool] = useState<EditorTool | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const dockRef = useRef<HTMLDivElement | null>(null);

  const persist = (e: DockEdge, frac: number, horiz: boolean) => {
    try {
      localStorage.setItem('slateDockEdge', e);
      localStorage.setItem('slateDockOffset', String(frac));
      localStorage.setItem('slateDockHorizontal', horiz ? '1' : '0');
    } catch { /* private mode */ }
  };

  const selectOrToggle = (tool: EditorTool) => {
    const sameFamily =
      activeTool === tool ||
      (['ERASER', 'ERASER_STROKE', 'ERASER_PIXEL'].includes(activeTool) &&
        ['ERASER', 'ERASER_STROKE', 'ERASER_PIXEL'].includes(tool));
    if (sameFamily && editingEnabled) {
      setExpandedTool((prev) => (prev === tool ? null : tool));
    } else {
      setExpandedTool(null);
      onSelectTool(tool);
    }
  };

  const toolBtn = (
    tool: EditorTool,
    Icon: typeof Pencil,
    label: string,
    dotArgb?: number,
    activeOverride?: boolean,
  ) => {
    const active = editingEnabled && (activeOverride ?? activeTool === tool);
    return (
      <button
        key={tool}
        type="button"
        title={label}
        aria-label={label}
        onClick={() => selectOrToggle(tool)}
        className="relative w-9 h-9 rounded-[10px] flex items-center justify-center transition active:scale-95"
        style={{
          background: active ? resolvedTheme.dockActiveBg : 'transparent',
          color: resolvedTheme.text,
          border: active ? `1.8px solid ${resolvedTheme.accent}` : '1.8px solid transparent',
        }}
      >
        <Icon size={19} />
        {dotArgb != null && (
          <span
            className="absolute bottom-0.5 right-0.5 w-2.5 h-2.5 rounded-full border"
            style={{ background: argbToCss(dotArgb), borderColor: resolvedTheme.solidDockBg }}
          />
        )}
      </button>
    );
  };

  const iconBtn = (label: string, Icon: typeof Pencil, onClick: () => void, disabled = false, danger = false) => (
    <button
      key={label}
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="w-9 h-9 rounded-[10px] flex items-center justify-center transition active:scale-95 disabled:opacity-40"
      style={{ color: danger ? '#dc2626' : resolvedTheme.text }}
    >
      <Icon size={17} />
    </button>
  );

  const positionStyle: React.CSSProperties = dragPos
    ? { left: dragPos.x, top: dragPos.y }
    : edge === 'LEFT'
      ? { left: 8, top: `${offsetFrac * 100}%`, transform: 'translateY(-50%)' }
      : edge === 'RIGHT'
        ? { right: 8, top: `${offsetFrac * 100}%`, transform: 'translateY(-50%)' }
        : edge === 'TOP'
          ? { top: 8, left: `${offsetFrac * 100}%`, transform: 'translateX(-50%)' }
          : { bottom: 8, left: `${offsetFrac * 100}%`, transform: 'translateX(-50%)' };

  return (
    <div ref={dockRef} className="fixed z-40" style={positionStyle}>
      {expandedTool && (
        <div
          className="absolute"
          style={
            edge === 'RIGHT' ? { right: 'calc(100% + 10px)', top: 0 }
            : edge === 'LEFT' ? { left: 'calc(100% + 10px)', top: 0 }
            : edge === 'TOP' ? { top: 'calc(100% + 10px)', left: 0 }
            : { bottom: 'calc(100% + 10px)', left: 0 }
          }
        >
          <SharedToolOptionsPopup tool={expandedTool} onClose={() => setExpandedTool(null)} onOpenColorBoard={onOpenColorBoard} />
        </div>
      )}
      <div
        className={`flex ${isHorizontal ? 'flex-row' : 'flex-col'} items-center gap-[3px] p-1.5 rounded-2xl border shadow-2xl backdrop-blur-xl`}
        style={{ background: resolvedTheme.dockBg, borderColor: resolvedTheme.dockBorder }}
      >
        <div
          className="p-1 cursor-grab touch-none"
          style={{ color: resolvedTheme.muted, transform: isHorizontal ? undefined : 'rotate(90deg)' }}
          title="Drag toolbar"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const rect = dockRef.current!.getBoundingClientRect();
            const startX = e.clientX;
            const startY = e.clientY;
            const origX = rect.left;
            const origY = rect.top;
            const move = (ev: PointerEvent) => {
              setDragPos({ x: origX + (ev.clientX - startX), y: origY + (ev.clientY - startY) });
            };
            const up = (ev: PointerEvent) => {
              window.removeEventListener('pointermove', move);
              window.removeEventListener('pointerup', up);
              const cx = origX + (ev.clientX - startX) + rect.width / 2;
              const cy = origY + (ev.clientY - startY) + rect.height / 2;
              const dists: Array<[DockEdge, number]> = [
                ['LEFT', cx], ['RIGHT', window.innerWidth - cx],
                ['TOP', cy], ['BOTTOM', window.innerHeight - cy],
              ];
              const nextEdge = dists.sort((a, b) => a[1] - b[1])[0][0];
              const frac = nextEdge === 'LEFT' || nextEdge === 'RIGHT'
                ? Math.min(0.92, Math.max(0.08, cy / window.innerHeight))
                : Math.min(0.92, Math.max(0.08, cx / window.innerWidth));
              const horiz = nextEdge === 'TOP' || nextEdge === 'BOTTOM';
              setEdge(nextEdge);
              setOffsetFrac(frac);
              setIsHorizontal(horiz);
              setDragPos(null);
              persist(nextEdge, frac, horiz);
            };
            window.addEventListener('pointermove', move);
            window.addEventListener('pointerup', up);
          }}
        >
          <GripVertical size={16} />
        </div>
        <button
          type="button"
          title="Toggle orientation"
          aria-label="Toggle orientation"
          className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[10px] font-bold"
          style={{ color: resolvedTheme.text }}
          onClick={() => {
            const next = !isHorizontal;
            setIsHorizontal(next);
            persist(edge, offsetFrac, next);
          }}
        >
          {isHorizontal ? '⇅' : '⇄'}
        </button>
        {toolBtn('PEN', Pencil, 'Pen', settings.defaultPenColor)}
        {toolBtn('HIGHLIGHTER', Highlighter, 'Highlighter', settings.hlColorArgb)}
        {toolBtn(settings.eraserIsPixel ? 'ERASER_PIXEL' : 'ERASER_STROKE', Eraser, 'Eraser', undefined, ['ERASER', 'ERASER_STROKE', 'ERASER_PIXEL'].includes(activeTool))}
        {toolBtn('LASER_POINTER', LaserIcon, 'Laser pointer', settings.laserColorArgb)}
        <div
          style={
            isHorizontal
              ? { width: 1, height: 20, background: resolvedTheme.dockBorder }
              : { height: 1, width: 22, background: resolvedTheme.dockBorder }
          }
        />
        {iconBtn('Undo', Undo2, onUndo, !canUndo)}
        {iconBtn('Redo', Redo2, onRedo, !canRedo)}
        {iconBtn('Clear page', Trash2, onClear, false, true)}
        {showPageArrows && (
          <>
            {iconBtn('Previous page', ChevronLeft, () => onPrevPage?.(), currentPageIndex <= 0)}
            <span className="text-[10px] font-bold tabular-nums" style={{ color: resolvedTheme.muted }}>
              {currentPageIndex + 1}/{pageCount}
            </span>
            {iconBtn('Next page', ChevronRight, () => onNextPage?.(), currentPageIndex >= pageCount - 1)}
          </>
        )}
        <button
          type="button"
          onClick={onToggleEditing}
          className="px-2 py-1 rounded-lg text-[10px] font-extrabold border"
          style={
            editingEnabled
              ? { background: resolvedTheme.accent, color: resolvedTheme.accentFg, borderColor: resolvedTheme.accent }
              : { background: resolvedTheme.surface2, color: resolvedTheme.text, borderColor: resolvedTheme.border }
          }
        >
          {editingEnabled ? 'ON' : 'OFF'}
        </button>
        {iconBtn('Close', X, onClose, false, true)}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Fullscreen object edit modal (Android FullscreenObjectEditModal.kt) */
/* ------------------------------------------------------------------ */

const SHAPE_KINDS: ShapeKind[] = [
  'LINE', 'ARROW', 'DOUBLE_ARROW', 'RECTANGLE', 'ROUNDED_RECT', 'SQUARE', 'ROUNDED_SQUARE',
  'CIRCLE', 'OVAL', 'TRIANGLE', 'RIGHT_TRIANGLE', 'PENTAGON', 'HEXAGON', 'OCTAGON',
  'STAR', 'HEART', 'DIAMOND', 'RHOMBUS', 'TRAPEZOID', 'PARALLELOGRAM', 'CALLOUT',
  'CURVED_LINE', 'BRACKET', 'CHECKMARK', 'CROSS',
];

export function FullscreenObjectEditModal({
  selectedAnnotations,
  onApply,
  onDismiss,
  onDelete,
  totalPages = 1,
}: {
  selectedAnnotations: PageAnnotation[];
  onApply: (updated: PageAnnotation[]) => void;
  onDismiss: () => void;
  onDelete?: () => void;
  totalPages?: number;
}) {
  const { resolvedTheme, settings } = useApp();
  const bn = settings.language === 'BANGLA';
  const first = selectedAnnotations[0];
  const [draft, setDraft] = useState<PageAnnotation | null>(first ? { ...first } : null);
  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  useEffect(() => {
    setDraft(first ? { ...first } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first?.id]);

  const previewItems = useMemo(() => {
    if (!draft) return [];
    return selectedAnnotations.map((a) => ({ ...a, ...draft, id: a.id, points: a.points, mediaDataUrl: a.mediaDataUrl, resourceId: a.resourceId }));
  }, [draft, selectedAnnotations]);

  useEffect(() => {
    const canvas = previewRef.current;
    if (!canvas || previewItems.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = resolvedTheme.isDark ? '#0f172a' : '#ffffff';
    ctx.fillRect(0, 0, W, H);
    // Normalize preview items into the card (Android normalizePreviewAnnotations)
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    for (const a of previewItems) {
      const pts = a.points.length > 0 && a.type !== 'SIGNATURE'
        ? a.points
        : [{ x: a.left, y: a.top }, { x: a.right, y: a.bottom }];
      for (const p of pts) {
        l = Math.min(l, p.x); t = Math.min(t, p.y);
        r = Math.max(r, p.x); b = Math.max(b, p.y);
      }
    }
    const cx = (l + r) / 2;
    const cy = (t + b) / 2;
    const span = Math.max(0.05, r - l, b - t);
    const scale = 0.84 / span;
    const mapX = (x: number) => Math.min(0.96, Math.max(0.04, 0.5 + (x - cx) * scale));
    const mapY = (y: number) => Math.min(0.96, Math.max(0.04, 0.5 + (y - cy) * scale));
    for (const a of previewItems) {
      if (a.mediaDataUrl && !imageCacheRef.current.has(a.mediaDataUrl)) {
        const img = new Image();
        img.onload = () => setDraft((d) => (d ? { ...d } : d));
        img.src = a.mediaDataUrl;
        imageCacheRef.current.set(a.mediaDataUrl, img);
      }
      drawSingleAnnotationOnCanvas(
        ctx,
        {
          ...a,
          left: mapX(Math.min(a.left, a.right)), right: mapX(Math.max(a.left, a.right)),
          top: mapY(Math.min(a.top, a.bottom)), bottom: mapY(Math.max(a.top, a.bottom)),
          points: a.type === 'SIGNATURE' ? a.points : a.points.map((p) => ({ ...p, x: mapX(p.x), y: mapY(p.y) })),
        },
        W, H, imageCacheRef.current, { nightMode: resolvedTheme.isDark },
      );
    }
  }, [previewItems, resolvedTheme.isDark]);

  if (!first || !draft) return null;
  const set = (patch: Partial<PageAnnotation>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const typeLabel: Record<string, string> = {
    INK_STROKE: 'Edit Pen Stroke', HIGHLIGHTER: 'Edit Highlighter', SHAPE: 'Edit Shape',
    TEXT_BOX: 'Edit Text Box', SIGNATURE: 'Edit Signature', STAMP: 'Edit Stamp',
    STICKER: 'Edit Sticker', RESOURCE_OBJECT: 'Edit Graphic', STICKY_NOTE: 'Edit Sticky Note',
    INTERNAL_LINK: 'Edit Link', VOICE_NOTE: 'Edit Voice Note', IMAGE: 'Edit Image',
  };
  const chip = (active: boolean) => ({
    background: active ? resolvedTheme.dockActiveBg : resolvedTheme.surface2,
    color: active ? resolvedTheme.accent : resolvedTheme.text,
    borderColor: active ? resolvedTheme.accent : 'transparent',
  });
  const commit = () => {
    const rotDelta = (draft.rotationDeg ?? 0) - (first.rotationDeg ?? 0);
    const updated = selectedAnnotations.map((a) => {
      const base: PageAnnotation = {
        ...a,
        colorArgb: draft.colorArgb,
        opacity: draft.opacity,
        rotationDeg: ((a.rotationDeg ?? 0) + rotDelta + 360) % 360,
        flipX: draft.flipX !== first.flipX ? !a.flipX : a.flipX,
        flipY: draft.flipY !== first.flipY ? !a.flipY : a.flipY,
      };
      switch (a.type) {
        case 'INK_STROKE':
          return { ...base, penStyle: draft.penStyle, strokeWidth: draft.strokeWidth, isSmooth: draft.isSmooth };
        case 'HIGHLIGHTER':
          return { ...base, highlighterMode: draft.highlighterMode, strokeWidth: draft.strokeWidth, highlighterWaveAmplitude: draft.highlighterWaveAmplitude };
        case 'SHAPE':
          return {
            ...base, shapeKind: draft.shapeKind, dashStyle: draft.dashStyle,
            fillColorArgb: draft.fillColorArgb, fillOpacity: draft.fillOpacity,
            strokeWidth: draft.strokeWidth,
            showCenterPoint: draft.showCenterPoint, showIncircle: draft.showIncircle,
            showCircumcircle: draft.showCircumcircle,
          };
        case 'TEXT_BOX':
        case 'STICKY_NOTE':
          return {
            ...base, text: draft.text, fontChoice: draft.fontChoice, fontSizeSp: draft.fontSizeSp,
            isBold: draft.isBold, isItalic: draft.isItalic, isUnderline: draft.isUnderline,
            textAlign: draft.textAlign, textVerticalAlign: draft.textVerticalAlign,
            boxBgColorArgb: draft.boxBgColorArgb, boxBgOpacity: draft.boxBgOpacity,
            boxBorderColorArgb: draft.boxBorderColorArgb, boxBorderWidth: draft.boxBorderWidth,
          };
        case 'STAMP':
          return { ...base, stampKind: draft.stampKind, text: draft.stampKind ?? draft.text, strokeWidth: draft.strokeWidth };
        case 'INTERNAL_LINK':
          return { ...base, text: draft.text, targetPageIndex: draft.targetPageIndex, targetUrl: draft.targetUrl };
        case 'VOICE_NOTE':
          return { ...base, text: draft.text };
        default:
          return { ...base, text: draft.text, strokeWidth: draft.strokeWidth };
      }
    });
    onApply(updated);
    onDismiss();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3" onClick={onDismiss}>
      <div
        className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-3xl border shadow-2xl"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: resolvedTheme.border }}>
          <span className="font-bold text-sm flex-1">
            {typeLabel[first.type] ?? 'Edit Object'}
            {selectedAnnotations.length > 1 ? ` (${selectedAnnotations.length})` : ''}
          </span>
          {onDelete && (
            <button type="button" onClick={onDelete} className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-500">
              {bn ? 'মুছুন' : 'Delete'}
            </button>
          )}
          <button type="button" onClick={onDismiss} className="px-3 py-1.5 rounded-lg text-xs font-semibold">
            {bn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="button" onClick={commit}
            className="px-4 py-1.5 rounded-lg text-xs font-bold"
            style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
          >
            {bn ? 'নিশ্চিত' : 'Confirm'}
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4 p-4">
          <canvas
            ref={previewRef} width={560} height={420}
            className="w-full h-64 md:h-full rounded-2xl border"
            style={{ borderColor: resolvedTheme.border }}
          />
          <div className="space-y-3">
            {/* Colour palette strip */}
            <div>
              <div className="text-[11px] font-semibold mb-1.5" style={{ color: resolvedTheme.muted }}>
                {bn ? 'রঙ' : 'Colour'}
              </div>
              <div className="flex flex-wrap gap-1.5 items-center">
                {MozaBoardSwatches.slice(0, 14).map((c) => (
                  <button key={c} type="button" onClick={() => set({ colorArgb: c })}
                    className="w-7 h-7 rounded-full border-2"
                    style={{ background: argbToCss(c), borderColor: draft.colorArgb === c ? resolvedTheme.accent : resolvedTheme.border }} />
                ))}
                <input type="color"
                  value={argbToCss(draft.colorArgb).startsWith('#') ? argbToCss(draft.colorArgb) : '#2563eb'}
                  onChange={(e) => set({ colorArgb: hexToArgb(e.target.value) })}
                  className="w-9 h-7 rounded cursor-pointer bg-transparent" aria-label="Custom colour" />
              </div>
            </div>

            <DockSlider label={bn ? 'অস্বচ্ছতা' : 'Opacity'} value={draft.opacity} min={0.05} max={1} step={0.05}
              format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set({ opacity: v })} />
            <DockSlider label={bn ? 'ঘূর্ণন' : 'Rotation'} value={draft.rotationDeg ?? 0} min={0} max={360} step={1}
              format={(v) => `${Math.round(v)}°`} onChange={(v) => set({ rotationDeg: v })} />
            <div className="flex gap-1.5">
              <button type="button" onClick={() => set({ flipX: !draft.flipX })}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(!!draft.flipX)}>
                Flip H
              </button>
              <button type="button" onClick={() => set({ flipY: !draft.flipY })}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(!!draft.flipY)}>
                Flip V
              </button>
            </div>

            {first.type === 'INK_STROKE' && (
              <>
                <div className="text-[11px] font-semibold" style={{ color: resolvedTheme.muted }}>Pen Style</div>
                <div className="flex flex-wrap gap-1.5">
                  {PEN_STYLES.map((st) => (
                    <button key={st.id} type="button" onClick={() => set({ penStyle: st.id })}
                      className="px-2 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(draft.penStyle === st.id)}>
                      {st.label}
                    </button>
                  ))}
                </div>
                <DockSlider label="Size" value={draft.strokeWidth} min={1} max={40} step={0.5}
                  format={(v) => `${v.toFixed(1)}px`} onChange={(v) => set({ strokeWidth: v })} />
                <label className="flex items-center gap-2 text-[11px] font-semibold">
                  <input type="checkbox" checked={draft.isSmooth ?? true}
                    onChange={(e) => set({ isSmooth: e.target.checked })} />
                  {bn ? 'মসৃণ' : 'Smooth stroke'}
                </label>
              </>
            )}

            {first.type === 'HIGHLIGHTER' && (
              <>
                <div className="text-[11px] font-semibold" style={{ color: resolvedTheme.muted }}>Mode</div>
                <div className="flex flex-wrap gap-1.5">
                  {HL_MODES.map((m) => (
                    <button key={m.id} type="button" onClick={() => set({ highlighterMode: m.id })}
                      className="px-2 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(draft.highlighterMode === m.id)}>
                      {m.label}
                    </button>
                  ))}
                </div>
                <DockSlider label="Width" value={draft.strokeWidth} min={4} max={60} step={1}
                  format={(v) => `${Math.round(v)}px`} onChange={(v) => set({ strokeWidth: v })} />
                <DockSlider label="Wave" value={draft.highlighterWaveAmplitude ?? 1} min={0.4} max={2.5} step={0.1}
                  format={(v) => `${v.toFixed(1)}x`} onChange={(v) => set({ highlighterWaveAmplitude: v })} />
              </>
            )}

            {first.type === 'SHAPE' && (
              <>
                <div className="text-[11px] font-semibold" style={{ color: resolvedTheme.muted }}>Shape Type</div>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {SHAPE_KINDS.map((k) => (
                    <button key={k} type="button" onClick={() => set({ shapeKind: k })}
                      className="px-2 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(draft.shapeKind === k)}>
                      {k.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  {(['SOLID', 'DASHED', 'DOTTED'] as StrokeDashStyle[]).map((ds) => (
                    <button key={ds} type="button" onClick={() => set({ dashStyle: ds })}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(draft.dashStyle === ds)}>
                      {ds === 'SOLID' ? 'Solid' : ds === 'DASHED' ? 'Dashed' : 'Dotted'}
                    </button>
                  ))}
                </div>
                <DockSlider label="Thickness" value={draft.strokeWidth} min={1} max={30} step={0.5}
                  format={(v) => `${v.toFixed(1)}px`} onChange={(v) => set({ strokeWidth: v })} />
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold w-20">Fill</span>
                  <input type="color"
                    value={draft.fillColorArgb != null && argbToCss(draft.fillColorArgb).startsWith('#') ? argbToCss(draft.fillColorArgb) : '#93c5fd'}
                    onChange={(e) => set({ fillColorArgb: hexToArgb(e.target.value) })}
                    className="w-9 h-7 rounded cursor-pointer bg-transparent" aria-label="Fill colour" />
                  <button type="button" onClick={() => set({ fillColorArgb: null })}
                    className="px-2 py-1 rounded-lg text-[11px] font-semibold border" style={chip(draft.fillColorArgb == null)}>
                    None
                  </button>
                </div>
                <DockSlider label="Fill Opacity" value={draft.fillOpacity ?? 0.55} min={0.05} max={1} step={0.05}
                  format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set({ fillOpacity: v })} />
                {draft.shapeKind && (
                  <div className="flex flex-wrap gap-1.5">
                    {ShapeGeometryRules.supportsCenterPoint(draft.shapeKind) && (
                      <button type="button" onClick={() => set({ showCenterPoint: !draft.showCenterPoint })}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(!!draft.showCenterPoint)}>
                        Centre point
                      </button>
                    )}
                    {ShapeGeometryRules.supportsIncircle(draft.shapeKind) && (
                      <button type="button" onClick={() => set({ showIncircle: !draft.showIncircle })}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(!!draft.showIncircle)}>
                        Incircle
                      </button>
                    )}
                    {ShapeGeometryRules.supportsCircumcircle(draft.shapeKind) && (
                      <button type="button" onClick={() => set({ showCircumcircle: !draft.showCircumcircle })}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(!!draft.showCircumcircle)}>
                        Circumcircle
                      </button>
                    )}
                  </div>
                )}
              </>
            )}

            {(first.type === 'TEXT_BOX' || first.type === 'STICKY_NOTE') && (
              <>
                <textarea
                  value={draft.text}
                  onChange={(e) => set({ text: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl border text-sm bg-transparent"
                  style={{ borderColor: resolvedTheme.border }}
                  placeholder={bn ? 'লেখা' : 'Text'}
                />
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['ARIAL_SANS', 'Sans'], ['NOTO_SANS_BENGALI', 'Noto BN'], ['HIND_SILIGURI', 'Hind'],
                      ['SOLAIMAN_STYLE', 'Serif BN'], ['PLUS_JAKARTA_SANS', 'Jakarta'], ['JETBRAINS_MONO', 'Mono'],
                    ] as Array<[TextFontChoice, string]>
                  ).map(([f, label]) => (
                    <button key={f} type="button" onClick={() => set({ fontChoice: f })}
                      className="px-2 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(draft.fontChoice === f)}>
                      {label}
                    </button>
                  ))}
                </div>
                <DockSlider label="Font Size" value={draft.fontSizeSp ?? 16} min={8} max={72} step={1}
                  format={(v) => `${Math.round(v)}sp`} onChange={(v) => set({ fontSizeSp: v })} />
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" onClick={() => set({ isBold: !draft.isBold })}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold border" style={chip(!!draft.isBold)}>B</button>
                  <button type="button" onClick={() => set({ isItalic: !draft.isItalic })}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold italic border" style={chip(!!draft.isItalic)}>I</button>
                  <button type="button" onClick={() => set({ isUnderline: !draft.isUnderline })}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold underline border" style={chip(!!draft.isUnderline)}>U</button>
                  {(['LEFT', 'CENTER', 'RIGHT'] as TextAlignChoice[]).map((a) => (
                    <button key={a} type="button" onClick={() => set({ textAlign: a })}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(draft.textAlign === a)}>
                      {a === 'LEFT' ? 'Left' : a === 'CENTER' ? 'Center' : 'Right'}
                    </button>
                  ))}
                  {(['TOP', 'MIDDLE', 'BOTTOM'] as TextVerticalAlign[]).map((a) => (
                    <button key={a} type="button" onClick={() => set({ textVerticalAlign: a })}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border" style={chip(draft.textVerticalAlign === a)}>
                      {a === 'TOP' ? 'Top' : a === 'MIDDLE' ? 'Middle' : 'Bottom'}
                    </button>
                  ))}
                </div>
                <DockSlider label="Bg Opacity" value={draft.boxBgOpacity ?? 1} min={0} max={1} step={0.05}
                  format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set({ boxBgOpacity: v })} />
                <DockSlider label="Border W" value={draft.boxBorderWidth ?? 1.5} min={0} max={8} step={0.5}
                  format={(v) => `${v.toFixed(1)}dp`} onChange={(v) => set({ boxBorderWidth: v })} />
              </>
            )}

            {first.type === 'STAMP' && (
              <div className="flex flex-wrap gap-1.5">
                {(['APPROVED', 'DRAFT', 'CONFIDENTIAL', 'IMPORTANT', 'DATE'] as StampKind[]).map((k) => (
                  <button key={k} type="button" onClick={() => set({ stampKind: k, text: k })}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border" style={chip(draft.stampKind === k)}>
                    {k}
                  </button>
                ))}
              </div>
            )}

            {(first.type === 'STICKER' || first.type === 'VOICE_NOTE') && (
              <input
                value={draft.text}
                onChange={(e) => set({ text: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border text-sm bg-transparent"
                style={{ borderColor: resolvedTheme.border }}
                placeholder={first.type === 'STICKER' ? 'Sticker text / symbol' : 'Label'}
              />
            )}

            {first.type === 'INTERNAL_LINK' && (
              <>
                <input
                  value={draft.text}
                  onChange={(e) => set({ text: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border text-sm bg-transparent"
                  style={{ borderColor: resolvedTheme.border }}
                  placeholder="Label"
                />
                <label className="block text-[11px] font-semibold">
                  Target page (1..{totalPages})
                  <input
                    type="number" min={1} max={totalPages}
                    value={(draft.targetPageIndex ?? 0) + 1}
                    onChange={(e) => set({ targetPageIndex: Math.max(0, Number(e.target.value) - 1), targetUrl: null })}
                    className="w-full mt-1 px-3 py-2 rounded-xl border text-sm bg-transparent"
                    style={{ borderColor: resolvedTheme.border }}
                  />
                </label>
                <label className="block text-[11px] font-semibold">
                  Website URL
                  <input
                    value={draft.targetUrl ?? ''}
                    onChange={(e) => set({ targetUrl: e.target.value || null })}
                    className="w-full mt-1 px-3 py-2 rounded-xl border text-sm bg-transparent"
                    style={{ borderColor: resolvedTheme.border }}
                    placeholder="https://…"
                  />
                </label>
              </>
            )}

            {(first.type === 'SIGNATURE' || first.type === 'IMAGE' || first.type === 'RESOURCE_OBJECT') && (
              <DockSlider label="Stroke" value={draft.strokeWidth} min={1} max={20} step={0.5}
                format={(v) => `${v.toFixed(1)}px`} onChange={(v) => set({ strokeWidth: v })} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
