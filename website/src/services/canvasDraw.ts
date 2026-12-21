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

/** Subdivide a stroke the Android way: Catmull-Rom when smooth, raw linear
 *  interpolation when precision (isSmooth=false). Pressure/tilt interpolate. */
export function subdivideStrokePoints(pts: StrokePoint[], isSmooth: boolean, stepsPerSeg = 5): StrokePoint[] {
  if (pts.length < 2) return pts.slice();
  const out: StrokePoint[] = [];
  const lerpPt = (a: StrokePoint, b: StrokePoint, t: number): StrokePoint => ({
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    pressure: (a.pressure ?? 0.5) + ((b.pressure ?? 0.5) - (a.pressure ?? 0.5)) * t,
    tilt: (a.tilt ?? 0) + ((b.tilt ?? 0) - (a.tilt ?? 0)) * t,
  });
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    if (!isSmooth || pts.length < 3) {
      for (let k = 0; k < stepsPerSeg; k++) out.push(lerpPt(p1, p2, k / stepsPerSeg));
      continue;
    }
    const p0 = pts[Math.max(0, i - 1)];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < stepsPerSeg; k++) {
      const t = k / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({
        x: cr(p0.x, p1.x, p2.x, p3.x),
        y: cr(p0.y, p1.y, p2.y, p3.y),
        pressure: (p1.pressure ?? 0.5) + ((p2.pressure ?? 0.5) - (p1.pressure ?? 0.5)) * t,
        tilt: (p1.tilt ?? 0) + ((p2.tilt ?? 0) - (p1.tilt ?? 0)) * t,
      });
    }
  }
  out.push({ ...pts[pts.length - 1] });
  return out;
}

function strokePath(ctx: CanvasRenderingContext2D, pts: StrokePoint[], w: number, h: number): void {
  ctx.beginPath();
  pts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x * w, p.y * h);
    else ctx.lineTo(p.x * w, p.y * h);
  });
}

/**
 * Draw an ink/highlighter stroke with the Android pen model
 * (AnnotationCanvas.drawSingleAnnotation):
 *  - BALLPOINT  width×0.78, alpha×0.94, round cap (uniform — pressure ignored)
 *  - HARD_TIPPED width×1.28, solid fineliner
 *  - MARKER     width×2.15, alpha×0.62, square cap / bevel join
 *  - PENCIL     grainy double pass (dense core ×0.72 + tooth ×1.22)
 *  - FOUNTAIN / BRUSH pressure+speed variable-width swept ribbon (brush α×0.92)
 *  - CALLIGRAPHY fixed 45° nib swept ribbon (thick/thin by direction)
 * Caller sets strokeStyle/fillStyle and globalAlpha=opacity.
 */
