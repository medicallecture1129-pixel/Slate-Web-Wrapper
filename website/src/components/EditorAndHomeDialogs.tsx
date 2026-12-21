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
  NotebookCoverStyle,
  PageAnnotation,
  PageLayoutConfig,
  PageOrientation,
  PageSizeOption,
  PageTemplate,
  PdfTocEntry,
  StampKind,
  TextFontChoice,
  VersionSnapshotEntity,
} from '../types/models';
import { argbToCss } from '../theme/themes';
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
              onSave({ ...annotation, text, fontChoice, fontSizeSp, isBold, isItalic, isUnderline });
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
            ctx.strokeStyle = '#0f172a';
            ctx.lineWidth = 4;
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

  useEffect(() => {
    if (annotation) {
      setB(annotation.imageBrightness ?? 100);
      setC(annotation.imageContrast ?? 100);
      setS(annotation.imageSaturation ?? 100);
      setRad(annotation.imageCornerRadiusDp ?? 0);
      setBw(annotation.imageBorderWidthDp ?? 0);
      setCropL(annotation.cropLeft ?? 0);
      setCropR(annotation.cropRight ?? 1);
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
  const { resolvedTheme, strings } = useApp();
  const [recording, setRecording] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [title, setTitle] = useState(`Voice Note P${pageIndex + 1}`);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTsRef = useRef(0);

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
      // ignore permission denied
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
