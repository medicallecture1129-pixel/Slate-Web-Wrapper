/**
 * scannerEngine.ts — Blueprint scanner core (CameraScanScreen HUD +
 * UniversalCamScannerEditor), pure canvas/ImageData, no dependencies.
 *
 *  - Sobel edge detection -> convex hull -> 4-point document quad
 *  - Perspective warp (homography, bilinear sampling) to a flat canvas
 *  - 12x12 illumination normalizer (per-cell background estimate,
 *    bilinearly interpolated gain field — removes shadows/vignette)
 *  - 8 editor filters (real pixel ops, not only CSS), brightness /
 *    contrast / sharpness (convolution) adjustments
 *  - OCR via the existing ocrAndStudy service (honest 'unavailable'
 *    when the browser has no TextDetector — text is never fabricated)
 *  - Auto Sign overlay + Save JPG (browser download; a web page cannot
 *    write into Pictures/SLATE directly, so the file is downloaded
 *    with a SLATE_ name the user can keep in that folder)
 *
 * SCAN_FILTERS in types/models.ts already contains all 8 blueprint
 * filters (ORIGINAL/LIGHTEN/ENHANCE/MAGIC_PRO/NO_SHADOW/BW/ECO/
 * GRAYSCALE), so EditorFilterKind is a local subset of ScanFilterKind
 * and models.ts is untouched.
 */
import type { ScanAspectGuide, ScanFilterKind, ScanQualityPreset } from '../types/models';
import { isBrowserOcrSupported, recognizeTextFromImageDataUrl, type OcrResult } from './ocrAndStudy';

/* ============================== HUD constants ============================== */

export type FlashMode = 'AUTO' | 'ON' | 'OFF';
export const FLASH_MODES: FlashMode[] = ['AUTO', 'ON', 'OFF'];
export const nextFlashMode = (m: FlashMode): FlashMode =>
  FLASH_MODES[(FLASH_MODES.indexOf(m) + 1) % FLASH_MODES.length];

/** Blueprint ratio HUD: AUTO / A4 / 4:3 / 16:9 (portrait document ratios). */
export type RatioMode = 'AUTO' | 'A4' | 'RATIO_4_3' | 'RATIO_16_9';
export const RATIO_MODES: Array<{ id: RatioMode; label: string; /** width/height, null = full frame */ ratio: number | null }> = [
  { id: 'AUTO', label: 'Auto', ratio: null },
  { id: 'A4', label: 'A4', ratio: 210 / 297 },
  { id: 'RATIO_4_3', label: '4:3', ratio: 3 / 4 },
  { id: 'RATIO_16_9', label: '16:9', ratio: 9 / 16 },
];
export const ratioValue = (m: RatioMode): number | null =>
  RATIO_MODES.find((r) => r.id === m)?.ratio ?? null;
export const nextRatioMode = (m: RatioMode): RatioMode =>
  RATIO_MODES[(RATIO_MODES.findIndex((r) => r.id === m) + 1) % RATIO_MODES.length].id;
export const ratioToAspectGuide = (m: RatioMode): ScanAspectGuide => m;
export const aspectGuideToRatio = (a: ScanAspectGuide): RatioMode =>
  a === 'SQUARE' ? 'AUTO' : a;

/** Blueprint quality HUD: HD 1440 / Full HD 2000 / Max 2400 (long edge px). */
export const QUALITY_PRESETS: Array<{ id: ScanQualityPreset; label: string; maxDim: number }> = [
  { id: 'HD', label: 'HD · 1440', maxDim: 1440 },
  { id: 'FULL_HD', label: 'Full HD · 2000', maxDim: 2000 },
  { id: 'MAX', label: 'Max · 2400', maxDim: 2400 },
];
export const nextQuality = (q: ScanQualityPreset): ScanQualityPreset =>
  QUALITY_PRESETS[(QUALITY_PRESETS.findIndex((p) => p.id === q) + 1) % QUALITY_PRESETS.length].id;

