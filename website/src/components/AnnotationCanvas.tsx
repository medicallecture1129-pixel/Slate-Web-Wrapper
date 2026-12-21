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
}

interface LaserPoint {
  x: number;
  y: number;
  ts: number;
}

type DragInteraction =
  | { kind: 'PAN'; startClientX: number; startClientY: number; startPanX: number; startPanY: number }
  | { kind: 'DRAW_STROKE'; points: StrokePoint[] }
  | { kind: 'DRAW_SHAPE'; startX: number; startY: number; curX: number; curY: number }
  | { kind: 'SELECT_MARQUEE'; points: StrokePoint[]; isLasso: boolean }
  | { kind: 'MOVE_SELECTED'; startX: number; startY: number; origBoxes: Record<string, PageAnnotation> }
  | {
      kind: 'RESIZE_SELECTED';
      handle: string;
      startX: number;
      startY: number;
      origAnn: PageAnnotation;
    }
  | { kind: 'ROTATE_SELECTED'; cx: number; cy: number; origAnn: PageAnnotation }
  | { kind: 'ERASE'; lastX: number; lastY: number }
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

function getBoundingBox(ann: PageAnnotation): { left: number; top: number; right: number; bottom: number } {
  if ((ann.type === 'INK_STROKE' || ann.type === 'HIGHLIGHTER') && ann.points.length > 0) {
    let minX = 1;
    let minY = 1;
    let maxX = 0;
    let maxY = 0;
    for (const p of ann.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    return {
      left: Math.max(0, minX - 0.01),
      top: Math.max(0, minY - 0.01),
      right: Math.min(1, maxX + 0.01),
      bottom: Math.min(1, maxY + 0.01),
    };
  }
  return {
    left: Math.min(ann.left, ann.right),
    top: Math.min(ann.top, ann.bottom),
    right: Math.max(ann.left, ann.right),
    bottom: Math.max(ann.top, ann.bottom),
  };
}

function pointNearAnnotation(ann: PageAnnotation, nx: number, ny: number, tol = 0.025): boolean {
  if ((ann.type === 'INK_STROKE' || ann.type === 'HIGHLIGHTER') && ann.points.length > 0) {
    for (const p of ann.points) {
      if (Math.hypot(p.x - nx, p.y - ny) <= tol) return true;
    }
    return false;
  }
  const b = getBoundingBox(ann);
  return nx >= b.left - tol && nx <= b.right + tol && ny >= b.top - tol && ny <= b.bottom + tol;
}

function tryRecognizeFreehandShape(points: StrokePoint[]): ShapeKind | null {
  if (points.length < 10) return null;
  let minX = 1, minY = 1, maxX = 0, maxY = 0;
  let pathLen = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) pathLen += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
  }
  const w = maxX - minX;
  const h = maxY - minY;
  if (Math.hypot(w, h) < 0.05) return null;
  const startEndDist = Math.hypot(points[0].x - points[points.length - 1].x, points[0].y - points[points.length - 1].y);
  // Straight line
  if (pathLen > 0 && startEndDist / pathLen > 0.92) {
    return 'LINE';
  }
  // Closed shape
  if (startEndDist < Math.max(w, h) * 0.28) {
    const perimRect = 2 * (w + h);
    const ratio = pathLen / Math.max(0.001, perimRect);
    if (ratio >= 0.72 && ratio <= 0.88 && Math.abs(w - h) < Math.max(w, h) * 0.25) {
      return 'CIRCLE';
    }
    if (ratio >= 0.89 && ratio <= 1.15) {
      return 'RECTANGLE';
    }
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
  } = props;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<DragInteraction | null>(null);
  const [laserTrail, setLaserTrail] = useState<LaserPoint[]>([]);
  const [, setTick] = useState(0);

  // Draggable Ruler & Protractor state
  const [rulerPos, setRulerPos] = useState({ x: 0.5, y: 0.5, angleDeg: 0 });
  const [protractorPos, setProtractorPos] = useState({ x: 0.5, y: 0.48, angleDeg: 0 });
  const toolOverlayDragRef = useRef<{
    target: 'RULER' | 'PROTRACTOR';
    mode: 'MOVE' | 'ROTATE';
    startX: number;
    startY: number;
    orig: { x: number; y: number; angleDeg: number };
  } | null>(null);

  const pageWidthPx = 920;
  const pageHeightPx = Math.round(pageWidthPx / Math.max(0.35, aspectRatio));

  const pageAnns = useMemo(
    () => annotations.filter((a) => a.pageIndex === pageIndex).sort((a, b) => a.layerOrder - b.layerOrder),
    [annotations, pageIndex],
  );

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
      drawSingleAnnotationOnCanvas(ctx, ann, w, h, imageCacheRef.current);
    }

    // In-progress drawing
    const drag = dragRef.current;
    if (drag?.kind === 'DRAW_STROKE' && drag.points.length > 0) {
      const isHl = activeTool === 'HIGHLIGHTER';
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
        points: drag.points,
        left: 0,
        top: 0,
        right: 1,
        bottom: 1,
        text: '',
      };
      drawSingleAnnotationOnCanvas(ctx, previewAnn, w, h);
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
      drawSingleAnnotationOnCanvas(ctx, previewAnn, w, h);
    } else if (drag?.kind === 'SELECT_MARQUEE' && drag.points.length >= 2) {
      ctx.save();
      ctx.strokeStyle = '#2563eb';
      ctx.fillStyle = 'rgba(37, 99, 235, 0.12)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      if (drag.isLasso) {
        ctx.beginPath();
        drag.points.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x * w, p.y * h);
          else ctx.lineTo(p.x * w, p.y * h);
        });
        ctx.closePath();
        ctx.fill();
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

    // Selection bounding boxes & handles
    if (selectedIds.length > 0) {
      const selAnns = pageAnns.filter((a) => selectedIds.includes(a.id));
      for (const ann of selAnns) {
        const b = getBoundingBox(ann);
        const bx = b.left * w;
        const by = b.top * h;
        const bw = Math.max(16, (b.right - b.left) * w);
        const bh = Math.max(16, (b.bottom - b.top) * h);
        ctx.save();
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(bx, by, bw, bh);
        ctx.setLineDash([]);
        if (selAnns.length === 1 && ann.type !== 'INK_STROKE' && ann.type !== 'HIGHLIGHTER') {
          const handles = [
            [bx, by],
            [bx + bw / 2, by],
            [bx + bw, by],
            [bx + bw, by + bh / 2],
            [bx + bw, by + bh],
            [bx + bw / 2, by + bh],
            [bx, by + bh],
            [bx, by + bh / 2],
          ];
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#2563eb';
          ctx.lineWidth = 2;
          for (const [hx, hy] of handles) {
            ctx.beginPath();
            ctx.arc(hx, hy, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          // Rotation knob above top center
          ctx.beginPath();
          ctx.moveTo(bx + bw / 2, by);
          ctx.lineTo(bx + bw / 2, by - 22);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(bx + bw / 2, by - 24, 7, 0, Math.PI * 2);
          ctx.fillStyle = '#2563eb';
          ctx.fill();
        }
        ctx.restore();
      }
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
    activeTool,
    settings,
    selectedIds,
    laserTrail,
  ]);

  useEffect(() => {
    redrawOverlay();
  });

  const toNormCoords = (clientX: number, clientY: number): { x: number; y: number } => {
    const el = containerRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    let x = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    let y = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height)));
    if (gridSnap) {
      x = Math.round(x * 40) / 40;
      y = Math.round(y * 40) / 40;
    }
    return { x, y };
  };

  const getNextLayerOrder = () => {
    let maxL = 0;
    for (const a of pageAnns) if (a.layerOrder > maxL) maxL = a.layerOrder;
    return maxL + 1;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button > 1) return;
    // Stylus-only mode / Palm rejection
    if (settings.stylusOnlyMode && e.pointerType === 'touch' && activeTool !== 'PAN_READ') {
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = toNormCoords(e.clientX, e.clientY);

    if (onRequestPlaceAt && onRequestPlaceAt(x, y)) {
      return;
    }

    // Stylus barrel button quick eraser
    if (e.pointerType === 'pen' && e.buttons === 2) {
      dragRef.current = { kind: 'ERASE', lastX: x, lastY: y };
      return;
    }

    if (activeTool === 'PAN_READ' || readOnly) {
      // Allow tapping links / voice notes even in read-only mode
      const hit = [...pageAnns].reverse().find((a) => pointNearAnnotation(a, x, y));
      if (hit?.type === 'INTERNAL_LINK') {
        onActivateLink(hit);
        return;
      }
      if (hit?.type === 'VOICE_NOTE') {
        onPlayVoiceNote(hit);
        return;
      }
      dragRef.current = {
        kind: 'PAN',
        startClientX: e.clientX,
        startClientY: e.clientY,
        startPanX: panOffset.x,
        startPanY: panOffset.y,
      };
      return;
    }

    if (activeTool === 'EYEDROPPER') {
      const pdfCanvas = pdfCanvasRef.current;
      const ovCanvas = overlayCanvasRef.current;
      if (pdfCanvas && ovCanvas) {
        const px = Math.floor(x * (pdfCanvas.width - 1));
        const py = Math.floor(y * (pdfCanvas.height - 1));
        const ovData = ovCanvas.getContext('2d')?.getImageData(px, py, 1, 1).data;
        const pdfData = pdfCanvas.getContext('2d')?.getImageData(px, py, 1, 1).data;
        const pixel = ovData && ovData[3] > 20 ? ovData : pdfData;
        if (pixel) {
          const argb = (0xff000000 | (pixel[0] << 16) | (pixel[1] << 8) | pixel[2]) >> 0;
          onEyedropColor(argb);
        }
      }
      return;
    }

    if (activeTool === 'LASER_POINTER') {
      dragRef.current = { kind: 'LASER' };
      setLaserTrail([{ x, y, ts: Date.now() }]);
      return;
    }

    if (activeTool === 'PEN' || activeTool === 'HIGHLIGHTER') {
      dragRef.current = {
        kind: 'DRAW_STROKE',
        points: [{ x, y, pressure: e.pressure || 0.5 }],
      };
      redrawOverlay();
      return;
    }

    if (activeTool === 'SHAPE') {
      dragRef.current = { kind: 'DRAW_SHAPE', startX: x, startY: y, curX: x, curY: y };
      redrawOverlay();
      return;
    }

    if (activeTool === 'ERASER' || activeTool === 'ERASER_STROKE' || activeTool === 'ERASER_PIXEL') {
      dragRef.current = { kind: 'ERASE', lastX: x, lastY: y };
      performEraseAt(x, y);
      return;
    }

    if (activeTool === 'TEXT_BOX' || activeTool === 'STICKY_NOTE') {
      const hit = [...pageAnns]
        .reverse()
        .find((a) => (a.type === 'TEXT_BOX' || a.type === 'STICKY_NOTE') && pointNearAnnotation(a, x, y));
      if (hit) {
        onSelectIds([hit.id]);
        onEditTextAnnotation(hit);
        return;
      }
      const isSticky = activeTool === 'STICKY_NOTE';
      const wNorm = isSticky ? 0.24 : 0.34;
      const hNorm = isSticky ? 0.18 : 0.11;
      const newAnn: PageAnnotation = {
        id: uid('ann'),
        pageIndex,
        type: isSticky ? 'STICKY_NOTE' : 'TEXT_BOX',
        colorArgb: isSticky ? (0xff1e293b | 0) : settings.textColorArgb,
        strokeWidth: 2,
        opacity: 1,
        layerOrder: getNextLayerOrder(),
        createdAt: Date.now(),
        points: [],
        left: Math.max(0.02, Math.min(1 - wNorm - 0.02, x - wNorm / 2)),
        top: Math.max(0.02, Math.min(1 - hNorm - 0.02, y - hNorm / 2)),
        right: Math.min(0.98, Math.max(0.02, x - wNorm / 2) + wNorm),
        bottom: Math.min(0.98, Math.max(0.02, y - hNorm / 2) + hNorm),
        text: '',
        fontChoice: settings.textFont,
        fontSizeSp: settings.textSizeSp,
        isBold: settings.textBold,
        isItalic: settings.textItalic,
        isUnderline: settings.textUnderline,
        textAlign: settings.textAlign,
        textVerticalAlign: settings.textVerticalAlign,
        textHighlightColorArgb: settings.textHighlightColorArgb,
        boxBgColorArgb: isSticky ? (0xfffef08a | 0) : settings.textBoxBgArgb,
        boxBgOpacity: isSticky ? 1 : settings.textBoxBgOpacity,
        boxBorderColorArgb: settings.textBoxBorderColorArgb,
        boxBorderWidth: settings.textBoxBorderWidth,
      };
      onAddAnnotation(newAnn);
      onSelectIds([newAnn.id]);
      onEditTextAnnotation(newAnn);
      return;
    }

    if (activeTool === 'SELECT' || activeTool === 'RECT_SELECT' || activeTool === 'LASSO_SELECT') {
      // Check resize/rotate handle on single selected object first
      if (selectedIds.length === 1) {
        const sel = pageAnns.find((a) => a.id === selectedIds[0]);
        if (sel && sel.type !== 'INK_STROKE' && sel.type !== 'HIGHLIGHTER' && !sel.isLocked) {
          const b = getBoundingBox(sel);
          const rotY = b.top - 0.032;
          const rotX = (b.left + b.right) / 2;
          if (Math.hypot(x - rotX, y - rotY) < 0.028) {
            dragRef.current = {
              kind: 'ROTATE_SELECTED',
              cx: (b.left + b.right) / 2,
              cy: (b.top + b.bottom) / 2,
              origAnn: { ...sel },
            };
            return;
          }
          const handles: Array<[string, number, number]> = [
            ['TL', b.left, b.top],
            ['TM', (b.left + b.right) / 2, b.top],
            ['TR', b.right, b.top],
            ['MR', b.right, (b.top + b.bottom) / 2],
            ['BR', b.right, b.bottom],
            ['BM', (b.left + b.right) / 2, b.bottom],
            ['BL', b.left, b.bottom],
            ['ML', b.left, (b.top + b.bottom) / 2],
          ];
          const hitHandle = handles.find(([, hx, hy]) => Math.hypot(x - hx, y - hy) < 0.025);
          if (hitHandle) {
            dragRef.current = {
              kind: 'RESIZE_SELECTED',
              handle: hitHandle[0],
              startX: x,
              startY: y,
              origAnn: { ...sel },
            };
            return;
          }
        }
      }

      // Check hit on an annotation
      const hit = [...pageAnns].reverse().find((a) => pointNearAnnotation(a, x, y));
      if (hit) {
        const nextSel = selectedIds.includes(hit.id) ? selectedIds : [hit.id];
        onSelectIds(nextSel);
        const origBoxes: Record<string, PageAnnotation> = {};
        for (const a of pageAnns) {
          if (nextSel.includes(a.id) && !a.isLocked) {
            origBoxes[a.id] = { ...a, points: a.points.map((p) => ({ ...p })) };
          }
        }
        dragRef.current = { kind: 'MOVE_SELECTED', startX: x, startY: y, origBoxes };
        return;
      }

      onSelectIds([]);
      dragRef.current = {
        kind: 'SELECT_MARQUEE',
        points: [{ x, y }],
        isLasso: activeTool === 'LASSO_SELECT' || (activeTool === 'SELECT' && settings.selectIsLasso),
      };
    }
  };

  const performEraseAt = (nx: number, ny: number) => {
    const tol = Math.max(0.015, settings.eraserSize / 900);
    const usePixel = activeTool === 'ERASER_PIXEL' || (activeTool === 'ERASER' && settings.eraserIsPixel);
    const toRemove: string[] = [];

    if (!usePixel) {
      for (const ann of pageAnns) {
        if (!ann.isLocked && isAnnotationErasable(ann, settings) && pointNearAnnotation(ann, nx, ny, tol)) {
          toRemove.push(ann.id);
        }
      }
      if (toRemove.length > 0) onDeleteAnnotationsById(toRemove);
      return;
    }

    // Partial / pixel stroke eraser
    let modified = false;
    onUpdateAnnotations((prev) => {
      const next: PageAnnotation[] = [];
      for (const ann of prev) {
        if (
          ann.pageIndex === pageIndex &&
          !ann.isLocked &&
          (ann.type === 'INK_STROKE' || ann.type === 'HIGHLIGHTER') &&
          isAnnotationErasable(ann, settings)
        ) {
          const hitAny = ann.points.some((p) => Math.hypot(p.x - nx, p.y - ny) <= tol);
          if (!hitAny) {
            next.push(ann);
            continue;
          }
          modified = true;
          let segment: StrokePoint[] = [];
          for (const p of ann.points) {
            if (Math.hypot(p.x - nx, p.y - ny) <= tol) {
              if (segment.length >= 2) {
                next.push({ ...ann, id: uid('ann'), points: segment });
              }
              segment = [];
            } else {
              segment.push(p);
            }
          }
          if (segment.length >= 2) {
            next.push({ ...ann, id: uid('ann'), points: segment });
          }
        } else {
          if (
            ann.pageIndex === pageIndex &&
            !ann.isLocked &&
            isAnnotationErasable(ann, settings) &&
            pointNearAnnotation(ann, nx, ny, tol)
          ) {
            modified = true;
            continue;
          }
          next.push(ann);
        }
      }
      return modified ? next : prev;
    }, false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const { x, y } = toNormCoords(e.clientX, e.clientY);

    if (drag.kind === 'PAN') {
      onPanOffsetChange({
        x: drag.startPanX + (e.clientX - drag.startClientX),
        y: drag.startPanY + (e.clientY - drag.startClientY),
      });
      return;
    }

    if (drag.kind === 'LASER') {
      setLaserTrail((prev) => [...prev.slice(-36), { x, y, ts: Date.now() }]);
      return;
    }

    if (drag.kind === 'DRAW_STROKE') {
      const last = drag.points[drag.points.length - 1];
      if (!last || Math.hypot(x - last.x, y - last.y) > 0.002) {
        drag.points.push({ x, y, pressure: e.pressure || 0.5 });
        redrawOverlay();
      }
      return;
    }

    if (drag.kind === 'DRAW_SHAPE') {
      if (ShapeGeometryRules.isFixedAspectRatio(settings.shapeKind)) {
        const dx = x - drag.startX;
        const dy = y - drag.startY;
        const side = Math.max(Math.abs(dx), Math.abs(dy));
        drag.curX = drag.startX + (dx >= 0 ? side : -side);
        drag.curY = drag.startY + (dy >= 0 ? side : -side);
      } else {
        drag.curX = x;
        drag.curY = y;
      }
      redrawOverlay();
      return;
    }

    if (drag.kind === 'ERASE') {
      performEraseAt(x, y);
      return;
    }

    if (drag.kind === 'SELECT_MARQUEE') {
      drag.points.push({ x, y });
      redrawOverlay();
      return;
    }

    if (drag.kind === 'MOVE_SELECTED') {
      const dx = x - drag.startX;
      const dy = y - drag.startY;
      onUpdateAnnotations(
        (prev) =>
          prev.map((a) => {
            const orig = drag.origBoxes[a.id];
            if (!orig) return a;
            return {
              ...a,
              left: orig.left + dx,
              right: orig.right + dx,
              top: orig.top + dy,
              bottom: orig.bottom + dy,
              points: orig.points.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
            };
          }),
        false,
      );
      return;
    }

    if (drag.kind === 'RESIZE_SELECTED') {
      const o = drag.origAnn;
      const dx = x - drag.startX;
      const dy = y - drag.startY;
      let { left, top, right, bottom } = getBoundingBox(o);
      if (drag.handle.includes('L')) left = Math.min(right - 0.03, left + dx);
      if (drag.handle.includes('R')) right = Math.max(left + 0.03, right + dx);
      if (drag.handle.includes('T')) top = Math.min(bottom - 0.03, top + dy);
      if (drag.handle.includes('B')) bottom = Math.max(top + 0.03, bottom + dy);
      onUpdateAnnotations(
        (prev) => prev.map((a) => (a.id === o.id ? { ...a, left, top, right, bottom } : a)),
        false,
      );
      return;
    }

    if (drag.kind === 'ROTATE_SELECTED') {
      const ang = (Math.atan2(y - drag.cy, x - drag.cx) * 180) / Math.PI + 90;
      onUpdateAnnotations(
        (prev) => prev.map((a) => (a.id === drag.origAnn.id ? { ...a, rotationDeg: Math.round(ang) } : a)),
        false,
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (!drag) return;

    if (drag.kind === 'DRAW_STROKE' && drag.points.length >= 1) {
      // Check Scribble to Erase
      if (activeTool === 'PEN' && settings.scribbleToErase && detectScribbleGesture(drag.points)) {
        const xs = drag.points.map((p) => p.x);
        const ys = drag.points.map((p) => p.y);
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        const victims = pageAnns.filter((a) => {
          if (a.isLocked) return false;
          const b = getBoundingBox(a);
          return !(b.right < minX || b.left > maxX || b.bottom < minY || b.top > maxY);
        });
        if (victims.length > 0) {
          onDeleteAnnotationsById(victims.map((v) => v.id));
          return;
        }
      }

      // Check Shape Recognition
      if (activeTool === 'PEN' && settings.shapeRecognition) {
        const recognized = tryRecognizeFreehandShape(drag.points);
        if (recognized) {
          const xs = drag.points.map((p) => p.x);
          const ys = drag.points.map((p) => p.y);
          onAddAnnotation({
            id: uid('ann'),
            pageIndex,
            type: 'SHAPE',
            shapeKind: recognized,
            colorArgb: settings.defaultPenColor,
            strokeWidth: settings.defaultPenWidth,
            opacity: settings.defaultPenOpacity,
            layerOrder: getNextLayerOrder(),
            createdAt: Date.now(),
            points: [],
            left: recognized === 'LINE' ? drag.points[0].x : Math.min(...xs),
            top: recognized === 'LINE' ? drag.points[0].y : Math.min(...ys),
            right: recognized === 'LINE' ? drag.points[drag.points.length - 1].x : Math.max(...xs),
            bottom: recognized === 'LINE' ? drag.points[drag.points.length - 1].y : Math.max(...ys),
            text: '',
          });
          return;
        }
      }

      const isHl = activeTool === 'HIGHLIGHTER';
      const xs = drag.points.map((p) => p.x);
      const ys = drag.points.map((p) => p.y);
      onAddAnnotation({
        id: uid('ann'),
        pageIndex,
        type: isHl ? 'HIGHLIGHTER' : 'INK_STROKE',
        colorArgb: isHl ? settings.hlColorArgb : settings.defaultPenColor,
        strokeWidth: isHl ? settings.hlWidth : settings.defaultPenWidth,
        opacity: isHl ? settings.hlOpacity : settings.defaultPenOpacity,
        layerOrder: getNextLayerOrder(),
        createdAt: Date.now(),
        penStyle: settings.defaultPenStyle,
        highlighterMode: settings.hlMode,
        highlighterWaveAmplitude: settings.hlWaveAmplitude,
        isSmooth: settings.handwritingSmoothing,
        points: drag.points,
        left: Math.min(...xs),
        top: Math.min(...ys),
        right: Math.max(...xs),
        bottom: Math.max(...ys),
        text: '',
      });
      return;
    }

    if (drag.kind === 'DRAW_SHAPE') {
      if (Math.hypot(drag.curX - drag.startX, drag.curY - drag.startY) > 0.015) {
        onAddAnnotation({
          id: uid('ann'),
          pageIndex,
          type: 'SHAPE',
          shapeKind: settings.shapeKind,
          colorArgb: settings.shapeColorArgb,
          fillColorArgb: settings.shapeFillArgb,
          fillOpacity: settings.shapeFillOpacity,
          strokeWidth: settings.shapeWidth,
          dashStyle: settings.shapeDash,
          opacity: 1,
          layerOrder: getNextLayerOrder(),
          createdAt: Date.now(),
          points: [],
          left: drag.startX,
          top: drag.startY,
          right: drag.curX,
          bottom: drag.curY,
          text: '',
        });
      } else {
        redrawOverlay();
      }
      return;
    }

    if (drag.kind === 'SELECT_MARQUEE' && drag.points.length >= 2) {
      const xs = drag.points.map((p) => p.x);
      const ys = drag.points.map((p) => p.y);
      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);
      const hitIds = pageAnns
        .filter((a) => {
          const b = getBoundingBox(a);
          return !(b.right < minX || b.left > maxX || b.bottom < minY || b.top > maxY);
        })
        .map((a) => a.id);
      onSelectIds(hitIds);
      redrawOverlay();
      return;
    }

    if (drag.kind === 'MOVE_SELECTED' || drag.kind === 'RESIZE_SELECTED' || drag.kind === 'ROTATE_SELECTED') {
      // Commit undo snapshot
      onUpdateAnnotations((prev) => [...prev], true);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (readOnly) return;
    const { x, y } = toNormCoords(e.clientX, e.clientY);
    const hit = [...pageAnns].reverse().find((a) => pointNearAnnotation(a, x, y));
    if (!hit) return;
    if (hit.type === 'TEXT_BOX' || hit.type === 'STICKY_NOTE') onEditTextAnnotation(hit);
    else if (hit.type === 'IMAGE') onEditImageAnnotation(hit);
    else if (hit.type === 'INTERNAL_LINK') onActivateLink(hit);
    else if (hit.type === 'VOICE_NOTE') onPlayVoiceNote(hit);
  };

  const cursorStyle = useMemo(() => {
    if (readOnly || activeTool === 'PAN_READ') return 'grab';
    if (activeTool === 'SELECT' || activeTool === 'RECT_SELECT' || activeTool === 'LASSO_SELECT') return 'default';
    if (activeTool === 'TEXT_BOX' || activeTool === 'STICKY_NOTE') return 'text';
    return 'crosshair';
  }, [activeTool, readOnly]);

  return (
    <div
      className="relative flex items-center justify-center w-full h-full overflow-hidden select-none"
      style={{ touchAction: 'none' }}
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
          onDoubleClick={handleDoubleClick}
          onContextMenu={(e) => e.preventDefault()}
          className="absolute inset-0 w-full h-full"
        />

        {/* Interactive Ruler Overlay */}
        {showRuler && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              toolOverlayDragRef.current = {
                target: 'RULER',
                mode: e.shiftKey ? 'ROTATE' : 'MOVE',
                startX: e.clientX,
                startY: e.clientY,
                orig: { ...rulerPos },
              };
            }}
            onPointerMove={(e) => {
              const td = toolOverlayDragRef.current;
              if (!td || td.target !== 'RULER') return;
              const rect = containerRef.current?.getBoundingClientRect();
              if (!rect) return;
              if (td.mode === 'ROTATE') {
                setRulerPos((p) => ({ ...p, angleDeg: td.orig.angleDeg + (e.clientY - td.startY) * 0.5 }));
              } else {
                setRulerPos((p) => ({
                  ...p,
                  x: td.orig.x + (e.clientX - td.startX) / rect.width,
                  y: td.orig.y + (e.clientY - td.startY) / rect.height,
                }));
              }
            }}
            onPointerUp={() => {
              toolOverlayDragRef.current = null;
            }}
            className="absolute w-72 h-11 rounded-lg border border-amber-500/70 bg-amber-100/80 backdrop-blur-sm shadow-lg flex items-center justify-between px-2 text-[10px] font-mono text-amber-950 cursor-move"
            style={{
              left: `${rulerPos.x * 100}%`,
              top: `${rulerPos.y * 100}%`,
              transform: `translate(-50%, -50%) rotate(${rulerPos.angleDeg}deg)`,
            }}
          >
            <span>0</span>
            <div className="flex-1 mx-2 h-full flex items-end justify-between border-b border-amber-700/40 pb-1">
              {Array.from({ length: 21 }, (_, idx) => (
                <div key={idx} className="w-px bg-amber-800/70" style={{ height: idx % 5 === 0 ? '60%' : '30%' }} />
              ))}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setRulerPos((p) => ({ ...p, angleDeg: (p.angleDeg + 15) % 360 }));
              }}
              className="px-1.5 py-0.5 rounded bg-amber-500/30 font-bold"
              title="Rotate 15°"
            >
              {Math.round(rulerPos.angleDeg)}°
            </button>
          </div>
        )}

        {/* Interactive Protractor Overlay */}
        {showProtractor && (
          <div
            onPointerDown={(e) => {
              e.stopPropagation();
              toolOverlayDragRef.current = {
                target: 'PROTRACTOR',
                mode: 'MOVE',
                startX: e.clientX,
                startY: e.clientY,
                orig: { ...protractorPos },
              };
            }}
            onPointerMove={(e) => {
              const td = toolOverlayDragRef.current;
              if (!td || td.target !== 'PROTRACTOR') return;
              const rect = containerRef.current?.getBoundingClientRect();
              if (!rect) return;
              setProtractorPos((p) => ({
                ...p,
                x: td.orig.x + (e.clientX - td.startX) / rect.width,
                y: td.orig.y + (e.clientY - td.startY) / rect.height,
              }));
            }}
            onPointerUp={() => {
              toolOverlayDragRef.current = null;
            }}
            className="absolute w-52 h-28 rounded-t-full border-2 border-sky-600/70 bg-sky-100/75 backdrop-blur-sm shadow-lg flex flex-col items-center justify-end pb-1.5 text-[10px] font-mono text-sky-950 cursor-move"
            style={{
              left: `${protractorPos.x * 100}%`,
              top: `${protractorPos.y * 100}%`,
              transform: `translate(-50%, -50%) rotate(${protractorPos.angleDeg}deg)`,
            }}
          >
            <div className="flex items-center gap-2">
              <span className="font-bold">180° — 90° — 0°</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setProtractorPos((p) => ({ ...p, angleDeg: (p.angleDeg + 15) % 360 }));
                }}
                className="px-1.5 py-0.5 rounded bg-sky-500/25 font-bold"
              >
                ↻ {Math.round(protractorPos.angleDeg)}°
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
