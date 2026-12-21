import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppSettings,
  EditorTool,
  PageAnnotation,
  PageBackgroundSpec,
  PdfSearchHit,
  ShapeGeometryRules,
  ShapeKind,
  StrokePoint,
} from '../types/models';
import { drawPageBackgroundOnCanvas, drawSingleAnnotationOnCanvas } from '../services/canvasDraw';
import { renderPdfPageToCanvas } from '../services/pdfEngine';
import { argbToCss } from '../theme/themes';
import { uid } from '../services/db';
import { STAMP_OPTIONS, STICKER_BADGES, STICKER_MATH_SYMBOLS, STICKER_SYMBOLS, isEmojiSticker } from './ResourceLibrary';
import type { StampKind } from '../types/models';

/** PDF text span (Android PdfTextSpan) for text-snap highlighter modes. */
export interface CanvasTextSpan {
  text: string;
  pageIndex: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type CanvasSelectionMode = 'BOX' | 'LASSO' | 'STROKE';

interface AnnotationCanvasProps {
  pdfBytes: Uint8Array;
  pageIndex: number;
  aspectRatio: number; // width / height
  annotations: PageAnnotation[];
  background?: PageBackgroundSpec;
  searchHits: PdfSearchHit[];
  activeSearchOccurrence: number | null;
  activeTool: EditorTool;
  settings: AppSettings;
  readOnly: boolean;
  nightMode: boolean;
  gridSnap: boolean;
  showRuler: boolean;
  showProtractor: boolean;
  zoom: number;
  panOffset: { x: number; y: number };
  onPanOffsetChange: (offset: { x: number; y: number }) => void;
  selectedIds: string[];
  onSelectIds: (ids: string[]) => void;
  onAddAnnotation: (ann: PageAnnotation) => void;
  onUpdateAnnotations: (updater: (prev: PageAnnotation[]) => PageAnnotation[], pushHistory?: boolean) => void;
  onDeleteAnnotationsById: (ids: string[]) => void;
  onEditTextAnnotation: (ann: PageAnnotation) => void;
  onEditImageAnnotation: (ann: PageAnnotation) => void;
  onActivateLink: (ann: PageAnnotation) => void;
  onPlayVoiceNote: (ann: PageAnnotation) => void;
  onEyedropColor: (argb: number) => void;
  onRequestPlaceAt?: (normX: number, normY: number) => boolean;
  // Additive optional props (Android InteractivePdfPageCanvas parity).
  selectionMode?: CanvasSelectionMode;
  textSpans?: CanvasTextSpan[];
  shapeAutoMode?: boolean;
  presentationMode?: boolean;
  hasAnnotationClipboard?: boolean;
  onPasteAtPosition?: (normX: number, normY: number) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onZoomChange?: (zoom: number) => void;
  onLiveStrokeChanged?: (pageIndex: number, ann: PageAnnotation | null) => void;
  onWritingActiveChanged?: (active: boolean) => void;
  onSelectionBoundsChanged?: (pageIndex: number, bounds: { left: number; top: number; right: number; bottom: number } | null) => void;
  audioOffsetProvider?: () => number | null;
  onStrokeCreated?: (audioOffsetMs: number | null) => void;
}

interface LaserPoint {
  x: number;
  y: number;
  ts: number;
}

type Bounds = { left: number; top: number; right: number; bottom: number };

type DragInteraction =
  | { kind: 'PAN'; startClientX: number; startClientY: number; startPanX: number; startPanY: number }
  | { kind: 'DRAW_STROKE'; points: StrokePoint[] }
  | { kind: 'TEXT_HIGHLIGHT'; startX: number; startY: number; curX: number; curY: number }
  | { kind: 'DRAW_SHAPE'; startX: number; startY: number; curX: number; curY: number }
  | { kind: 'SELECT_MARQUEE'; points: StrokePoint[]; mode: CanvasSelectionMode; additive: boolean; baseIds: string[] }
  | { kind: 'MOVE_SELECTED'; startX: number; startY: number; origBoxes: Record<string, PageAnnotation>; origBounds: Bounds; moved: boolean }
  | {
      kind: 'RESIZE_SELECTED';
      handle: string;
      startX: number;
      startY: number;
      origBoxes: Record<string, PageAnnotation>;
      origBounds: Bounds;
    }
  | {
      kind: 'ROTATE_SELECTED';
      cx: number;
      cy: number;
      startAngleDeg: number;
      origBoxes: Record<string, PageAnnotation>;
    }
  | { kind: 'ERASE'; lastX: number; lastY: number; changed: boolean }
  | { kind: 'LASER' };

function isAnnotationErasable(ann: PageAnnotation, settings: AppSettings): boolean {
  switch (ann.type) {
    case 'INK_STROKE': return settings.erasePen;
    case 'HIGHLIGHTER': return settings.eraseHighlighter;
    case 'SHAPE': return settings.eraseShape;
    case 'TEXT_BOX': return settings.eraseText;
    case 'IMAGE': return settings.eraseImage;
    case 'STICKER': return settings.eraseSticker;
    case 'STICKY_NOTE': return settings.eraseStickyNote;
    case 'INTERNAL_LINK': return settings.eraseLink;
    case 'STAMP': return settings.eraseStamp;
    case 'SIGNATURE': return settings.eraseSignature;
    default: return true;
  }
}

const PIN_TYPES = new Set(['STICKY_NOTE', 'INTERNAL_LINK', 'VOICE_NOTE']);
export function isPinAnnotation(ann: PageAnnotation): boolean {
  return PIN_TYPES.has(ann.type) && Math.abs(ann.right - ann.left) <= 0.09 && Math.abs(ann.bottom - ann.top) <= 0.09;
}

function getBoundingBox(ann: PageAnnotation): Bounds {
  if (ann.points.length > 0 && ann.type !== 'SIGNATURE') {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of ann.points) {
      minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
    }
    if (Number.isFinite(minX)) {
      return {
        left: Math.max(0, minX - 0.004),
        top: Math.max(0, minY - 0.004),
        right: Math.min(1, maxX + 0.004),
        bottom: Math.min(1, maxY + 0.004),
      };
    }
  }
  if (isPinAnnotation(ann)) {
    // Pin badge is centred on (left, top) with a 36dp diameter.
    return { left: ann.left - 0.028, top: ann.top - 0.02, right: ann.left + 0.028, bottom: ann.top + 0.02 };
  }
  return {
    left: Math.min(ann.left, ann.right),
    top: Math.min(ann.top, ann.bottom),
    right: Math.max(ann.left, ann.right),
    bottom: Math.max(ann.top, ann.bottom),
  };
}

function combinedBounds(anns: PageAnnotation[]): Bounds | null {
  if (anns.length === 0) return null;
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const a of anns) {
    const bb = getBoundingBox(a);
    l = Math.min(l, bb.left); t = Math.min(t, bb.top);
    r = Math.max(r, bb.right); b = Math.max(b, bb.bottom);
  }
  return { left: l, top: t, right: Math.max(l + 0.015, r), bottom: Math.max(t + 0.015, b) };
}

function expandGroups(pageAnns: PageAnnotation[], ids: string[]): string[] {
  const groups = new Set(pageAnns.filter((a) => ids.includes(a.id) && a.groupId).map((a) => a.groupId as string));
  if (groups.size === 0) return ids;
  const out = new Set(ids);
  for (const a of pageAnns) if (a.groupId && groups.has(a.groupId)) out.add(a.id);
  return [...out];
}