/* ============================== Editor filters ============================= */

/** The 8 UniversalCamScannerEditor filters, in blueprint order. */
export type EditorFilterKind =
  | 'ORIGINAL' | 'LIGHTEN' | 'ENHANCE' | 'MAGIC_PRO'
  | 'NO_SHADOW' | 'BW' | 'ECO' | 'GRAYSCALE';
export const EDITOR_FILTERS: Array<{ id: EditorFilterKind; label: string }> = [
  { id: 'ORIGINAL', label: 'Original' },
  { id: 'LIGHTEN', label: 'Lighten' },
  { id: 'ENHANCE', label: 'Enhance' },
  { id: 'MAGIC_PRO', label: 'Magic Pro' },
  { id: 'NO_SHADOW', label: 'No Shadow' },
  { id: 'BW', label: 'B&W' },
  { id: 'ECO', label: 'Eco' },
  { id: 'GRAYSCALE', label: 'Grayscale' },
];
export const isEditorFilter = (f: ScanFilterKind): f is EditorFilterKind =>
  EDITOR_FILTERS.some((e) => e.id === f);

export interface PageAdjustments {
  filter: ScanFilterKind;
  /** -50..50 */ brightness: number;
  /** -50..50 */ contrast: number;
  /** 0..100 */ sharpness: number;
}

/* ================================ Geometry ================================= */

export interface Point { x: number; y: number }
/** Document corners, clockwise from top-left. */
export interface Quad { tl: Point; tr: Point; br: Point; bl: Point }
export const quadPoints = (q: Quad): Point[] => [q.tl, q.tr, q.br, q.bl];
export const scaleQuad = (q: Quad, sx: number, sy: number): Quad => ({
  tl: { x: q.tl.x * sx, y: q.tl.y * sy }, tr: { x: q.tr.x * sx, y: q.tr.y * sy },
  br: { x: q.br.x * sx, y: q.br.y * sy }, bl: { x: q.bl.x * sx, y: q.bl.y * sy },
});
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export function quadArea(q: Quad): number {
  const p = quadPoints(q);
  let a = 0;
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; a += p[i].x * p[j].y - p[j].x * p[i].y; }
  return Math.abs(a) / 2;
}
/** Order 4 unordered corners into tl/tr/br/bl. */
export function orderQuad(pts: Point[]): Quad {
  const bySum = [...pts].sort((a, b) => a.x + a.y - (b.x + b.y));
  const byDiff = [...pts].sort((a, b) => a.x - a.y - (b.x - b.y));
  return { tl: bySum[0], br: bySum[3], bl: byDiff[0], tr: byDiff[3] };
}

/* ============================ Canvas helpers =============================== */

export function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = dataUrl;
  });
}

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export async function dataUrlToCanvas(dataUrl: string, maxDim?: number): Promise<HTMLCanvasElement> {
  const img = await loadImage(dataUrl);
  const scale = maxDim ? Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight)) : 1;
  const c = makeCanvas(img.naturalWidth * scale, img.naturalHeight * scale);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

/* ========================= Sobel edge detection ============================ */

function toGrayscale(data: Uint8ClampedArray, w: number, h: number): Float32Array {
  const gray = new Float32Array(w * h);
  for (let i = 0, p = 0; p < w * h; i += 4, p++) {
    gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  return gray;
}

/** 3x3 box blur — kills sensor noise/text strokes before Sobel. */
function boxBlur(src: Float32Array, w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1) * w, y1 = y * w, y2 = Math.min(h - 1, y + 1) * w;
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 1), x2 = Math.min(w - 1, x + 1);
      out[y1 + x] = (src[y0 + x0] + src[y0 + x] + src[y0 + x2]
        + src[y1 + x0] + src[y1 + x] + src[y1 + x2]
        + src[y2 + x0] + src[y2 + x] + src[y2 + x2]) / 9;
    }
  }
  return out;
}

