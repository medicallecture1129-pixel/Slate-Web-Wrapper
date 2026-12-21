import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark as BookmarkIcon,
  Check,
  Download,
  History,
  Mic,
  MicOff,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AudioNoteEntity,
  BookmarkEntity,
  DocumentEntity,
  EditorTool,
  HighlighterMode,
  NotebookCoverStyle,
  PageAnnotation,
  PageLayoutConfig,
  PageOrientation,
  PageSizeOption,
  PageTemplate,
  PdfTocEntry,
  PenStyle,
  ShapeGeometryRules,
  ShapeKind,
  StampKind,
  StrokeDashStyle,
  TextAlignChoice,
  TextFontChoice,
  TextVerticalAlign,
  VersionSnapshotEntity,
} from '../types/models';
import {
  PresetHighlighterPalette,
  PresetInkPalette,
  PresetShapeFillPalette,
  argbToCss,
} from '../theme/themes';
import { ShapeSvgPreview } from './SlateToolIcons';
import {
  McqItem,
  StudyAction,
  downloadBlob,
  isVoiceDictationSupported,
  runOfflineStudyAssistant,
  speakText,
  startVoiceDictation,
  stopSpeaking,
} from '../services/ocrAndStudy';
import { formatDurationMs, formatFileSize } from '../services/db';

const PAGE_SIZES: PageSizeOption[] = [
  'A4',
  'A5',
  'A3',
  'A2',
  'B5',
  'LETTER',
  'LEGAL',
  'TABLOID',
  'EXECUTIVE',
  'WIDESCREEN_16_9',
  'STANDARD_4_3',
];

const PAGE_TEMPLATES: PageTemplate[] = [
  'BLANK',
  'RULED',
  'FOUR_LINE',
  'GRID',
  'GRAPH_FINE',
  'DOTTED',
  'CORNELL',
  'MUSIC_STAFF',
  'ISOMETRIC',
  'PLANNER_WEEKLY',
];

const COVER_STYLES: NotebookCoverStyle[] = [
  'NONE',
  'CLASSIC_BLUE',
  'EMERALD_GRID',
  'AMBER_KRAFT',
  'MIDNIGHT_GOLD',
  'MINIMAL_IVORY',
];