function pointToSegmentDist(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function segmentsIntersect(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): boolean {
  const ccw = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
    (qy - py) * (rx - qx) - (qx - px) * (ry - qy);
  const d1 = ccw(cx, cy, dx, dy, ax, ay);
  const d2 = ccw(cx, cy, dx, dy, bx, by);
  const d3 = ccw(ax, ay, bx, by, cx, cy);
  const d4 = ccw(ax, ay, bx, by, dx, dy);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function isPointInPolygon(px: number, py: number, poly: StrokePoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Rotate a normalized point around a centre, aspect-correct (page w/h). */
function rotateNormPoint(x: number, y: number, cx: number, cy: number, deg: number, aspect: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  const dx = (x - cx) * aspect;
  const dy = y - cy;
  const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
  return { x: cx + rx / aspect, y: cy + ry };
}

function pointNearAnnotation(ann: PageAnnotation, nx: number, ny: number, tol = 0.025, aspect = 0.707): boolean {
  if (isPinAnnotation(ann)) {
    return Math.hypot((nx - ann.left) * aspect, ny - ann.top) <= Math.max(tol, 0.032);
  }
  if (ann.points.length > 0 && ann.type !== 'SIGNATURE') {
    const strokeTol = tol + (ann.strokeWidth ?? 3) / 1400;
    if (ann.points.length === 1) return Math.hypot(ann.points[0].x - nx, ann.points[0].y - ny) <= strokeTol;
    for (let i = 1; i < ann.points.length; i++) {
      const a = ann.points[i - 1];
      const b = ann.points[i];
      if (pointToSegmentDist(nx, ny, a.x, a.y, b.x, b.y) <= strokeTol) return true;
    }
    return false;
  }
  const b = getBoundingBox(ann);
  let px = nx;
  let py = ny;
  if (ann.rotationDeg) {
    const c = rotateNormPoint(nx, ny, (b.left + b.right) / 2, (b.top + b.bottom) / 2, -ann.rotationDeg, aspect);
    px = c.x; py = c.y;
  }
  return px >= b.left - tol && px <= b.right + tol && py >= b.top - tol && py <= b.bottom + tol;
}

/** Android doesLassoIntersectAnnotation: any point inside, or any segment
 *  crossing the lasso boundary (box corners/edges for box annotations). */
function lassoIntersectsAnnotation(ann: PageAnnotation, poly: StrokePoint[]): boolean {
  if (poly.length < 3) return false;
  if (ann.points.length > 0 && ann.type !== 'SIGNATURE') {
    for (const p of ann.points) if (isPointInPolygon(p.x, p.y, poly)) return true;
    for (let i = 1; i < ann.points.length; i++) {
      for (let j = 0; j < poly.length; j++) {
        const q1 = poly[j];
        const q2 = poly[(j + 1) % poly.length];
        if (segmentsIntersect(ann.points[i - 1].x, ann.points[i - 1].y, ann.points[i].x, ann.points[i].y, q1.x, q1.y, q2.x, q2.y)) return true;
      }
    }
    return false;
  }
  const b = getBoundingBox(ann);
  const corners: Array<[number, number]> = [
    [b.left, b.top], [b.right, b.top], [b.right, b.bottom], [b.left, b.bottom],
  ];
  if (corners.some(([x, y]) => isPointInPolygon(x, y, poly))) return true;
  if (poly.some((p) => p.x >= b.left && p.x <= b.right && p.y >= b.top && p.y <= b.bottom)) return true;
  for (let i = 0; i < 4; i++) {
    const [ax, ay] = corners[i];
    const [bx, by] = corners[(i + 1) % 4];
    for (let j = 0; j < poly.length; j++) {
      const q1 = poly[j];
      const q2 = poly[(j + 1) % poly.length];
      if (segmentsIntersect(ax, ay, bx, by, q1.x, q1.y, q2.x, q2.y)) return true;
    }
  }
  return false;
}

/** Android stroke-select: annotations the drawn stroke passes through. */
function strokeSelectMatches(ann: PageAnnotation, stroke: StrokePoint[], tol = 0.02): boolean {
  if (stroke.length === 0) return false;
  if (ann.points.length > 0 && ann.type !== 'SIGNATURE') {
    for (let i = 1; i < stroke.length; i++) {
      for (let j = 1; j < ann.points.length; j++) {
        if (segmentsIntersect(stroke[i - 1].x, stroke[i - 1].y, stroke[i].x, stroke[i].y, ann.points[j - 1].x, ann.points[j - 1].y, ann.points[j].x, ann.points[j].y)) return true;
        if (pointToSegmentDist(ann.points[j].x, ann.points[j].y, stroke[i - 1].x, stroke[i - 1].y, stroke[i].x, stroke[i].y) <= tol) return true;
      }
    }
    return stroke.some((p) => pointNearAnnotation(ann, p.x, p.y, tol));
  }
  return stroke.some((p) => pointNearAnnotation(ann, p.x, p.y, tol));
}

function snapYToNearestTextLine(spans: CanvasTextSpan[], nx: number, ny: number, mode: string): number | null {
  const m = spans.find((sp) => nx >= sp.left - 0.04 && nx <= sp.right + 0.04 && ny >= sp.top - 0.015 && ny <= sp.bottom + 0.015);
  if (!m) return null;
  return mode === 'UNDERLINE' || mode === 'SQUIGGLY' || mode === 'WAVE_UNDERLINE'
    ? Math.min(1, Math.max(0, m.bottom))
    : (m.top + m.bottom) / 2;
}

function computeSnappedTextLines(
  spans: CanvasTextSpan[], x1: number, y1: number, x2: number, y2: number,
): Array<{ x0: number; x1: number; cy: number }> {
  const minX = Math.min(x1, x2) - 0.012;
  const maxX = Math.max(x1, x2) + 0.012;
  const minY = Math.min(y1, y2) - 0.012;
  const maxY = Math.max(y1, y2) + 0.012;
  const matched = spans.filter((sp) => sp.right >= minX && sp.left <= maxX && sp.bottom >= minY && sp.top <= maxY);
  const lines: CanvasTextSpan[][] = [];
  for (const sp of [...matched].sort((a, b) => (a.top + a.bottom) / 2 - (b.top + b.bottom) / 2)) {
    const cy = (sp.top + sp.bottom) / 2;
    const line = lines.find((ln) => Math.abs(cy - ln.reduce((a, s2) => a + (s2.top + s2.bottom) / 2, 0) / ln.length) < 0.016);
    if (line) line.push(sp);
    else lines.push([sp]);
  }
  return lines.map((line) => ({
    x0: Math.max(0, Math.min(...line.map((s2) => s2.left))),
    x1: Math.min(1, Math.max(...line.map((s2) => s2.right))),
    cy: line.reduce((a, s2) => a + (s2.top + s2.bottom) / 2, 0) / line.length,
  }));
}

/** Freehand shape recognition (Android recognizeAutoShapeGeometric subset):
 *  line, circle/oval, rectangle/square, triangle, diamond. */
function tryRecognizeFreehandShape(points: StrokePoint[], aspect: number): ShapeKind | null {
  if (points.length < 8) return null;
  let minX = 1, minY = 1, maxX = 0, maxY = 0, pathLen = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
    if (i > 0) pathLen += Math.hypot((p.x - points[i - 1].x) * aspect, p.y - points[i - 1].y);
  }
  const w = (maxX - minX) * aspect;
  const h = maxY - minY;
  if (Math.hypot(w, h) < 0.045) return null;
  const startEnd = Math.hypot((points[0].x - points[points.length - 1].x) * aspect, points[0].y - points[points.length - 1].y);
  if (pathLen > 0 && startEnd / pathLen > 0.92) return 'LINE';
  if (startEnd > Math.max(w, h) * 0.3) return null;
  // Corner count via direction changes on a simplified polyline.
  const simp: StrokePoint[] = [points[0]];
  for (const p of points) {
    const last = simp[simp.length - 1];
    if (Math.hypot((p.x - last.x) * aspect, p.y - last.y) > Math.max(w, h) * 0.08) simp.push(p);
  }
  let corners = 0;
  for (let i = 1; i < simp.length - 1; i++) {
    const a1 = Math.atan2(simp[i].y - simp[i - 1].y, (simp[i].x - simp[i - 1].x) * aspect);
    const a2 = Math.atan2(simp[i + 1].y - simp[i].y, (simp[i + 1].x - simp[i].x) * aspect);
    let d = Math.abs(a2 - a1);
    if (d > Math.PI) d = 2 * Math.PI - d;
    if (d > 0.7) corners++;
  }
  const perimRect = 2 * (w + h);
  const ratio = pathLen / Math.max(0.001, perimRect);
  const squareish = Math.abs(w - h) < Math.max(w, h) * 0.22;
  if (corners <= 2 && ratio >= 0.68 && ratio <= 0.9) return squareish ? 'CIRCLE' : 'OVAL';
  if (corners === 3) return 'TRIANGLE';
  if (corners >= 4) {
    // Diamond if extreme points are near edge midpoints.
    const topPt = points.reduce((a, p) => (p.y < a.y ? p : a), points[0]);
    const topNearMid = Math.abs(topPt.x - (minX + maxX) / 2) < (maxX - minX) * 0.22;
    if (topNearMid && ratio < 0.92) return 'DIAMOND';
    return squareish ? 'SQUARE' : 'RECTANGLE';
  }
  return null;
}

function detectScribbleGesture(points: StrokePoint[]): boolean {
  if (points.length < 18) return false;
  let dirChanges = 0;
  let lastDx = 0;
  for (let i = 2; i < points.length; i += 2) {
    const dx = points[i].x - points[i - 2].x;
    if (Math.abs(dx) > 0.005) {
      if (lastDx !== 0 && Math.sign(dx) !== Math.sign(lastDx)) dirChanges++;
      lastDx = dx;
    }
  }
  return dirChanges >= 5;
}

/** Android computeConstrainedShapeEnd: linear shapes snap to 15° axes within
 *  3°, fixed-aspect shapes keep 1:1 visual proportions. */
function constrainedShapeEnd(
  kind: ShapeKind, sx: number, sy: number, tx: number, ty: number, aspect: number,
): { x: number; y: number } {
  const isLinear = kind === 'LINE' || kind === 'ARROW' || kind === 'DOUBLE_ARROW';
  if (isLinear) {
    const dxPx = (tx - sx) * aspect;
    const dyPx = ty - sy;
    const len = Math.hypot(dxPx, dyPx);
    if (len < 0.012) return { x: tx, y: ty };
    const deg = (Math.atan2(dyPx, dxPx) * 180) / Math.PI;
    const snapped = Math.round(deg / 15) * 15;
    if (Math.abs(deg - snapped) <= 3) {
      const rad = (snapped * Math.PI) / 180;
      return { x: sx + (Math.cos(rad) * len) / aspect, y: sy + Math.sin(rad) * len };
    }
    return { x: tx, y: ty };
  }
  if (ShapeGeometryRules.isFixedAspectRatio(kind)) {
    const dx = tx - sx;
    const dy = ty - sy;
    const sideY = Math.max(Math.abs(dx) * aspect, Math.abs(dy));
    return {
      x: sx + (dx >= 0 ? sideY / aspect : -sideY / aspect),
      y: sy + (dy >= 0 ? sideY : -sideY),
    };
  }
  return { x: tx, y: ty };
}

function cloneAnn(a: PageAnnotation): PageAnnotation {
  return { ...a, points: a.points.map((p) => ({ ...p })) };
}

export function AnnotationCanvas(props: AnnotationCanvasProps) {
  const {
    pdfBytes,
    pageIndex,
    aspectRatio,
    annotations,
    background,
    searchHits,
    activeSearchOccurrence,
    activeTool,
    settings,
    readOnly,
    nightMode,
    gridSnap,
    showRuler,
    showProtractor,
    zoom,
    panOffset,
    onPanOffsetChange,
    selectedIds,
    onSelectIds,
    onAddAnnotation,
    onUpdateAnnotations,
    onDeleteAnnotationsById,
    onEditTextAnnotation,
    onEditImageAnnotation,
    onActivateLink,
    onPlayVoiceNote,
    onEyedropColor,
    onRequestPlaceAt,
    selectionMode,
    textSpans,
    shapeAutoMode,
    presentationMode,
    hasAnnotationClipboard,
    onPasteAtPosition,
    onUndo,
    onRedo,
    onZoomChange,
    onLiveStrokeChanged,
    onWritingActiveChanged,
    onSelectionBoundsChanged,
    audioOffsetProvider,
    onStrokeCreated,
  } = props;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<DragInteraction | null>(null);
  const [laserTrail, setLaserTrail] = useState<LaserPoint[]>([]);
  const [, setTick] = useState(0);
  // Stylus barrel-button temporary tool override (ERASER / LASSO / NEXT_TOOL)
  const [toolOverride, setToolOverride] = useState<EditorTool | null>(null);
  const effectiveTool = toolOverride ?? activeTool;
  useEffect(() => { setToolOverride(null); }, [activeTool]);
  const [eraserCursor, setEraserCursor] = useState<{ x: number; y: number } | null>(null);
  const [snapGuides, setSnapGuides] = useState<{ x?: number; y?: number }>({});
  const [pastePill, setPastePill] = useState<{ x: number; y: number } | null>(null);
  const longPressRef = useRef<number | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; zoom: number; cx: number; cy: number; panX: number; panY: number } | null>(null);
  // Placement dialogs (image/signature/stamp/sticker/link/voice) when the host
  // does not intercept placement via onRequestPlaceAt.
  const [placeDialog, setPlaceDialog] = useState<
    | { kind: 'STAMP' | 'STICKER' | 'SIGNATURE' | 'LINK' | 'VOICE'; x: number; y: number }
    | null
  >(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const pendingImageAtRef = useRef<{ x: number; y: number }>({ x: 0.5, y: 0.5 });

  // Ruler (full-width band, Android model: y + angle) & protractor centre.
  const [rulerPos, setRulerPos] = useState({ y: 0.45, angleDeg: 0 });
  const [protractorPos, setProtractorPos] = useState({ x: 0.5, y: 0.5 });
  const toolOverlayDragRef = useRef<{
    target: 'RULER' | 'PROTRACTOR';
    startX: number;
    startY: number;
    origRuler: { y: number; angleDeg: number };
    origProt: { x: number; y: number };
  } | null>(null);

  const pageWidthPx = 920;
  const pageHeightPx = Math.round(pageWidthPx / Math.max(0.35, aspectRatio));

  const pageAnns = useMemo(
    () => annotations.filter((a) => a.pageIndex === pageIndex).sort((a, b) => a.layerOrder - b.layerOrder),
    [annotations, pageIndex],
  );
  const pageTextSpans = useMemo(
    () => (textSpans ?? []).filter((sp) => sp.pageIndex === pageIndex),
    [textSpans, pageIndex],
  );

  useEffect(() => {
    if (!onSelectionBoundsChanged) return;
    const sel = pageAnns.filter((a) => selectedIds.includes(a.id));
    onSelectionBoundsChanged(pageIndex, combinedBounds(sel));
  }, [onSelectionBoundsChanged, pageAnns, selectedIds, pageIndex]);

  // Keyboard: undo/redo (host callbacks), delete, nudge, escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) onRedo?.();
        else onUndo?.();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        onRedo?.();
        return;
      }
      if (readOnly) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedIds.length > 0) {
        e.preventDefault();
        onDeleteAnnotationsById(selectedIds.filter((id) => !pageAnns.find((a) => a.id === id)?.isLocked));
        onSelectIds([]);
        return;
      }
      if (e.key === 'Escape') {
        onSelectIds([]);
        setPastePill(null);
        return;
      }
      const step = e.shiftKey ? 0.01 : 0.002;
      const delta: Record<string, [number, number]> = {
        ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
      };
      const d = delta[e.key];
      if (d && selectedIds.length > 0) {
        e.preventDefault();
        onUpdateAnnotations(
          (prev) =>
            prev.map((a) =>
              selectedIds.includes(a.id) && !a.isLocked
                ? {
                    ...a,
                    left: a.left + d[0], right: a.right + d[0],
                    top: a.top + d[1], bottom: a.bottom + d[1],
                    points: a.type === 'SIGNATURE' ? a.points : a.points.map((pt) => ({ ...pt, x: pt.x + d[0], y: pt.y + d[1] })),
                  }
                : a,
            ),
          true,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onUndo, onRedo, readOnly, selectedIds, pageAnns, onDeleteAnnotationsById, onSelectIds, onUpdateAnnotations]);

  // Preload annotation images + custom background image
  useEffect(() => {
    const cache = imageCacheRef.current;
    let needsLoad = false;
    for (const a of pageAnns) {
      if (a.mediaDataUrl && !cache.has(a.mediaDataUrl)) {
        needsLoad = true;
        const img = new Image();
        img.onload = () => setTick((t) => t + 1);
        img.src = a.mediaDataUrl;
        cache.set(a.mediaDataUrl, img);
      }
    }
    if (background?.kind === 'CUSTOM_IMAGE' && background.imageDataUrl) {
      if (!bgImageRef.current || bgImageRef.current.src !== background.imageDataUrl) {
        const bgImg = new Image();
        bgImg.onload = () => setTick((t) => t + 1);
        bgImg.src = background.imageDataUrl;
        bgImageRef.current = bgImg;
      }
    } else {
      bgImageRef.current = null;
    }
    if (needsLoad) setTick((t) => t + 1);
  }, [pageAnns, background]);

  // Render base PDF page
  useEffect(() => {
    let cancelled = false;
    const canvas = pdfCanvasRef.current;
    if (!canvas || !pdfBytes) return;
    renderPdfPageToCanvas(pdfBytes, pageIndex, canvas, pageWidthPx * 1.4, nightMode)
      .then(() => {
        if (!cancelled) setTick((t) => t + 1);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pdfBytes, pageIndex, nightMode, pageWidthPx]);

  // Laser fade loop
  useEffect(() => {
    if (laserTrail.length === 0) return;
    const interval = setInterval(() => {
      const cutoff = Date.now() - settings.laserFadeSec * 1000;
      setLaserTrail((prev) => prev.filter((p) => p.ts > cutoff));
    }, 50);
    return () => clearInterval(interval);
  }, [laserTrail.length, settings.laserFadeSec]);

  // Render overlay (backgrounds + search hits + annotations + preview + laser + selection box)
  const redrawOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const w = pageWidthPx * 1.4;
    const h = pageHeightPx * 1.4;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    // Optional PageBackground overlay (transparent blend if NOT solid white NONE)
    if (background && background.kind !== 'NONE') {
      const isPlainWhite = background.kind === 'SOLID_COLOR' && (background.colorArgb & 0xffffff) === 0xffffff;
      if (!isPlainWhite) {
        ctx.save();
        ctx.globalAlpha = 0.88;
        drawPageBackgroundOnCanvas(ctx, background, w, h, bgImageRef.current);
        ctx.restore();
      }
    }

    // Search highlights
    for (const hit of searchHits) {
      if (hit.pageIndex !== pageIndex) continue;
      const isActive = hit.occurrenceInDoc === activeSearchOccurrence;
      ctx.fillStyle = isActive ? 'rgba(249, 115, 22, 0.45)' : 'rgba(250, 204, 21, 0.35)';
      for (const r of hit.rects) {
        ctx.fillRect(r.left * w, r.top * h, (r.right - r.left) * w, (r.bottom - r.top) * h);
      }
    }

    // Saved annotations
    for (const ann of pageAnns) {
      drawSingleAnnotationOnCanvas(ctx, ann, w, h, imageCacheRef.current, { nightMode });
    }

    // In-progress drawing
    const drag = dragRef.current;
    if (drag?.kind === 'DRAW_STROKE' && drag.points.length > 0) {
      const isHl = effectiveTool === 'HIGHLIGHTER';
      const previewAnn: PageAnnotation = {
        id: '__preview',
        pageIndex,
        type: isHl ? 'HIGHLIGHTER' : 'INK_STROKE',
        colorArgb: isHl ? settings.hlColorArgb : settings.defaultPenColor,
        strokeWidth: isHl ? settings.hlWidth : settings.defaultPenWidth,
        opacity: isHl ? settings.hlOpacity : settings.defaultPenOpacity,
        layerOrder: 9999,
        createdAt: 0,
        penStyle: settings.defaultPenStyle,
        highlighterMode: settings.hlMode,
        highlighterWaveAmplitude: settings.hlWaveAmplitude,
        isSmooth: settings.handwritingSmoothing,
        points: drag.points,
        left: 0,
        top: 0,
        right: 1,
        bottom: 1,
        text: '',
      };
      drawSingleAnnotationOnCanvas(ctx, previewAnn, w, h, undefined, { nightMode });
    } else if (drag?.kind === 'TEXT_HIGHLIGHT') {
      const lines = computeSnappedTextLines(pageTextSpans, drag.startX, drag.startY, drag.curX, drag.curY);
      ctx.save();
      ctx.globalAlpha = settings.hlOpacity;
      if (!nightMode) ctx.globalCompositeOperation = 'multiply';
      ctx.strokeStyle = argbToCss(settings.hlColorArgb);
      ctx.lineWidth = Math.max(10, settings.hlWidth * 1.4);
      ctx.lineCap = 'round';
      for (const ln of lines) {
        ctx.beginPath();
        ctx.moveTo(ln.x0 * w, ln.cy * h);
        ctx.lineTo(ln.x1 * w, ln.cy * h);
        ctx.stroke();
      }
      ctx.restore();
    } else if (drag?.kind === 'DRAW_SHAPE') {
      const previewAnn: PageAnnotation = {
        id: '__preview_shape',
        pageIndex,
        type: 'SHAPE',
        shapeKind: settings.shapeKind,
        colorArgb: settings.shapeColorArgb,
        fillColorArgb: settings.shapeFillArgb,
        fillOpacity: settings.shapeFillOpacity,
        strokeWidth: settings.shapeWidth,
        dashStyle: settings.shapeDash,
        opacity: 1,
        layerOrder: 9999,
        createdAt: 0,
        points: [],
        left: drag.startX,
        top: drag.startY,
        right: drag.curX,
        bottom: drag.curY,
        text: '',
      };
      drawSingleAnnotationOnCanvas(ctx, previewAnn, w, h, undefined, { nightMode });
    } else if (drag?.kind === 'SELECT_MARQUEE' && drag.points.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#2563eb';
      ctx.fillStyle = 'rgba(37, 99, 235, 0.12)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      if (drag.mode !== 'BOX') {
        ctx.beginPath();
        drag.points.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x * w, p.y * h);
          else ctx.lineTo(p.x * w, p.y * h);
        });
        if (drag.mode === 'LASSO') {
          ctx.closePath();
          ctx.fill();
        }
        ctx.stroke();
      } else {
        const p0 = drag.points[0];
        const p1 = drag.points[drag.points.length - 1];
        const rx = Math.min(p0.x, p1.x) * w;
        const ry = Math.min(p0.y, p1.y) * h;
        const rw = Math.abs(p1.x - p0.x) * w;
        const rh = Math.abs(p1.y - p0.y) * h;
        ctx.fillRect(rx, ry, rw, rh);
        ctx.strokeRect(rx, ry, rw, rh);
      }
      ctx.restore();
    }

    // Selection: combined bounds + handles (Android: one box for the whole
    // selection; pin-only selections get a ring per pin, no handles).
    if (selectedIds.length > 0) {
      const selAnns = pageAnns.filter((a) => selectedIds.includes(a.id));
      const onlyPins = selAnns.length > 0 && selAnns.every(isPinAnnotation);
      ctx.save();
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2.2;
      if (onlyPins) {
        for (const ann of selAnns) {
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(ann.left * w, ann.top * h, 26, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        const b = combinedBounds(selAnns);
        if (b) {
          const single = selAnns.length === 1 ? selAnns[0] : null;
          const rot = single && (single.points.length === 0 || single.type === 'SIGNATURE') ? single.rotationDeg ?? 0 : 0;
          const bx = b.left * w;
          const by = b.top * h;
          const bw = Math.max(16, (b.right - b.left) * w);
          const bh = Math.max(16, (b.bottom - b.top) * h);
          ctx.translate(bx + bw / 2, by + bh / 2);
          if (rot) ctx.rotate((rot * Math.PI) / 180);
          ctx.translate(-(bx + bw / 2), -(by + bh / 2));
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(bx, by, bw, bh);
          ctx.setLineDash([]);
          const handles: Array<[number, number]> = [
            [bx, by], [bx + bw / 2, by], [bx + bw, by], [bx + bw, by + bh / 2],
            [bx + bw, by + bh], [bx + bw / 2, by + bh], [bx, by + bh], [bx, by + bh / 2],
          ];
          ctx.fillStyle = '#ffffff';
          ctx.lineWidth = 2;
          for (const [hx, hy] of handles) {
            ctx.beginPath();
            ctx.arc(hx, hy, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.beginPath();
          ctx.moveTo(bx + bw / 2, by);
          ctx.lineTo(bx + bw / 2, by - 22);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(bx + bw / 2, by - 24, 7, 0, Math.PI * 2);
          ctx.fillStyle = '#2563eb';
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('↻', bx + bw / 2, by - 24);
        }
      }
      ctx.restore();
    }

    // Centre snap guides while moving a selection
    if (snapGuides.x != null || snapGuides.y != null) {
      ctx.save();
      ctx.strokeStyle = 'rgba(236,72,153,0.8)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      if (snapGuides.x != null) { ctx.moveTo(snapGuides.x * w, 0); ctx.lineTo(snapGuides.x * w, h); }
      if (snapGuides.y != null) { ctx.moveTo(0, snapGuides.y * h); ctx.lineTo(w, snapGuides.y * h); }
      ctx.stroke();
      ctx.restore();
    }

    // Eraser cursor ring (Android live eraser indicator)
    if (eraserCursor && (effectiveTool === 'ERASER' || effectiveTool === 'ERASER_STROKE' || effectiveTool === 'ERASER_PIXEL')) {
      const r = Math.max(6, (settings.eraserSize / 420 / Math.max(1, zoom)) * w);
      ctx.save();
      ctx.strokeStyle = 'rgba(100,116,139,0.9)';
      ctx.fillStyle = 'rgba(148,163,184,0.18)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(eraserCursor.x * w, eraserCursor.y * h, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Ruler overlay (Android: full-width dark band, amber edge, white ticks,
    // rotated about page centre at rulerY)
    if (showRuler) {
      const ry = rulerPos.y * h;
      ctx.save();
      ctx.translate(w / 2, ry);
      ctx.rotate((rulerPos.angleDeg * Math.PI) / 180);
      ctx.translate(-w / 2, -ry);
      ctx.fillStyle = 'rgba(30,41,59,0.67)';
      ctx.fillRect(-w * 0.2, ry - 26, w * 1.4, 52);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, ry - 26);
      ctx.lineTo(w * 1.2, ry - 26);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.fillStyle = '#ffffff';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      let tick = 0;
      for (let tx = 20; tx < w; tx += 20, tick++) {
        const th = tick % 5 === 0 ? 18 : 10;
        ctx.beginPath();
        ctx.moveTo(tx, ry - 26);
        ctx.lineTo(tx, ry - 26 + th);
        ctx.stroke();
        if (tick % 5 === 0 && tick > 0) ctx.fillText(String(tick / 5), tx, ry + 16);
      }
      ctx.restore();
    }

    // Protractor overlay (Android: teal semicircle, ticks every 15°)
    if (showProtractor) {
      const pcx = protractorPos.x * w;
      const pcy = protractorPos.y * h;
      const radius = Math.min(w, h) * 0.28;
      ctx.save();
      ctx.fillStyle = 'rgba(13,148,136,0.33)';
      ctx.beginPath();
      ctx.arc(pcx, pcy, radius, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0d9488';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = '#064e47';
      ctx.fillStyle = '#064e47';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let deg = 0; deg <= 180; deg += 15) {
        const rad = ((180 + deg) * Math.PI) / 180;
        const x1 = pcx + radius * 0.85 * Math.cos(rad);
        const y1 = pcy + radius * 0.85 * Math.sin(rad);
        const x2 = pcx + radius * Math.cos(rad);
        const y2 = pcy + radius * Math.sin(rad);
        ctx.lineWidth = deg % 45 === 0 ? 2.4 : 1.4;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        if (deg % 30 === 0) {
          ctx.fillText(String(deg), pcx + radius * 0.72 * Math.cos(rad), pcy + radius * 0.72 * Math.sin(rad));
        }
      }
      ctx.beginPath();
      ctx.arc(pcx, pcy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Laser pointer trail
    if (laserTrail.length > 0) {
      const now = Date.now();
      const blinkHide = settings.laserBlink && Math.floor(now / 160) % 2 === 1;
      if (!blinkHide) {
        ctx.save();
        const colorCss = argbToCss(settings.laserColorArgb);
        if (!settings.laserPointOnly && laserTrail.length > 1) {
          for (let i = 1; i < laserTrail.length; i++) {
            const p0 = laserTrail[i - 1];
            const p1 = laserTrail[i];
            const age = (now - p1.ts) / (settings.laserFadeSec * 1000);
            ctx.globalAlpha = Math.max(0.05, 1 - age);
            ctx.strokeStyle = colorCss;
            ctx.lineWidth = Math.max(3, settings.laserWidth * 1.4);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p0.x * w, p0.y * h);
            ctx.lineTo(p1.x * w, p1.y * h);
            ctx.stroke();
          }
        }
        const tip = laserTrail[laserTrail.length - 1];
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = colorCss;
        ctx.shadowColor = colorCss;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(tip.x * w, tip.y * h, Math.max(6, settings.laserWidth * 1.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }, [
    pageWidthPx,
    pageHeightPx,
    background,
    searchHits,
    pageIndex,
    activeSearchOccurrence,
    pageAnns,
    effectiveTool,
    settings,
    selectedIds,
    laserTrail,
    nightMode,
    pageTextSpans,
    snapGuides,
    eraserCursor,
    zoom,
    showRuler,
    showProtractor,
    rulerPos,
    protractorPos,
  ]);

  useEffect(() => {
    redrawOverlay();
  });

  const rawNorm = (clientX: number, clientY: number): { x: number; y: number } => {
    const el = containerRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  /** Android applyToolSnaps: 1/16 grid for PEN/SHAPE, ruler straightedge snap
   *  for PEN/HIGHLIGHTER near the ruler line. */
  const applyToolSnaps = (raw: { x: number; y: number }, tool: EditorTool): { x: number; y: number } => {
    let { x, y } = raw;
    if (gridSnap && (tool === 'SHAPE' || tool === 'PEN')) {
      const step = 1 / 16;
      x = Math.round(x / step) * step;
      y = Math.round(y / step) * step;
    }
    if (showRuler && (tool === 'PEN' || tool === 'HIGHLIGHTER')) {
      if (Math.abs(y - rulerPos.y) < 0.035) {
        const dx = x - 0.5;
        y = Math.max(0, Math.min(1, rulerPos.y + dx * Math.tan((rulerPos.angleDeg * Math.PI) / 180)));
      }
    }
    return { x, y };
  };

  const toNormCoords = (clientX: number, clientY: number) => rawNorm(clientX, clientY);

  const pressureOf = (e: React.PointerEvent): number =>
    e.pointerType === 'pen' ? Math.min(1, Math.max(0.15, e.pressure || 0.5)) : 0.5;
  const tiltOf = (e: React.PointerEvent): number => {
    const pe = e.nativeEvent as PointerEvent & { tiltX?: number; tiltY?: number };
    return Math.hypot(pe.tiltX ?? 0, pe.tiltY ?? 0);
  };
  const pointOf = (e: React.PointerEvent, tool: EditorTool): StrokePoint => {
    const { x, y } = applyToolSnaps(rawNorm(e.clientX, e.clientY), tool);
    return { x, y, pressure: pressureOf(e), tilt: tiltOf(e) };
  };

  const getNextLayerOrder = () => {
    let maxL = 0;
    for (const a of pageAnns) if (a.layerOrder > maxL) maxL = a.layerOrder;
    return maxL + 1;
  };

  const eraserRadius = () =>
    Math.min(0.14, Math.max(0.004, settings.eraserSize / 420 / Math.max(1, zoom)));

  /** Erase at one point; returns true if anything changed. */
  const performEraseAt = (nx: number, ny: number, tool: EditorTool = effectiveTool): boolean => {
    const tol = eraserRadius();
    const usePixel =
      tool === 'ERASER_PIXEL' || (tool === 'ERASER' && settings.eraserIsPixel);
    if (!usePixel) {
      const toRemove = pageAnns
        .filter((ann) => !ann.isLocked && isAnnotationErasable(ann, settings) && pointNearAnnotation(ann, nx, ny, tol, aspectRatio))
        .map((a) => a.id);
      if (toRemove.length > 0) {
        onDeleteAnnotationsById(toRemove);
        return true;
      }
      return false;
    }
    // Pixel (partial) eraser: cut stroke points inside the eraser circle,
    // interpolating along segments so fast sweeps leave no bridges.
    let changed = false;
    onUpdateAnnotations((prev) => {
      const next: PageAnnotation[] = [];
      for (const ann of prev) {
        const erasable =
          ann.pageIndex === pageIndex && !ann.isLocked && isAnnotationErasable(ann, settings);
        if (erasable && ann.points.length > 0 && ann.type !== 'SIGNATURE') {
          if (!ann.points.some((pt) => Math.hypot(pt.x - nx, pt.y - ny) <= tol * 1.6) &&
              !pointNearAnnotation(ann, nx, ny, tol, aspectRatio)) {
            next.push(ann);
            continue;
          }
          changed = true;
          let segment: StrokePoint[] = [];
          const flush = () => {
            if (segment.length >= 2) next.push({ ...ann, id: uid('ann'), points: segment });
            else if (segment.length === 1) next.push({ ...ann, id: uid('ann'), points: segment });
            segment = [];
          };
          for (let i = 0; i < ann.points.length; i++) {
            const cur = ann.points[i];
            const samples: StrokePoint[] = [];
            if (i === 0) samples.push(cur);
            else {
              const prevPt = ann.points[i - 1];
              const dist = Math.hypot(cur.x - prevPt.x, cur.y - prevPt.y);
              const steps = Math.max(1, Math.ceil(dist / Math.max(0.002, tol / 2)));
              for (let k = 1; k <= steps; k++) {
                samples.push({
                  x: prevPt.x + ((cur.x - prevPt.x) * k) / steps,
                  y: prevPt.y + ((cur.y - prevPt.y) * k) / steps,
                  pressure: cur.pressure,
                  tilt: cur.tilt,
                });
              }
            }
            for (const sp of samples) {
              if (Math.hypot(sp.x - nx, sp.y - ny) <= tol) flush();
              else segment.push(sp);
            }
          }
          flush();
        } else if (erasable && pointNearAnnotation(ann, nx, ny, tol, aspectRatio)) {
          changed = true;
          continue;
        } else {
          next.push(ann);
        }
      }
      return changed ? next : prev;
    }, false);
    return changed;
  };

  const eraseSweep = (fromX: number, fromY: number, toX: number, toY: number): boolean => {
    const dist = Math.hypot(toX - fromX, toY - fromY);
    const steps = Math.max(1, Math.ceil(dist / Math.max(0.004, eraserRadius() / 2)));
    let changed = false;
    for (let k = 1; k <= steps; k++) {
      if (performEraseAt(fromX + ((toX - fromX) * k) / steps, fromY + ((toY - fromY) * k) / steps)) changed = true;
    }
    return changed;
  };

  const lastTapRef = useRef<{ id: string; ts: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button > 1 && e.pointerType !== 'pen') return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // Two-finger pinch zoom / pan (Android passes two-finger gestures through)
    if (activePointersRef.current.size === 2 && onZoomChange) {
      const pts = [...activePointersRef.current.values()];
      pinchRef.current = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        zoom,
        cx: (pts[0].x + pts[1].x) / 2,
        cy: (pts[0].y + pts[1].y) / 2,
        panX: panOffset.x,
        panY: panOffset.y,
      };
      dragRef.current = null;
      return;
    }
    // Palm rejection: a very large touch contact is a resting palm.
    if (settings.palmRejection && e.pointerType === 'touch' && (e.width > 42 || e.height > 42)) return;
    if (settings.stylusOnlyMode && e.pointerType === 'touch' && effectiveTool !== 'PAN_READ') return;

    e.currentTarget.setPointerCapture(e.pointerId);
    const raw = rawNorm(e.clientX, e.clientY);
    const { x, y } = applyToolSnaps(raw, effectiveTool);
    setPastePill(null);

    // Stylus barrel button action (Android onTriggerStylusAction)
    if (e.pointerType === 'pen' && (e.buttons & 2) !== 0) {
      const action = settings.stylusButtonAction;
      if (action === 'ERASER') {
        setToolOverride('ERASER');
        dragRef.current = { kind: 'ERASE', lastX: x, lastY: y, changed: performEraseAt(x, y, 'ERASER') };
        setEraserCursor({ x, y });
        return;
      }
      if (action === 'LASSO') {
        setToolOverride('LASSO_SELECT');
        onSelectIds([]);
        dragRef.current = { kind: 'SELECT_MARQUEE', points: [{ x, y }], mode: 'LASSO', additive: false, baseIds: [] };
        return;
      }
      // NEXT_TOOL cycles pen -> highlighter -> eraser -> shape -> select
      const cycle: EditorTool[] = ['PEN', 'HIGHLIGHTER', 'ERASER', 'SHAPE', 'SELECT'];
      const next = cycle[(cycle.indexOf(effectiveTool) + 1) % cycle.length];
      setToolOverride(next);
      return;
    }

    if (onRequestPlaceAt && onRequestPlaceAt(raw.x, raw.y)) return;

    const hitTop = [...pageAnns].reverse().find((a) => pointNearAnnotation(a, raw.x, raw.y, 0.025, aspectRatio));

    if (effectiveTool === 'PAN_READ' || readOnly || presentationMode) {
      if (hitTop?.type === 'INTERNAL_LINK') { onActivateLink(hitTop); return; }
      if (hitTop?.type === 'VOICE_NOTE') { onPlayVoiceNote(hitTop); return; }
      if (hitTop?.type === 'STICKY_NOTE') { onEditTextAnnotation(hitTop); return; }
      if (!hitTop && hasAnnotationClipboard && onPasteAtPosition && !readOnly) {
        const px = raw.x;
        const py = raw.y;
        longPressRef.current = window.setTimeout(() => setPastePill({ x: px, y: py }), 550);
      }
      dragRef.current = {
        kind: 'PAN',
        startClientX: e.clientX, startClientY: e.clientY,
        startPanX: panOffset.x, startPanY: panOffset.y,
      };
      return;
    }

    if (effectiveTool === 'EYEDROPPER') {
      const pdfCanvas = pdfCanvasRef.current;
      const ovCanvas = overlayCanvasRef.current;
      if (pdfCanvas && ovCanvas) {
        const px = Math.floor(raw.x * (pdfCanvas.width - 1));
        const py = Math.floor(raw.y * (pdfCanvas.height - 1));
        const ovData = ovCanvas.getContext('2d')?.getImageData(px, py, 1, 1).data;
        const pdfData = pdfCanvas.getContext('2d')?.getImageData(px, py, 1, 1).data;
        const pixel = ovData && ovData[3] > 20 ? ovData : pdfData;
        if (pixel) onEyedropColor((0xff000000 | (pixel[0] << 16) | (pixel[1] << 8) | pixel[2]) | 0);
      }
      return;
    }

    if (effectiveTool === 'LASER_POINTER') {
      dragRef.current = { kind: 'LASER' };
      setLaserTrail([{ x: raw.x, y: raw.y, ts: Date.now() }]);
      return;
    }

    if (effectiveTool === 'PEN' || effectiveTool === 'HIGHLIGHTER' || (effectiveTool === 'SHAPE' && shapeAutoMode)) {
      onWritingActiveChanged?.(true);
      if (effectiveTool === 'HIGHLIGHTER' && settings.hlMode === 'TEXT_HIGHLIGHT' && pageTextSpans.length > 0) {
        dragRef.current = { kind: 'TEXT_HIGHLIGHT', startX: raw.x, startY: raw.y, curX: raw.x, curY: raw.y };
        redrawOverlay();
        return;
      }
      const pt = pointOf(e, effectiveTool);
      if (effectiveTool === 'HIGHLIGHTER' && pageTextSpans.length > 0) {
        const snapped = snapYToNearestTextLine(pageTextSpans, pt.x, pt.y, settings.hlMode);
        if (snapped != null && settings.hlMode !== 'FREEHAND') pt.y = snapped;
      }
      dragRef.current = { kind: 'DRAW_STROKE', points: [pt] };
      redrawOverlay();
      return;
    }

    if (effectiveTool === 'SHAPE') {
      onWritingActiveChanged?.(true);
      dragRef.current = { kind: 'DRAW_SHAPE', startX: x, startY: y, curX: x, curY: y };
      redrawOverlay();
      return;
    }

    if (effectiveTool === 'ERASER' || effectiveTool === 'ERASER_STROKE' || effectiveTool === 'ERASER_PIXEL') {
      onWritingActiveChanged?.(true);
      setEraserCursor({ x: raw.x, y: raw.y });
      dragRef.current = { kind: 'ERASE', lastX: raw.x, lastY: raw.y, changed: performEraseAt(raw.x, raw.y) };
      return;
    }

    if (effectiveTool === 'TEXT_BOX') {
      const hit = [...pageAnns].reverse().find((a) => a.type === 'TEXT_BOX' && pointNearAnnotation(a, raw.x, raw.y, 0.02, aspectRatio));
      if (hit) { onSelectIds([hit.id]); onEditTextAnnotation(hit); return; }
      const wNorm = 0.34;
      const hNorm = 0.11;
      const left = Math.max(0.02, Math.min(1 - wNorm - 0.02, raw.x - wNorm / 2));
      const top = Math.max(0.02, Math.min(1 - hNorm - 0.02, raw.y - hNorm / 2));
      const newAnn: PageAnnotation = {
        id: uid('ann'), pageIndex, type: 'TEXT_BOX',
        colorArgb: settings.textColorArgb, strokeWidth: 2, opacity: 1,
        layerOrder: getNextLayerOrder(), createdAt: Date.now(), points: [],
        left, top, right: left + wNorm, bottom: top + hNorm, text: '',
        fontChoice: settings.textFont, fontSizeSp: settings.textSizeSp,
        isBold: settings.textBold, isItalic: settings.textItalic, isUnderline: settings.textUnderline,
        textAlign: settings.textAlign, textVerticalAlign: settings.textVerticalAlign,
        textHighlightColorArgb: settings.textHighlightColorArgb,
        boxBgColorArgb: settings.textBoxBgArgb, boxBgOpacity: settings.textBoxBgOpacity,
        boxBorderColorArgb: settings.textBoxBorderColorArgb, boxBorderWidth: settings.textBoxBorderWidth,
      };
      onAddAnnotation(newAnn);
      onSelectIds([newAnn.id]);
      onEditTextAnnotation(newAnn);
      return;
    }

    if (effectiveTool === 'STICKY_NOTE') {
      const hit = [...pageAnns].reverse().find((a) => a.type === 'STICKY_NOTE' && pointNearAnnotation(a, raw.x, raw.y, 0.03, aspectRatio));
      if (hit) { onSelectIds([hit.id]); onEditTextAnnotation(hit); return; }
      // Android sticky = pin badge at the tap point (0.055 box).
      const newAnn: PageAnnotation = {
        id: uid('ann'), pageIndex, type: 'STICKY_NOTE',
        colorArgb: 0xfff59e0b | 0, strokeWidth: 2, opacity: 1,
        layerOrder: getNextLayerOrder(), createdAt: Date.now(), points: [],
        left: Math.min(0.94, raw.x), top: Math.min(0.94, raw.y),
        right: Math.min(1, raw.x + 0.055), bottom: Math.min(1, raw.y + 0.055),
        text: '', boxBgColorArgb: 0xfffef08a | 0,
        fontChoice: settings.textFont, fontSizeSp: settings.textSizeSp,
      };
      onAddAnnotation(newAnn);
      onSelectIds([newAnn.id]);
      onEditTextAnnotation(newAnn);
      return;
    }

    if (effectiveTool === 'IMAGE') {
      const hit = [...pageAnns].reverse().find((a) => a.type === 'IMAGE' && pointNearAnnotation(a, raw.x, raw.y, 0.02, aspectRatio));
      if (hit) { onSelectIds([hit.id]); onEditImageAnnotation(hit); return; }
      pendingImageAtRef.current = { x: raw.x, y: raw.y };
      imageInputRef.current?.click();
      return;
    }

    if (effectiveTool === 'SIGNATURE' || effectiveTool === 'STAMP' || effectiveTool === 'STICKER' ||
        effectiveTool === 'INTERNAL_LINK' || effectiveTool === 'VOICE_NOTE') {
      const typeMap: Record<string, PageAnnotation['type']> = {
        SIGNATURE: 'SIGNATURE', STAMP: 'STAMP', STICKER: 'STICKER',
        INTERNAL_LINK: 'INTERNAL_LINK', VOICE_NOTE: 'VOICE_NOTE',
      };
      const hit = [...pageAnns].reverse().find(
        (a) => a.type === typeMap[effectiveTool] && pointNearAnnotation(a, raw.x, raw.y, 0.03, aspectRatio),
      );
      if (hit && effectiveTool === 'INTERNAL_LINK') { onActivateLink(hit); return; }
      if (hit && effectiveTool === 'VOICE_NOTE') { onPlayVoiceNote(hit); return; }
      if (hit) { onSelectIds([hit.id]); return; }
      setPlaceDialog({
        kind: effectiveTool === 'INTERNAL_LINK' ? 'LINK' : effectiveTool === 'VOICE_NOTE' ? 'VOICE' : effectiveTool,
        x: raw.x, y: raw.y,
      });
      return;
    }

    if (effectiveTool === 'SELECT' || effectiveTool === 'RECT_SELECT' || effectiveTool === 'LASSO_SELECT') {
      const selAnns = pageAnns.filter((a) => selectedIds.includes(a.id));
      const unlocked = selAnns.filter((a) => !a.isLocked);
      const onlyPins = selAnns.length > 0 && selAnns.every(isPinAnnotation);
      const bounds = combinedBounds(selAnns);

      if (bounds && unlocked.length > 0 && !onlyPins) {
        const single = selAnns.length === 1 ? selAnns[0] : null;
        const rot = single && (single.points.length === 0 || single.type === 'SIGNATURE') ? single.rotationDeg ?? 0 : 0;
        const local = rot
          ? rotateNormPoint(raw.x, raw.y, (bounds.left + bounds.right) / 2, (bounds.top + bounds.bottom) / 2, -rot, aspectRatio)
          : raw;
        const tolX = 28 / Math.max(1, zoom) / 920;
        const tolY = tolX / Math.max(0.3, aspectRatio);
        const cxB = (bounds.left + bounds.right) / 2;
        const cyB = (bounds.top + bounds.bottom) / 2;
        const handlePts: Array<[string, number, number]> = [
          ['ROTATE', cxB, bounds.top - 24 / 920 / Math.max(0.3, aspectRatio)],
          ['TL', bounds.left, bounds.top], ['TM', cxB, bounds.top], ['TR', bounds.right, bounds.top],
          ['MR', bounds.right, cyB], ['BR', bounds.right, bounds.bottom], ['BM', cxB, bounds.bottom],
          ['BL', bounds.left, bounds.bottom], ['ML', bounds.left, cyB],
        ];
        const nearest = handlePts
          .map(([name, hx, hy]) => ({ name, d: Math.hypot((local.x - hx) / tolX, (local.y - hy) / tolY) }))
          .filter((hnd) => hnd.d <= 1.4)
          .sort((a, b) => a.d - b.d)[0];
        const origBoxes: Record<string, PageAnnotation> = {};
        for (const a of unlocked) origBoxes[a.id] = cloneAnn(a);
        if (nearest?.name === 'ROTATE') {
          dragRef.current = {
            kind: 'ROTATE_SELECTED', cx: cxB, cy: cyB,
            startAngleDeg: (Math.atan2(raw.y - cyB, (raw.x - cxB) * aspectRatio) * 180) / Math.PI,
            origBoxes,
          };
          return;
        }
        if (nearest) {
          dragRef.current = {
            kind: 'RESIZE_SELECTED', handle: nearest.name,
            startX: raw.x, startY: raw.y, origBoxes, origBounds: bounds,
          };
          return;
        }
        // Inside the selection box starts a move (Android behaviour).
        if (local.x >= bounds.left && local.x <= bounds.right && local.y >= bounds.top && local.y <= bounds.bottom && !e.shiftKey) {
          dragRef.current = {
            kind: 'MOVE_SELECTED', startX: raw.x, startY: raw.y,
            origBoxes, origBounds: bounds, moved: false,
          };
          return;
        }
      }

      const hit = [...pageAnns].reverse().find((a) => pointNearAnnotation(a, raw.x, raw.y, 0.022, aspectRatio));
      if (hit) {
        // Double-tap opens the editor for text/pin annotations.
        const now = Date.now();
        if (lastTapRef.current?.id === hit.id && now - lastTapRef.current.ts < 380) {
          lastTapRef.current = null;
          if (hit.type === 'TEXT_BOX' || hit.type === 'STICKY_NOTE') { onEditTextAnnotation(hit); return; }
          if (hit.type === 'IMAGE') { onEditImageAnnotation(hit); return; }
          if (hit.type === 'INTERNAL_LINK') { onActivateLink(hit); return; }
          if (hit.type === 'VOICE_NOTE') { onPlayVoiceNote(hit); return; }
        }
        lastTapRef.current = { id: hit.id, ts: now };
        let nextSel: string[];
        if (e.shiftKey) {
          nextSel = selectedIds.includes(hit.id)
            ? selectedIds.filter((id) => id !== hit.id)
            : expandGroups(pageAnns, [...selectedIds, hit.id]);
          onSelectIds(nextSel);
          return;
        }
        nextSel = selectedIds.includes(hit.id) ? selectedIds : expandGroups(pageAnns, [hit.id]);
        onSelectIds(nextSel);
        const origBoxes: Record<string, PageAnnotation> = {};
        for (const a of pageAnns) {
          if (nextSel.includes(a.id) && !a.isLocked) origBoxes[a.id] = cloneAnn(a);
        }
        const ob = combinedBounds(pageAnns.filter((a) => nextSel.includes(a.id))) ?? getBoundingBox(hit);
        dragRef.current = {
          kind: 'MOVE_SELECTED', startX: raw.x, startY: raw.y,
          origBoxes, origBounds: ob, moved: false,
        };
        return;
      }

      const mode: CanvasSelectionMode =
        effectiveTool === 'LASSO_SELECT' ? 'LASSO'
        : effectiveTool === 'RECT_SELECT' ? 'BOX'
        : selectionMode ?? (settings.selectIsLasso ? 'LASSO' : 'BOX');
      if (!e.shiftKey) onSelectIds([]);
      dragRef.current = {
        kind: 'SELECT_MARQUEE', points: [{ x: raw.x, y: raw.y }],
        mode, additive: e.shiftKey, baseIds: e.shiftKey ? selectedIds : [],
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pinchRef.current && activePointersRef.current.size >= 2 && onZoomChange) {
      const pts = [...activePointersRef.current.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const cx = (pts[0].x + pts[1].x) / 2;
      const cy = (pts[0].y + pts[1].y) / 2;
      onZoomChange(Math.min(6, Math.max(0.4, pinchRef.current.zoom * (dist / Math.max(1, pinchRef.current.dist)))));
      onPanOffsetChange({
        x: pinchRef.current.panX + (cx - pinchRef.current.cx),
        y: pinchRef.current.panY + (cy - pinchRef.current.cy),
      });
      return;
    }
    const drag = dragRef.current;
    if (!drag) {
      if (effectiveTool === 'ERASER' || effectiveTool === 'ERASER_STROKE' || effectiveTool === 'ERASER_PIXEL') {
        setEraserCursor(rawNorm(e.clientX, e.clientY));
      }
      return;
    }
    const raw = rawNorm(e.clientX, e.clientY);
    if (longPressRef.current && drag.kind === 'PAN') {
      const movedPx = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
      if (movedPx > 8) {
        window.clearTimeout(longPressRef.current);
        longPressRef.current = null;
      }
    }

    switch (drag.kind) {
      case 'PAN':
        onPanOffsetChange({
          x: drag.startPanX + (e.clientX - drag.startClientX),
          y: drag.startPanY + (e.clientY - drag.startClientY),
        });
        return;
      case 'LASER':
        setLaserTrail((prev) => [...prev.slice(-48), { x: raw.x, y: raw.y, ts: Date.now() }]);
        return;
      case 'DRAW_STROKE': {
        const events = typeof e.nativeEvent.getCoalescedEvents === 'function'
          ? e.nativeEvent.getCoalescedEvents()
          : [e.nativeEvent];
        for (const ev of events) {
          const fake = { ...e, clientX: ev.clientX, clientY: ev.clientY, pressure: ev.pressure, nativeEvent: ev } as React.PointerEvent;
          const pt = pointOf(fake, effectiveTool);
          const last = drag.points[drag.points.length - 1];
          if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 0.0006) drag.points.push(pt);
        }
        if (onLiveStrokeChanged) {
          const xs = drag.points.map((p) => p.x);
          const ys = drag.points.map((p) => p.y);
          onLiveStrokeChanged(pageIndex, {
            id: 'live_preview', pageIndex,
            type: effectiveTool === 'HIGHLIGHTER' ? 'HIGHLIGHTER' : 'INK_STROKE',
            colorArgb: effectiveTool === 'HIGHLIGHTER' ? settings.hlColorArgb : settings.defaultPenColor,
            strokeWidth: effectiveTool === 'HIGHLIGHTER' ? settings.hlWidth : settings.defaultPenWidth,
            opacity: effectiveTool === 'HIGHLIGHTER' ? settings.hlOpacity : settings.defaultPenOpacity,
            layerOrder: 9999, createdAt: Date.now(), points: drag.points,
            penStyle: settings.defaultPenStyle, highlighterMode: settings.hlMode,
            left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys),
            text: '',
          });
        }
        redrawOverlay();
        return;
      }
      case 'TEXT_HIGHLIGHT':
        drag.curX = raw.x;
        drag.curY = raw.y;
        redrawOverlay();
        return;
      case 'DRAW_SHAPE': {
        const snapped = applyToolSnaps(raw, 'SHAPE');
        const end = constrainedShapeEnd(settings.shapeKind, drag.startX, drag.startY, snapped.x, snapped.y, aspectRatio);
        drag.curX = end.x;
        drag.curY = end.y;
        redrawOverlay();
        return;
      }
      case 'ERASE': {
        setEraserCursor(raw);
        if (eraseSweep(drag.lastX, drag.lastY, raw.x, raw.y)) drag.changed = true;
        drag.lastX = raw.x;
        drag.lastY = raw.y;
        return;
      }
      case 'SELECT_MARQUEE':
        drag.points.push({ x: raw.x, y: raw.y });
        redrawOverlay();
        return;
      case 'MOVE_SELECTED': {
        let dx = raw.x - drag.startX;
        let dy = raw.y - drag.startY;
        // Clamp so the combined bounds stay on the page.
        dx = Math.max(-drag.origBounds.left, Math.min(1 - drag.origBounds.right, dx));
        dy = Math.max(-drag.origBounds.top, Math.min(1 - drag.origBounds.bottom, dy));
        // Centre snap guides.
        const guides: { x?: number; y?: number } = {};
        const cxNew = (drag.origBounds.left + drag.origBounds.right) / 2 + dx;
        const cyNew = (drag.origBounds.top + drag.origBounds.bottom) / 2 + dy;
        if (Math.abs(cxNew - 0.5) < 0.008) { dx += 0.5 - cxNew; guides.x = 0.5; }
        if (Math.abs(cyNew - 0.5) < 0.008) { dy += 0.5 - cyNew; guides.y = 0.5; }
        setSnapGuides(guides);
        if (Math.abs(dx) > 0.0005 || Math.abs(dy) > 0.0005) drag.moved = true;
        onUpdateAnnotations(
          (prev) =>
            prev.map((a) => {
              const orig = drag.origBoxes[a.id];
              if (!orig) return a;
              return {
                ...a,
                left: orig.left + dx, right: orig.right + dx,
                top: orig.top + dy, bottom: orig.bottom + dy,
                points: orig.type === 'SIGNATURE' ? orig.points : orig.points.map((pt) => ({ ...pt, x: pt.x + dx, y: pt.y + dy })),
              };
            }),
          false,
        );
        return;
      }
      case 'RESIZE_SELECTED': {
        const ob = drag.origBounds;
        const anchorX = drag.handle.includes('L') ? ob.right : drag.handle.includes('R') ? ob.left : (ob.left + ob.right) / 2;
        const anchorY = drag.handle.includes('T') ? ob.bottom : drag.handle.includes('B') ? ob.top : (ob.top + ob.bottom) / 2;
        const origW = Math.max(0.01, ob.right - ob.left);
        const origH = Math.max(0.01, ob.bottom - ob.top);
        let sx = drag.handle.includes('L') || drag.handle.includes('R')
          ? Math.max(0.08, Math.abs(raw.x - anchorX) / origW) * (raw.x >= anchorX ? 1 : -1) * (drag.handle.includes('L') ? -1 : 1)
          : 1;
        let sy = drag.handle.includes('T') || drag.handle.includes('B')
          ? Math.max(0.08, Math.abs(raw.y - anchorY) / origH) * (raw.y >= anchorY ? 1 : -1) * (drag.handle.includes('T') ? -1 : 1)
          : 1;
        // Keep the resize direction sane (no flip-through by dragging past anchor).
        sx = Math.abs(sx);
        sy = Math.abs(sy);
        const origList = Object.values(drag.origBoxes);
        const single = origList.length === 1 ? origList[0] : null;
        const isCorner = drag.handle.length === 2;
        if (isCorner && single?.type === 'SHAPE' && single.shapeKind && ShapeGeometryRules.isFixedAspectRatio(single.shapeKind)) {
          const s = Math.max(sx, sy);
          sx = s; sy = s;
        }
        if (e.shiftKey && isCorner) {
          const s = Math.max(sx, sy);
          sx = s; sy = s;
        }
        const mapX = (vx: number) => Math.max(0, Math.min(1, anchorX + (vx - anchorX) * sx));
        const mapY = (vy: number) => Math.max(0, Math.min(1, anchorY + (vy - anchorY) * sy));
        onUpdateAnnotations(
          (prev) =>
            prev.map((a) => {
              const orig = drag.origBoxes[a.id];
              if (!orig) return a;
              const next: PageAnnotation = {
                ...a,
                left: mapX(Math.min(orig.left, orig.right)),
                right: mapX(Math.max(orig.left, orig.right)),
                top: mapY(Math.min(orig.top, orig.bottom)),
                bottom: mapY(Math.max(orig.top, orig.bottom)),
                points: orig.type === 'SIGNATURE'
                  ? orig.points
                  : orig.points.map((pt) => ({ ...pt, x: mapX(pt.x), y: mapY(pt.y) })),
              };
              if (orig.type === 'TEXT_BOX' && isCorner) {
                next.fontSizeSp = Math.max(6, (orig.fontSizeSp ?? 16) * Math.max(sx, sy));
              }
              return next;
            }),
          false,
        );
        return;
      }
      case 'ROTATE_SELECTED': {
        const ang = (Math.atan2(raw.y - drag.cy, (raw.x - drag.cx) * aspectRatio) * 180) / Math.PI;
        let delta = ang - drag.startAngleDeg;
        const origList = Object.values(drag.origBoxes);
        const single = origList.length === 1 ? origList[0] : null;
        if (single && (single.points.length === 0 || single.type === 'SIGNATURE')) {
          const total = (single.rotationDeg ?? 0) + delta;
          const snapped = Math.round(total / 15) * 15;
          if (Math.abs(total - snapped) <= 4) delta = snapped - (single.rotationDeg ?? 0);
        } else {
          const snapped = Math.round(delta / 15) * 15;
          if (Math.abs(delta - snapped) <= 3) delta = snapped;
        }
        onUpdateAnnotations(
          (prev) =>
            prev.map((a) => {
              const orig = drag.origBoxes[a.id];
              if (!orig) return a;
              if (orig.points.length > 0 && orig.type !== 'SIGNATURE') {
                const pts = orig.points.map((pt) => {
                  const r = rotateNormPoint(pt.x, pt.y, drag.cx, drag.cy, delta, aspectRatio);
                  return { ...pt, x: r.x, y: r.y };
                });
                const xs = pts.map((pt) => pt.x);
                const ys = pts.map((pt) => pt.y);
                return { ...a, points: pts, left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
              }
              const ocx = (orig.left + orig.right) / 2;
              const ocy = (orig.top + orig.bottom) / 2;
              const rc = rotateNormPoint(ocx, ocy, drag.cx, drag.cy, delta, aspectRatio);
              const hw = Math.abs(orig.right - orig.left) / 2;
              const hh = Math.abs(orig.bottom - orig.top) / 2;
              return {
                ...a,
                left: rc.x - hw, right: rc.x + hw, top: rc.y - hh, bottom: rc.y + hh,
                rotationDeg: ((orig.rotationDeg ?? 0) + delta + 360) % 360,
              };
            }),
          false,
        );
        return;
      }
    }
  };

  const commitStrokeAnnotation = (points: StrokePoint[]) => {
    const isHl = effectiveTool === 'HIGHLIGHTER';
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const audioOffsetMs = audioOffsetProvider?.() ?? null;
    onAddAnnotation({
      id: uid('ann'), pageIndex,
      type: isHl ? 'HIGHLIGHTER' : 'INK_STROKE',
      colorArgb: isHl ? settings.hlColorArgb : settings.defaultPenColor,
      strokeWidth: isHl ? settings.hlWidth : settings.defaultPenWidth,
      opacity: isHl ? settings.hlOpacity : settings.defaultPenOpacity,
      layerOrder: getNextLayerOrder(), createdAt: Date.now(),
      penStyle: settings.defaultPenStyle,
      highlighterMode: settings.hlMode,
      highlighterWaveAmplitude: settings.hlWaveAmplitude,
      isSmooth: settings.handwritingSmoothing,
      points,
      left: Math.min(...xs), top: Math.min(...ys),
      right: Math.max(...xs), bottom: Math.max(...ys),
      text: '',
      ...(audioOffsetMs != null ? { audioOffsetMs } as Partial<PageAnnotation> : {}),
    });
    onStrokeCreated?.(audioOffsetMs);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) pinchRef.current = null;
    if (longPressRef.current) {
      window.clearTimeout(longPressRef.current);
      longPressRef.current = null;
    }
    const drag = dragRef.current;
    dragRef.current = null;
    setSnapGuides({});
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (toolOverride && toolOverride !== 'SELECT') {
      // Barrel-button override lasts one gesture (NEXT_TOOL keeps cycling base).
      if (settings.stylusButtonAction !== 'NEXT_TOOL') setToolOverride(null);
    }
    if (!drag) return;
    onWritingActiveChanged?.(false);
    onLiveStrokeChanged?.(pageIndex, null);

    if (drag.kind === 'TEXT_HIGHLIGHT') {
      const lines = computeSnappedTextLines(pageTextSpans, drag.startX, drag.startY, drag.curX, drag.curY);
      for (const ln of lines) {
        onAddAnnotation({
          id: uid('ann'), pageIndex, type: 'HIGHLIGHTER',
          colorArgb: settings.hlColorArgb, strokeWidth: settings.hlWidth,
          opacity: settings.hlOpacity, layerOrder: getNextLayerOrder(),
          createdAt: Date.now(), highlighterMode: 'TEXT_HIGHLIGHT',
          highlighterWaveAmplitude: settings.hlWaveAmplitude,
          points: [{ x: ln.x0, y: ln.cy, pressure: 0.5 }, { x: ln.x1, y: ln.cy, pressure: 0.5 }],
          left: ln.x0, top: ln.cy, right: ln.x1, bottom: ln.cy, text: '',
        });
      }
      redrawOverlay();
      return;
    }

    if (drag.kind === 'DRAW_STROKE' && drag.points.length >= 1) {
      const pts = drag.points;
      // Scribble-to-erase (Android: intersecting annotations are erased)
      if (effectiveTool === 'PEN' && settings.scribbleToErase && detectScribbleGesture(pts)) {
        const victims = pageAnns.filter(
          (a) => !a.isLocked && strokeSelectMatches(a, pts, 0.012),
        );
        if (victims.length > 0) {
          onDeleteAnnotationsById(victims.map((v) => v.id));
          redrawOverlay();
          return;
        }
      }
      // Shape auto-recognition (shape tool auto mode or pen recognition)
      const wantRecognize =
        (effectiveTool === 'SHAPE' && shapeAutoMode) ||
        (effectiveTool === 'PEN' && settings.shapeRecognition);
      if (wantRecognize) {
        const recognized = tryRecognizeFreehandShape(pts, aspectRatio);
        if (recognized) {
          const xs = pts.map((p) => p.x);
          const ys = pts.map((p) => p.y);
          const isLine = recognized === 'LINE';
          onAddAnnotation({
            id: uid('ann'), pageIndex, type: 'SHAPE', shapeKind: recognized,
            colorArgb: effectiveTool === 'SHAPE' ? settings.shapeColorArgb : settings.defaultPenColor,
            fillColorArgb: effectiveTool === 'SHAPE' ? settings.shapeFillArgb : null,
            fillOpacity: settings.shapeFillOpacity,
            strokeWidth: effectiveTool === 'SHAPE' ? settings.shapeWidth : settings.defaultPenWidth,
            dashStyle: settings.shapeDash,
            opacity: effectiveTool === 'SHAPE' ? 1 : settings.defaultPenOpacity,
            layerOrder: getNextLayerOrder(), createdAt: Date.now(), points: [],
            left: isLine ? pts[0].x : Math.min(...xs),
            top: isLine ? pts[0].y : Math.min(...ys),
            right: isLine ? pts[pts.length - 1].x : Math.max(...xs),
            bottom: isLine ? pts[pts.length - 1].y : Math.max(...ys),
            text: '',
          });
          redrawOverlay();
          return;
        }
        if (effectiveTool === 'SHAPE' && shapeAutoMode) {
          redrawOverlay();
          return; // unrecognised auto-shape is discarded, as on Android
        }
      }
      commitStrokeAnnotation(pts);
      return;
    }

    if (drag.kind === 'DRAW_SHAPE') {
      if (Math.hypot((drag.curX - drag.startX) * aspectRatio, drag.curY - drag.startY) > 0.012) {
        onAddAnnotation({
          id: uid('ann'), pageIndex, type: 'SHAPE', shapeKind: settings.shapeKind,
          colorArgb: settings.shapeColorArgb, fillColorArgb: settings.shapeFillArgb,
          fillOpacity: settings.shapeFillOpacity, strokeWidth: settings.shapeWidth,
          dashStyle: settings.shapeDash, opacity: 1,
          layerOrder: getNextLayerOrder(), createdAt: Date.now(), points: [],
          left: drag.startX, top: drag.startY, right: drag.curX, bottom: drag.curY,
          text: '',
        });
      }
      redrawOverlay();
      return;
    }

    if (drag.kind === 'SELECT_MARQUEE') {
      if (drag.points.length >= 2) {
        let hitIds: string[];
        if (drag.mode === 'LASSO') {
          hitIds = pageAnns.filter((a) => lassoIntersectsAnnotation(a, drag.points)).map((a) => a.id);
        } else if (drag.mode === 'STROKE') {
          hitIds = pageAnns.filter((a) => strokeSelectMatches(a, drag.points)).map((a) => a.id);
        } else {
          const xs = drag.points.map((p) => p.x);
          const ys = drag.points.map((p) => p.y);
          const minX = Math.min(...xs), maxX = Math.max(...xs);
          const minY = Math.min(...ys), maxY = Math.max(...ys);
          hitIds = pageAnns
            .filter((a) => {
              const b = getBoundingBox(a);
              return !(b.right < minX || b.left > maxX || b.bottom < minY || b.top > maxY);
            })
            .map((a) => a.id);
        }
        const expanded = expandGroups(pageAnns, hitIds);
        onSelectIds(drag.additive ? [...new Set([...drag.baseIds, ...expanded])] : expanded);
      }
      redrawOverlay();
      return;
    }

    if (drag.kind === 'ERASE') {
      if (drag.changed) onUpdateAnnotations((prev) => [...prev], true);
      return;
    }

    if (drag.kind === 'MOVE_SELECTED' || drag.kind === 'RESIZE_SELECTED' || drag.kind === 'ROTATE_SELECTED') {
      onUpdateAnnotations((prev) => [...prev], true);
    }
  };


  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (readOnly) return;
    const { x, y } = toNormCoords(e.clientX, e.clientY);
    const hit = [...pageAnns].reverse().find((a) => pointNearAnnotation(a, x, y, 0.025, aspectRatio));
    if (!hit) return;
    if (hit.type === 'TEXT_BOX' || hit.type === 'STICKY_NOTE') onEditTextAnnotation(hit);
    else if (hit.type === 'IMAGE') onEditImageAnnotation(hit);
    else if (hit.type === 'INTERNAL_LINK') onActivateLink(hit);
    else if (hit.type === 'VOICE_NOTE') onPlayVoiceNote(hit);
  };

  const cursorStyle = useMemo(() => {
    if (readOnly || effectiveTool === 'PAN_READ') return 'grab';
    if (effectiveTool === 'SELECT' || effectiveTool === 'RECT_SELECT' || effectiveTool === 'LASSO_SELECT') return 'default';
    if (effectiveTool === 'TEXT_BOX' || effectiveTool === 'STICKY_NOTE') return 'text';
    if (effectiveTool === 'ERASER' || effectiveTool === 'ERASER_STROKE' || effectiveTool === 'ERASER_PIXEL') return 'none';
    return 'crosshair';
  }, [effectiveTool, readOnly]);

  // ---- Placement helpers (Android PdfEditorScreen insert geometry) ----
  const addPlaced = (ann: PageAnnotation) => {
    onAddAnnotation(ann);
    onSelectIds([ann.id]);
    setPlaceDialog(null);
  };
  const placeStamp = (kind: StampKind, colorArgb: number) => {
    if (!placeDialog) return;
    const { x: nx, y: ny } = placeDialog;
    addPlaced({
      id: uid('ann'), pageIndex, type: 'STAMP', colorArgb, strokeWidth: 3.5, opacity: 1,
      layerOrder: getNextLayerOrder(), createdAt: Date.now(), points: [],
      left: Math.max(0, Math.min(0.75, nx - 0.12)), top: Math.max(0, Math.min(0.9, ny - 0.04)),
      right: Math.min(1, Math.max(0.2, nx + 0.12)), bottom: Math.min(1, Math.max(0.1, ny + 0.04)),
      text: kind, stampKind: kind,
    });
  };
  const placeSticker = (sym: string) => {
    if (!placeDialog) return;
    const { x: nx, y: ny } = placeDialog;
    addPlaced({
      id: uid('ann'), pageIndex, type: 'STICKER',
      colorArgb: isEmojiSticker(sym) ? 0 : settings.defaultPenColor,
      strokeWidth: 3.5, opacity: 1, layerOrder: getNextLayerOrder(),
      createdAt: Date.now(), points: [],
      left: nx, top: ny, right: Math.min(1, nx + 0.08), bottom: Math.min(1, ny + 0.08),
      text: sym, stickerIconName: sym,
    });
  };
  const placeSignature = (points: StrokePoint[], colorArgb: number) => {
    if (!placeDialog) return;
    const { x: nx, y: ny } = placeDialog;
    addPlaced({
      id: uid('ann'), pageIndex, type: 'SIGNATURE', colorArgb, strokeWidth: 3.5, opacity: 1,
      layerOrder: getNextLayerOrder(), createdAt: Date.now(), points,
      left: Math.max(0, Math.min(0.72, nx - 0.14)), top: Math.max(0, Math.min(0.85, ny - 0.06)),
      right: Math.min(1, Math.max(0.2, nx + 0.14)), bottom: Math.min(1, Math.max(0.1, ny + 0.06)),
      text: '',
    });
  };
  const placeLink = (label: string, targetPage: number | null, targetUrl: string | null) => {
    if (!placeDialog) return;
    const { x: nx, y: ny } = placeDialog;
    addPlaced({
      id: uid('ann'), pageIndex, type: 'INTERNAL_LINK', colorArgb: 0xff2563eb | 0,
      strokeWidth: 2, opacity: 1, layerOrder: getNextLayerOrder(),
      createdAt: Date.now(), points: [],
      left: Math.min(0.94, nx), top: Math.min(0.94, ny),
      right: Math.min(1, nx + 0.055), bottom: Math.min(1, ny + 0.055),
      text: label, targetPageIndex: targetPage, targetUrl,
    });
  };
  const placeVoice = (dataUrl: string, durationMs: number, label: string) => {
    if (!placeDialog) return;
    const { x: nx, y: ny } = placeDialog;
    addPlaced({
      id: uid('ann'), pageIndex, type: 'VOICE_NOTE', colorArgb: 0xff7c3aed | 0,
      strokeWidth: 2, opacity: 1, layerOrder: getNextLayerOrder(),
      createdAt: Date.now(), points: [],
      left: Math.min(0.94, nx), top: Math.min(0.94, ny),
      right: Math.min(1, nx + 0.06), bottom: Math.min(1, ny + 0.06),
      text: label, mediaDataUrl: dataUrl, audioDurationMs: durationMs,
    });
  };
  const handleImageFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const anchor = pendingImageAtRef.current;
    let idx = 0;
    for (const file of Array.from(files)) {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      }).catch(() => '');
      if (!dataUrl) continue;
      const dims = await new Promise<{ w: number; h: number }>((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ w: img.naturalWidth || 4, h: img.naturalHeight || 3 });
        img.onerror = () => resolve({ w: 4, h: 3 });
        img.src = dataUrl;
      });
      // Android insertAspectPreservedImage: normW 0.28, height from aspect.
      const normW = 0.28;
      const normH = Math.min(0.7, Math.max(0.06, normW * (dims.h / Math.max(1, dims.w)) * aspectRatio));
      const nx = Math.min(0.9, anchor.x + idx * 0.03);
      const ny = Math.min(0.9, anchor.y + idx * 0.03);
      const left = Math.max(0, Math.min(1 - normW, nx - normW / 2));
      const top = Math.max(0, Math.min(1 - normH, ny - normH / 2));
      const ann: PageAnnotation = {
        id: uid('ann'), pageIndex, type: 'IMAGE', colorArgb: settings.defaultPenColor,
        strokeWidth: 2, opacity: 1, layerOrder: getNextLayerOrder() + idx,
        createdAt: Date.now(), points: [],
        left, top, right: Math.min(1, left + normW), bottom: Math.min(1, top + normH),
        text: '', mediaDataUrl: dataUrl,
        cropLeft: 0, cropTop: 0, cropRight: 1, cropBottom: 1,
      };
      onAddAnnotation(ann);
      onSelectIds([ann.id]);
      idx++;
    }
  };

  const bn = settings.language === 'BANGLA';

  return (
    <div
      className="relative flex items-center justify-center w-full h-full overflow-hidden select-none"
      style={{ touchAction: 'none' }}
      onWheel={(e) => {
        if ((e.ctrlKey || e.metaKey) && onZoomChange) {
          e.preventDefault();
          onZoomChange(Math.min(6, Math.max(0.4, zoom * (e.deltaY < 0 ? 1.1 : 0.9))));
        }
      }}
    >
      <div
        ref={containerRef}
        className="relative shadow-2xl rounded-sm overflow-hidden bg-white transition-transform duration-75"
        style={{
          width: `min(92vw, ${Math.round(680 * Math.max(0.75, aspectRatio))}px)`,
          aspectRatio: `${aspectRatio}`,
          transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
          cursor: cursorStyle,
        }}
      >
        <canvas ref={pdfCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
        <canvas
          ref={overlayCanvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => setEraserCursor(null)}
          onDoubleClick={handleDoubleClick}
          onContextMenu={(e) => e.preventDefault()}
          className="absolute inset-0 w-full h-full"
        />

        {/* Ruler drag chip (Android: drag ↕ moves ruler, ↔ rotates ±60°) */}
        {showRuler && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              toolOverlayDragRef.current = {
                target: 'RULER', startX: e.clientX, startY: e.clientY,
                origRuler: { ...rulerPos }, origProt: { ...protractorPos },
              };
            }}
            onPointerMove={(e) => {
              const td = toolOverlayDragRef.current;
              if (!td || td.target !== 'RULER') return;
              const rect = containerRef.current?.getBoundingClientRect();
              if (!rect) return;
              setRulerPos({
                y: Math.min(0.9, Math.max(0.1, td.origRuler.y + (e.clientY - td.startY) / rect.height)),
                angleDeg: Math.min(60, Math.max(-60, td.origRuler.angleDeg + (e.clientX - td.startX) * 0.15)),
              });
            }}
            onPointerUp={() => { toolOverlayDragRef.current = null; }}
            className="absolute top-2 right-2 px-2.5 py-1.5 rounded-2xl bg-indigo-100 text-indigo-900 text-[11px] font-semibold shadow cursor-move touch-none"
          >
            {bn ? 'রুলার' : 'Ruler'} {Math.round(rulerPos.angleDeg)}° ({bn ? 'টানুন' : 'Drag'})
          </div>
        )}

        {/* Protractor drag chip */}
        {showProtractor && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              toolOverlayDragRef.current = {
                target: 'PROTRACTOR', startX: e.clientX, startY: e.clientY,
                origRuler: { ...rulerPos }, origProt: { ...protractorPos },
              };
            }}
            onPointerMove={(e) => {
              const td = toolOverlayDragRef.current;
              if (!td || td.target !== 'PROTRACTOR') return;
              const rect = containerRef.current?.getBoundingClientRect();
              if (!rect) return;
              setProtractorPos({
                x: Math.min(0.9, Math.max(0.1, td.origProt.x + (e.clientX - td.startX) / rect.width)),
                y: Math.min(0.9, Math.max(0.1, td.origProt.y + (e.clientY - td.startY) / rect.height)),
              });
            }}
            onPointerUp={() => { toolOverlayDragRef.current = null; }}
            className="absolute bottom-2 right-2 px-2.5 py-1.5 rounded-2xl bg-teal-100 text-teal-900 text-[11px] font-semibold shadow cursor-move touch-none"
          >
            {bn ? 'চাঁদা' : 'Protractor'} ({bn ? 'টানুন' : 'Drag'})
          </div>
        )}

        {/* Long-press paste pill */}
        {pastePill && onPasteAtPosition && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              onPasteAtPosition(pastePill.x, pastePill.y);
              setPastePill(null);
            }}
            className="absolute px-3 py-1.5 rounded-full bg-blue-600 text-white text-xs font-bold shadow-xl z-10"
            style={{ left: `${pastePill.x * 100}%`, top: `${pastePill.y * 100}%`, transform: 'translate(-50%, -130%)' }}
          >
            {bn ? 'পেস্ট করুন' : 'Paste'}
          </button>
        )}
      </div>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          void handleImageFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {placeDialog && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => setPlaceDialog(null)}
        >
          <div
            className="w-full max-w-md max-h-[86vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {placeDialog.kind === 'STAMP' && (
              <>
                <div className="font-bold text-sm mb-3">{bn ? 'স্ট্যাম্প' : 'Stamps'}</div>
                <div className="space-y-2">
                  {STAMP_OPTIONS.map((opt) => (
                    <button
                      key={opt.kind}
                      type="button"
                      onClick={() => placeStamp(opt.kind, opt.colorArgb)}
                      className="w-full py-2.5 rounded-lg border-[3px] font-extrabold tracking-wide"
                      style={{ borderColor: argbToCss(opt.colorArgb), color: argbToCss(opt.colorArgb), background: `${argbToCss(opt.colorArgb)}14` }}
                    >
                      {opt.kind === 'DATE'
                        ? new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                        : opt.label}
                    </button>
                  ))}
                </div>
              </>
            )}
            {placeDialog.kind === 'STICKER' && (
              <>
                <div className="font-bold text-sm mb-2">{bn ? 'স্টিকার, ব্যাজ ও প্রতীক' : 'Stickers, Badges & Symbols'}</div>
                <div className="text-[11px] font-semibold opacity-60 mb-1.5">Academic &amp; Study Labels</div>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {STICKER_BADGES.map((sym) => (
                    <button key={sym} type="button" onClick={() => placeSticker(sym)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                      {sym}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5 mb-3">
                  {STICKER_SYMBOLS.map((sym) => (
                    <button key={sym} type="button" onClick={() => placeSticker(sym)}
                      className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-lg">
                      {sym}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STICKER_MATH_SYMBOLS.map((sym) => (
                    <button key={sym} type="button" onClick={() => placeSticker(sym)}
                      className="w-10 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-base font-semibold">
                      {sym}
                    </button>
                  ))}
                </div>
              </>
            )}
            {placeDialog.kind === 'SIGNATURE' && (
              <SignaturePad bn={bn} onSave={placeSignature} onCancel={() => setPlaceDialog(null)} />
            )}
            {placeDialog.kind === 'LINK' && (
              <LinkForm bn={bn} currentPage={pageIndex} onSave={placeLink} onCancel={() => setPlaceDialog(null)} />
            )}
            {placeDialog.kind === 'VOICE' && (
              <VoiceRecorder bn={bn} onSave={placeVoice} onCancel={() => setPlaceDialog(null)} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SignaturePad({
  bn, onSave, onCancel,
}: {
  bn: boolean;
  onSave: (points: StrokePoint[], colorArgb: number) => void;
  onCancel: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointsRef = useRef<StrokePoint[]>([]);
  const drawingRef = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const [color, setColor] = useState(0xff2563eb | 0);

  const redraw = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = argbToCss(color);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pointsRef.current.forEach((p, i) => {
      const px = p.x * canvas.width;
      const py = p.y * canvas.height;
      if (i === 0 || (p as StrokePoint & { penUp?: boolean }).penUp) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  };
  useEffect(redraw, [color]);

  const posOf = (e: React.PointerEvent) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  return (
    <div>
      <div className="font-bold text-sm mb-2">{bn ? 'স্বাক্ষর আঁকুন' : 'Draw Signature'}</div>
      <canvas
        ref={canvasRef}
        width={520}
        height={200}
        className="w-full h-44 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 bg-white touch-none cursor-crosshair"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawingRef.current = true;
          const p = posOf(e);
          pointsRef.current.push({ ...p, pressure: e.pressure || 0.5, penUp: true } as StrokePoint);
          setHasInk(true);
          redraw();
        }}
        onPointerMove={(e) => {
          if (!drawingRef.current) return;
          const p = posOf(e);
          pointsRef.current.push({ ...p, pressure: e.pressure || 0.5 });
          redraw();
        }}
        onPointerUp={() => { drawingRef.current = false; }}
      />
      <div className="flex items-center gap-2 mt-3">
        {[0xff2563eb | 0, 0xff0f172a | 0, 0xffdc2626 | 0].map((c) => (
          <button key={c} type="button" onClick={() => setColor(c)}
            className="w-7 h-7 rounded-full border-2"
            style={{ background: argbToCss(c), borderColor: color === c ? '#2563eb' : 'transparent' }} />
        ))}
        <button type="button" className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800"
          onClick={() => { pointsRef.current = []; setHasInk(false); redraw(); }}>
          {bn ? 'মুছুন' : 'Clear'}
        </button>
        <div className="flex-1" />
        <button type="button" className="px-3 py-1.5 rounded-lg text-xs font-semibold" onClick={onCancel}>
          {bn ? 'বাতিল' : 'Cancel'}
        </button>
        <button type="button" disabled={!hasInk}
          className="px-4 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white disabled:opacity-40"
          onClick={() => onSave(pointsRef.current, color)}>
          {bn ? 'বসান' : 'Place'}
        </button>
      </div>
    </div>
  );
}

function LinkForm({
  bn, currentPage, onSave, onCancel,
}: {
  bn: boolean;
  currentPage: number;
  onSave: (label: string, targetPage: number | null, targetUrl: string | null) => void;
  onCancel: () => void;
}) {
  const [tab, setTab] = useState<'PAGE' | 'URL'>('PAGE');
  const [label, setLabel] = useState('');
  const [page, setPage] = useState(String(currentPage + 1));
  const [url, setUrl] = useState('');
  const valid = tab === 'PAGE' ? Number(page) >= 1 : url.trim().length > 3;
  return (
    <div>
      <div className="font-bold text-sm mb-3">{bn ? 'লিংক যোগ করুন' : 'Add Link'}</div>
      <div className="flex gap-1.5 mb-3">
        {(['PAGE', 'URL'] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold ${tab === t ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>
            {t === 'PAGE' ? (bn ? 'এই PDF-এর পেজ' : 'Page in this PDF') : (bn ? 'ওয়েবসাইট' : 'Website URL')}
          </button>
        ))}
      </div>
      <label className="block text-xs font-semibold mb-1">{bn ? 'লেবেল' : 'Label'}</label>
      <input value={label} onChange={(e) => setLabel(e.target.value)}
        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm mb-3"
        placeholder={bn ? 'যেমন: অধ্যায় ৩' : 'e.g. Chapter 3'} />
      {tab === 'PAGE' ? (
        <>
          <label className="block text-xs font-semibold mb-1">{bn ? 'লক্ষ্য পেজ নম্বর' : 'Target page number'}</label>
          <input value={page} onChange={(e) => setPage(e.target.value.replace(/[^0-9]/g, ''))} inputMode="numeric"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm" />
        </>
      ) : (
        <>
          <label className="block text-xs font-semibold mb-1">URL</label>
          <input value={url} onChange={(e) => setUrl(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
            placeholder="https://…" />
        </>
      )}
      <div className="flex justify-end gap-2 mt-4">
        <button type="button" className="px-3 py-1.5 rounded-lg text-xs font-semibold" onClick={onCancel}>
          {bn ? 'বাতিল' : 'Cancel'}
        </button>
        <button type="button" disabled={!valid}
          className="px-4 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white disabled:opacity-40"
          onClick={() =>
            onSave(
              label.trim() || (tab === 'PAGE' ? `Page ${page}` : url.trim()),
              tab === 'PAGE' ? Math.max(0, Number(page) - 1) : null,
              tab === 'URL' ? (/^https?:\/\//.test(url.trim()) ? url.trim() : `https://${url.trim()}`) : null,
            )
          }>
          {bn ? 'বসান' : 'Place'}
        </button>
      </div>
    </div>
  );
}

function VoiceRecorder({
  bn, onSave, onCancel,
}: {
  bn: boolean;
  onSave: (dataUrl: string, durationMs: number, label: string) => void;
  onCancel: () => void;
}) {
  const [recording, setRecording] = useState(false);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState(0);
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedRef = useRef(0);

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunksRef.current = [];
      rec.ondataavailable = (ev) => { if (ev.data.size > 0) chunksRef.current.push(ev.data); };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onload = () => setDataUrl(String(reader.result));
        reader.readAsDataURL(blob);
        setDurationMs(Date.now() - startedRef.current);
        setRecording(false);
      };
      recorderRef.current = rec;
      startedRef.current = Date.now();
      rec.start();
      setRecording(true);
    } catch {
      setError(bn ? 'মাইক্রোফোনের অনুমতি পাওয়া যায়নি।' : 'Microphone permission was not granted.');
    }
  };

  return (
    <div>
      <div className="font-bold text-sm mb-3">{bn ? 'ভয়েস নোট' : 'Voice Note'}</div>
      {error && <div className="text-xs text-rose-500 mb-2">{error}</div>}
      <div className="flex items-center gap-2">
        {!recording ? (
          <button type="button" onClick={() => void start()}
            className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold">
            ● {dataUrl ? (bn ? 'আবার রেকর্ড' : 'Re-record') : (bn ? 'রেকর্ড শুরু' : 'Start recording')}
          </button>
        ) : (
          <button type="button" onClick={() => recorderRef.current?.stop()}
            className="px-4 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold animate-pulse">
            ■ {bn ? 'থামান' : 'Stop'}
          </button>
        )}
        {dataUrl && !recording && (
          <span className="text-xs font-semibold">
            {Math.floor(durationMs / 60000)}:{String(Math.floor(durationMs / 1000) % 60).padStart(2, '0')}
          </span>
        )}
      </div>
      {dataUrl && <audio controls src={dataUrl} className="w-full mt-3" />}
      <label className="block text-xs font-semibold mt-3 mb-1">{bn ? 'লেবেল' : 'Label'}</label>
      <input value={label} onChange={(e) => setLabel(e.target.value)}
        className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
        placeholder={bn ? 'যেমন: ব্যাখ্যা' : 'e.g. Explanation'} />
      <div className="flex justify-end gap-2 mt-4">
        <button type="button" className="px-3 py-1.5 rounded-lg text-xs font-semibold" onClick={onCancel}>
          {bn ? 'বাতিল' : 'Cancel'}
        </button>
        <button type="button" disabled={!dataUrl}
          className="px-4 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white disabled:opacity-40"
          onClick={() => dataUrl && onSave(dataUrl, durationMs, label.trim() || (bn ? 'ভয়েস নোট' : 'Voice note'))}>
          {bn ? 'বসান' : 'Place'}
        </button>
      </div>
    </div>
  );
}