/** Sobel gradient magnitude (gx = [-1 0 1;-2 0 2;-1 0 1], gy transposed). */
export function sobelMagnitude(gray: Float32Array, w: number, h: number): Float32Array {
  const mag = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = -gray[i - w - 1] + gray[i - w + 1] - 2 * gray[i - 1] + 2 * gray[i + 1]
        - gray[i + w - 1] + gray[i + w + 1];
      const gy = -gray[i - w - 1] - 2 * gray[i - w] - gray[i - w + 1]
        + gray[i + w - 1] + 2 * gray[i + w] + gray[i + w + 1];
      mag[i] = Math.hypot(gx, gy);
    }
  }
  return mag;
}

/** Otsu threshold over a magnitude histogram (capped at 1024). */
function otsuThreshold(mag: Float32Array): number {
  const bins = 256, cap = 1024;
  const hist = new Float64Array(bins);
  let total = 0;
  for (let i = 0; i < mag.length; i++) {
    if (mag[i] <= 0) continue;
    hist[Math.min(bins - 1, Math.floor((mag[i] / cap) * bins))]++;
    total++;
  }
  if (!total) return Infinity;
  let sum = 0;
  for (let i = 0; i < bins; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, bestVar = -1;
  for (let i = 0; i < bins; i++) {
    wB += hist[i];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += i * hist[i];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > bestVar) { bestVar = between; best = i; }
  }
  return ((best + 1) / bins) * cap;
}

/** Andrew monotone-chain convex hull. */
function convexHull(points: Point[]): Point[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const cross = (o: Point, a: Point, b: Point) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Point[] = [], upper: Point[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}

/** Douglas–Peucker simplification of a closed polygon. */
function approxPolygon(poly: Point[], epsilon: number): Point[] {
  if (poly.length <= 4) return poly;
  // Split the ring at its two farthest-apart points, simplify both chains.
  let ai = 0, bi = 0, best = -1;
  for (let i = 0; i < poly.length; i++) {
    for (let j = i + 1; j < poly.length; j++) {
      const d = dist(poly[i], poly[j]);
      if (d > best) { best = d; ai = i; bi = j; }
    }
  }
  const chain = (from: number, to: number): Point[] => {
    const out: Point[] = [];
    for (let i = from; ; i = (i + 1) % poly.length) {
      out.push(poly[i]);
      if (i === to) break;
    }
    return out;
  };
  const simplify = (pts: Point[]): Point[] => {
    if (pts.length <= 2) return pts;
    const a = pts[0], b = pts[pts.length - 1];
    const len = dist(a, b) || 1;
    let idx = -1, maxD = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((b.y - a.y) * pts[i].x - (b.x - a.x) * pts[i].y + b.x * a.y - b.y * a.x) / len;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD <= epsilon || idx < 0) return [a, b];
    return [...simplify(pts.slice(0, idx + 1)).slice(0, -1), ...simplify(pts.slice(idx))];
  };
  const merged = [...simplify(chain(ai, bi)).slice(0, -1), ...simplify(chain(bi, ai)).slice(0, -1)];
  return merged;
}

export interface QuadDetection {
  /** Corners in the input ImageData's pixel coordinates. */
  quad: Quad;
  /** Same corners normalised to 0..1 (for overlay / warp). */
  normalized: Quad;
  /** Quad area as a fraction of the frame (0..1). */
  areaRatio: number;
  /** Fraction of pixels classed as strong edges. */
  edgeRatio: number;
}

/**
 * Detect the document quad in an ImageData: grayscale -> blur -> Sobel ->
 * Otsu threshold -> convex hull of strong edge points -> polygon
 * approximation down to 4 corners (extreme-corner fallback). Returns
 * null when no plausible page is found (too small / degenerate), so
 * callers fall back to the full frame instead of a bad crop.
 */