export function drawSmoothStroke(
  ctx: CanvasRenderingContext2D,
  pts: StrokePoint[],
  w: number,
  h: number,
  baseWidth: number,
  penStyle?: PageAnnotation['penStyle'],
  isHighlighter = false,
  isSmooth = true,
): void {
  if (pts.length === 0) return;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x * w, pts[0].y * h, Math.max(0.5, baseWidth / 2), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const sub = subdivideStrokePoints(pts, isSmooth, pts.length > 220 ? 2 : 5);

  if (isHighlighter) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, baseWidth);
    strokePath(ctx, sub, w, h);
    ctx.stroke();
    return;
  }

  switch (penStyle) {
    case 'FOUNTAIN':
    case 'BRUSH': {
      const isBrush = penStyle === 'BRUSH';
      ctx.save();
      if (isBrush) ctx.globalAlpha *= 0.92;
      // Variable radii from pressure (stylus) blended with speed (mouse/touch
      // report constant pressure, so speed keeps the stroke alive there too).
      const radii: number[] = sub.map((p, i) => {
        const prev = sub[Math.max(0, i - 1)];
        const dist = Math.hypot((p.x - prev.x) * w, (p.y - prev.y) * h);
        const pressure = Math.min(1, Math.max(0.05, p.pressure ?? 0.5));
        const tiltBoost = 1 + Math.min(0.35, Math.abs(p.tilt ?? 0) / 240);
        const speedFactor = Math.min(1.25, Math.max(0.45, 1.18 - dist * 0.028));
        const taper = Math.min(1, Math.min(i, sub.length - 1 - i) / 6 + 0.25);
        const factor = (0.35 + pressure * 1.05) * (isBrush ? speedFactor : 0.75 + speedFactor * 0.25);
        return Math.max(0.4, (baseWidth / 2) * factor * tiltBoost * taper);
      });
      // Smooth radii so width changes never step.
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < radii.length - 1; i++) {
          radii[i] = (radii[i - 1] + radii[i] * 2 + radii[i + 1]) / 4;
        }
      }
      const left: Array<[number, number]> = [];
      const right: Array<[number, number]> = [];
      sub.forEach((p, i) => {
        const a = sub[Math.max(0, i - 1)];
        const b = sub[Math.min(sub.length - 1, i + 1)];
        const dx = (b.x - a.x) * w;
        const dy = (b.y - a.y) * h;
        const len = Math.hypot(dx, dy) || 1;
        const nx = (-dy / len) * radii[i];
        const ny = (dx / len) * radii[i];
        left.push([p.x * w + nx, p.y * h + ny]);
        right.push([p.x * w - nx, p.y * h - ny]);
      });
      ctx.beginPath();
      left.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
      ctx.closePath();
      ctx.fill();
      // Round joints/caps at the ends.
      ctx.beginPath();
      ctx.arc(sub[0].x * w, sub[0].y * h, radii[0], 0, Math.PI * 2);
      ctx.arc(sub[sub.length - 1].x * w, sub[sub.length - 1].y * h, radii[radii.length - 1], 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    case 'CALLIGRAPHY': {
      // Fixed-angle nib: offset every point along the nib axis (45°), so
      // strokes along the nib are thin and across it are thick.
      const nibAng = -Math.PI / 4;
      const left: Array<[number, number]> = [];
      const right: Array<[number, number]> = [];
      sub.forEach((p, i) => {
        const pressure = Math.min(1, Math.max(0.1, p.pressure ?? 0.5));
        const taper = Math.min(1, Math.min(i, sub.length - 1 - i) / 5 + 0.3);
        const half = baseWidth * 0.85 * (0.45 + pressure * 0.75) * taper;
        const ox = Math.cos(nibAng) * half;
        const oy = Math.sin(nibAng) * half;
        left.push([p.x * w + ox, p.y * h + oy]);
        right.push([p.x * w - ox, p.y * h - oy]);
      });
      ctx.beginPath();
      left.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
      ctx.closePath();
      ctx.fill();
      return;
    }
    case 'PENCIL': {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Dense core
      ctx.globalAlpha *= 124 / 255;
      ctx.lineWidth = Math.max(0.5, baseWidth * 0.72);
      strokePath(ctx, sub, w, h);
      ctx.stroke();
      // Grainy tooth: several dashed passes with deterministic offsets.
      ctx.globalAlpha = Math.min(1, ctx.globalAlpha * 1.9);
      ctx.lineWidth = Math.max(0.6, baseWidth * 1.22);
      const dash = Math.max(1.2, baseWidth * 0.55);
      for (let pass = 0; pass < 3; pass++) {
        ctx.save();
        ctx.globalAlpha *= 0.42;
        ctx.setLineDash([dash, dash * (0.7 + pass * 0.45)]);
        ctx.lineDashOffset = pass * dash * 1.37;
        ctx.translate((pass - 1) * baseWidth * 0.16, (1 - pass) * baseWidth * 0.13);
        strokePath(ctx, sub, w, h);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return;
    }
    case 'MARKER': {
      ctx.save();
      ctx.globalAlpha *= 0.62;
      ctx.lineCap = 'square';
      ctx.lineJoin = 'bevel';
      ctx.lineWidth = Math.max(0.8, baseWidth * 2.15);
      strokePath(ctx, sub, w, h);
      ctx.stroke();
      ctx.restore();
      return;
    }
    case 'HARD_TIPPED': {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(0.6, baseWidth * 1.28);
      strokePath(ctx, sub, w, h);
      ctx.stroke();
      return;
    }
    case 'BALLPOINT':
    default: {
      ctx.save();
      ctx.globalAlpha *= 0.94;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(0.5, baseWidth * 0.78);
      strokePath(ctx, sub, w, h);
      ctx.stroke();
      ctx.restore();
      return;
    }
  }
}

