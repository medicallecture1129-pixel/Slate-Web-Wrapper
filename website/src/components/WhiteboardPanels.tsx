import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  PageAnnotation,
  PageBackgroundKind,
  PageBackgroundSpec,
  ShapeGeometryRules,
} from '../types/models';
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

      <button type="button" onClick={onDelete} title={strings.delete} className="p-1.5 rounded-lg text-rose-500 hover:opacity-75">
        <Trash2 size={15} />
      </button>
    </div>
  );
}