export function detectDocumentQuad(image: ImageData): QuadDetection | null {
  const { width: w, height: h, data } = image;
  if (w < 40 || h < 40) return null;
  const gray = boxBlur(toGrayscale(data, w, h), w, h);
  const mag = sobelMagnitude(gray, w, h);
  const threshold = Math.max(60, otsuThreshold(mag));
  const edgePoints: Point[] = [];
  let edgeCount = 0;
  const stride = Math.max(1, Math.floor(Math.max(w, h) / 480));
  for (let y = 2; y < h - 2; y += stride) {
    for (let x = 2; x < w - 2; x += stride) {
      if (mag[y * w + x] > threshold) { edgePoints.push({ x, y }); edgeCount++; }
    }
  }
  if (edgePoints.length < 40) return null;
  const hull = convexHull(edgePoints);
  if (hull.length < 4) return null;

  // Grow epsilon until the hull approximates to exactly 4 corners.
  const perimeter = hull.reduce((s, p, i) => s + dist(p, hull[(i + 1) % hull.length]), 0);
  let corners: Point[] | null = null;
  for (let f = 0.005; f <= 0.12; f *= 1.35) {
    const approx = approxPolygon(hull, perimeter * f);
    if (approx.length === 4) { corners = approx; break; }
    if (approx.length < 4) break;
  }
  if (!corners) {
    // Fallback: extreme corners of the hull (min/max of x+y and x-y).
    const q = orderQuad([
      hull.reduce((m, p) => (p.x + p.y < m.x + m.y ? p : m), hull[0]),
      hull.reduce((m, p) => (p.x + p.y > m.x + m.y ? p : m), hull[0]),
      hull.reduce((m, p) => (p.x - p.y > m.x - m.y ? p : m), hull[0]),
      hull.reduce((m, p) => (p.x - p.y < m.x - m.y ? p : m), hull[0]),
    ]);
    corners = quadPoints(q);
  }
  const quad = orderQuad(corners);
  const areaRatio = quadArea(quad) / (w * h);
  const sides = [dist(quad.tl, quad.tr), dist(quad.tr, quad.br), dist(quad.br, quad.bl), dist(quad.bl, quad.tl)];
  if (areaRatio < 0.12 || areaRatio > 0.995 || Math.min(...sides) < Math.min(w, h) * 0.15) return null;
  return {
    quad,
    normalized: scaleQuad(quad, 1 / w, 1 / h),
    areaRatio,
    edgeRatio: edgeCount / Math.ceil(w / stride) / Math.ceil(h / stride),
  };
}

/** Detect on a canvas, downscaled to <=480px long edge for speed. */
export function detectDocumentQuadInCanvas(canvas: HTMLCanvasElement): QuadDetection | null {
  const scale = Math.min(1, 480 / Math.max(canvas.width, canvas.height));
  const small = makeCanvas(canvas.width * scale, canvas.height * scale);
  const ctx = small.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(canvas, 0, 0, small.width, small.height);
  return detectDocumentQuad(ctx.getImageData(0, 0, small.width, small.height));
}

export async function detectDocumentQuadInDataUrl(dataUrl: string): Promise<QuadDetection | null> {
  return detectDocumentQuadInCanvas(await dataUrlToCanvas(dataUrl, 960));
}

/* ========================= Perspective warp ================================ */

/** Solve the 8x8 homography system (Gaussian elimination with pivoting). */
function solveHomography(src: Point[], dst: Point[]): number[] | null {
  const A: number[][] = [], b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i], { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const n = 8;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r;
    if (Math.abs(A[pivot][col]) < 1e-12) return null;
    [A[col], A[pivot]] = [A[pivot], A[col]];
    [b[col], b[pivot]] = [b[pivot], b[col]];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = A[r][col] / A[col][col];
      for (let c = col; c < n; c++) A[r][c] -= f * A[col][c];
      b[r] -= f * b[col];
    }
  }
  return b.map((v, i) => v / A[i][i]);
}

/**
 * Warp the quad region of `source` into a flat rectangle. `quad` is in
 * source pixel coordinates. Output size follows the quad's edge lengths,
 * capped at maxDim on the long edge. Inverse mapping + bilinear sample.
 */
