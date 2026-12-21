import {
  PageAnnotation,
  PageBackgroundSpec,
  ShapeGeometryRules,
  ShapeKind,
  StrokeDashStyle,
  StrokePoint,
  TextFontChoice,
} from '../types/models';
import { argbToCss, isLightArgb } from '../theme/themes';
import { drawResourceOnCanvas } from './resourceDraw';

export function getFontFamilyCss(choice?: TextFontChoice): string {
  switch (choice) {
    case 'NOTO_SANS_BENGALI':
      return "'Noto Sans Bengali', 'Hind Siliguri', sans-serif";
    case 'HIND_SILIGURI':
      return "'Hind Siliguri', 'Noto Sans Bengali', sans-serif";
    case 'SOLAIMAN_STYLE':
      return "'Hind Siliguri', 'Noto Sans Bengali', serif";
    case 'JETBRAINS_MONO':
      return "'JetBrains Mono', monospace";
    case 'PLUS_JAKARTA_SANS':
      return "'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif";
    default:
      return "'Plus Jakarta Sans', 'Noto Sans Bengali', Arial, sans-serif";
  }
}

export function getDashArray(dash?: StrokeDashStyle, strokeWidth = 3): number[] {
  const s = Math.max(1.5, strokeWidth);
  if (dash === 'DASHED') return [s * 3.2, s * 2.2];
  if (dash === 'DOTTED') return [s * 0.9, s * 2.1];
  return [];
}