function drawShapePath(
  ctx: CanvasRenderingContext2D,
  kind: ShapeKind,
  x: number,
  y: number,
  sw: number,
  sh: number,
  strokeW = 3,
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
      const head = Math.min(28, Math.max(12, strokeW * 3.5));
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(ang - (28 * Math.PI) / 180), y2 - head * Math.sin(ang - (28 * Math.PI) / 180));
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(ang + (28 * Math.PI) / 180), y2 - head * Math.sin(ang + (28 * Math.PI) / 180));
      if (kind === 'DOUBLE_ARROW') {
        ctx.moveTo(x, y);
        ctx.lineTo(x + head * Math.cos(ang - (28 * Math.PI) / 180), y + head * Math.sin(ang - (28 * Math.PI) / 180));
        ctx.moveTo(x, y);
        ctx.lineTo(x + head * Math.cos(ang + (28 * Math.PI) / 180), y + head * Math.sin(ang + (28 * Math.PI) / 180));
      }
      return;
    }
    case 'RECTANGLE':
    case 'SQUARE':
      ctx.rect(x, y, sw, sh);
      return;
    case 'ROUNDED_RECT':
    case 'ROUNDED_SQUARE': {
      const r = Math.min(Math.abs(sw), Math.abs(sh)) * 0.16;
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
      ctx.moveTo(cx, y);
      ctx.lineTo(x + sw, cy);
      ctx.lineTo(cx, y + sh);
      ctx.lineTo(x, cy);
      ctx.closePath();
      return;
    case 'RHOMBUS': {
      const shift = sw * 0.22;
      ctx.moveTo(x + shift, y);
      ctx.lineTo(x + sw, y);
      ctx.lineTo(x + sw - shift, y + sh);
      ctx.lineTo(x, y + sh);
      ctx.closePath();
      return;
    }
    case 'PENTAGON':
    case 'HEXAGON':
    case 'OCTAGON': {
      const sides = kind === 'PENTAGON' ? 5 : kind === 'HEXAGON' ? 6 : 8;
      for (let i = 0; i < sides; i++) {
        const a = (Math.PI * 2 * i) / sides + (kind === 'OCTAGON' ? Math.PI / 8 : -Math.PI / 2);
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
      ctx.moveTo(x + sw * 0.5, y + sh * 0.88);
      ctx.bezierCurveTo(x + sw * 0.05, y + sh * 0.62, x + sw * 0.02, y + sh * 0.15, x + sw * 0.3, y + sh * 0.15);
      ctx.bezierCurveTo(x + sw * 0.45, y + sh * 0.15, cx, y + sh * 0.3, cx, y + sh * 0.3);
      ctx.bezierCurveTo(cx, y + sh * 0.3, x + sw * 0.55, y + sh * 0.15, x + sw * 0.7, y + sh * 0.15);
      ctx.bezierCurveTo(x + sw * 0.98, y + sh * 0.15, x + sw * 0.95, y + sh * 0.62, x + sw * 0.5, y + sh * 0.88);
      ctx.closePath();
      return;
    }
    case 'TRAPEZOID':
      ctx.moveTo(x + sw * 0.18, y);
      ctx.lineTo(x + sw * 0.82, y);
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
      const bh = sh * 0.78;
      ctx.moveTo(x, y);
      ctx.lineTo(x + sw, y);
      ctx.lineTo(x + sw, y + bh);
      ctx.lineTo(x + sw * 0.45, y + bh);
      ctx.lineTo(x + sw * 0.22, y + sh);
      ctx.lineTo(x + sw * 0.26, y + bh);
      ctx.lineTo(x, y + bh);
      ctx.closePath();
      return;
    }
    case 'CURVED_LINE': {
      const perpX = -sh * 0.25;
      const perpY = sw * 0.25;
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(
        x + sw * 0.33 + perpX, y + sh * 0.33 + perpY,
        x + sw * 0.67 - perpX, y + sh * 0.67 - perpY,
        x + sw, y + sh,
      );
      return;
    }
    case 'BRACKET':
      ctx.moveTo(x + sw, y);
      ctx.lineTo(x + sw * 0.35, y);
      ctx.lineTo(x + sw * 0.35, y + sh);
      ctx.lineTo(x + sw, y + sh);
      return;
    case 'CHECKMARK':
      ctx.moveTo(x + sw * 0.15, y + sh * 0.55);
      ctx.lineTo(x + sw * 0.42, y + sh * 0.85);
      ctx.lineTo(x + sw * 0.88, y + sh * 0.15);
      return;
    case 'CROSS':
      ctx.moveTo(x, y);
      ctx.lineTo(x + sw, y + sh);
      ctx.moveTo(x, y + sh);
      ctx.lineTo(x + sw, y);
      return;
  }
}


export interface ShapeGeometryCircles {
  cx: number; cy: number;
  inCenterX: number; inCenterY: number; inRadius: number;
  circumCenterX: number; circumCenterY: number; circumRadius: number;
}

function shapeVertices(kind: ShapeKind, l: number, t: number, r: number, b: number): Array<[number, number]> {
  const cx = (l + r) / 2;
  const cy = (t + b) / 2;
  const sw = r - l;
  const sh = b - t;
  switch (kind) {
    case 'TRIANGLE': return [[cx, t], [r, b], [l, b]];
    case 'RIGHT_TRIANGLE': return [[l, t], [r, b], [l, b]];
    case 'DIAMOND': return [[cx, t], [r, cy], [cx, b], [l, cy]];
    case 'RHOMBUS': { const sh22 = sw * 0.22; return [[l + sh22, t], [r, t], [r - sh22, b], [l, b]]; }
    case 'PARALLELOGRAM': { const sh20 = sw * 0.2; return [[l + sh20, t], [r, t], [r - sh20, b], [l, b]]; }
    case 'TRAPEZOID': { const ins = sw * 0.18; return [[l + ins, t], [r - ins, t], [r, b], [l, b]]; }
    case 'PENTAGON': case 'HEXAGON': case 'OCTAGON': {
      const sides = kind === 'PENTAGON' ? 5 : kind === 'HEXAGON' ? 6 : 8;
      const start = kind === 'OCTAGON' ? Math.PI / 8 : -Math.PI / 2;
      return Array.from({ length: sides }, (_, i) => {
        const a = start + (i * 2 * Math.PI) / sides;
        return [cx + (sw / 2) * Math.cos(a), cy + (sh / 2) * Math.sin(a)] as [number, number];
      });
    }
    default: return [[l, t], [r, t], [r, b], [l, b]];
  }
}

/** Center / incircle / circumcircle for a shape box — port of Android
 *  PdfDocumentEngine.computeShapeGeometryCircles semantics. */