export function warpPerspective(
  source: HTMLCanvasElement, quad: Quad, opts: { maxDim?: number } = {},
): HTMLCanvasElement {
  const outW0 = Math.max(dist(quad.tl, quad.tr), dist(quad.bl, quad.br));
  const outH0 = Math.max(dist(quad.tl, quad.bl), dist(quad.tr, quad.br));
  const scale = Math.min(1, (opts.maxDim ?? 2400) / Math.max(outW0, outH0));
  const outW = Math.max(2, Math.round(outW0 * scale));
  const outH = Math.max(2, Math.round(outH0 * scale));
  const out = makeCanvas(outW, outH);
  const dst: Point[] = [
    { x: 0, y: 0 }, { x: outW - 1, y: 0 }, { x: outW - 1, y: outH - 1 }, { x: 0, y: outH - 1 },
  ];
  // Map output -> source so every output pixel gets exactly one sample.
  const H = solveHomography(dst, quadPoints(quad));
  if (!H) { out.getContext('2d')!.drawImage(source, 0, 0, outW, outH); return out; }
  const sCtx = source.getContext('2d', { willReadFrequently: true })!;
  const src = sCtx.getImageData(0, 0, source.width, source.height);
  const oCtx = out.getContext('2d')!;
  const img = oCtx.createImageData(outW, outH);
  const sw = source.width, sh = source.height, sd = src.data, od = img.data;
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const den = H[6] * x + H[7] * y + 1;
      const sx = (H[0] * x + H[1] * y + H[2]) / den;
      const sy = (H[3] * x + H[4] * y + H[5]) / den;
      const oi = (y * outW + x) * 4;
      if (sx < 0 || sy < 0 || sx > sw - 1 || sy > sh - 1) {
        od[oi] = od[oi + 1] = od[oi + 2] = 255; od[oi + 3] = 255;
        continue;
      }
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      const x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1);
      const fx = sx - x0, fy = sy - y0;
      for (let ch = 0; ch < 3; ch++) {
        const top = sd[(y0 * sw + x0) * 4 + ch] * (1 - fx) + sd[(y0 * sw + x1) * 4 + ch] * fx;
        const bot = sd[(y1 * sw + x0) * 4 + ch] * (1 - fx) + sd[(y1 * sw + x1) * 4 + ch] * fx;
        od[oi + ch] = top * (1 - fy) + bot * fy;
      }
      od[oi + 3] = 255;
    }
  }
  oCtx.putImageData(img, 0, 0);
  return out;
}

/* ===================== 12x12 illumination normalizer ======================= */

/**
 * Divide out uneven lighting: split the page into a 12x12 grid, estimate
 * each cell's paper background (85th-percentile luminance, so text does
 * not drag it down), bilinearly interpolate that background field, then
 * scale every pixel by target/background. Shadows and vignette flatten
 * while ink stays dark. Operates in place on the ImageData.
 */
export function illuminationNormalize12x12(image: ImageData, target = 238): ImageData {
  const { width: w, height: h, data } = image;
  const GRID = 12;
  const cellW = w / GRID, cellH = h / GRID;
  const bg = new Float32Array(GRID * GRID);
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) {
      const hist = new Float64Array(256);
      let count = 0;
      const x0 = Math.floor(gx * cellW), x1 = Math.min(w, Math.ceil((gx + 1) * cellW));
      const y0 = Math.floor(gy * cellH), y1 = Math.min(h, Math.ceil((gy + 1) * cellH));
      const step = Math.max(1, Math.floor(Math.min(cellW, cellH) / 48));
      for (let y = y0; y < y1; y += step) {
        for (let x = x0; x < x1; x += step) {
          const i = (y * w + x) * 4;
          const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
          hist[lum]++; count++;
        }
      }
      let acc = 0, p85 = 255;
      for (let v = 0; v < 256; v++) {
        acc += hist[v];
        if (acc >= count * 0.85) { p85 = v; break; }
      }
      bg[gy * GRID + gx] = Math.max(40, p85);
    }
  }
  for (let y = 0; y < h; y++) {
    const fy = Math.min(GRID - 1.001, Math.max(0, (y + 0.5) / cellH - 0.5));
    const gy0 = Math.floor(fy), ty = fy - gy0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(GRID - 1.001, Math.max(0, (x + 0.5) / cellW - 0.5));
      const gx0 = Math.floor(fx), tx = fx - gx0;
      const top = bg[gy0 * GRID + gx0] * (1 - tx) + bg[gy0 * GRID + gx0 + 1] * tx;
      const bot = bg[(gy0 + 1) * GRID + gx0] * (1 - tx) + bg[(gy0 + 1) * GRID + gx0 + 1] * tx;
      const field = top * (1 - ty) + bot * ty;
      const gain = Math.min(2.2, target / field);
      const i = (y * w + x) * 4;
      data[i] = clamp255(data[i] * gain);
      data[i + 1] = clamp255(data[i + 1] * gain);
      data[i + 2] = clamp255(data[i + 2] * gain);
    }
  }
  return image;
}