export function CreateBlankPdfModal({
  open,
  defaultWhiteboard = false,
  onClose,
  onCreate,
}: {
  open: boolean;
  defaultWhiteboard?: boolean;
  onClose: () => void;
  onCreate: (opts: {
    title: string;
    pageCount: number;
    pageSize: PageSizeOption;
    orientation: PageOrientation;
    template: PageTemplate;
    coverStyle: NotebookCoverStyle;
    pageColorArgb: number;
  }) => void;
}) {
  const { resolvedTheme, strings, settings } = useApp();
  const [title, setTitle] = useState(defaultWhiteboard ? 'Whiteboard Session' : 'My Notebook');
  const [pageCount, setPageCount] = useState(defaultWhiteboard ? 1 : 4);
  const [pageSize, setPageSize] = useState<PageSizeOption>(defaultWhiteboard ? 'WIDESCREEN_16_9' : settings.defaultPageSize);
  const [orientation, setOrientation] = useState<PageOrientation>(defaultWhiteboard ? 'LANDSCAPE' : settings.defaultPageOrientation);
  const [template, setTemplate] = useState<PageTemplate>(defaultWhiteboard ? 'BLANK' : settings.defaultPagePattern);
  const [coverStyle, setCoverStyle] = useState<NotebookCoverStyle>(defaultWhiteboard ? 'NONE' : 'CLASSIC_BLUE');
  const [pageColorArgb, setPageColorArgb] = useState<number>(settings.pageBgColorArgb);

  useEffect(() => {
    if (open) {
      setTitle(defaultWhiteboard ? 'Whiteboard Session' : 'My Notebook');
      setPageCount(defaultWhiteboard ? 1 : 4);
      setPageSize(defaultWhiteboard ? 'WIDESCREEN_16_9' : settings.defaultPageSize);
      setOrientation(defaultWhiteboard ? 'LANDSCAPE' : settings.defaultPageOrientation);
      setTemplate(defaultWhiteboard ? 'BLANK' : settings.defaultPagePattern);
      setCoverStyle(defaultWhiteboard ? 'NONE' : 'CLASSIC_BLUE');
    }
  }, [open, defaultWhiteboard, settings]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl p-5 shadow-2xl border space-y-4 max-h-[90vh] overflow-y-auto"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base">
            {defaultWhiteboard ? strings.newWhiteboard : strings.newBlankPdf}
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg">
            <X size={16} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
              Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border outline-none text-sm"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
              {strings.pageSizeLabel}
            </label>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value as PageSizeOption)}
              className="w-full px-3 py-2 rounded-xl border outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
              {strings.pageOrientationLabel}
            </label>
            <div className="flex gap-1.5">
              {(['PORTRAIT', 'LANDSCAPE'] as const).map((o) => (
                <button
                  key={o}
                  type="button"
                  onClick={() => setOrientation(o)}
                  className="flex-1 py-2 rounded-xl font-semibold border"
                  style={{
                    background: orientation === o ? resolvedTheme.accent : resolvedTheme.surface2,
                    color: orientation === o ? resolvedTheme.accentFg : resolvedTheme.text,
                    borderColor: resolvedTheme.border,
                  }}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
              {strings.pageTemplateLabel}
            </label>
            <select
              value={template}
              onChange={(e) => setTemplate(e.target.value as PageTemplate)}
              className="w-full px-3 py-2 rounded-xl border outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            >
              {PAGE_TEMPLATES.map((t) => (
                <option key={t} value={t}>
                  {t.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
              Pages ({pageCount})
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={pageCount}
              onChange={(e) => setPageCount(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
              className="w-full px-3 py-2 rounded-xl border outline-none tabular-nums"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            />
          </div>

          <div>
            <label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
              Notebook Cover
            </label>
            <select
              value={coverStyle}
              onChange={(e) => setCoverStyle(e.target.value as NotebookCoverStyle)}
              className="w-full px-3 py-2 rounded-xl border outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            >
              {COVER_STYLES.map((c) => (
                <option key={c} value={c}>
                  {c.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
              {strings.pageColorLabel}
            </label>
            <div className="flex items-center gap-2 pt-1">
              {[0xffffffff | 0, 0xfffaf8f5 | 0, 0xfffef3c7 | 0, 0xffdbeafe | 0, 0xff1b4332 | 0, 0xff0f172a | 0].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setPageColorArgb(c)}
                  className="w-7 h-7 rounded-full border-2"
                  style={{
                    backgroundColor: argbToCss(c),
                    borderColor: pageColorArgb === c ? resolvedTheme.accent : resolvedTheme.border,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold"
            style={{ background: resolvedTheme.surface2 }}
          >
            {strings.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              onCreate({ title, pageCount, pageSize, orientation, template, coverStyle, pageColorArgb });
              onClose();
            }}
            className="px-5 py-2 rounded-xl text-xs font-bold"
            style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
          >
            {strings.create}
          </button>
        </div>
      </div>
    </div>
  );
}

export function TextAndStickyModal({
  open,
  annotation,
  onSave,
  onClose,
}: {
  open: boolean;
  annotation: PageAnnotation | null;
  onSave: (updated: PageAnnotation) => void;
  onClose: () => void;
}) {
  const { resolvedTheme, strings, settings } = useApp();
  const [text, setText] = useState('');
  const [fontChoice, setFontChoice] = useState<TextFontChoice>('NOTO_SANS_BENGALI');
  const [fontSizeSp, setFontSizeSp] = useState(16);
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [textAlign, setTextAlign] = useState<TextAlignChoice>('LEFT');
  const [colorArgb, setColorArgb] = useState(0xff0f172a | 0);
  const [dictating, setDictating] = useState(false);
  const stopDictRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (annotation) {
      setText(annotation.text || '');
      setFontChoice(annotation.fontChoice || settings.textFont);
      setFontSizeSp(annotation.fontSizeSp || settings.textSizeSp);
      setIsBold(Boolean(annotation.isBold));
      setIsItalic(Boolean(annotation.isItalic));
      setIsUnderline(Boolean(annotation.isUnderline));
      setTextAlign(annotation.textAlign || settings.textAlign);
      setColorArgb(annotation.colorArgb);
    }
    return () => {
      stopDictRef.current?.();
      stopDictRef.current = null;
      setDictating(false);
    };
  }, [annotation, open, settings.textFont, settings.textSizeSp]);

  if (!open || !annotation) return null;

  const toggleVoice = () => {
    if (dictating) {
      stopDictRef.current?.();
      stopDictRef.current = null;
      setDictating(false);
      return;
    }
    setDictating(true);
    stopDictRef.current = startVoiceDictation(
      settings.language,
      (chunk, isFinal) => {
        if (isFinal) setText((prev) => (prev ? `${prev} ${chunk}` : chunk));
      },
      () => setDictating(false),
      () => setDictating(false),
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl p-4 shadow-2xl border space-y-3"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">
            {annotation.type === 'STICKY_NOTE' ? 'Sticky Note' : 'Text Box Editor'}
          </span>
          <div className="flex items-center gap-1.5">
            {isVoiceDictationSupported() && (
              <button
                type="button"
                onClick={toggleVoice}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1"
                style={{
                  background: dictating ? '#ef4444' : resolvedTheme.surface2,
                  color: dictating ? '#fff' : resolvedTheme.text,
                }}
              >
                {dictating ? <MicOff size={13} /> : <Mic size={13} />}
                <span>{dictating ? 'Stop' : strings.voiceTyping}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => speakText(text, settings.language)}
              title={strings.readAloudTts}
              className="p-1.5 rounded-lg"
              style={{ background: resolvedTheme.surface2 }}
            >
              <Volume2 size={14} />
            </button>
            <button type="button" onClick={onClose} className="p-1">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <select
            value={fontChoice}
            onChange={(e) => setFontChoice(e.target.value as TextFontChoice)}
            className="px-2 py-1 rounded-lg border outline-none"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
          >
            <option value="NOTO_SANS_BENGALI">Noto Sans Bengali</option>
            <option value="HIND_SILIGURI">Hind Siliguri</option>
            <option value="PLUS_JAKARTA_SANS">Plus Jakarta Sans</option>
            <option value="JETBRAINS_MONO">JetBrains Mono</option>
            <option value="ARIAL_SANS">Arial / System</option>
          </select>
          <input
            type="number"
            min={10}
            max={48}
            value={fontSizeSp}
            onChange={(e) => setFontSizeSp(Number(e.target.value) || 16)}
            className="w-16 px-2 py-1 rounded-lg border outline-none tabular-nums"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
          />
          <button
            type="button"
            onClick={() => setIsBold((v) => !v)}
            className="px-2.5 py-1 rounded-lg font-bold"
            style={{ background: isBold ? resolvedTheme.accent : resolvedTheme.surface2, color: isBold ? resolvedTheme.accentFg : resolvedTheme.text }}
          >
            B
          </button>
          <button
            type="button"
            onClick={() => setIsItalic((v) => !v)}
            className="px-2.5 py-1 rounded-lg italic font-serif"
            style={{ background: isItalic ? resolvedTheme.accent : resolvedTheme.surface2, color: isItalic ? resolvedTheme.accentFg : resolvedTheme.text }}
          >
            I
          </button>
          <button
            type="button"
            onClick={() => setIsUnderline((v) => !v)}
            className="px-2.5 py-1 rounded-lg underline"
            style={{ background: isUnderline ? resolvedTheme.accent : resolvedTheme.surface2, color: isUnderline ? resolvedTheme.accentFg : resolvedTheme.text }}
          >
            U
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['LEFT', 'CENTER', 'RIGHT'] as const).map((a) => (
            <button key={a} type="button" onClick={() => setTextAlign(a)}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold"
              style={{ background: textAlign === a ? resolvedTheme.accent : resolvedTheme.surface2, color: textAlign === a ? resolvedTheme.accentFg : resolvedTheme.text }}>
              {a}
            </button>
          ))}
          <span className="flex-1" />
          {PresetInkPalette.slice(0, 8).map((c) => (
            <button key={c} type="button" onClick={() => setColorArgb(c)} aria-label="Text color"
              className="w-6 h-6 rounded-full border-2"
              style={{ backgroundColor: argbToCss(c), borderColor: colorArgb === c ? resolvedTheme.accent : resolvedTheme.border }} />
          ))}
        </div>

        <textarea
          rows={5}
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="বাংলা বা English লিখুন..."
          className="w-full p-3 rounded-xl border outline-none text-sm resize-y"
          style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
        />

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl text-xs font-semibold"
            style={{ background: resolvedTheme.surface2 }}
          >
            {strings.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onSave({ ...annotation, text, fontChoice, fontSizeSp, isBold, isItalic, isUnderline, textAlign, colorArgb });
              onClose();
            }}
            className="px-4 py-1.5 rounded-xl text-xs font-bold"
            style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
          >
            {strings.save}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SignaturePadModal({
  open,
  onClose,
  onInsertSignature,
}: {
  open: boolean;
  onClose: () => void;
  onInsertSignature: (dataUrl: string) => void;
}) {
  const { resolvedTheme, strings, signatures, saveSignature, deleteSignature } = useApp();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [name, setName] = useState('My Signature');
  const [inkColor, setInkColor] = useState('#0f172a');
  const [inkWidth, setInkWidth] = useState(4);

  if (!open) return null;

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * e.currentTarget.width,
      y: ((e.clientY - r.top) / r.height) * e.currentTarget.height,
    };
  };

  const clearPad = () => {
    const c = canvasRef.current;
    if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  };

  const exportPad = async (persist: boolean) => {
    const c = canvasRef.current;
    if (!c) return;
    const url = c.toDataURL('image/png');
    if (persist) await saveSignature(name, url);
    onInsertSignature(url);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl p-4 shadow-2xl border space-y-3"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">Signature Studio</span>
          <button type="button" onClick={onClose} className="p-1">
            <X size={16} />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          width={560}
          height={220}
          onPointerDown={(e) => {
            drawingRef.current = true;
            const ctx = e.currentTarget.getContext('2d');
            if (!ctx) return;
            const p = getPos(e);
            ctx.strokeStyle = inkColor;
            ctx.lineWidth = inkWidth;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
          }}
          onPointerMove={(e) => {
            if (!drawingRef.current) return;
            const ctx = e.currentTarget.getContext('2d');
            if (!ctx) return;
            const p = getPos(e);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
          }}
          onPointerUp={() => {
            drawingRef.current = false;
          }}
          className="w-full h-36 rounded-xl bg-white border border-slate-300 cursor-crosshair touch-none"
        />

        <div className="flex items-center gap-1.5">
          {['#0f172a', '#2563eb', '#dc2626', '#16a34a', '#7c3aed'].map((c) => (
            <button key={c} type="button" onClick={() => setInkColor(c)} aria-label={`Ink ${c}`}
              className="w-6 h-6 rounded-full border-2"
              style={{ backgroundColor: c, borderColor: inkColor === c ? resolvedTheme.accent : resolvedTheme.border }} />
          ))}
          <input type="range" min={2} max={10} value={inkWidth} onChange={(e) => setInkWidth(Number(e.target.value))} className="flex-1" aria-label="Ink width" />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 px-2.5 py-1.5 rounded-xl text-xs border outline-none"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
          />
          <button type="button" onClick={clearPad} className="px-3 py-1.5 rounded-xl text-xs font-semibold" style={{ background: resolvedTheme.surface2 }}>
            Clear
          </button>
          <button
            type="button"
            onClick={() => exportPad(true)}
            className="px-3 py-1.5 rounded-xl text-xs font-bold"
            style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
          >
            {strings.save} & Insert
          </button>
        </div>

        {signatures.length > 0 && (
          <div className="pt-2 border-t space-y-1.5" style={{ borderColor: resolvedTheme.border }}>
            <div className="text-xs font-semibold" style={{ color: resolvedTheme.muted }}>
              Saved Signatures
            </div>
            <div className="grid grid-cols-2 gap-2 max-h-32 overflow-y-auto">
              {signatures.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between p-1.5 rounded-xl border bg-white"
                  style={{ borderColor: resolvedTheme.border }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onInsertSignature(s.imageDataUrl);
                      onClose();
                    }}
                    className="flex-1 h-10 flex items-center justify-center"
                  >
                    <img src={s.imageDataUrl} alt={s.name} className="max-h-9 object-contain" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSignature(s.id)}
                    className="p-1 text-rose-500"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function StampStickerModal({
  open,
  onClose,
  onSelectStamp,
  onSelectSticker,
  onSelectLink,
}: {
  open: boolean;
  onClose: () => void;
  onSelectStamp: (kind: StampKind, colorArgb: number, text: string) => void;
  onSelectSticker: (emoji: string) => void;
  onSelectLink: (label: string, targetPage: number) => void;
}) {
  const { resolvedTheme } = useApp();
  const [tab, setTab] = useState<'STAMP' | 'STICKER' | 'LINK'>('STAMP');
  const [linkLabel, setLinkLabel] = useState('Go to Page 1');
  const [customStamp, setCustomStamp] = useState('');
  const [linkPage, setLinkPage] = useState(1);

  if (!open) return null;

  const stamps: Array<{ kind: StampKind; color: number; label: string }> = [
    { kind: 'APPROVED', color: 0xff16a34a | 0, label: 'APPROVED' },
    { kind: 'DRAFT', color: 0xffd97706 | 0, label: 'DRAFT' },
    { kind: 'CONFIDENTIAL', color: 0xffdc2626 | 0, label: 'CONFIDENTIAL' },
    { kind: 'IMPORTANT', color: 0xff2563eb | 0, label: 'IMPORTANT' },
    { kind: 'DATE', color: 0xff475569 | 0, label: new Date().toLocaleDateString() },
  ];

  const stickers = ['⭐', '✅', '❗', '❓', '💡', '📌', '🔥', '🎯', '👍', '❤️', '📐', '🧪', '📖', '🎓', '🏆', '⚡', '🔖', '✨'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl p-4 shadow-2xl border space-y-3"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <div className="flex gap-1">
            {(['STAMP', 'STICKER', 'LINK'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className="px-3 py-1 rounded-lg text-xs font-bold"
                style={{
                  background: tab === t ? resolvedTheme.accent : resolvedTheme.surface2,
                  color: tab === t ? resolvedTheme.accentFg : resolvedTheme.text,
                }}
              >
                {t}
              </button>
            ))}
          </div>
          <button type="button" onClick={onClose} className="p-1">
            <X size={16} />
          </button>
        </div>

        {tab === 'STAMP' && (
          <div className="space-y-2">
            {stamps.map((s) => (
              <button
                key={s.kind}
                type="button"
                onClick={() => {
                  onSelectStamp(s.kind, s.color, s.label);
                  onClose();
                }}
                className="w-full py-2 px-3 rounded-xl border-2 font-extrabold text-sm tracking-wider"
                style={{ borderColor: argbToCss(s.color), color: argbToCss(s.color) }}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}

        {tab === 'STAMP' && (
          <div className="flex gap-1.5">
            <input value={customStamp} onChange={(e) => setCustomStamp(e.target.value)} placeholder="Custom stamp text"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
            <button type="button" disabled={!customStamp.trim()}
              onClick={() => { onSelectStamp('IMPORTANT', 0xff7c3aed | 0, customStamp.trim().toUpperCase()); onClose(); }}
              className="px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-40"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
              Insert
            </button>
          </div>
        )}

        {tab === 'STICKER' && (
          <div className="grid grid-cols-6 gap-2">
            {stickers.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => {
                  onSelectSticker(e);
                  onClose();
                }}
                className="text-2xl p-2 rounded-xl hover:scale-110 transition"
                style={{ background: resolvedTheme.surface2 }}
              >
                {e}
              </button>
            ))}
          </div>
        )}

        {tab === 'LINK' && (
          <div className="space-y-2.5 text-xs">
            <input
              type="text"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="Link Label"
              className="w-full px-3 py-2 rounded-xl border outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            />
            <div className="flex items-center gap-2">
              <span className="font-semibold">Target Page #:</span>
              <input
                type="number"
                min={1}
                value={linkPage}
                onChange={(e) => setLinkPage(Math.max(1, Number(e.target.value) || 1))}
                className="w-20 px-2.5 py-1.5 rounded-xl border outline-none tabular-nums"
                style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onSelectLink(linkLabel, linkPage - 1);
                onClose();
              }}
              className="w-full py-2 rounded-xl font-bold"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              Insert Internal Page Link
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ImageEditorModal({
  open,
  annotation,
  onSave,
  onClose,
}: {
  open: boolean;
  annotation: PageAnnotation | null;
  onSave: (updated: PageAnnotation) => void;
  onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  const [b, setB] = useState(100);
  const [c, setC] = useState(100);
  const [s, setS] = useState(100);
  const [rad, setRad] = useState(0);
  const [bw, setBw] = useState(0);
  const [cropL, setCropL] = useState(0);
  const [cropR, setCropR] = useState(1);
  const [cropT, setCropT] = useState(0);
  const [cropB, setCropB] = useState(1);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [rotationDeg, setRotationDeg] = useState(0);

  useEffect(() => {
    if (annotation) {
      setB(annotation.imageBrightness ?? 100);
      setC(annotation.imageContrast ?? 100);
      setS(annotation.imageSaturation ?? 100);
      setRad(annotation.imageCornerRadiusDp ?? 0);
      setBw(annotation.imageBorderWidthDp ?? 0);
      setCropL(annotation.cropLeft ?? 0);
      setCropR(annotation.cropRight ?? 1);
      setCropT(annotation.cropTop ?? 0);
      setCropB(annotation.cropBottom ?? 1);
      setFlipX(Boolean(annotation.flipX));
      setFlipY(Boolean(annotation.flipY));
      setRotationDeg(annotation.rotationDeg ?? 0);
    }
  }, [annotation, open]);

  if (!open || !annotation) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl p-4 shadow-2xl border space-y-3 text-xs"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">Image Studio</span>
          <button type="button" onClick={onClose} className="p-1">
            <X size={16} />
          </button>
        </div>

        {annotation.mediaDataUrl && (
          <div className="flex justify-center p-2 rounded-xl" style={{ background: resolvedTheme.surface2 }}>
            <img
              src={annotation.mediaDataUrl}
              alt="Preview"
              className="max-h-36 object-contain"
              style={{
                filter: `brightness(${b}%) contrast(${c}%) saturate(${s}%)`,
                borderRadius: rad,
                border: bw > 0 ? `${bw}px solid ${resolvedTheme.accent}` : 'none',
              }}
            />
          </div>
        )}

        <label className="block">
          <span>Brightness ({b}%)</span>
          <input type="range" min={40} max={180} value={b} onChange={(e) => setB(Number(e.target.value))} className="w-full" />
        </label>
        <label className="block">
          <span>Contrast ({c}%)</span>
          <input type="range" min={40} max={200} value={c} onChange={(e) => setC(Number(e.target.value))} className="w-full" />
        </label>
        <label className="block">
          <span>Saturation ({s}%)</span>
          <input type="range" min={0} max={200} value={s} onChange={(e) => setS(Number(e.target.value))} className="w-full" />
        </label>
        <label className="block">
          <span>Corner Radius ({rad}px) & Border ({bw}px)</span>
          <div className="flex gap-2">
            <input type="range" min={0} max={32} value={rad} onChange={(e) => setRad(Number(e.target.value))} className="flex-1" />
            <input type="range" min={0} max={10} value={bw} onChange={(e) => setBw(Number(e.target.value))} className="flex-1" />
          </div>
        </label>
        <label className="block">
          <span>Horizontal Crop ({Math.round(cropL * 100)}% - {Math.round(cropR * 100)}%)</span>
          <div className="flex gap-2">
            <input type="range" min={0} max={0.45} step={0.05} value={cropL} onChange={(e) => setCropL(Number(e.target.value))} className="flex-1" />
            <input type="range" min={0.55} max={1} step={0.05} value={cropR} onChange={(e) => setCropR(Number(e.target.value))} className="flex-1" />
          </div>
        </label>

        <label className="block">
          <span>Vertical Crop ({Math.round(cropT * 100)}% - {Math.round(cropB * 100)}%)</span>
          <div className="flex gap-2">
            <input type="range" min={0} max={0.45} step={0.05} value={cropT} onChange={(e) => setCropT(Number(e.target.value))} className="flex-1" />
            <input type="range" min={0.55} max={1} step={0.05} value={cropB} onChange={(e) => setCropB(Number(e.target.value))} className="flex-1" />
          </div>
        </label>
        <div className="flex flex-wrap gap-1.5">
          {([
            ['Flip H', () => setFlipX((v) => !v)],
            ['Flip V', () => setFlipY((v) => !v)],
            ['Rotate 90°', () => setRotationDeg((r) => (r + 90) % 360)],
            ['B/W', () => setS(0)],
            ['Vivid', () => { setS(150); setC(115); }],
            ['Reset', () => { setB(100); setC(100); setS(100); setRad(0); setBw(0); setCropL(0); setCropR(1); setCropT(0); setCropB(1); setFlipX(false); setFlipY(false); setRotationDeg(0); }],
          ] as Array<[string, () => void]>).map(([label, fn]) => (
            <button key={label} type="button" onClick={fn} className="px-2.5 py-1.5 rounded-lg font-semibold"
              style={{ background: resolvedTheme.surface2 }}>
              {label}
            </button>
          ))}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl font-semibold" style={{ background: resolvedTheme.surface2 }}>
            {strings.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave({
                ...annotation,
                imageBrightness: b,
                imageContrast: c,
                imageSaturation: s,
                imageCornerRadiusDp: rad,
                imageBorderWidthDp: bw,
                cropLeft: cropL,
                cropRight: cropR,
                cropTop: cropT,
                cropBottom: cropB,
                flipX,
                flipY,
                rotationDeg,
              });
              onClose();
            }}
            className="px-4 py-1.5 rounded-xl font-bold"
            style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
          >
            {strings.applyCropLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function VoiceNotesModal({
  open,
  documentId,
  pageIndex,
  notes,
  onAddVoiceNote,
  onDeleteVoiceNote,
  onClose,
}: {
  open: boolean;
  documentId: string;
  pageIndex: number;
  notes: AudioNoteEntity[];
  onAddVoiceNote: (title: string, dataUrl: string, durationMs: number) => Promise<void>;
  onDeleteVoiceNote: (id: string) => Promise<void>;
  onClose: () => void;
}) {
  const { resolvedTheme, strings, notify } = useApp();
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [title, setTitle] = useState(`Voice Note P${pageIndex + 1}`);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTsRef = useRef(0);

  useEffect(() => {
    if (open) setTitle(`Voice Note P${pageIndex + 1}`);
  }, [open, pageIndex]);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setElapsedMs(Date.now() - startTsRef.current), 200);
    return () => clearInterval(t);
  }, [recording]);

  if (!open) return null;

  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const dur = Date.now() - startTsRef.current;
        const reader = new FileReader();
        reader.onload = async () => {
          await onAddVoiceNote(title || `Audio P${pageIndex + 1}`, String(reader.result), dur);
        };
        reader.readAsDataURL(blob);
      };
      startTsRef.current = Date.now();
      setElapsedMs(0);
      mr.start();
      recRef.current = mr;
      setRecording(true);
    } catch {
      notify('Microphone permission denied or unavailable.', 'error');
    }
  };

  const stopRec = () => {
    recRef.current?.stop();
    recRef.current = null;
    setRecording(false);
  };

  const docNotes = notes.filter((n) => n.documentId === documentId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl p-4 shadow-2xl border space-y-3"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">{strings.audioNotes}</span>
          <button type="button" onClick={onClose} className="p-1">
            <X size={16} />
          </button>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="flex-1 px-3 py-1.5 rounded-xl text-xs border outline-none"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
          />
          <button
            type="button"
            onClick={recording ? stopRec : startRec}
            className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
            style={{ background: recording ? '#dc2626' : resolvedTheme.accent, color: '#fff' }}
          >
            {recording ? <MicOff size={14} /> : <Mic size={14} />}
            <span>{recording ? formatDurationMs(elapsedMs) : 'Record'}</span>
          </button>
        </div>

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {docNotes.length === 0 ? (
            <div className="text-xs text-center py-6 opacity-65">No voice notes recorded yet</div>
          ) : (
            docNotes.map((n) => (
              <div
                key={n.id}
                className="flex items-center justify-between p-2.5 rounded-xl border"
                style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
              >
                <div className="min-w-0 flex-1 pr-2">
                  <div className="text-xs font-bold truncate">{n.title}</div>
                  <div className="text-[11px] opacity-70 tabular-nums">
                    Page {n.pageIndex + 1} • {formatDurationMs(n.durationMs)}
                  </div>
                  <audio controls src={n.audioDataUrl} className="w-full h-7 mt-1" />
                </div>
                <button type="button" onClick={() => onDeleteVoiceNote(n.id)} className="p-1.5 text-rose-500">
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function AiStudyModal({
  open,
  documentId,
  pageIndex,
  pageText,
  onClose,
}: {
  open: boolean;
  documentId: string;
  pageIndex: number;
  pageText: string;
  onClose: () => void;
}) {
  const { resolvedTheme, strings, settings, addFlashcard, notify } = useApp();
  const [action, setAction] = useState<StudyAction>('SUMMARIZE');
  const [result, setResult] = useState('');
  const [mcqs, setMcqs] = useState<McqItem[]>([]);

  useEffect(() => {
    if (!open) return;
    const res = runOfflineStudyAssistant(action, pageText, settings.language);
    setResult(res.output);
    setMcqs(res.mcqs);
  }, [open, action, pageText, settings.language]);

  if (!open) return null;

  const saveMcqsAsFlashcards = async () => {
    for (const q of mcqs) {
      await addFlashcard({
        documentId,
        pageIndex,
        question: q.question,
        answer: q.options[q.answerIndex] || '',
        status: 'NEW',
        nextReviewAt: Date.now(),
      });
    }
    notify(`${mcqs.length} flashcards saved!`, 'success');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl p-4 shadow-2xl border space-y-3"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles size={16} style={{ color: resolvedTheme.accent }} />
            <span className="font-bold text-sm">{strings.aiAssistant}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1">
            <X size={16} />
          </button>
        </div>

        <div className="text-[11px] px-2.5 py-1.5 rounded-lg" style={{ background: resolvedTheme.surface2, color: resolvedTheme.muted }}>
          {strings.aiOfflineNotice}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {([
            ['SUMMARIZE', strings.aiSummarize],
            ['TRANSLATE_BN_EN', strings.aiTranslateBnEn],
            ['EXPLAIN_SIMPLE', strings.aiExplainSimple],
            ['GENERATE_MCQ', strings.aiGenerateMcq],
          ] as Array<[StudyAction, string]>).map(([a, label]) => (
            <button
              key={a}
              type="button"
              onClick={() => setAction(a)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold"
              style={{
                background: action === a ? resolvedTheme.accent : resolvedTheme.surface2,
                color: action === a ? resolvedTheme.accentFg : resolvedTheme.text,
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          className="p-3 rounded-xl text-xs whitespace-pre-wrap max-h-64 overflow-y-auto leading-relaxed border"
          style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
        >
          {result}
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => speakText(result, settings.language)}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
            style={{ background: resolvedTheme.surface2 }}
          >
            <Volume2 size={14} /> {strings.readAloudTts}
          </button>
          {mcqs.length > 0 && (
            <button
              type="button"
              onClick={saveMcqsAsFlashcards}
              className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              <Plus size={14} /> Save to {strings.flashcards}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function BookmarksTocModal({
  open,
  bookmarks,
  toc,
  onJumpToPage,
  onAddCurrentBookmark,
  onDeleteBookmark,
  onClose,
}: {
  open: boolean;
  bookmarks: BookmarkEntity[];
  toc: PdfTocEntry[];
  onJumpToPage: (pageIndex: number) => void;
  onAddCurrentBookmark: () => void;
  onDeleteBookmark: (id: string) => void;
  onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl p-4 shadow-2xl border space-y-3"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">{strings.bookmarksAndToc}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onAddCurrentBookmark}
              className="px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              <Plus size={13} /> {strings.addBookmark}
            </button>
            <button type="button" onClick={onClose} className="p-1">
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
          {bookmarks.length > 0 && (
            <div>
              <div className="font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
                Bookmarks
              </div>
              {bookmarks.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between p-2 rounded-xl mb-1"
                  style={{ background: resolvedTheme.surface2 }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToPage(b.pageIndex);
                      onClose();
                    }}
                    className="flex items-center gap-2 font-semibold text-left flex-1"
                  >
                    <BookmarkIcon size={13} style={{ color: resolvedTheme.accent }} />
                    <span>{b.title}</span>
                    <span className="opacity-65 tabular-nums">(P.{b.pageIndex + 1})</span>
                  </button>
                  <button type="button" onClick={() => onDeleteBookmark(b.id)} className="p-1 text-rose-500">
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {toc.length > 0 && (
            <div>
              <div className="font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
                Table of Contents
              </div>
              {toc.map((entry, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    onJumpToPage(entry.pageIndex);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between p-2 rounded-xl mb-1 text-left"
                  style={{
                    background: resolvedTheme.surface2,
                    paddingLeft: `${10 + entry.level * 14}px`,
                  }}
                >
                  <span className="truncate pr-2">{entry.title}</span>
                  <span className="opacity-65 tabular-nums">P.{entry.pageIndex + 1}</span>
                </button>
              ))}
            </div>
          )}

          {bookmarks.length === 0 && toc.length === 0 && (
            <div className="text-center py-8 opacity-65">No bookmarks or outline entries</div>
          )}
        </div>
      </div>
    </div>
  );
}

export function VersionHistoryModal({
  open,
  versions,
  onRestoreVersion,
  onClose,
}: {
  open: boolean;
  versions: VersionSnapshotEntity[];
  onRestoreVersion: (v: VersionSnapshotEntity) => void;
  onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl p-4 shadow-2xl border space-y-3"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm flex items-center gap-1.5">
            <History size={15} /> {strings.versionHistory}
          </span>
          <button type="button" onClick={onClose} className="p-1">
            <X size={16} />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto space-y-2 text-xs">
          {versions.length === 0 ? (
            <div className="text-center py-8 opacity-65">No saved snapshots yet</div>
          ) : (
            versions.map((v) => (
              <div
                key={v.id}
                className="flex items-center justify-between p-2.5 rounded-xl border"
                style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
              >
                <div>
                  <div className="font-bold">{v.label}</div>
                  <div className="opacity-70 text-[11px] tabular-nums">
                    {new Date(v.createdAt).toLocaleString()} • {v.pageCount}p • {formatFileSize(v.sizeBytes)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreVersion(v);
                    onClose();
                  }}
                  className="px-3 py-1 rounded-lg font-bold"
                  style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
                >
                  {strings.restore}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function PageLayoutModal({
  open,
  layout,
  onSave,
  onClose,
}: {
  open: boolean;
  layout: PageLayoutConfig;
  onSave: (next: PageLayoutConfig) => void;
  onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  const [draft, setDraft] = useState<PageLayoutConfig>(layout);

  useEffect(() => {
    setDraft(layout);
  }, [layout, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl p-4 shadow-2xl border space-y-3 text-xs"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">{strings.pageLayoutTitle}</span>
          <button type="button" onClick={onClose} className="p-1">
            <X size={16} />
          </button>
        </div>

        <div>
          <label className="block font-semibold mb-1">{strings.pageSizeLabel}</label>
          <select
            value={draft.pageSize}
            onChange={(e) => setDraft({ ...draft, pageSize: e.target.value as PageSizeOption })}
            className="w-full px-3 py-2 rounded-xl border outline-none"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
          >
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-semibold mb-1">{strings.pageOrientationLabel}</label>
          <div className="flex gap-2">
            {(['PORTRAIT', 'LANDSCAPE'] as const).map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setDraft({ ...draft, orientation: o })}
                className="flex-1 py-2 rounded-xl font-bold border"
                style={{
                  background: draft.orientation === o ? resolvedTheme.accent : resolvedTheme.surface2,
                  color: draft.orientation === o ? resolvedTheme.accentFg : resolvedTheme.text,
                  borderColor: resolvedTheme.border,
                }}
              >
                {o}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block font-semibold mb-1">{strings.pageTemplateLabel}</label>
          <select
            value={draft.template}
            onChange={(e) => setDraft({ ...draft, template: e.target.value as PageTemplate })}
            className="w-full px-3 py-2 rounded-xl border outline-none"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
          >
            {PAGE_TEMPLATES.map((t) => (
              <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
            ))}
          </select>
        </div>


        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded-xl font-semibold" style={{ background: resolvedTheme.surface2 }}>
            {strings.cancel}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="px-4 py-1.5 rounded-xl font-bold"
            style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
          >
            {strings.save}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ExportOptionsModal({
  open,
  docName,
  onExportPdf,
  onExportSlate,
  onExportPngPage,
  onPrint,
  onClose,
}: {
  open: boolean;
  docName: string;
  onExportPdf: (mode: 'EDITABLE' | 'FLATTEN' | 'ORIGINAL') => void;
  onExportSlate: () => void;
  onExportPngPage: () => void;
  onPrint: () => void;
  onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl p-4 shadow-2xl border space-y-2.5 text-xs"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between pb-1">
          <span className="font-bold text-sm">{strings.exportLabel} — {docName}</span>
          <button type="button" onClick={onClose} className="p-1">
            <X size={16} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => { onExportPdf('FLATTEN'); onClose(); }}
          className="w-full flex items-center justify-between p-3 rounded-xl font-bold"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
        >
          <span>PDF ({strings.withNotesLabel} — Flattened)</span>
          <Download size={15} />
        </button>

        <button
          type="button"
          onClick={() => { onExportPdf('EDITABLE'); onClose(); }}
          className="w-full flex items-center justify-between p-3 rounded-xl font-semibold border"
          style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
        >
          <span>PDF (Editable Metadata)</span>
          <Download size={15} />
        </button>

        <button
          type="button"
          onClick={() => { onExportPdf('ORIGINAL'); onClose(); }}
          className="w-full flex items-center justify-between p-3 rounded-xl font-semibold border"
          style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
        >
          <span>PDF ({strings.originalOnlyLabel})</span>
          <Download size={15} />
        </button>

        <button
          type="button"
          onClick={() => { onExportSlate(); onClose(); }}
          className="w-full flex items-center justify-between p-3 rounded-xl font-semibold border"
          style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
        >
          <span>{strings.sendToDevice}</span>
          <Check size={15} />
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => { onExportPngPage(); onClose(); }}
            className="p-2.5 rounded-xl font-semibold border text-center"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
          >
            {strings.exportPage} (PNG)
          </button>
          <button
            type="button"
            onClick={() => { onPrint(); onClose(); }}
            className="p-2.5 rounded-xl font-semibold border text-center"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
          >
            {strings.printPdf}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ClassRecordingButton({
  targetSelector = 'canvas',
}: {
  targetSelector?: string;
}) {
  const { resolvedTheme, strings, notify } = useApp();
  const [recording, setRecording] = useState(false);
  const [sec, setSec] = useState(0);
  const mrRef = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [recording]);

  const toggle = async () => {
    if (recording) {
      mrRef.current?.stop();
      mrRef.current = null;
      setRecording(false);
      return;
    }
    const canvases = document.querySelectorAll<HTMLCanvasElement>(targetSelector);
    const canvas = canvases[canvases.length - 1];
    if (!canvas || typeof canvas.captureStream !== 'function') {
      notify('Canvas recording not supported in this browser', 'error');
      return;
    }
    try {
      const stream = canvas.captureStream(24);
      const mr = new MediaRecorder(stream, { mimeType: 'video/webm' });
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        downloadBlob(blob, `slate_class_${Date.now()}.webm`);
        notify('Class recording downloaded (.webm)', 'success');
      };
      mr.start();
      mrRef.current = mr;
      setSec(0);
      setRecording(true);
    } catch {
      notify('Failed to start canvas recorder', 'error');
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5"
      style={{
        background: recording ? '#dc2626' : resolvedTheme.surface2,
        color: recording ? '#fff' : resolvedTheme.text,
      }}
      title={strings.classRecordingLabel}
    >
      {recording ? <Play size={13} className="animate-pulse" /> : <Video size={13} />}
      <span className="tabular-nums">{recording ? `REC ${sec}s` : strings.classRecordingLabel}</span>
    </button>
  );
}

/* ================================================================== */
/* Anchored tool-options popup (Android AnchoredToolOptionsPopup)     */
/* ================================================================== */

export type EditorPopupType =
  | 'NONE' | 'SELECT' | 'PEN' | 'HIGHLIGHTER' | 'ERASER' | 'LASER' | 'TEXT' | 'SHAPE' | 'INSERT';

export type ColorBoardTarget =
  | 'PEN' | 'HIGHLIGHTER' | 'LASER' | 'SHAPE_STROKE' | 'SHAPE_FILL'
  | 'TEXT_COLOR' | 'TEXT_HIGHLIGHT' | 'TEXT_BG' | 'TEXT_BORDER';

const PEN_STYLES: Array<{ id: PenStyle; label: string }> = [
  { id: 'BALLPOINT', label: 'Ballpoint' },
  { id: 'HARD_TIPPED', label: 'Hard-tipped' },
  { id: 'FOUNTAIN', label: 'Fountain' },
  { id: 'PENCIL', label: 'Pencil' },
  { id: 'MARKER', label: 'Marker' },
  { id: 'BRUSH', label: 'Brush' },
  { id: 'CALLIGRAPHY', label: 'Calligraphy' },
];

const HL_MODES: Array<{ id: HighlighterMode; label: string }> = [
  { id: 'FREEHAND', label: 'Freehand' },
  { id: 'STRAIGHT', label: 'Straight' },
  { id: 'TEXT_HIGHLIGHT', label: 'Text highlight' },
  { id: 'UNDERLINE', label: 'Underline' },
  { id: 'STRIKEOUT', label: 'Strikeout' },
  { id: 'SQUIGGLY', label: 'Squiggly' },
  { id: 'WAVE_UNDERLINE', label: 'Wave underline' },
];

export const ALL_SHAPE_KINDS: ShapeKind[] = [
  'LINE', 'ARROW', 'DOUBLE_ARROW', 'RECTANGLE', 'ROUNDED_RECT', 'SQUARE', 'ROUNDED_SQUARE',
  'CIRCLE', 'OVAL', 'TRIANGLE', 'RIGHT_TRIANGLE', 'PENTAGON', 'HEXAGON', 'OCTAGON',
  'STAR', 'HEART', 'DIAMOND', 'RHOMBUS', 'TRAPEZOID', 'PARALLELOGRAM', 'CALLOUT',
  'CURVED_LINE', 'BRACKET', 'CHECKMARK', 'CROSS',
];

function SwatchRow({
  colors, value, onPick, onCustom, allowNone = false,
}: {
  colors: Array<number | null>;
  value: number | null;
  onPick: (c: number | null) => void;
  onCustom?: () => void;
  allowNone?: boolean;
}) {
  const { resolvedTheme } = useApp();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {allowNone && (
        <button
          type="button"
          onClick={() => onPick(null)}
          className="h-7 px-2 rounded-full border text-[11px] font-bold"
          style={{
            borderColor: value === null ? resolvedTheme.accent : resolvedTheme.border,
            background: resolvedTheme.surface2, color: resolvedTheme.text,
          }}
        >
          None
        </button>
      )}
      {colors.filter((c): c is number => c !== null).map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onPick(c)}
          className="w-7 h-7 rounded-full border-2 transition hover:scale-110"
          style={{
            backgroundColor: argbToCss(c),
            borderColor: value === c ? resolvedTheme.accent : resolvedTheme.border,
            boxShadow: value === c ? `0 0 0 2px ${resolvedTheme.dockActiveBg}` : undefined,
          }}
          aria-label={`Color ${argbToCss(c)}`}
        />
      ))}
      {onCustom && (
        <button
          type="button"
          onClick={onCustom}
          className="h-7 px-2.5 rounded-full border text-[11px] font-bold"
          style={{ borderColor: resolvedTheme.border, background: resolvedTheme.surface2, color: resolvedTheme.text }}
        >
          Custom…
        </button>
      )}
    </div>
  );
}

function ChipRow<T extends string>({
  options, value, onPick,
}: {
  options: Array<{ id: T; label: string }>;
  value: T;
  onPick: (v: T) => void;
}) {
  const { resolvedTheme } = useApp();
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onPick(o.id)}
          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold transition active:scale-95"
          style={{
            background: value === o.id ? resolvedTheme.accent : resolvedTheme.surface2,
            color: value === o.id ? resolvedTheme.accentFg : resolvedTheme.text,
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SliderRow({
  label, value, min, max, step = 1, suffix = '', onChange,
}: {
  label: string; value: number; min: number; max: number; step?: number; suffix?: string;
  onChange: (v: number) => void;
}) {
  const { resolvedTheme } = useApp();
  return (
    <label className="block text-xs">
      <span className="flex justify-between font-semibold" style={{ color: resolvedTheme.muted }}>
        <span>{label}</span>
        <span className="tabular-nums">{Math.round(value * 100) / 100}{suffix}</span>
      </span>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
      />
    </label>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { resolvedTheme } = useApp();
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className="flex w-full items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold"
      style={{ background: resolvedTheme.surface2, color: resolvedTheme.text }}
    >
      <span>{label}</span>
      <span
        className="px-2 py-0.5 rounded-full text-[11px] font-bold"
        style={{
          background: value ? resolvedTheme.accent : resolvedTheme.border,
          color: value ? resolvedTheme.accentFg : resolvedTheme.muted,
        }}
      >
        {value ? 'ON' : 'OFF'}
      </span>
    </button>
  );
}

export function ToolOptionsPopup({
  popup,
  onClose,
  onInsertTool,
  onClearPage,
  onClearDocument,
  onSelectAllOnPage,
  onOpenColorBoard,
  onStartClassRecording,
  onOpenBackground,
  onOpenTreasureBox,
}: {
  popup: EditorPopupType;
  onClose: () => void;
  onInsertTool: (tool: EditorTool) => void;
  onClearPage: () => void;
  onClearDocument: () => void;
  onSelectAllOnPage: () => void;
  onOpenColorBoard: (target: ColorBoardTarget) => void;
  onStartClassRecording: () => void;
  onOpenBackground: () => void;
  onOpenTreasureBox: () => void;
}) {
  const { resolvedTheme, strings, settings, updateSettings, penPresets, addPenPreset, deletePenPreset, notify } = useApp();
  const [presetName, setPresetName] = useState('');
  if (popup === 'NONE') return null;

  const titles: Record<Exclude<EditorPopupType, 'NONE'>, string> = {
    SELECT: 'Select', PEN: 'Pen', HIGHLIGHTER: 'Highlighter', ERASER: 'Eraser',
    LASER: strings.laserPointerLabel, TEXT: 'Text', SHAPE: 'Shape', INSERT: 'Insert',
  };

  const eraserFilters: Array<{ key: 'erasePen' | 'eraseHighlighter' | 'eraseShape' | 'eraseText' | 'eraseImage' | 'eraseSticker' | 'eraseStickyNote' | 'eraseLink' | 'eraseStamp' | 'eraseSignature'; label: string }> = [
    { key: 'erasePen', label: strings.eraserFilterPen },
    { key: 'eraseHighlighter', label: strings.eraserFilterHighlighter },
    { key: 'eraseShape', label: strings.eraserFilterShape },
    { key: 'eraseText', label: strings.eraserFilterText },
    { key: 'eraseImage', label: strings.eraserFilterImage },
    { key: 'eraseSticker', label: strings.eraserFilterSticker },
    { key: 'eraseStickyNote', label: strings.eraserFilterStickyNote },
    { key: 'eraseLink', label: strings.eraserFilterLink },
    { key: 'eraseStamp', label: strings.eraserFilterStamp },
    { key: 'eraseSignature', label: strings.eraserFilterSignature },
  ];

  const insertItems: Array<{ tool: EditorTool | 'BACKGROUND' | 'TREASURE' | 'RECORD'; label: string }> = [
    { tool: 'IMAGE', label: 'Image' },
    { tool: 'SIGNATURE', label: 'Signature' },
    { tool: 'STAMP', label: 'Stamp' },
    { tool: 'STICKER', label: 'Sticker' },
    { tool: 'INTERNAL_LINK', label: 'Page link' },
    { tool: 'VOICE_NOTE', label: strings.voiceNoteLabel },
    { tool: 'TEXT_BOX', label: 'Text box' },
    { tool: 'STICKY_NOTE', label: 'Sticky note' },
    { tool: 'EYEDROPPER', label: 'Eyedropper' },
    { tool: 'BACKGROUND', label: strings.backgroundPanelTitle },
    { tool: 'TREASURE', label: strings.treasureBoxTitle },
    { tool: 'RECORD', label: strings.classRecordingLabel },
  ];

  return (
    <div
      className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-40 w-[min(94vw,560px)] max-h-[62vh] overflow-y-auto rounded-2xl border shadow-2xl p-3.5 space-y-3"
      style={{ background: resolvedTheme.solidPopupBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between">
        <span className="font-bold text-sm">{titles[popup]}</span>
        <button type="button" onClick={onClose} className="p-1 rounded-lg" aria-label={strings.close}>
          <X size={16} />
        </button>
      </div>

      {popup === 'PEN' && (
        <>
          <ChipRow options={PEN_STYLES} value={settings.defaultPenStyle} onPick={(v) => updateSettings({ defaultPenStyle: v })} />
          <SwatchRow
            colors={[...settings.penPalette, ...settings.favoriteColors, ...settings.recentColors]}
            value={settings.defaultPenColor}
            onPick={(c) => c !== null && updateSettings({ defaultPenColor: c })}
            onCustom={() => onOpenColorBoard('PEN')}
          />
          <SliderRow label="Width" value={settings.defaultPenWidth} min={1} max={24} step={0.5}
            onChange={(v) => updateSettings({ defaultPenWidth: v })} />
          <SliderRow label={strings.overallOpacityLabel} value={Math.round(settings.defaultPenOpacity * 100)} min={10} max={100} suffix="%"
            onChange={(v) => updateSettings({ defaultPenOpacity: v / 100 })} />
          <div className="grid grid-cols-2 gap-1.5">
            <ToggleRow label={strings.handwritingSmoothing} value={settings.handwritingSmoothing}
              onChange={(v) => updateSettings({ handwritingSmoothing: v })} />
            <ToggleRow label={strings.shapeRecognition} value={settings.shapeRecognition}
              onChange={(v) => updateSettings({ shapeRecognition: v })} />
            <ToggleRow label="Scribble to erase" value={settings.scribbleToErase}
              onChange={(v) => updateSettings({ scribbleToErase: v })} />
            <ToggleRow label={strings.palmRejection} value={settings.palmRejection}
              onChange={(v) => updateSettings({ palmRejection: v })} />
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-semibold" style={{ color: resolvedTheme.muted }}>Pen presets</div>
            <div className="flex flex-wrap gap-1.5">
              {penPresets.map((p) => (
                <span key={p.id} className="inline-flex items-center gap-1 rounded-lg pl-2 pr-1 py-1 text-xs font-semibold"
                  style={{ background: resolvedTheme.surface2 }}>
                  <button type="button" className="inline-flex items-center gap-1.5"
                    onClick={() => updateSettings({ defaultPenColor: p.colorArgb, defaultPenWidth: p.width, defaultPenOpacity: p.opacity })}>
                    <span className="w-3.5 h-3.5 rounded-full border" style={{ backgroundColor: argbToCss(p.colorArgb), borderColor: resolvedTheme.border }} />
                    {p.name}
                  </button>
                  <button type="button" aria-label={`Delete preset ${p.name}`} className="p-0.5 text-rose-500"
                    onClick={() => void deletePenPreset(p.id)}>
                    <Trash2 size={12} />
                  </button>
                </span>
              ))}
              {penPresets.length === 0 && <span className="text-xs" style={{ color: resolvedTheme.muted }}>No presets yet</span>}
            </div>
            <div className="flex gap-1.5">
              <input
                value={presetName} onChange={(e) => setPresetName(e.target.value)} placeholder="Preset name"
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border text-xs outline-none"
                style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
              />
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg text-xs font-bold"
                style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
                onClick={() => {
                  void addPenPreset({
                    name: presetName.trim() || `${settings.defaultPenStyle} ${settings.defaultPenWidth}`,
                    tool: 'PEN', colorArgb: settings.defaultPenColor,
                    width: settings.defaultPenWidth, opacity: settings.defaultPenOpacity,
                    sortOrder: penPresets.length,
                  });
                  setPresetName('');
                  notify('Pen preset saved.', 'success');
                }}
              >
                Save preset
              </button>
            </div>
          </div>
        </>
      )}

      {popup === 'HIGHLIGHTER' && (
        <>
          <ChipRow options={HL_MODES} value={settings.hlMode} onPick={(v) => updateSettings({ hlMode: v })} />
          <SwatchRow colors={settings.highlighterPalette} value={settings.hlColorArgb}
            onPick={(c) => c !== null && updateSettings({ hlColorArgb: c })}
            onCustom={() => onOpenColorBoard('HIGHLIGHTER')} />
          <SliderRow label="Width" value={settings.hlWidth} min={6} max={60}
            onChange={(v) => updateSettings({ hlWidth: v })} />
          <SliderRow label={strings.overallOpacityLabel} value={Math.round(settings.hlOpacity * 100)} min={10} max={100} suffix="%"
            onChange={(v) => updateSettings({ hlOpacity: v / 100 })} />
          <SliderRow label={strings.waveHeightLabel} value={settings.hlWaveAmplitude} min={0} max={4} step={0.25}
            onChange={(v) => updateSettings({ hlWaveAmplitude: v })} />
        </>
      )}

      {popup === 'ERASER' && (
        <>
          <ChipRow
            options={[{ id: 'STROKE', label: 'Stroke eraser' }, { id: 'PIXEL', label: 'Pixel eraser' }]}
            value={settings.eraserIsPixel ? 'PIXEL' : 'STROKE'}
            onPick={(v) => updateSettings({ eraserIsPixel: v === 'PIXEL' })}
          />
          <SliderRow label="Eraser size" value={settings.eraserSize} min={8} max={90}
            onChange={(v) => updateSettings({ eraserSize: v })} />
          <div className="grid grid-cols-2 gap-1.5">
            {eraserFilters.map((f) => (
              <ToggleRow key={f.key} label={f.label} value={settings[f.key]}
                onChange={(v) => updateSettings({ [f.key]: v } as Partial<typeof settings>)} />
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={onClearPage}
              className="py-2 rounded-xl text-xs font-bold border border-rose-400 text-rose-500">
              {strings.clearPage}
            </button>
            <button type="button" onClick={onClearDocument}
              className="py-2 rounded-xl text-xs font-bold bg-rose-600 text-white">
              {strings.clearDocument}
            </button>
          </div>
        </>
      )}

      {popup === 'LASER' && (
        <>
          <SwatchRow colors={settings.laserPalette} value={settings.laserColorArgb}
            onPick={(c) => c !== null && updateSettings({ laserColorArgb: c })}
            onCustom={() => onOpenColorBoard('LASER')} />
          <SliderRow label="Width" value={settings.laserWidth} min={2} max={20}
            onChange={(v) => updateSettings({ laserWidth: v })} />
          <SliderRow label={strings.fadeDurationLabel} value={settings.laserFadeSec} min={0.5} max={8} step={0.5} suffix="s"
            onChange={(v) => updateSettings({ laserFadeSec: v })} />
          <div className="grid grid-cols-2 gap-1.5">
            <ToggleRow label={strings.pointOnlyLabel} value={settings.laserPointOnly}
              onChange={(v) => updateSettings({ laserPointOnly: v })} />
            <ToggleRow label={strings.blinkLabel} value={settings.laserBlink}
              onChange={(v) => updateSettings({ laserBlink: v })} />
          </div>
        </>
      )}

      {popup === 'SELECT' && (
        <>
          <ChipRow
            options={[{ id: 'RECT', label: 'Box select' }, { id: 'LASSO', label: 'Lasso select' }]}
            value={settings.selectIsLasso ? 'LASSO' : 'RECT'}
            onPick={(v) => updateSettings({ selectIsLasso: v === 'LASSO' })}
          />
          <button type="button" onClick={onSelectAllOnPage}
            className="w-full py-2 rounded-xl text-xs font-bold"
            style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
            {strings.selectAll}
          </button>
        </>
      )}

      {popup === 'TEXT' && (
        <>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <select
              value={settings.textFont}
              onChange={(e) => updateSettings({ textFont: e.target.value as TextFontChoice })}
              className="px-2 py-1.5 rounded-lg border outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            >
              <option value="NOTO_SANS_BENGALI">Noto Sans Bengali</option>
              <option value="HIND_SILIGURI">Hind Siliguri</option>
              <option value="PLUS_JAKARTA_SANS">Plus Jakarta Sans</option>
              <option value="JETBRAINS_MONO">JetBrains Mono</option>
              <option value="SOLAIMAN_STYLE">Solaiman</option>
              <option value="ARIAL_SANS">Arial / System</option>
            </select>
            <input
              type="number" min={10} max={72} value={settings.textSizeSp}
              onChange={(e) => updateSettings({ textSizeSp: Number(e.target.value) || 16 })}
              className="w-16 px-2 py-1.5 rounded-lg border outline-none tabular-nums"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            />
            {([
              ['B', settings.textBold, () => updateSettings({ textBold: !settings.textBold })],
              ['I', settings.textItalic, () => updateSettings({ textItalic: !settings.textItalic })],
              ['U', settings.textUnderline, () => updateSettings({ textUnderline: !settings.textUnderline })],
            ] as Array<[string, boolean, () => void]>).map(([label, on, fn]) => (
              <button key={label} type="button" onClick={fn} className="px-2.5 py-1.5 rounded-lg font-bold"
                style={{ background: on ? resolvedTheme.accent : resolvedTheme.surface2, color: on ? resolvedTheme.accentFg : resolvedTheme.text }}>
                {label}
              </button>
            ))}
          </div>
          <ChipRow
            options={[{ id: 'LEFT', label: 'Left' }, { id: 'CENTER', label: 'Center' }, { id: 'RIGHT', label: 'Right' }] as Array<{ id: TextAlignChoice; label: string }>}
            value={settings.textAlign} onPick={(v) => updateSettings({ textAlign: v })}
          />
          <ChipRow
            options={[{ id: 'TOP', label: 'Top' }, { id: 'MIDDLE', label: 'Middle' }, { id: 'BOTTOM', label: 'Bottom' }] as Array<{ id: TextVerticalAlign; label: string }>}
            value={settings.textVerticalAlign} onPick={(v) => updateSettings({ textVerticalAlign: v })}
          />
          <div className="text-xs font-semibold" style={{ color: resolvedTheme.muted }}>Text color</div>
          <SwatchRow colors={PresetInkPalette} value={settings.textColorArgb}
            onPick={(c) => c !== null && updateSettings({ textColorArgb: c })}
            onCustom={() => onOpenColorBoard('TEXT_COLOR')} />
          <div className="text-xs font-semibold" style={{ color: resolvedTheme.muted }}>{strings.textHighlightLabel}</div>
          <SwatchRow colors={PresetHighlighterPalette} value={settings.textHighlightColorArgb} allowNone
            onPick={(c) => updateSettings({ textHighlightColorArgb: c })}
            onCustom={() => onOpenColorBoard('TEXT_HIGHLIGHT')} />
          <div className="text-xs font-semibold" style={{ color: resolvedTheme.muted }}>{strings.boxBackgroundLabel}</div>
          <SwatchRow colors={PresetShapeFillPalette} value={settings.textBoxBgArgb} allowNone
            onPick={(c) => updateSettings({ textBoxBgArgb: c })}
            onCustom={() => onOpenColorBoard('TEXT_BG')} />
          <SliderRow label="Box background opacity" value={Math.round(settings.textBoxBgOpacity * 100)} min={0} max={100} suffix="%"
            onChange={(v) => updateSettings({ textBoxBgOpacity: v / 100 })} />
          <div className="text-xs font-semibold" style={{ color: resolvedTheme.muted }}>{strings.boxBorderLabel}</div>
          <SwatchRow colors={PresetInkPalette} value={settings.textBoxBorderColorArgb} allowNone
            onPick={(c) => updateSettings({ textBoxBorderColorArgb: c })}
            onCustom={() => onOpenColorBoard('TEXT_BORDER')} />
          <SliderRow label={strings.borderWidthLabel} value={settings.textBoxBorderWidth} min={0} max={8} step={0.5}
            onChange={(v) => updateSettings({ textBoxBorderWidth: v })} />
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => onInsertTool('TEXT_BOX')}
              className="py-2 rounded-xl text-xs font-bold"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
              Tap page to place text
            </button>
            <button type="button" onClick={() => onInsertTool('STICKY_NOTE')}
              className="py-2 rounded-xl text-xs font-bold"
              style={{ background: resolvedTheme.surface2, color: resolvedTheme.text }}>
              Sticky note
            </button>
          </div>
        </>
      )}

      {popup === 'SHAPE' && (
        <>
          <div className="grid grid-cols-6 gap-1.5">
            {ALL_SHAPE_KINDS.map((k) => (
              <button
                key={k} type="button" title={k.replace(/_/g, ' ')}
                onClick={() => updateSettings({ shapeKind: k })}
                className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg transition active:scale-95"
                style={{
                  background: settings.shapeKind === k ? resolvedTheme.dockActiveBg : resolvedTheme.surface2,
                  color: settings.shapeKind === k ? resolvedTheme.accent : resolvedTheme.text,
                }}
              >
                <ShapeSvgPreview kind={k} size={22} />
                <span className="text-[8px] font-semibold leading-none text-center">{k.replace(/_/g, ' ')}</span>
              </button>
            ))}
          </div>
          <ChipRow
            options={[{ id: 'SOLID', label: 'Solid' }, { id: 'DASHED', label: 'Dashed' }, { id: 'DOTTED', label: 'Dotted' }] as Array<{ id: StrokeDashStyle; label: string }>}
            value={settings.shapeDash} onPick={(v) => updateSettings({ shapeDash: v })}
          />
          <div className="text-xs font-semibold" style={{ color: resolvedTheme.muted }}>Stroke color</div>
          <SwatchRow colors={PresetInkPalette} value={settings.shapeColorArgb}
            onPick={(c) => c !== null && updateSettings({ shapeColorArgb: c })}
            onCustom={() => onOpenColorBoard('SHAPE_STROKE')} />
          <div className="text-xs font-semibold" style={{ color: resolvedTheme.muted }}>Fill color</div>
          <SwatchRow colors={PresetShapeFillPalette} value={settings.shapeFillArgb} allowNone
            onPick={(c) => updateSettings({ shapeFillArgb: c })}
            onCustom={() => onOpenColorBoard('SHAPE_FILL')} />
          <SliderRow label="Stroke width" value={settings.shapeWidth} min={1} max={16} step={0.5}
            onChange={(v) => updateSettings({ shapeWidth: v })} />
          <SliderRow label={strings.fillOpacityLabel} value={Math.round(settings.shapeFillOpacity * 100)} min={0} max={100} suffix="%"
            onChange={(v) => updateSettings({ shapeFillOpacity: v / 100 })} />
        </>
      )}

      {popup === 'INSERT' && (
        <div className="grid grid-cols-3 gap-1.5">
          {insertItems.map((item) => (
            <button
              key={item.label} type="button"
              onClick={() => {
                if (item.tool === 'BACKGROUND') onOpenBackground();
                else if (item.tool === 'TREASURE') onOpenTreasureBox();
                else if (item.tool === 'RECORD') onStartClassRecording();
                else onInsertTool(item.tool);
              }}
              className="py-2.5 px-1 rounded-xl text-xs font-bold transition active:scale-95"
              style={{ background: resolvedTheme.surface2, color: resolvedTheme.text }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ================================================================== */
/* Additional editor dialogs (Android EditorSecondaryDialogs /        */
/* EditorPanels / DialogsAndSheets equivalents)                        */
/* ================================================================== */

function ModalShell({
  title, onClose, children, wide = false,
}: {
  title: string; onClose: () => void; children: React.ReactNode; wide?: boolean;
}) {
  const { resolvedTheme } = useApp();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${wide ? 'max-w-lg' : 'max-w-md'} rounded-2xl p-4 shadow-2xl border space-y-3 max-h-[90vh] overflow-y-auto`}
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">{title}</span>
          <button type="button" onClick={onClose} className="p-1 rounded-lg" aria-label="Close">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmModal({
  open, title, message, confirmLabel, danger = false, onConfirm, onClose,
}: {
  open: boolean; title: string; message: string; confirmLabel: string; danger?: boolean;
  onConfirm: () => void; onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  if (!open) return null;
  return (
    <ModalShell title={title} onClose={onClose}>
      <p className="text-xs leading-relaxed" style={{ color: resolvedTheme.muted }}>{message}</p>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs font-semibold"
          style={{ background: resolvedTheme.surface2 }}>
          {strings.cancel}
        </button>
        <button type="button" onClick={() => { onConfirm(); onClose(); }}
          className="px-4 py-1.5 rounded-xl text-xs font-bold"
          style={danger
            ? { background: '#dc2626', color: '#fff' }
            : { background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
          {confirmLabel}
        </button>
      </div>
    </ModalShell>
  );
}

export function GoToPageModal({
  open, pageCount, currentPage, onGo, onClose,
}: {
  open: boolean; pageCount: number; currentPage: number;
  onGo: (pageIndex: number) => void; onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  const [value, setValue] = useState(currentPage + 1);
  useEffect(() => { if (open) setValue(currentPage + 1); }, [open, currentPage]);
  if (!open) return null;
  const clamp = (n: number) => Math.max(1, Math.min(pageCount, n || 1));
  return (
    <ModalShell title={strings.goToPage} onClose={onClose}>
      <div className="flex items-center gap-2 text-xs">
        <input
          type="number" min={1} max={pageCount} value={value} autoFocus
          onChange={(e) => setValue(Number(e.target.value))}
          onKeyDown={(e) => { if (e.key === 'Enter') { onGo(clamp(value) - 1); onClose(); } }}
          className="flex-1 px-3 py-2 rounded-xl border outline-none tabular-nums"
          style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
        />
        <span style={{ color: resolvedTheme.muted }}>/ {pageCount}</span>
      </div>
      <input type="range" min={1} max={pageCount} value={clamp(value)}
        onChange={(e) => setValue(Number(e.target.value))} className="w-full" />
      <div className="flex flex-wrap gap-1.5">
        {[1, Math.ceil(pageCount / 4), Math.ceil(pageCount / 2), Math.ceil((3 * pageCount) / 4), pageCount]
          .filter((v, i, a) => a.indexOf(v) === i)
          .map((p) => (
            <button key={p} type="button" onClick={() => { onGo(p - 1); onClose(); }}
              className="px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums"
              style={{ background: resolvedTheme.surface2 }}>
              P.{p}
            </button>
          ))}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs font-semibold"
          style={{ background: resolvedTheme.surface2 }}>{strings.cancel}</button>
        <button type="button" onClick={() => { onGo(clamp(value) - 1); onClose(); }}
          className="px-4 py-1.5 rounded-xl text-xs font-bold"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>{strings.goToPage}</button>
      </div>
    </ModalShell>
  );
}

export function ImageSourceModal({
  open, onPickFile, onClose,
}: {
  open: boolean; onPickFile: (file: File) => void; onClose: () => void;
}) {
  const { resolvedTheme } = useApp();
  const galleryRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);
  const [url, setUrl] = useState('');
  if (!open) return null;
  const pick = (f: File | undefined) => { if (f) { onPickFile(f); onClose(); } };
  return (
    <ModalShell title="Insert image" onClose={onClose}>
      <input ref={galleryRef} type="file" accept="image/*" className="hidden"
        onChange={(e) => pick(e.target.files?.[0])} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden"
        onChange={(e) => pick(e.target.files?.[0])} />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => galleryRef.current?.click()}
          className="py-3 rounded-xl text-xs font-bold"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
          Gallery / Files
        </button>
        <button type="button" onClick={() => cameraRef.current?.click()}
          className="py-3 rounded-xl text-xs font-bold"
          style={{ background: resolvedTheme.surface2 }}>
          Camera photo
        </button>
      </div>
      <div className="flex gap-1.5">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="…or paste image URL"
          className="flex-1 min-w-0 px-3 py-2 rounded-xl border text-xs outline-none"
          style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
        <button
          type="button"
          disabled={!url.trim()}
          className="px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-40"
          style={{ background: resolvedTheme.surface2 }}
          onClick={async () => {
            try {
              const res = await fetch(url.trim());
              const blob = await res.blob();
              pick(new File([blob], 'web-image', { type: blob.type || 'image/png' }));
            } catch {
              /* CORS or network failure: leave modal open */
            }
          }}
        >
          Fetch
        </button>
      </div>
    </ModalShell>
  );
}

export function SplitDocPickerModal({
  open, excludeDocId, onPick, onClose,
}: {
  open: boolean; excludeDocId: string;
  onPick: (doc: DocumentEntity) => void; onClose: () => void;
}) {
  const { resolvedTheme, strings, documents } = useApp();
  const [query, setQuery] = useState('');
  if (!open) return null;
  const list = documents.filter(
    (d) => d.id !== excludeDocId && !d.deletedAt && d.name.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <ModalShell title={strings.splitScreenMode} onClose={onClose} wide>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={strings.searchPlaceholder}
        className="w-full px-3 py-2 rounded-xl border text-xs outline-none"
        style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
      <div className="max-h-72 overflow-y-auto space-y-1.5">
        {list.length === 0 && (
          <div className="text-xs text-center py-6" style={{ color: resolvedTheme.muted }}>
            No other documents in the library
          </div>
        )}
        {list.map((d) => (
          <button key={d.id} type="button" onClick={() => { onPick(d); onClose(); }}
            className="w-full flex items-center gap-2.5 p-2 rounded-xl text-left"
            style={{ background: resolvedTheme.surface2 }}>
            {d.thumbDataUrl
              ? <img src={d.thumbDataUrl} alt="" className="w-9 h-11 object-cover rounded-md border" style={{ borderColor: resolvedTheme.border }} />
              : <span className="w-9 h-11 rounded-md" style={{ background: resolvedTheme.border }} />}
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-bold truncate">{d.name}</span>
              <span className="block text-[11px] tabular-nums" style={{ color: resolvedTheme.muted }}>
                {d.pageCount} pages • {formatFileSize(d.sizeBytes)}
              </span>
            </span>
          </button>
        ))}
      </div>
    </ModalShell>
  );
}

export function MergeImportModal({
  open, pageCount, currentPage, onImport, onClose,
}: {
  open: boolean; pageCount: number; currentPage: number;
  onImport: (file: File, insertAt: number) => void; onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [position, setPosition] = useState<'BEFORE' | 'AFTER' | 'END'>('AFTER');
  if (!open) return null;
  const insertAt = position === 'BEFORE' ? currentPage : position === 'AFTER' ? currentPage + 1 : pageCount;
  return (
    <ModalShell title={strings.addPdfMerge} onClose={onClose}>
      <input
        ref={fileRef} type="file" accept="application/pdf,image/*" className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) { onImport(f, insertAt); onClose(); }
        }}
      />
      <ChipRow
        options={[
          { id: 'BEFORE', label: `Before page ${currentPage + 1}` },
          { id: 'AFTER', label: `After page ${currentPage + 1}` },
          { id: 'END', label: 'At end' },
        ]}
        value={position} onPick={setPosition}
      />
      <button type="button" onClick={() => fileRef.current?.click()}
        className="w-full py-3 rounded-xl text-xs font-bold"
        style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
        Choose PDF or image to merge in
      </button>
    </ModalShell>
  );
}

export function FileInfoModal({
  open, doc, annotationCount, onSaveMeta, onClose,
}: {
  open: boolean; doc: DocumentEntity; annotationCount: number;
  onSaveMeta: (patch: Partial<DocumentEntity>) => void; onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  const [name, setName] = useState(doc.name);
  const [notes, setNotes] = useState(doc.notes ?? '');
  const [reminder, setReminder] = useState(
    doc.reminderAt ? new Date(doc.reminderAt).toISOString().slice(0, 16) : '',
  );
  useEffect(() => {
    if (open) {
      setName(doc.name);
      setNotes(doc.notes ?? '');
      setReminder(doc.reminderAt ? new Date(doc.reminderAt).toISOString().slice(0, 16) : '');
    }
  }, [open, doc]);
  if (!open) return null;
  const rows: Array<[string, string]> = [
    ['Pages', String(doc.pageCount)],
    ['Size', formatFileSize(doc.sizeBytes)],
    ['Annotations', String(annotationCount)],
    ['Created', new Date(doc.createdAt).toLocaleString()],
    ['Updated', new Date(doc.updatedAt).toLocaleString()],
    ['Last opened page', String((doc.lastOpenedPage ?? 0) + 1)],
    ['Origin', doc.originType],
    ['Read-only', doc.isReadOnly ? 'Yes' : 'No'],
  ];
  return (
    <ModalShell title={strings.pageProperties} onClose={onClose} wide>
      <div className="space-y-1 text-xs">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 py-1 border-b last:border-0" style={{ borderColor: resolvedTheme.border }}>
            <span style={{ color: resolvedTheme.muted }}>{k}</span>
            <span className="font-semibold text-right tabular-nums">{v}</span>
          </div>
        ))}
      </div>
      <label className="block text-xs font-semibold" style={{ color: resolvedTheme.muted }}>
        {strings.rename}
        <input value={name} onChange={(e) => setName(e.target.value)}
          className="mt-1 w-full px-3 py-2 rounded-xl border outline-none text-sm font-normal"
          style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
      </label>
      <label className="block text-xs font-semibold" style={{ color: resolvedTheme.muted }}>
        {strings.tagsAndNotes}
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
          className="mt-1 w-full px-3 py-2 rounded-xl border outline-none text-sm font-normal resize-y"
          style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
      </label>
      <label className="block text-xs font-semibold" style={{ color: resolvedTheme.muted }}>
        {strings.setReminder}
        <input type="datetime-local" value={reminder} onChange={(e) => setReminder(e.target.value)}
          className="mt-1 w-full px-3 py-2 rounded-xl border outline-none text-sm font-normal"
          style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs font-semibold"
          style={{ background: resolvedTheme.surface2 }}>{strings.cancel}</button>
        <button
          type="button"
          onClick={() => {
            onSaveMeta({
              name: name.trim() || doc.name,
              notes,
              reminderAt: reminder ? new Date(reminder).getTime() : null,
            });
            onClose();
          }}
          className="px-4 py-1.5 rounded-xl text-xs font-bold"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
        >
          {strings.save}
        </button>
      </div>
    </ModalShell>
  );
}

export function CommentsModal({
  open, annotations, onJump, onEdit, onDelete, onClose,
}: {
  open: boolean; annotations: PageAnnotation[];
  onJump: (ann: PageAnnotation) => void;
  onEdit: (ann: PageAnnotation) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const { resolvedTheme } = useApp();
  if (!open) return null;
  const comments = annotations
    .filter((a) => (a.type === 'STICKY_NOTE' || a.type === 'TEXT_BOX') && a.text.trim())
    .sort((a, b) => a.pageIndex - b.pageIndex || a.createdAt - b.createdAt);
  return (
    <ModalShell title="Comments & notes" onClose={onClose} wide>
      <div className="max-h-80 overflow-y-auto space-y-1.5">
        {comments.length === 0 && (
          <div className="text-xs text-center py-6" style={{ color: resolvedTheme.muted }}>
            No text boxes or sticky notes yet
          </div>
        )}
        {comments.map((a) => (
          <div key={a.id} className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: resolvedTheme.surface2 }}>
            <button type="button" onClick={() => { onJump(a); onClose(); }} className="flex-1 min-w-0 text-left">
              <span className="block text-[11px] font-bold" style={{ color: resolvedTheme.accent }}>
                {a.type === 'STICKY_NOTE' ? 'Sticky' : 'Text'} • Page {a.pageIndex + 1}
              </span>
              <span className="block text-xs whitespace-pre-wrap break-words">{a.text}</span>
            </button>
            <button type="button" onClick={() => { onEdit(a); onClose(); }}
              className="px-2 py-1 rounded-lg text-[11px] font-bold shrink-0"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
              Edit
            </button>
            <button type="button" onClick={() => onDelete(a.id)} className="p-1 text-rose-500 shrink-0" aria-label="Delete comment">
              <Trash2 size={13} />
            </button>
          </div>
        ))}
      </div>
    </ModalShell>
  );
}

export function StudySummaryModal({
  open, documentId, annotationCount, bookmarkCount, onClose,
}: {
  open: boolean; documentId: string; annotationCount: number; bookmarkCount: number; onClose: () => void;
}) {
  const { resolvedTheme, strings, flashcards, updateFlashcardStatus, studySessions } = useApp();
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  if (!open) return null;
  const cards = flashcards.filter((f) => f.documentId === documentId);
  const sessions = studySessions.filter((s) => s.documentId === documentId);
  const totalSec = sessions.reduce((sum, s) => sum + s.durationSeconds, 0);
  const card = cards.length ? cards[Math.min(idx, cards.length - 1)] : null;
  return (
    <ModalShell title={strings.studySummary} onClose={onClose} wide>
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        {[
          [String(annotationCount), 'Annotations'],
          [String(bookmarkCount), 'Bookmarks'],
          [`${Math.round(totalSec / 60)} min`, 'Study time'],
        ].map(([v, l]) => (
          <div key={l} className="p-2.5 rounded-xl" style={{ background: resolvedTheme.surface2 }}>
            <div className="font-extrabold text-sm tabular-nums">{v}</div>
            <div style={{ color: resolvedTheme.muted }}>{l}</div>
          </div>
        ))}
      </div>
      <div className="text-xs font-bold">{strings.flashcards} ({cards.length})</div>
      {!card ? (
        <div className="text-xs text-center py-4" style={{ color: resolvedTheme.muted }}>
          No flashcards for this document yet — generate them from the AI assistant.
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="w-full min-h-28 p-4 rounded-2xl border text-sm font-semibold whitespace-pre-wrap"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
          >
            {flipped ? card.answer : card.question}
            <span className="block mt-2 text-[11px] font-normal" style={{ color: resolvedTheme.muted }}>
              {strings.flipCard} • {Math.min(idx, cards.length - 1) + 1}/{cards.length} • {card.status}
            </span>
          </button>
          <div className="flex gap-1.5">
            <button type="button" className="flex-1 py-2 rounded-xl text-xs font-bold bg-rose-600 text-white"
              onClick={() => { void updateFlashcardStatus(card.id, 'UNKNOWN'); setFlipped(false); setIdx((i) => (i + 1) % cards.length); }}>
              {strings.dontKnow}
            </button>
            <button type="button" className="flex-1 py-2 rounded-xl text-xs font-bold"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
              onClick={() => { void updateFlashcardStatus(card.id, 'KNOWN'); setFlipped(false); setIdx((i) => (i + 1) % cards.length); }}>
              {strings.knowIt}
            </button>
          </div>
        </>
      )}
    </ModalShell>
  );
}

export interface PdfFormFieldInfo {
  name: string;
  kind: 'TEXT' | 'CHECKBOX' | 'DROPDOWN' | 'RADIO' | 'OTHER';
  value: string;
  options?: string[];
}

export function FormFieldsModal({
  open, fields, onFill, onClose,
}: {
  open: boolean; fields: PdfFormFieldInfo[];
  onFill: (values: Record<string, string>) => void; onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  const [draft, setDraft] = useState<Record<string, string>>({});
  useEffect(() => {
    if (open) setDraft(Object.fromEntries(fields.map((f) => [f.name, f.value])));
  }, [open, fields]);
  if (!open) return null;
  return (
    <ModalShell title="PDF form fields" onClose={onClose} wide>
      {fields.length === 0 ? (
        <div className="text-xs text-center py-6" style={{ color: resolvedTheme.muted }}>
          This PDF has no fillable form fields.
        </div>
      ) : (
        <>
          <div className="max-h-80 overflow-y-auto space-y-2.5">
            {fields.map((f) => (
              <label key={f.name} className="block text-xs font-semibold" style={{ color: resolvedTheme.muted }}>
                {f.name} <span className="font-normal">({f.kind.toLowerCase()})</span>
                {f.kind === 'CHECKBOX' ? (
                  <span className="mt-1 flex">
                    <input
                      type="checkbox"
                      checked={draft[f.name] === 'true'}
                      onChange={(e) => setDraft({ ...draft, [f.name]: e.target.checked ? 'true' : 'false' })}
                      className="w-5 h-5"
                    />
                  </span>
                ) : f.kind === 'DROPDOWN' || f.kind === 'RADIO' ? (
                  <select
                    value={draft[f.name] ?? ''}
                    onChange={(e) => setDraft({ ...draft, [f.name]: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border outline-none font-normal"
                    style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
                  >
                    <option value="">—</option>
                    {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                ) : (
                  <input
                    value={draft[f.name] ?? ''}
                    onChange={(e) => setDraft({ ...draft, [f.name]: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl border outline-none font-normal"
                    style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
                  />
                )}
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs font-semibold"
              style={{ background: resolvedTheme.surface2 }}>{strings.cancel}</button>
            <button type="button" onClick={() => { onFill(draft); onClose(); }}
              className="px-4 py-1.5 rounded-xl text-xs font-bold"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
              Fill & save into PDF
            </button>
          </div>
        </>
      )}
    </ModalShell>
  );
}

export function OcrTextModal({
  open, pageIndex, text, onClose,
}: {
  open: boolean; pageIndex: number; text: string; onClose: () => void;
}) {
  const { resolvedTheme, strings, settings, notify } = useApp();
  if (!open) return null;
  return (
    <ModalShell title={`${strings.ocrPage} — Page ${pageIndex + 1}`} onClose={onClose} wide>
      <div className="p-3 rounded-xl text-xs whitespace-pre-wrap max-h-72 overflow-y-auto leading-relaxed border"
        style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}>
        {text.trim() || 'No embedded text found on this page (scanned image page).'}
      </div>
      <div className="flex gap-1.5">
        <button type="button" className="flex-1 py-2 rounded-xl text-xs font-bold"
          style={{ background: resolvedTheme.surface2 }}
          onClick={() => {
            void navigator.clipboard?.writeText(text).then(
              () => notify('Page text copied.', 'success'),
              () => notify('Clipboard unavailable.', 'error'),
            );
          }}>
          Copy text
        </button>
        <button type="button" className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
          onClick={() => speakText(text, settings.language)}>
          <Volume2 size={14} /> {strings.readAloudTts}
        </button>
        <button type="button" className="px-3 py-2 rounded-xl text-xs font-bold"
          style={{ background: resolvedTheme.surface2 }} onClick={() => stopSpeaking()}>
          Stop
        </button>
      </div>
    </ModalShell>
  );
}

export function DecorationsModal({
  open, onApply, onClose,
}: {
  open: boolean;
  onApply: (opts: { pageNumbers: boolean; headerText: string; footerText: string; watermarkText: string }) => void;
  onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  const [pageNumbers, setPageNumbers] = useState(true);
  const [headerText, setHeaderText] = useState('');
  const [footerText, setFooterText] = useState('');
  const [watermarkText, setWatermarkText] = useState('');
  if (!open) return null;
  const inputCls = 'mt-1 w-full px-3 py-2 rounded-xl border outline-none font-normal';
  const inputStyle = { background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text };
  return (
    <ModalShell title="Header, footer & watermark" onClose={onClose}>
      <ToggleRow label="Page numbers" value={pageNumbers} onChange={setPageNumbers} />
      <label className="block text-xs font-semibold" style={{ color: resolvedTheme.muted }}>
        Header text
        <input value={headerText} onChange={(e) => setHeaderText(e.target.value)} className={inputCls} style={inputStyle} />
      </label>
      <label className="block text-xs font-semibold" style={{ color: resolvedTheme.muted }}>
        Footer text
        <input value={footerText} onChange={(e) => setFooterText(e.target.value)} className={inputCls} style={inputStyle} />
      </label>
      <label className="block text-xs font-semibold" style={{ color: resolvedTheme.muted }}>
        Watermark text
        <input value={watermarkText} onChange={(e) => setWatermarkText(e.target.value)} className={inputCls} style={inputStyle} />
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs font-semibold"
          style={{ background: resolvedTheme.surface2 }}>{strings.cancel}</button>
        <button type="button" onClick={() => { onApply({ pageNumbers, headerText, footerText, watermarkText }); onClose(); }}
          className="px-4 py-1.5 rounded-xl text-xs font-bold"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
          Apply to all pages
        </button>
      </div>
    </ModalShell>
  );
}

export function ShapeEditModal({
  open, annotation, onSave, onClose,
}: {
  open: boolean; annotation: PageAnnotation | null;
  onSave: (updated: PageAnnotation) => void; onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  const [draft, setDraft] = useState<PageAnnotation | null>(annotation);
  useEffect(() => { if (open) setDraft(annotation); }, [open, annotation]);
  if (!open || !draft) return null;
  const kind = draft.shapeKind ?? 'RECTANGLE';
  return (
    <ModalShell title="Edit shape" onClose={onClose} wide>
      <div className="grid grid-cols-6 gap-1.5 max-h-44 overflow-y-auto">
        {ALL_SHAPE_KINDS.map((k) => (
          <button key={k} type="button" title={k.replace(/_/g, ' ')}
            onClick={() => setDraft({ ...draft, shapeKind: k })}
            className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg"
            style={{
              background: kind === k ? resolvedTheme.dockActiveBg : resolvedTheme.surface2,
              color: kind === k ? resolvedTheme.accent : resolvedTheme.text,
            }}>
            <ShapeSvgPreview kind={k} size={22} />
            <span className="text-[8px] font-semibold leading-none text-center">{k.replace(/_/g, ' ')}</span>
          </button>
        ))}
      </div>
      <ChipRow
        options={[{ id: 'SOLID', label: 'Solid' }, { id: 'DASHED', label: 'Dashed' }, { id: 'DOTTED', label: 'Dotted' }] as Array<{ id: StrokeDashStyle; label: string }>}
        value={draft.dashStyle ?? 'SOLID'} onPick={(v) => setDraft({ ...draft, dashStyle: v })}
      />
      <div className="text-xs font-semibold" style={{ color: resolvedTheme.muted }}>Stroke color</div>
      <SwatchRow colors={PresetInkPalette} value={draft.colorArgb}
        onPick={(c) => c !== null && setDraft({ ...draft, colorArgb: c })} />
      <div className="text-xs font-semibold" style={{ color: resolvedTheme.muted }}>Fill color</div>
      <SwatchRow colors={PresetShapeFillPalette} value={draft.fillColorArgb ?? null} allowNone
        onPick={(c) => setDraft({ ...draft, fillColorArgb: c })} />
      <SliderRow label="Stroke width" value={draft.strokeWidth} min={1} max={16} step={0.5}
        onChange={(v) => setDraft({ ...draft, strokeWidth: v })} />
      <SliderRow label={strings.overallOpacityLabel} value={Math.round(draft.opacity * 100)} min={10} max={100} suffix="%"
        onChange={(v) => setDraft({ ...draft, opacity: v / 100 })} />
      <SliderRow label={strings.fillOpacityLabel} value={Math.round((draft.fillOpacity ?? 0.25) * 100)} min={0} max={100} suffix="%"
        onChange={(v) => setDraft({ ...draft, fillOpacity: v / 100 })} />
      <div className="grid grid-cols-3 gap-1.5">
        {ShapeGeometryRules.supportsCenterPoint(kind) && (
          <ToggleRow label={strings.centerPointLabel} value={Boolean(draft.showCenterPoint)}
            onChange={(v) => setDraft({ ...draft, showCenterPoint: v })} />
        )}
        {ShapeGeometryRules.supportsIncircle(kind) && (
          <ToggleRow label={strings.incircleLabel} value={Boolean(draft.showIncircle)}
            onChange={(v) => setDraft({ ...draft, showIncircle: v })} />
        )}
        {ShapeGeometryRules.supportsCircumcircle(kind) && (
          <ToggleRow label={strings.circumcircleLabel} value={Boolean(draft.showCircumcircle)}
            onChange={(v) => setDraft({ ...draft, showCircumcircle: v })} />
        )}
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-xl text-xs font-semibold"
          style={{ background: resolvedTheme.surface2 }}>{strings.cancel}</button>
        <button type="button" onClick={() => { onSave(draft); onClose(); }}
          className="px-4 py-1.5 rounded-xl text-xs font-bold"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>{strings.save}</button>
      </div>
    </ModalShell>
  );
}

export interface ClassRecordingResult {
  url: string;
  name: string;
  createdAt: number;
  durationSec: number;
}

export function RecordingSetupModal({
  open, cleanMode, onCleanModeChange, recordings, onFinished, onClose,
}: {
  open: boolean;
  cleanMode: boolean;
  onCleanModeChange: (v: boolean) => void;
  recordings: ClassRecordingResult[];
  onFinished: (r: ClassRecordingResult) => void;
  onClose: () => void;
}) {
  const { resolvedTheme, strings, notify } = useApp();
  const [withMic, setWithMic] = useState(true);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sec, setSec] = useState(0);
  const mrRef = useRef<MediaRecorder | null>(null);
  const streamsRef = useRef<MediaStream[]>([]);
  const startedRef = useRef(0);

  useEffect(() => {
    if (!recording || paused) return;
    const t = setInterval(() => setSec(Math.floor((Date.now() - startedRef.current) / 1000)), 500);
    return () => clearInterval(t);
  }, [recording, paused]);

  if (!open) return null;

  const start = async () => {
    const canvases = document.querySelectorAll<HTMLCanvasElement>('canvas');
    const canvas = canvases[canvases.length - 1];
    if (!canvas || typeof canvas.captureStream !== 'function') {
      notify('Canvas recording not supported in this browser', 'error');
      return;
    }
    try {
      const tracks: MediaStreamTrack[] = [...canvas.captureStream(24).getVideoTracks()];
      if (withMic) {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamsRef.current.push(mic);
        tracks.push(...mic.getAudioTracks());
      }
      const mr = new MediaRecorder(new MediaStream(tracks), { mimeType: 'video/webm' });
      const chunks: Blob[] = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      mr.onstop = () => {
        streamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
        streamsRef.current = [];
        const blob = new Blob(chunks, { type: 'video/webm' });
        const name = `slate_class_${new Date().toISOString().replace(/[:.]/g, '-')}.webm`;
        onFinished({
          url: URL.createObjectURL(blob), name,
          createdAt: Date.now(),
          durationSec: Math.floor((Date.now() - startedRef.current) / 1000),
        });
        downloadBlob(blob, name);
        notify('Class recording downloaded (.webm)', 'success');
      };
      startedRef.current = Date.now();
      setSec(0);
      mr.start();
      mrRef.current = mr;
      setRecording(true);
      setPaused(false);
    } catch {
      notify('Could not start recording (mic permission?)', 'error');
    }
  };

  const stop = () => {
    mrRef.current?.stop();
    mrRef.current = null;
    setRecording(false);
    setPaused(false);
  };

  return (
    <ModalShell title={strings.classRecordingLabel} onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-1.5">
        <ToggleRow label="Microphone" value={withMic} onChange={setWithMic} />
        <ToggleRow label="Clean record mode (hide bars)" value={cleanMode} onChange={onCleanModeChange} />
      </div>
      <div className="flex gap-1.5">
        {!recording ? (
          <button type="button" onClick={() => void start()}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-rose-600 text-white">
            ● Start recording
          </button>
        ) : (
          <>
            <button type="button"
              onClick={() => {
                if (paused) { mrRef.current?.resume(); setPaused(false); }
                else { mrRef.current?.pause(); setPaused(true); }
              }}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold"
              style={{ background: resolvedTheme.surface2 }}>
              {paused ? 'Resume' : 'Pause'} • {sec}s
            </button>
            <button type="button" onClick={stop}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-rose-600 text-white">
              ■ Stop & download
            </button>
          </>
        )}
      </div>
      {recordings.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-xs font-bold">Recordings this session</div>
          {recordings.map((r) => (
            <div key={r.url} className="flex items-center justify-between gap-2 p-2 rounded-xl text-xs"
              style={{ background: resolvedTheme.surface2 }}>
              <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
              <span className="tabular-nums" style={{ color: resolvedTheme.muted }}>{r.durationSec}s</span>
              <a href={r.url} download={r.name} className="p-1" aria-label={`Download ${r.name}`}>
                <Download size={14} />
              </a>
            </div>
          ))}
        </div>
      )}
    </ModalShell>
  );
}

export function TeleprompterOverlay({
  open, onClose,
}: {
  open: boolean; onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [speed, setSpeed] = useState(30);
  const [playing, setPlaying] = useState(false);
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setOffset((o) => o + speed / 20), 50);
    return () => clearInterval(t);
  }, [playing, speed]);
  if (!open) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-40 bg-black/85 text-white p-4 space-y-2">
      <div className="flex items-center gap-2">
        <span className="font-bold text-sm flex-1">Teleprompter</span>
        <label className="text-xs flex items-center gap-1">
          Speed
          <input type="range" min={5} max={90} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
        </label>
        <button type="button" onClick={() => { setOffset(0); setPlaying((p) => !p); }}
          className="px-3 py-1.5 rounded-lg bg-white text-black text-xs font-bold">
          {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" onClick={() => { setPlaying(false); onClose(); }} className="p-1.5" aria-label="Close teleprompter">
          <X size={16} />
        </button>
      </div>
      {playing ? (
        <div className="h-36 overflow-hidden relative">
          <div className="text-2xl font-bold leading-snug whitespace-pre-wrap absolute inset-x-0"
            style={{ transform: `translateY(${-offset}px)` }}>
            {text || 'Paste your script first.'}
          </div>
        </div>
      ) : (
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4}
          placeholder="Paste teleprompter script…"
          className="w-full p-3 rounded-xl bg-white/10 border border-white/25 outline-none text-sm resize-y" />
      )}
    </div>
  );
}