export function computeShapeGeometryCircles(
  kind: ShapeKind, l: number, t: number, r: number, b: number,
): ShapeGeometryCircles {
  const cx = (l + r) / 2;
  const cy = (t + b) / 2;
  const sw = Math.max(1, r - l);
  const sh = Math.max(1, b - t);
  const verts = shapeVertices(kind, l, t, r, b);
  // Centroid of vertices (box center for symmetric shapes, triangle centroid, …)
  const gx = verts.reduce((a, v) => a + v[0], 0) / verts.length;
  const gy = verts.reduce((a, v) => a + v[1], 0) / verts.length;
  const centerIsCentroid = kind === 'TRIANGLE' || kind === 'RIGHT_TRIANGLE';
  const ccx = centerIsCentroid ? gx : cx;
  const ccy = centerIsCentroid ? gy : cy;

  // Incircle: distance from incenter to nearest edge.
  let inX = ccx;
  let inY = ccy;
  let inR = Math.min(sw, sh) / 2;
  if (kind === 'TRIANGLE' || kind === 'RIGHT_TRIANGLE') {
    const [A, B, C] = verts;
    const a = Math.hypot(B[0] - C[0], B[1] - C[1]);
    const bb = Math.hypot(A[0] - C[0], A[1] - C[1]);
    const c = Math.hypot(A[0] - B[0], A[1] - B[1]);
    const per = a + bb + c;
    inX = (a * A[0] + bb * B[0] + c * C[0]) / per;
    inY = (a * A[1] + bb * B[1] + c * C[1]) / per;
    const area = Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1])) / 2;
    inR = per > 0 ? (2 * area) / per : 0;
  } else if (verts.length >= 3 && kind !== 'CIRCLE' && kind !== 'OVAL') {
    // Incenter ~ centroid; radius = min distance to each edge line.
    inX = gx; inY = gy;
    inR = Infinity;
    for (let i = 0; i < verts.length; i++) {
      const [x1, y1] = verts[i];
      const [x2, y2] = verts[(i + 1) % verts.length];
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const d = Math.abs((y2 - y1) * inX - (x2 - x1) * inY + x2 * y1 - y2 * x1) / len;
      if (d < inR) inR = d;
    }
    if (!Number.isFinite(inR)) inR = Math.min(sw, sh) / 2;
  }

  // Circumcircle
  let outX = cx;
  let outY = cy;
  let outR = Math.hypot(sw / 2, sh / 2);
  if (kind === 'TRIANGLE' || kind === 'RIGHT_TRIANGLE') {
    const [A, B, C] = verts;
    const d = 2 * (A[0] * (B[1] - C[1]) + B[0] * (C[1] - A[1]) + C[0] * (A[1] - B[1]));
    if (Math.abs(d) > 1e-6) {
      const ux = ((A[0] ** 2 + A[1] ** 2) * (B[1] - C[1]) + (B[0] ** 2 + B[1] ** 2) * (C[1] - A[1]) + (C[0] ** 2 + C[1] ** 2) * (A[1] - B[1])) / d;
      const uy = ((A[0] ** 2 + A[1] ** 2) * (C[0] - B[0]) + (B[0] ** 2 + B[1] ** 2) * (A[0] - C[0]) + (C[0] ** 2 + C[1] ** 2) * (B[0] - A[0])) / d;
      outX = ux; outY = uy;
      outR = Math.hypot(A[0] - ux, A[1] - uy);
    }
  } else if (kind === 'PENTAGON' || kind === 'HEXAGON' || kind === 'OCTAGON') {
    outR = Math.max(...verts.map(([vx, vy]) => Math.hypot(vx - cx, vy - cy)));
  }
  return { cx: ccx, cy: ccy, inCenterX: inX, inCenterY: inY, inRadius: inR, circumCenterX: outX, circumCenterY: outY, circumRadius: outR };
}

export function resolveNightInkColorArgb(argb: number, nightMode: boolean): number {
  if (!nightMode) return argb;
  const a = (argb >>> 24) & 0xff;
  if (a === 0) return argb;
  const r = ((argb >> 16) & 0xff) / 255;
  const g = ((argb >> 8) & 0xff) / 255;
  const b = (argb & 0xff) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum < 0.14 ? ((a << 24) | 0x00f1f5f9) | 0 : argb;
}