/* ===================== Sharpness + filter pixel ops ======================== */

/** Unsharp-style convolution: kernel [0 -a 0; -a 1+4a -a; 0 -a 0]. */
export function sharpenImageData(image: ImageData, amount: number): ImageData {
  if (amount <= 0) return image;
  const { width: w, height: h, data } = image;
  const a = Math.min(1, amount) * 0.9;
  const src = new Uint8ClampedArray(data);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        data[i + ch] = clamp255(
          src[i + ch] * (1 + 4 * a)
          - a * (src[i - w * 4 + ch] + src[i + w * 4 + ch] + src[i - 4 + ch] + src[i + 4 + ch]),
        );
      }
    }
  }
  return image;
}

interface FilterRecipe {
  normalize: boolean;
  /** saturation multiplier 0..1.4 */ saturation: number;
  /** contrast multiplier around 128 */ contrast: number;
  /** additive brightness */ brightness: number;
  /** gamma <1 lightens mid-tones */ gamma: number;
  /** hard black/white threshold after normalize (0 = off) */ threshold: number;
  /** blend toward grayscale 0..1 (applied before saturation) */ grayMix: number;
}
const FILTER_RECIPES: Record<EditorFilterKind, FilterRecipe> = {
  ORIGINAL: { normalize: false, saturation: 1, contrast: 1, brightness: 0, gamma: 1, threshold: 0, grayMix: 0 },
  LIGHTEN: { normalize: false, saturation: 1, contrast: 1.02, brightness: 18, gamma: 0.82, threshold: 0, grayMix: 0 },
  ENHANCE: { normalize: false, saturation: 1.12, contrast: 1.2, brightness: 6, gamma: 0.95, threshold: 0, grayMix: 0 },
  MAGIC_PRO: { normalize: true, saturation: 1.3, contrast: 1.22, brightness: 4, gamma: 0.94, threshold: 0, grayMix: 0 },
  NO_SHADOW: { normalize: true, saturation: 0.55, contrast: 1.18, brightness: 2, gamma: 0.96, threshold: 0, grayMix: 0.35 },
  BW: { normalize: true, saturation: 0, contrast: 1.1, brightness: 0, gamma: 1, threshold: 175, grayMix: 1 },
  ECO: { normalize: true, saturation: 0.35, contrast: 1.15, brightness: 6, gamma: 0.95, threshold: 0, grayMix: 0.6 },
  GRAYSCALE: { normalize: false, saturation: 0, contrast: 1.05, brightness: 0, gamma: 1, threshold: 0, grayMix: 1 },
};

/**
 * Apply an editor filter + brightness/contrast/sharpness to a copy of
 * the canvas and return the new canvas. CONTRAST/SHARPEN (extra kinds
 * in models.ts beyond the blueprint 8) map to ENHANCE + extra
 * contrast/sharpness so old saved pages still render sensibly.
 */