export function drawPageBackgroundOnCanvas(
  ctx: CanvasRenderingContext2D,
  bg: PageBackgroundSpec | undefined,
  w: number,
  h: number,
  loadedBgImg?: HTMLImageElement | null,
): void {
  if (!bg || bg.kind === 'NONE') return;

  ctx.save();
  let isDarkBg = false;
  if (bg.kind === 'CHALKBOARD_GREEN') {
    ctx.fillStyle = '#1B4332';
    ctx.fillRect(0, 0, w, h);
    isDarkBg = true;
  } else if (bg.kind === 'CHALKBOARD_DARK') {
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, w, h);
    isDarkBg = true;
  } else if (bg.kind === 'CUSTOM_IMAGE' && loadedBgImg) {
    ctx.fillStyle = argbToCss(bg.colorArgb || 0xffffffff);
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(loadedBgImg, 0, 0, w, h);
    ctx.restore();
    return;
  } else {
    const c = bg.colorArgb || 0xffffffff;
    ctx.fillStyle = argbToCss(c);
    ctx.fillRect(0, 0, w, h);
    isDarkBg = !isLightArgb(c);
  }

  const lineColor = isDarkBg ? 'rgba(255,255,255,0.16)' : 'rgba(59,130,246,0.22)';
  const gridColor = isDarkBg ? 'rgba(255,255,255,0.14)' : 'rgba(100,116,139,0.20)';
  const step = Math.max(18, Math.min(w, h) * 0.036);

  ctx.strokeStyle = lineColor;
  ctx.fillStyle = gridColor;
  ctx.lineWidth = Math.max(1, w * 0.0012);

  switch (bg.kind) {
    case 'LINED': {
      for (let y = step * 2.2; y < h - step; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = isDarkBg ? 'rgba(248,113,113,0.45)' : 'rgba(239,68,68,0.35)';
      ctx.beginPath();
      ctx.moveTo(w * 0.12, 0);
      ctx.lineTo(w * 0.12, h);
      ctx.stroke();
      break;
    }
    case 'ENGLISH_FOUR_LINE': {
      const groupStep = step * 2.4;
      for (let y = step * 2; y < h - groupStep; y += groupStep) {
        for (let k = 0; k < 4; k++) {
          ctx.strokeStyle =
            k === 1 || k === 2
              ? isDarkBg
                ? 'rgba(248,113,113,0.42)'
                : 'rgba(239,68,68,0.38)'
              : lineColor;
          ctx.beginPath();
          ctx.moveTo(0, y + k * (step * 0.45));
          ctx.lineTo(w, y + k * (step * 0.45));
          ctx.stroke();
        }
      }
      break;
    }
    case 'GRID':
    case 'PHYSICS_GRID': {
      const gStep = bg.kind === 'PHYSICS_GRID' ? step * 0.72 : step;
      ctx.strokeStyle = gridColor;
      for (let x = gStep; x < w; x += gStep) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = gStep; y < h; y += gStep) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      break;
    }
    case 'DOTTED': {
      const r = Math.max(1.2, w * 0.0018);
      for (let y = step; y < h; y += step) {
        for (let x = step; x < w; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'CORNELL': {
      for (let y = step * 3; y < h * 0.84; y += step) {
        ctx.beginPath();
        ctx.moveTo(w * 0.27, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = isDarkBg ? 'rgba(248,113,113,0.45)' : 'rgba(239,68,68,0.42)';
      ctx.lineWidth = Math.max(1.5, w * 0.002);
      ctx.beginPath();
      ctx.moveTo(0, step * 2.5);
      ctx.lineTo(w, step * 2.5);
      ctx.moveTo(w * 0.27, step * 2.5);
      ctx.lineTo(w * 0.27, h * 0.84);
      ctx.moveTo(0, h * 0.84);
      ctx.lineTo(w, h * 0.84);
      ctx.stroke();
      break;
    }
    case 'MUSIC_STAFF': {
      const group = step * 3.4;
      ctx.strokeStyle = gridColor;
      for (let y = step * 2; y < h - group; y += group) {
        for (let l = 0; l < 5; l++) {
          ctx.beginPath();
          ctx.moveTo(w * 0.06, y + l * (step * 0.38));
          ctx.lineTo(w * 0.94, y + l * (step * 0.38));
          ctx.stroke();
        }
      }
      break;
    }
    case 'MATH_COORDINATES': {
      ctx.strokeStyle = gridColor;
      for (let x = step; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = step; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.strokeStyle = isDarkBg ? 'rgba(96,165,250,0.8)' : 'rgba(37,99,235,0.65)';
      ctx.lineWidth = Math.max(2, w * 0.0025);
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
      break;
    }
    case 'CHEM_HEX': {
      const r = step * 0.9;
      const dx = r * 1.5;
      const dy = r * Math.sqrt(3);
      ctx.strokeStyle = gridColor;
      for (let col = 0; col * dx < w + r; col++) {
        for (let row = 0; row * dy < h + r; row++) {
          const cx = col * dx;
          const cy = row * dy + (col % 2 === 1 ? dy / 2 : 0);
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i;
            const px = cx + r * Math.cos(a);
            const py = cy + r * Math.sin(a);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

export function drawSmoothStroke(
  ctx: CanvasRenderingContext2D,
  pts: StrokePoint[],
  w: number,
  h: number,
  baseWidth: number,
  penStyle?: PageAnnotation['penStyle'],
  isHighlighter = false,
): void {
  if (pts.length === 0) return;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x * w, pts[0].y * h, Math.max(1, baseWidth / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.lineCap = penStyle === 'MARKER' || penStyle === 'CALLIGRAPHY' || isHighlighter ? 'butt' : 'round';
  ctx.lineJoin = 'round';

  if (penStyle === 'CALLIGRAPHY' || penStyle === 'FOUNTAIN' || penStyle === 'BRUSH') {
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const x0 = p0.x * w;
      const y0 = p0.y * h;
      const x1 = p1.x * w;
      const y1 = p1.y * h;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const pFactor = p1.pressure && p1.pressure > 0 ? 0.55 + p1.pressure * 0.9 : 1;
      let mult = pFactor;
      if (penStyle === 'CALLIGRAPHY') {
        const angle = Math.atan2(dy, dx);
        mult *= 0.45 + 0.9 * Math.abs(Math.sin(angle - Math.PI / 4));
      } else if (penStyle === 'BRUSH') {
        const speed = Math.hypot(dx, dy);
        mult *= Math.max(0.5, Math.min(1.5, 1.35 - speed * 0.015));
      }
      ctx.lineWidth = Math.max(1, baseWidth * mult);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    return;
  }

  if (penStyle === 'PENCIL') {
    ctx.globalAlpha *= 0.78;
  }

  ctx.lineWidth = baseWidth;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * w, pts[0].y * h);
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = ((pts[i].x + pts[i + 1].x) / 2) * w;
    const midY = ((pts[i].y + pts[i + 1].y) / 2) * h;
    ctx.quadraticCurveTo(pts[i].x * w, pts[i].y * h, midX, midY);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x * w, last.y * h);
  ctx.stroke();
}

function drawShapePath(
  ctx: CanvasRenderingContext2D,
  kind: ShapeKind,
  x: number,
  y: number,
  sw: number,
  sh: number,
): void {
  const cx = x + sw / 2;
  const cy = y + sh / 2;
  const rx = Math.abs(sw) / 2;
  const ry = Math.abs(sh) / 2;

  ctx.beginPath();
  switch (kind) {
    case 'LINE':
      ctx.moveTo(x, y);
      ctx.lineTo(x + sw, y + sh);
      return;
    case 'ARROW':
    case 'DOUBLE_ARROW': {
      const x2 = x + sw;
      const y2 = y + sh;
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      const ang = Math.atan2(y2 - y, x2 - x);
      const head = Math.max(10, Math.min(24, Math.hypot(sw, sh) * 0.16));
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(ang - Math.PI / 6), y2 - head * Math.sin(ang - Math.PI / 6));
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(ang + Math.PI / 6), y2 - head * Math.sin(ang + Math.PI / 6));
      if (kind === 'DOUBLE_ARROW') {
        ctx.moveTo(x, y);
        ctx.lineTo(x + head * Math.cos(ang - Math.PI / 6), y + head * Math.sin(ang - Math.PI / 6));
        ctx.moveTo(x, y);
        ctx.lineTo(x + head * Math.cos(ang + Math.PI / 6), y + head * Math.sin(ang + Math.PI / 6));
      }
      return;
    }
    case 'RECTANGLE':
    case 'SQUARE':
      ctx.rect(x, y, sw, sh);
      return;
    case 'ROUNDED_RECT':
    case 'ROUNDED_SQUARE': {
      const r = Math.min(18, Math.abs(sw) * 0.18, Math.abs(sh) * 0.18);
      ctx.roundRect(x, y, sw, sh, r);
      return;
    }
    case 'CIRCLE':
    case 'OVAL':
      ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
      return;
    case 'TRIANGLE':
      ctx.moveTo(cx, y);
      ctx.lineTo(x + sw, y + sh);
      ctx.lineTo(x, y + sh);
      ctx.closePath();
      return;
    case 'RIGHT_TRIANGLE':
      ctx.moveTo(x, y);
      ctx.lineTo(x + sw, y + sh);
      ctx.lineTo(x, y + sh);
      ctx.closePath();
      return;
    case 'DIAMOND':
    case 'RHOMBUS':
      ctx.moveTo(cx, y);
      ctx.lineTo(x + sw, cy);
      ctx.lineTo(cx, y + sh);
      ctx.lineTo(x, cy);
      ctx.closePath();
      return;
    case 'PENTAGON':
    case 'HEXAGON':
    case 'OCTAGON': {
      const sides = kind === 'PENTAGON' ? 5 : kind === 'HEXAGON' ? 6 : 8;
      for (let i = 0; i < sides; i++) {
        const a = (Math.PI * 2 * i) / sides - Math.PI / 2;
        const px = cx + rx * Math.cos(a);
        const py = cy + ry * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      return;
    }
    case 'STAR': {
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * i) / 5 - Math.PI / 2;
        const radX = i % 2 === 0 ? rx : rx * 0.42;
        const radY = i % 2 === 0 ? ry : ry * 0.42;
        const px = cx + radX * Math.cos(a);
        const py = cy + radY * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      return;
    }
    case 'HEART': {
      ctx.moveTo(cx, y + sh * 0.88);
      ctx.bezierCurveTo(x - sw * 0.1, y + sh * 0.55, x + sw * 0.05, y + sh * 0.05, cx, y + sh * 0.3);
      ctx.bezierCurveTo(x + sw * 0.95, y + sh * 0.05, x + sw * 1.1, y + sh * 0.55, cx, y + sh * 0.88);
      ctx.closePath();
      return;
    }
    case 'TRAPEZOID':
      ctx.moveTo(x + sw * 0.2, y);
      ctx.lineTo(x + sw * 0.8, y);
      ctx.lineTo(x + sw, y + sh);
      ctx.lineTo(x, y + sh);
      ctx.closePath();
      return;
    case 'PARALLELOGRAM':
      ctx.moveTo(x + sw * 0.2, y);
      ctx.lineTo(x + sw, y);
      ctx.lineTo(x + sw * 0.8, y + sh);
      ctx.lineTo(x, y + sh);
      ctx.closePath();
      return;
    case 'CALLOUT': {
      const r = Math.min(12, Math.abs(sw) * 0.12, Math.abs(sh) * 0.12);
      const bh = sh * 0.78;
      ctx.roundRect(x, y, sw, bh, r);
      ctx.moveTo(x + sw * 0.25, y + bh);
      ctx.lineTo(x + sw * 0.18, y + sh);
      ctx.lineTo(x + sw * 0.42, y + bh);
      return;
    }
    case 'CURVED_LINE':
      ctx.moveTo(x, y + sh * 0.7);
      ctx.quadraticCurveTo(cx, y - sh * 0.3, x + sw, y + sh * 0.7);
      return;
    case 'BRACKET':
      ctx.moveTo(x + sw * 0.65, y);
      ctx.quadraticCurveTo(x + sw * 0.2, y, x + sw * 0.2, cy);
      ctx.quadraticCurveTo(x + sw * 0.2, y + sh, x + sw * 0.65, y + sh);
      return;
    case 'CHECKMARK':
      ctx.moveTo(x + sw * 0.15, y + sh * 0.55);
      ctx.lineTo(x + sw * 0.42, y + sh * 0.82);
      ctx.lineTo(x + sw * 0.88, y + sh * 0.2);
      return;
    case 'CROSS':
      ctx.moveTo(x + sw * 0.18, y + sh * 0.18);
      ctx.lineTo(x + sw * 0.82, y + sh * 0.82);
      ctx.moveTo(x + sw * 0.82, y + sh * 0.18);
      ctx.lineTo(x + sw * 0.18, y + sh * 0.82);
      return;
  }
}

export function drawSingleAnnotationOnCanvas(
  ctx: CanvasRenderingContext2D,
  ann: PageAnnotation,
  w: number,
  h: number,
  imageCache?: Map<string, HTMLImageElement>,
): void {
  const scaleFactor = Math.max(0.5, w / 800);
  ctx.save();
  ctx.globalAlpha = Math.max(0.05, Math.min(1, ann.opacity));

  // Compute transform around center if rotated/flipped
  const boxX = Math.min(ann.left, ann.right) * w;
  const boxY = Math.min(ann.top, ann.bottom) * h;
  const boxW = Math.max(4, Math.abs(ann.right - ann.left) * w);
  const boxH = Math.max(4, Math.abs(ann.bottom - ann.top) * h);
  const cx = boxX + boxW / 2;
  const cy = boxY + boxH / 2;

  if (ann.rotationDeg || ann.flipX || ann.flipY) {
    ctx.translate(cx, cy);
    if (ann.rotationDeg) ctx.rotate((ann.rotationDeg * Math.PI) / 180);
    ctx.scale(ann.flipX ? -1 : 1, ann.flipY ? -1 : 1);
    ctx.translate(-cx, -cy);
  }

  switch (ann.type) {
    case 'INK_STROKE': {
      ctx.strokeStyle = argbToCss(ann.colorArgb);
      ctx.fillStyle = argbToCss(ann.colorArgb);
      drawSmoothStroke(
        ctx,
        ann.points,
        w,
        h,
        Math.max(1, ann.strokeWidth * scaleFactor),
        ann.penStyle,
        false,
      );
      break;
    }
    case 'HIGHLIGHTER': {
      const mode = ann.highlighterMode ?? 'FREEHAND';
      const strokeW = Math.max(2, ann.strokeWidth * scaleFactor);
      ctx.strokeStyle = argbToCss(ann.colorArgb);
      ctx.fillStyle = argbToCss(ann.colorArgb);
      if (mode === 'FREEHAND' || mode === 'TEXT_HIGHLIGHT') {
        drawSmoothStroke(ctx, ann.points, w, h, strokeW, 'MARKER', true);
      } else if (ann.points.length >= 2) {
        const p0 = ann.points[0];
        const p1 = ann.points[ann.points.length - 1];
        const x0 = p0.x * w;
        const y0 = p0.y * h;
        const x1 = p1.x * w;
        const y1 = p1.y * h;
        if (mode === 'STRAIGHT') {
          ctx.lineWidth = strokeW;
          ctx.lineCap = 'butt';
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        } else if (mode === 'UNDERLINE' || mode === 'STRIKEOUT') {
          ctx.lineWidth = Math.max(2, strokeW * 0.28);
          ctx.beginPath();
          ctx.moveTo(x0, y1);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        } else {
          // SQUIGGLY or WAVE_UNDERLINE
          const dist = Math.max(10, Math.hypot(x1 - x0, y1 - y0));
          const amp = (ann.highlighterWaveAmplitude ?? 1) * (mode === 'WAVE_UNDERLINE' ? 6 : 4) * scaleFactor;
          const period = mode === 'WAVE_UNDERLINE' ? 22 * scaleFactor : 12 * scaleFactor;
          const ang = Math.atan2(y1 - y0, x1 - x0);
          ctx.save();
          ctx.translate(x0, y0);
          ctx.rotate(ang);
          ctx.lineWidth = Math.max(2, strokeW * 0.28);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          for (let px = 0; px <= dist; px += 3) {
            ctx.lineTo(px, Math.sin((px / period) * Math.PI * 2) * amp);
          }
          ctx.stroke();
          ctx.restore();
        }
      }
      break;
    }
    case 'SHAPE': {
      const kind = ann.shapeKind ?? 'RECTANGLE';
      const sw = Math.max(1.5, ann.strokeWidth * scaleFactor);
      const isLineLike = kind === 'LINE' || kind === 'ARROW' || kind === 'DOUBLE_ARROW';
      const sx = isLineLike ? ann.left * w : boxX;
      const sy = isLineLike ? ann.top * h : boxY;
      const rw = isLineLike ? (ann.right - ann.left) * w : boxW;
      const rh = isLineLike ? (ann.bottom - ann.top) * h : boxH;

      drawShapePath(ctx, kind, sx, sy, rw, rh);

      if (ann.fillColorArgb != null && !isLineLike && kind !== 'CURVED_LINE' && kind !== 'BRACKET' && kind !== 'CHECKMARK' && kind !== 'CROSS') {
        ctx.save();
        ctx.globalAlpha *= ann.fillOpacity ?? 0.35;
        ctx.fillStyle = argbToCss(ann.fillColorArgb);
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = argbToCss(ann.colorArgb);
      ctx.lineWidth = sw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash(getDashArray(ann.dashStyle, sw));
      ctx.stroke();
      ctx.setLineDash([]);

      // Geometry helpers
      const helperColor = argbToCss(ann.geometryColorArgb ?? ann.colorArgb);
      const helperSw = Math.max(1.2, (ann.geometryStrokeWidth ?? 1.8) * scaleFactor);
      const helperDash = getDashArray(ann.geometryDashStyle ?? 'DASHED', helperSw);
      if (ann.showCenterPoint && ShapeGeometryRules.supportsCenterPoint(kind)) {
        ctx.fillStyle = helperColor;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(3, 4 * scaleFactor), 0, Math.PI * 2);
        ctx.fill();
      }
      if (ann.showIncircle && ShapeGeometryRules.supportsIncircle(kind)) {
        const rIn = Math.min(boxW, boxH) / (kind === 'TRIANGLE' ? 3.2 : 2);
        ctx.save();
        ctx.strokeStyle = helperColor;
        ctx.lineWidth = helperSw;
        ctx.setLineDash(helperDash);
        ctx.beginPath();
        ctx.arc(cx, kind === 'TRIANGLE' ? boxY + boxH * 0.65 : cy, Math.max(4, rIn), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (ann.showCircumcircle && ShapeGeometryRules.supportsCircumcircle(kind)) {
        const rOut = Math.hypot(boxW / 2, boxH / 2);
        ctx.save();
        ctx.strokeStyle = helperColor;
        ctx.lineWidth = helperSw;
        ctx.setLineDash(helperDash);
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(4, rOut), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'TEXT_BOX':
    case 'STICKY_NOTE':
    case 'INTERNAL_LINK': {
      const isSticky = ann.type === 'STICKY_NOTE';
      const isLink = ann.type === 'INTERNAL_LINK';
      if (isSticky) {
        ctx.fillStyle = argbToCss(ann.boxBgColorArgb ?? 0xfffef08a);
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 10 * scaleFactor);
        ctx.fill();
        ctx.strokeStyle = 'rgba(202, 138, 4, 0.55)';
        ctx.lineWidth = 1.5 * scaleFactor;
        ctx.stroke();
      } else if (ann.boxBgColorArgb != null || isLink) {
        ctx.save();
        ctx.globalAlpha *= ann.boxBgOpacity ?? (isLink ? 0.16 : 0.9);
        ctx.fillStyle = argbToCss(ann.boxBgColorArgb ?? 0xff2563eb);
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 6 * scaleFactor);
        ctx.fill();
        ctx.restore();
      }
      if (ann.boxBorderColorArgb != null && (ann.boxBorderWidth ?? 0) > 0) {
        ctx.strokeStyle = argbToCss(ann.boxBorderColorArgb);
        ctx.lineWidth = (ann.boxBorderWidth ?? 1.5) * scaleFactor;
        ctx.strokeRect(boxX, boxY, boxW, boxH);
      } else if (isLink) {
        ctx.strokeStyle = argbToCss(ann.colorArgb || 0xff2563eb);
        ctx.lineWidth = 1.5 * scaleFactor;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(boxX, boxY, boxW, boxH);
        ctx.setLineDash([]);
      }

      const fontSize = Math.max(10, (ann.fontSizeSp ?? 16) * scaleFactor);
      const weight = ann.isBold ? '700' : '400';
      const style = ann.isItalic ? 'italic' : 'normal';
      ctx.font = `${style} ${weight} ${fontSize}px ${getFontFamilyCss(ann.fontChoice)}`;
      ctx.fillStyle = argbToCss(ann.colorArgb || 0xff0f172a);
      ctx.textBaseline = 'top';
      const pad = 8 * scaleFactor;
      const maxTextW = Math.max(20, boxW - pad * 2);
      const lines = wrapCanvasText(ctx, ann.text || (isLink ? '🔗 Link' : ''), maxTextW);
      const lineH = fontSize * 1.32;
      let startY = boxY + pad;
      if (ann.textVerticalAlign === 'MIDDLE') {
        startY = boxY + Math.max(pad, (boxH - lines.length * lineH) / 2);
      } else if (ann.textVerticalAlign === 'BOTTOM') {
        startY = boxY + Math.max(pad, boxH - pad - lines.length * lineH);
      }
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const m = ctx.measureText(line);
        let tx = boxX + pad;
        if (ann.textAlign === 'CENTER') tx = boxX + (boxW - m.width) / 2;
        else if (ann.textAlign === 'RIGHT') tx = boxX + boxW - pad - m.width;
        const ty = startY + i * lineH;
        if (ann.textHighlightColorArgb != null) {
          ctx.fillStyle = argbToCss(ann.textHighlightColorArgb, 0.45);
          ctx.fillRect(tx - 2, ty, m.width + 4, lineH * 0.9);
          ctx.fillStyle = argbToCss(ann.colorArgb || 0xff0f172a);
        }
        ctx.fillText(line, tx, ty);
        if (ann.isUnderline || isLink) {
          ctx.beginPath();
          ctx.moveTo(tx, ty + fontSize * 1.04);
          ctx.lineTo(tx + m.width, ty + fontSize * 1.04);
          ctx.lineWidth = Math.max(1, fontSize * 0.07);
          ctx.strokeStyle = argbToCss(ann.colorArgb || 0xff0f172a);
          ctx.stroke();
        }
      }
      break;
    }
    case 'STAMP': {
      const label = ann.text || ann.stampKind || 'APPROVED';
      const color = argbToCss(ann.colorArgb || 0xffdc2626);
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 3 * scaleFactor;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 8 * scaleFactor);
      ctx.stroke();
      const fs = Math.max(11, Math.min(boxH * 0.46, (boxW * 0.72) / Math.max(4, label.length * 0.55)));
      ctx.font = `800 ${fs}px 'Plus Jakarta Sans', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy);
      break;
    }
    case 'STICKER': {
      const emoji = ann.stickerIconName || ann.text || '⭐';
      const fs = Math.min(boxW, boxH) * 0.82;
      ctx.font = `${fs}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, cx, cy);
      break;
    }
    case 'VOICE_NOTE': {
      ctx.fillStyle = argbToCss(ann.colorArgb || 0xff2563eb);
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 12 * scaleFactor);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 ${Math.max(11, boxH * 0.36)}px 'Plus Jakarta Sans', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`🎙 ${ann.text || 'Audio'}`, cx, cy);
      break;
    }
    case 'IMAGE':
    case 'SIGNATURE': {
      const img = ann.mediaDataUrl ? imageCache?.get(ann.mediaDataUrl) : undefined;
      if (img && img.complete && img.naturalWidth > 0) {
        const radius = (ann.imageCornerRadiusDp ?? 0) * scaleFactor;
        ctx.save();
        if (radius > 0) {
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxW, boxH, radius);
          ctx.clip();
        }
        const b = ann.imageBrightness ?? 100;
        const c = ann.imageContrast ?? 100;
        const s = ann.imageSaturation ?? 100;
        if (b !== 100 || c !== 100 || s !== 100) {
          ctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%)`;
        }
        const cl = (ann.cropLeft ?? 0) * img.naturalWidth;
        const ct = (ann.cropTop ?? 0) * img.naturalHeight;
        const cr = (ann.cropRight ?? 1) * img.naturalWidth;
        const cb = (ann.cropBottom ?? 1) * img.naturalHeight;
        ctx.drawImage(img, cl, ct, Math.max(1, cr - cl), Math.max(1, cb - ct), boxX, boxY, boxW, boxH);
        ctx.restore();
      } else {
        ctx.strokeStyle = argbToCss(ann.colorArgb || 0xff64748b);
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(boxX, boxY, boxW, boxH);
        ctx.setLineDash([]);
      }
      if ((ann.imageBorderWidthDp ?? 0) > 0) {
        ctx.strokeStyle = argbToCss(ann.imageBorderColorArgb ?? 0xff0f172a);
        ctx.lineWidth = (ann.imageBorderWidthDp ?? 2) * scaleFactor;
        ctx.strokeRect(boxX, boxY, boxW, boxH);
      }
      break;
    }
    case 'RESOURCE_OBJECT': {
      drawResourceOnCanvas(
        ctx,
        ann.resourceId || 'chem_beaker',
        boxX,
        boxY,
        boxW,
        boxH,
        argbToCss(ann.colorArgb || 0xff0f172a),
      );
      break;
    }
  }

  ctx.restore();
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    if (!para) {
      out.push('');
      continue;
    }
    const words = para.split(' ');
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        out.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) out.push(line);
  }
  return out;
}