export function drawSingleAnnotationOnCanvas(
  ctx: CanvasRenderingContext2D,
  ann: PageAnnotation,
  w: number,
  h: number,
  imageCache?: Map<string, HTMLImageElement>,
  options?: { nightMode?: boolean },
): void {
  const nightMode = options?.nightMode ?? false;
  const inkArgb = resolveNightInkColorArgb(ann.colorArgb, nightMode);
  const scaleFactor = Math.max(0.5, w / 800);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, ann.opacity));
  if (ann.opacity <= 0.005) { ctx.restore(); return; }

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
      ctx.strokeStyle = argbToCss(inkArgb);
      ctx.fillStyle = argbToCss(inkArgb);
      drawSmoothStroke(
        ctx,
        ann.points,
        w,
        h,
        Math.max(1, ann.strokeWidth * scaleFactor),
        ann.penStyle,
        false,
        ann.isSmooth ?? true,
      );
      break;
    }
    case 'HIGHLIGHTER': {
      // Android: FREEHAND/TEXT_HIGHLIGHT are multiply-blended thick strokes
      // (min width), the linear modes are horizontal first->last marks.
      const mode = ann.highlighterMode ?? 'FREEHAND';
      const strokeW = Math.max(10 * scaleFactor, ann.strokeWidth * scaleFactor);
      const waveW = Math.min(12, Math.max(2, ann.strokeWidth * scaleFactor * 0.28));
      ctx.strokeStyle = argbToCss(inkArgb);
      ctx.fillStyle = argbToCss(inkArgb);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (ann.points.length >= 1 && (mode === 'FREEHAND' || mode === 'TEXT_HIGHLIGHT')) {
        ctx.save();
        if (!nightMode) ctx.globalCompositeOperation = 'multiply';
        if (mode === 'TEXT_HIGHLIGHT' && ann.points.length >= 2) {
          ctx.lineWidth = strokeW;
          ctx.beginPath();
          ctx.moveTo(ann.points[0].x * w, ann.points[0].y * h);
          ctx.lineTo(ann.points[ann.points.length - 1].x * w, ann.points[ann.points.length - 1].y * h);
          ctx.stroke();
        } else {
          drawSmoothStroke(ctx, ann.points, w, h, strokeW, 'MARKER', true, ann.isSmooth ?? true);
        }
        ctx.restore();
      } else if (ann.points.length >= 2) {
        const p0 = ann.points[0];
        const p1 = ann.points[ann.points.length - 1];
        const x0 = p0.x * w;
        const x1 = p1.x * w;
        if (mode === 'STRAIGHT') {
          ctx.lineWidth = strokeW;
          ctx.beginPath();
          ctx.moveTo(x0, p0.y * h);
          ctx.lineTo(x1, p1.y * h);
          ctx.stroke();
        } else if (mode === 'UNDERLINE' || mode === 'STRIKEOUT') {
          const yy = mode === 'UNDERLINE' ? p1.y * h : ((p0.y + p1.y) / 2) * h;
          ctx.lineWidth = waveW;
          ctx.beginPath();
          ctx.moveTo(x0, yy);
          ctx.lineTo(x1, yy);
          ctx.stroke();
        } else {
          // SQUIGGLY (zigzag) / WAVE_UNDERLINE (sine), horizontal at last y.
          const y = p1.y * h;
          const minX = Math.min(x0, x1);
          const maxX = Math.max(x0, x1);
          const ampMult = Math.min(2.5, Math.max(0.4, ann.highlighterWaveAmplitude ?? 1));
          const amp = Math.min(6, Math.max(1.5, waveW * 0.42 * ampMult)) * scaleFactor;
          ctx.lineWidth = waveW;
          ctx.beginPath();
          if (mode === 'SQUIGGLY') {
            const zigStep = Math.min(16, Math.max(5, waveW * 2.2)) * scaleFactor;
            ctx.moveTo(minX, y);
            let px = minX;
            let up = true;
            while (px < maxX) {
              px += zigStep;
              ctx.lineTo(Math.min(px, maxX), y + (up ? -amp : amp));
              up = !up;
            }
          } else {
            const wavelength = Math.min(36, Math.max(12, waveW * 4.5)) * scaleFactor;
            const span = Math.max(1, maxX - minX);
            const steps = Math.min(320, Math.max(8, Math.round(span / 3)));
            for (let i = 0; i <= steps; i++) {
              const px = minX + span * (i / steps);
              const py = y + Math.sin(((px - minX) / wavelength) * 2 * Math.PI) * amp;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
          }
          ctx.stroke();
        }
      }
      break;
    }
    case 'SHAPE': {
      const kind = ann.shapeKind ?? 'RECTANGLE';
      const sw = Math.max(1.5, ann.strokeWidth * scaleFactor);
      const isLineLike = kind === 'LINE' || kind === 'ARROW' || kind === 'DOUBLE_ARROW' || kind === 'CURVED_LINE';
      const sx = isLineLike ? ann.left * w : boxX;
      const sy = isLineLike ? ann.top * h : boxY;
      const rw = isLineLike ? (ann.right - ann.left) * w : boxW;
      const rh = isLineLike ? (ann.bottom - ann.top) * h : boxH;

      drawShapePath(ctx, kind, sx, sy, rw, rh, sw);

      if (ann.fillColorArgb != null && !isLineLike && kind !== 'BRACKET' && kind !== 'CHECKMARK' && kind !== 'CROSS') {
        ctx.save();
        ctx.globalAlpha *= ann.fillOpacity ?? 0.35;
        ctx.fillStyle = argbToCss(ann.fillColorArgb);
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = argbToCss(inkArgb);
      ctx.lineWidth = sw;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.setLineDash(getDashArray(ann.dashStyle, sw));
      ctx.stroke();
      ctx.setLineDash([]);

      // Geometry helpers (Android defaults: incircle sky, circumcircle
      // violet, center point red; per-helper colour/dash/width overrides).
      if (ann.showCenterPoint || ann.showIncircle || ann.showCircumcircle) {
        const geom = computeShapeGeometryCircles(kind, boxX, boxY, boxX + boxW, boxY + boxH);
        const ext = ann as PageAnnotation & {
          centerPointColorArgb?: number | null;
          incircleColorArgb?: number | null;
          incircleDashStyle?: PageAnnotation['dashStyle'];
          incircleStrokeWidth?: number | null;
          circumcircleColorArgb?: number | null;
          circumcircleDashStyle?: PageAnnotation['dashStyle'];
          circumcircleStrokeWidth?: number | null;
        };
        const helperW = (v?: number | null) =>
          Math.max(1.5, ((v ?? ann.geometryStrokeWidth ?? ann.strokeWidth * 0.65) * scaleFactor));
        if (ann.showIncircle && geom.inRadius > 1 && ShapeGeometryRules.supportsIncircle(kind, Math.abs(ann.right - ann.left), Math.abs(ann.bottom - ann.top), w / h)) {
          ctx.save();
          ctx.strokeStyle = argbToCss(ext.incircleColorArgb ?? ann.geometryColorArgb ?? (0xff0ea5e9 | 0));
          ctx.lineWidth = helperW(ext.incircleStrokeWidth);
          ctx.setLineDash(getDashArray(ext.incircleDashStyle ?? ann.geometryDashStyle ?? 'DASHED', ctx.lineWidth));
          ctx.beginPath();
          ctx.arc(geom.inCenterX, geom.inCenterY, geom.inRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        if (ann.showCircumcircle && geom.circumRadius > 1 && ShapeGeometryRules.supportsCircumcircle(kind)) {
          ctx.save();
          ctx.strokeStyle = argbToCss(ext.circumcircleColorArgb ?? ann.geometryColorArgb ?? (0xff8b5cf6 | 0));
          ctx.lineWidth = helperW(ext.circumcircleStrokeWidth);
          ctx.setLineDash(getDashArray(ext.circumcircleDashStyle ?? ann.geometryDashStyle ?? 'DASHED', ctx.lineWidth));
          ctx.beginPath();
          ctx.arc(geom.circumCenterX, geom.circumCenterY, geom.circumRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        if (ann.showCenterPoint && ShapeGeometryRules.supportsCenterPoint(kind)) {
          ctx.fillStyle = argbToCss(ext.centerPointColorArgb ?? ann.geometryColorArgb ?? (0xffef4444 | 0));
          ctx.beginPath();
          ctx.arc(geom.cx, geom.cy, Math.max(4.5 * scaleFactor, helperW(null) * 1.45), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'TEXT_BOX':
    case 'STICKY_NOTE':
    case 'INTERNAL_LINK':
    case 'VOICE_NOTE': {
      // Android: sticky/link/voice are pin badges (36dp circle at left,top,
      // icon in white); text boxes are free text with optional bg/border.
      // Web-created large sticky/link boxes keep their card rendering so
      // existing documents do not lose visible text.
      const isPinType = ann.type !== 'TEXT_BOX';
      const boxNormW = Math.abs(ann.right - ann.left);
      const boxNormH = Math.abs(ann.bottom - ann.top);
      if (isPinType && boxNormW <= 0.09 && boxNormH <= 0.09) {
        const pinR = Math.max(10, 18 * scaleFactor);
        const px = ann.left * w;
        const py = ann.top * h;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 6 * scaleFactor;
        ctx.shadowOffsetY = 2 * scaleFactor;
        ctx.fillStyle = argbToCss(ann.colorArgb || (0xff2563eb | 0));
        ctx.beginPath();
        ctx.arc(px, py, pinR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#ffffff';
        ctx.font = `${pinR * 1.05}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ann.type === 'STICKY_NOTE' ? '💬' : ann.type === 'INTERNAL_LINK' ? '🔗' : '🎙', px, py + 1);
        break;
      }
      const isSticky = ann.type === 'STICKY_NOTE';
      const isLink = ann.type === 'INTERNAL_LINK';
      const isVoice = ann.type === 'VOICE_NOTE';
      if (isVoice) {
        ctx.fillStyle = argbToCss(ann.colorArgb || (0xff2563eb | 0));
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 12 * scaleFactor);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${Math.max(11, boxH * 0.36)}px 'Plus Jakarta Sans', sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const dur = ann.audioDurationMs ? ` ${Math.floor(ann.audioDurationMs / 60000)}:${String(Math.floor(ann.audioDurationMs / 1000) % 60).padStart(2, '0')}` : '';
        ctx.fillText(`🎙 ${ann.text || 'Audio'}${dur}`, cx, cy);
        break;
      }
      if (isSticky) {
        ctx.fillStyle = argbToCss(ann.boxBgColorArgb ?? (0xfffef08a | 0));
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, 10 * scaleFactor);
        ctx.fill();
        ctx.strokeStyle = 'rgba(202, 138, 4, 0.55)';
        ctx.lineWidth = 1.5 * scaleFactor;
        ctx.stroke();
      } else if (ann.boxBgColorArgb != null || isLink) {
        ctx.save();
        ctx.globalAlpha *= ann.boxBgOpacity ?? (isLink ? 0.16 : 1);
        ctx.fillStyle = argbToCss(ann.boxBgColorArgb ?? (0xff2563eb | 0));
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.restore();
      }
      if (ann.boxBorderColorArgb != null && (ann.boxBorderWidth ?? 0) > 0) {
        ctx.strokeStyle = argbToCss(resolveNightInkColorArgb(ann.boxBorderColorArgb, nightMode));
        ctx.lineWidth = Math.max(1.5 * scaleFactor, (ann.boxBorderWidth ?? 1.5) * scaleFactor);
        ctx.strokeRect(boxX, boxY, boxW, boxH);
      } else if (isLink) {
        ctx.strokeStyle = argbToCss(ann.colorArgb || (0xff2563eb | 0));
        ctx.lineWidth = 1.5 * scaleFactor;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(boxX, boxY, boxW, boxH);
        ctx.setLineDash([]);
      }

      const fontSize = Math.max(10, (ann.fontSizeSp ?? 16) * scaleFactor);
      const weight = ann.isBold ? '700' : '400';
      const style = ann.isItalic ? 'italic' : 'normal';
      ctx.font = `${style} ${weight} ${fontSize}px ${getFontFamilyCss(ann.fontChoice)}`;
      ctx.textBaseline = 'top';
      const pad = 8 * scaleFactor;
      const maxTextW = Math.max(20, boxW - pad * 2);
      const lines = wrapCanvasText(ctx, ann.text || (isLink ? '🔗 Link' : ''), maxTextW);
      const lineH = fontSize * 1.32;
      let startY = boxY + pad;
      if (ann.textVerticalAlign === 'MIDDLE' && lines.length * lineH < boxH - pad * 2) {
        startY = boxY + (boxH - lines.length * lineH) / 2;
      } else if (ann.textVerticalAlign === 'BOTTOM' && lines.length * lineH < boxH - pad * 2) {
        startY = boxY + boxH - pad - lines.length * lineH;
      }
      // Android clips text to the box.
      ctx.save();
      ctx.beginPath();
      ctx.rect(boxX, boxY, boxW, boxH);
      ctx.clip();
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const m = ctx.measureText(line);
        let tx = boxX + pad;
        if (ann.textAlign === 'CENTER') tx = boxX + (boxW - m.width) / 2;
        else if (ann.textAlign === 'RIGHT') tx = boxX + boxW - pad - m.width;
        const ty = startY + i * lineH;
        if (ann.textHighlightColorArgb != null) {
          ctx.fillStyle = argbToCss(ann.textHighlightColorArgb, 0.65);
          ctx.fillRect(tx - 2, ty, m.width + 4, lineH * 0.95);
        }
        ctx.fillStyle = argbToCss(inkArgb || (0xff0f172a | 0));
        ctx.fillText(line, tx, ty);
        if (ann.isUnderline || isLink) {
          ctx.beginPath();
          ctx.moveTo(tx, ty + fontSize * 1.04);
          ctx.lineTo(tx + m.width, ty + fontSize * 1.04);
          ctx.lineWidth = Math.max(1, fontSize * 0.07);
          ctx.strokeStyle = argbToCss(inkArgb || (0xff0f172a | 0));
          ctx.stroke();
        }
      }
      ctx.restore();
      break;
    }
    case 'STAMP': {
      // Android: translucent fill (α×0.14), bold border, centred label;
      // DATE stamps show today's date (dd MMM yyyy).
      const label =
        ann.stampKind === 'DATE'
          ? new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
          : ann.stampKind ?? (ann.text || 'STAMP');
      const color = argbToCss(inkArgb || (0xffdc2626 | 0));
      ctx.save();
      ctx.globalAlpha *= 0.14;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 10 * scaleFactor);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = Math.min(18, Math.max(1.5, ann.strokeWidth * scaleFactor * 0.85));
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 10 * scaleFactor);
      ctx.stroke();
      let fs = Math.min(boxW * 0.15, boxH * 0.48);
      fs = Math.min(120, Math.max(10, fs));
      ctx.font = `800 ${fs}px 'Plus Jakarta Sans', sans-serif`;
      while (fs > 8 && ctx.measureText(label).width > boxW * 0.92) {
        fs -= 1;
        ctx.font = `800 ${fs}px 'Plus Jakarta Sans', sans-serif`;
      }
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy);
      break;
    }
    case 'STICKER': {
      // Android: text is the glyph/emoji/word badge; colour 0 = untinted emoji.
      const textVal = ann.text || ann.stickerIconName || '★';
      const isWordBadge = textVal.length > 3 && !textVal.includes('\n');
      const hasTint = ((ann.colorArgb >>> 24) & 0xff) !== 0;
      let fs = textVal.length > 3
        ? Math.min(180, Math.max(9, Math.min(boxW, boxH) * 0.34))
        : Math.min(360, Math.max(14, Math.min(boxW, boxH) * 0.62));
      ctx.font = `700 ${fs}px sans-serif`;
      while (fs > 7 && ctx.measureText(textVal).width > boxW * 0.9) {
        fs -= 1;
        ctx.font = `700 ${fs}px sans-serif`;
      }
      if (isWordBadge && hasTint) {
        const tw = ctx.measureText(textVal).width;
        ctx.save();
        ctx.globalAlpha *= 0.16;
        ctx.fillStyle = argbToCss(inkArgb);
        ctx.beginPath();
        ctx.roundRect(cx - tw / 2 - 10 * scaleFactor, cy - fs * 0.72, tw + 20 * scaleFactor, fs * 1.44, fs * 0.72);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = hasTint ? argbToCss(inkArgb) : '#000000';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(textVal, cx, cy);
      break;
    }
    case 'IMAGE':
    case 'SIGNATURE': {
      // Android signatures are point strokes mapped into the box; web-saved
      // signatures may be images. Support both.
      if (ann.type === 'SIGNATURE' && ann.points.length >= 2 && !ann.mediaDataUrl) {
        const xs = ann.points.map((p) => p.x);
        const ys = ann.points.map((p) => p.y);
        const minX = Math.min(...xs);
        const maxX = Math.max(minX + 0.01, Math.max(...xs));
        const minY = Math.min(...ys);
        const maxY = Math.max(minY + 0.01, Math.max(...ys));
        const safeStroke = Math.min(Math.max(1.5, ann.strokeWidth * scaleFactor), Math.max(2, Math.min(boxW, boxH) * 0.34));
        const halfPad = Math.min(safeStroke * 0.6, Math.min(boxW, boxH) * 0.22);
        const innerW = Math.max(10, boxW - halfPad * 2);
        const innerH = Math.max(10, boxH - halfPad * 2);
        const mapped = ann.points.map((p) => ({
          x: (boxX + halfPad + ((p.x - minX) / (maxX - minX)) * innerW) / w,
          y: (boxY + halfPad + ((p.y - minY) / (maxY - minY)) * innerH) / h,
          pressure: p.pressure,
          penUp: (p as StrokePoint & { penUp?: boolean }).penUp,
        }));
        ctx.strokeStyle = argbToCss(inkArgb || (0xff2563eb | 0));
        ctx.fillStyle = argbToCss(inkArgb || (0xff2563eb | 0));
        // Split multi-stroke signatures at pen-up markers.
        let seg: typeof mapped = [];
        const flushSeg = () => {
          if (seg.length >= 1) drawSmoothStroke(ctx, seg, w, h, safeStroke, 'BALLPOINT', false, true);
          seg = [];
        };
        for (const mp of mapped) {
          if (mp.penUp && seg.length > 0) flushSeg();
          seg.push(mp);
        }
        flushSeg();
        break;
      }
      const img = ann.mediaDataUrl ? imageCache?.get(ann.mediaDataUrl) : undefined;
      if (img && img.complete && img.naturalWidth > 0) {
        const radius = (ann.imageCornerRadiusDp ?? 0) * scaleFactor;
        ctx.save();
        if (radius > 0) {
          ctx.beginPath();
          ctx.roundRect(boxX, boxY, boxW, boxH, radius);
          ctx.clip();
        }
        // Pro Image Studio: accept Android units (brightness -0.5..0.5,
        // contrast/saturation ~1, filter presets) and web percent units.
        const ext = ann as PageAnnotation & { imageSharpness?: number; imageStraightenDeg?: number };
        const rawB = ann.imageBrightness ?? 0;
        const rawC = ann.imageContrast ?? 1;
        const rawS = ann.imageSaturation ?? 1;
        let effB = Math.abs(rawB) <= 2 ? rawB : rawB / 100 - 1;
        let effC = rawC > 3 ? rawC / 100 : rawC;
        let effS = rawS > 3 ? rawS / 100 : rawS;
        const filterName = ann.imageFilterName ?? 'NONE';
        if (filterName === 'DOC_SCAN') { effB += 0.14; effC *= 1.48; effS = 0.12; }
        else if (filterName === 'VIVID') { effB += 0.04; effC *= 1.15; effS = Math.min(2, effS * 1.4); }
        else if (filterName === 'BW') { effC *= 1.12; effS = 0; }
        effC = Math.min(2.5, Math.max(0.4, effC + (ext.imageSharpness ?? 0) * 0.25));
        const brightnessPct = Math.max(0, (1 + effB) * 100);
        if (brightnessPct !== 100 || effC !== 1 || effS !== 1) {
          ctx.filter = `brightness(${brightnessPct}%) contrast(${effC * 100}%) saturate(${effS * 100}%)`;
        }
        const straighten = ext.imageStraightenDeg ?? 0;
        if (straighten) {
          ctx.translate(cx, cy);
          ctx.rotate((straighten * Math.PI) / 180);
          ctx.translate(-cx, -cy);
        }
        const cl = (ann.cropLeft ?? 0) * img.naturalWidth;
        const ct = (ann.cropTop ?? 0) * img.naturalHeight;
        const cr = (ann.cropRight ?? 1) * img.naturalWidth;
        const cb = (ann.cropBottom ?? 1) * img.naturalHeight;
        ctx.drawImage(img, cl, ct, Math.max(1, cr - cl), Math.max(1, cb - ct), boxX, boxY, boxW, boxH);
        ctx.restore();
      } else {
        ctx.fillStyle = 'rgba(37,99,235,0.13)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = argbToCss(ann.colorArgb || (0xff64748b | 0));
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(boxX, boxY, boxW, boxH);
        ctx.setLineDash([]);
      }
      if ((ann.imageBorderWidthDp ?? 0) > 0) {
        ctx.strokeStyle = argbToCss(ann.imageBorderColorArgb ?? (0xffffffff | 0));
        ctx.lineWidth = (ann.imageBorderWidthDp ?? 2) * scaleFactor;
        const r = (ann.imageCornerRadiusDp ?? 0) * scaleFactor;
        ctx.beginPath();
        if (r > 0) ctx.roundRect(boxX, boxY, boxW, boxH, r);
        else ctx.rect(boxX, boxY, boxW, boxH);
        ctx.stroke();
      }
      break;
    }
    case 'RESOURCE_OBJECT': {
      drawResourceOnCanvas(
        ctx,
        ann.resourceId || ann.text || 'chem.beaker',
        boxX,
        boxY,
        Math.max(48 * scaleFactor, boxW),
        Math.max(48 * scaleFactor, boxH),
        argbToCss(inkArgb || (0xff0f172a | 0)),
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