export function applyScanAdjustments(source: HTMLCanvasElement, adj: PageAdjustments): HTMLCanvasElement {
  const out = makeCanvas(source.width, source.height);
  const ctx = out.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0);
  const kind: EditorFilterKind = isEditorFilter(adj.filter) ? adj.filter : 'ENHANCE';
  const recipe = FILTER_RECIPES[kind];
  const image = ctx.getImageData(0, 0, out.width, out.height);
  if (recipe.normalize) illuminationNormalize12x12(image);
  const { data } = image;
  const contrast = recipe.contrast * (1 + adj.contrast / 100)
    * (adj.filter === 'CONTRAST' ? 1.25 : 1);
  const brightness = recipe.brightness + adj.brightness * 1.2;
  const gammaLut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) gammaLut[v] = clamp255(255 * Math.pow(v / 255, recipe.gamma));
  for (let i = 0; i < data.length; i += 4) {
    let r = gammaLut[data[i]], g = gammaLut[data[i + 1]], b = gammaLut[data[i + 2]];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r += (lum - r) * recipe.grayMix;
    g += (lum - g) * recipe.grayMix;
    b += (lum - b) * recipe.grayMix;
    const lum2 = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lum2 + (r - lum2) * recipe.saturation;
    g = lum2 + (g - lum2) * recipe.saturation;
    b = lum2 + (b - lum2) * recipe.saturation;
    r = clamp255((r - 128) * contrast + 128 + brightness);
    g = clamp255((g - 128) * contrast + 128 + brightness);
    b = clamp255((b - 128) * contrast + 128 + brightness);
    if (recipe.threshold > 0) {
      const v = 0.299 * r + 0.587 * g + 0.114 * b > recipe.threshold ? 255 : 0;
      r = g = b = v;
    }
    data[i] = r; data[i + 1] = g; data[i + 2] = b;
  }
  const sharpness = adj.sharpness + (adj.filter === 'SHARPEN' ? 45 : 0);
  if (sharpness > 0) sharpenImageData(image, sharpness / 100);
  ctx.putImageData(image, 0, 0);
  return out;
}

/* ============================ Signature (Auto Sign) ======================== */

/** Render a typed name as a cursive signature image (transparent PNG). */
export function createSignatureDataUrl(name: string): string {
  const c = makeCanvas(640, 200);
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#1a2a6b';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let size = 84;
  ctx.font = `italic 600 ${size}px "Segoe Script", "Brush Script MT", cursive`;
  while (ctx.measureText(name).width > c.width - 40 && size > 24) {
    size -= 6;
    ctx.font = `italic 600 ${size}px "Segoe Script", "Brush Script MT", cursive`;
  }
  ctx.fillText(name, c.width / 2, c.height / 2);
  return c.toDataURL('image/png');
}

/** Stamp a signature (typed name or image) at the page's bottom-right. */
export async function drawSignatureOverlay(
  canvas: HTMLCanvasElement,
  sign: { name?: string; imageDataUrl?: string },
): Promise<HTMLCanvasElement> {
  const dataUrl = sign.imageDataUrl ?? (sign.name?.trim() ? createSignatureDataUrl(sign.name.trim()) : null);
  if (!dataUrl) return canvas;
  const img = await loadImage(dataUrl);
  const w = Math.min(canvas.width * 0.34, 520);
  const h = w * (img.naturalHeight / Math.max(1, img.naturalWidth));
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, canvas.width - w - canvas.width * 0.04, canvas.height - h - canvas.height * 0.03, w, h);
  return canvas;
}

/* ============================ OCR (existing service) ======================= */

export { isBrowserOcrSupported };
export type { OcrResult };

/**
 * Extract text from a scanned page via ocrAndStudy (browser
 * TextDetector). When unsupported this returns source 'unavailable'
 * with an honest reason — the UI shows that instead of fake text.
 */
export async function extractTextFromScan(dataUrl: string): Promise<OcrResult> {
  return recognizeTextFromImageDataUrl(dataUrl);
}

/* ============================== Save JPG =================================== */

export const sanitizeFileName = (name: string, fallback = 'SLATE_Scan'): string =>
  (name.trim().replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, '_') || fallback).slice(0, 80);

/**
 * Save a page as JPG. Android blueprint target is Pictures/SLATE; a web
 * page cannot write there directly, so this downloads
 * `SLATE_<name>_p<n>.jpg` for the user to keep in that folder.
 * Returns the file name used.
 */
export function saveCanvasAsJpg(canvas: HTMLCanvasElement, baseName: string, pageIndex?: number): string {
  const suffix = pageIndex != null ? `_p${pageIndex + 1}` : '';
  const fileName = `SLATE_${sanitizeFileName(baseName)}${suffix}.jpg`;
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, 'image/jpeg', 0.92);
  return fileName;
}

/* ========================= Full page processing ============================ */

export interface ProcessScanOptions extends PageAdjustments {
  /** Long-edge cap from the quality preset. */ maxDim: number;
  /** Symmetric crop inset, percent per side (manual Crop slider). */ cropInsetPct?: number;
  /** Normalised quad to perspective-warp; null/undefined = no warp. */ quad?: Quad | null;
  /** Detect + warp automatically when no quad is supplied. */ autoCrop?: boolean;
  /** Auto Sign stamp, applied last. */ signatureName?: string;
}

/**
 * One page end-to-end: load -> (warp | crop inset) -> filter/adjust ->
 * signature -> JPEG data URL. Used for both Save JPG and Create PDF so
 * what the editor shows is what gets saved.
 */
export async function processScanPageToCanvas(
  dataUrl: string, opts: ProcessScanOptions,
): Promise<HTMLCanvasElement> {
  const source = await dataUrlToCanvas(dataUrl);
  let page: HTMLCanvasElement;
  const quad = opts.quad ?? (opts.autoCrop ? detectDocumentQuadInCanvas(source)?.normalized ?? null : null);
  if (quad) {
    page = warpPerspective(source, scaleQuad(quad, source.width, source.height), { maxDim: opts.maxDim });
  } else {
    const inset = Math.min(0.3, Math.max(0, (opts.cropInsetPct ?? 0) / 100));
    const sx = source.width * inset, sy = source.height * inset;
    const sw = source.width - sx * 2, sh = source.height - sy * 2;
    const scale = Math.min(1, opts.maxDim / Math.max(sw, sh));
    page = makeCanvas(sw * scale, sh * scale);
    page.getContext('2d')!.drawImage(source, sx, sy, sw, sh, 0, 0, page.width, page.height);
  }
  page = applyScanAdjustments(page, opts);
  if (opts.signatureName?.trim()) await drawSignatureOverlay(page, { name: opts.signatureName });
  return page;
}

export async function processScanPage(dataUrl: string, opts: ProcessScanOptions): Promise<string> {
  const canvas = await processScanPageToCanvas(dataUrl, opts);
  return canvas.toDataURL('image/jpeg', 0.92);
}

/** Mean luminance 0..255 of a video frame (Flash AUTO decision). */
export function frameMeanLuminance(video: HTMLVideoElement): number {
  if (!video.videoWidth) return 255;
  const c = makeCanvas(64, 64);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(video, 0, 0, 64, 64);
  const { data } = ctx.getImageData(0, 0, 64, 64);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  return sum / (data.length / 4);
}

/** Centre-crop a captured frame canvas to a portrait ratio (w/h). */
export function cropCanvasToRatio(source: HTMLCanvasElement, ratio: number | null): HTMLCanvasElement {
  if (!ratio) return source;
  const current = source.width / source.height;
  if (Math.abs(current - ratio) < 0.01) return source;
  let w = source.width, h = source.height;
  if (current > ratio) w = Math.round(source.height * ratio);
  else h = Math.round(source.width / ratio);
  const out = makeCanvas(w, h);
  out.getContext('2d')!.drawImage(source, (source.width - w) / 2, (source.height - h) / 2, w, h, 0, 0, w, h);
  return out;
}
