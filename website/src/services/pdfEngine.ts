import { PDFDocument, PageSizes, StandardFonts, degrees, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import {
  CustomPageSizeSpec,
  DocumentEntity,
  NotebookCoverStyle,
  PageAnnotation,
  PageBackgroundKind,
  PageBackgroundSpec,
  PageLayoutConfig,
  PageOrientation,
  PageSizeOption,
  PageTemplate,
  PdfSearchHit,
  PdfTocEntry,
  SaveMode,
} from '../types/models';
import { argbToCss, hexToArgb, isLightArgb } from '../theme/themes';
import { drawPageBackgroundOnCanvas, drawSingleAnnotationOnCanvas } from './canvasDraw';
import { db, todayDateKey } from './db';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfInfoResult {
  pageCount: number;
  pageAspects: number[]; // width / height
  toc: PdfTocEntry[];
}

export function resolvePageSizePoints(
  size: PageSizeOption,
  orientation: PageOrientation,
  customSpec?: CustomPageSizeSpec | null,
): [number, number] {
  let w = 595.28;
  let h = 841.89;
  if (customSpec) {
    if (customSpec.unit === 'mm') {
      w = customSpec.width * 2.83464567;
      h = customSpec.height * 2.83464567;
    } else if (customSpec.unit === 'px') {
      w = customSpec.width * 0.75;
      h = customSpec.height * 0.75;
    } else {
      w = 960;
      h = (960 * customSpec.height) / Math.max(1, customSpec.width);
    }
  } else {
    switch (size) {
      case 'A2': [w, h] = PageSizes.A2; break;
      case 'A3': [w, h] = PageSizes.A3; break;
      case 'A4': [w, h] = PageSizes.A4; break;
      case 'A5': [w, h] = PageSizes.A5; break;
      case 'B5': [w, h] = PageSizes.B5; break;
      case 'LETTER': [w, h] = PageSizes.Letter; break;
      case 'LEGAL': [w, h] = PageSizes.Legal; break;
      case 'TABLOID': [w, h] = PageSizes.Tabloid; break;
      case 'EXECUTIVE': [w, h] = PageSizes.Executive; break;
      case 'WIDESCREEN_16_9':
        w = 540;
        h = 960;
        break;
      case 'STANDARD_4_3':
        w = 720;
        h = 960;
        break;
    }
  }
  return orientation === 'LANDSCAPE' ? [Math.max(w, h), Math.min(w, h)] : [Math.min(w, h), Math.max(w, h)];
}

function argbToRgbTuple(argb: number): [number, number, number] {
  const r = ((argb >> 16) & 0xff) / 255;
  const g = ((argb >> 8) & 0xff) / 255;
  const b = (argb & 0xff) / 255;
  return [r, g, b];
}

function templateToBackgroundKind(t: PageTemplate): PageBackgroundKind {
  switch (t) {
    case 'RULED': return 'LINED';
    case 'FOUR_LINE': return 'ENGLISH_FOUR_LINE';
    case 'GRID':
    case 'GRAPH_FINE': return 'GRID';
    case 'DOTTED': return 'DOTTED';
    case 'CORNELL': return 'CORNELL';
    case 'MUSIC_STAFF': return 'MUSIC_STAFF';
    case 'ISOMETRIC': return 'CHEM_HEX';
    case 'PLANNER_WEEKLY': return 'LINED';
    default: return 'SOLID_COLOR';
  }
}

export async function createBlankOrNotebookPdf(options: {
  title: string;
  pageCount: number;
  pageSize: PageSizeOption;
  orientation: PageOrientation;
  template: PageTemplate;
  coverStyle: NotebookCoverStyle;
  pageColorArgb: number;
  customSize?: CustomPageSizeSpec | null;
}): Promise<{ bytes: Uint8Array; defaultBackgrounds: Record<number, PageBackgroundSpec> }> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const [w, h] = resolvePageSizePoints(options.pageSize, options.orientation, options.customSize);
  const bgKind = templateToBackgroundKind(options.template);
  const defaultBackgrounds: Record<number, PageBackgroundSpec> = {};

  let pageIndexOffset = 0;
  if (options.coverStyle !== 'NONE') {
    const cover = doc.addPage([w, h]);
    const coverColors: Record<NotebookCoverStyle, [number, number, number]> = {
      NONE: [1, 1, 1],
      CLASSIC_BLUE: [0.11, 0.24, 0.56],
      EMERALD_GRID: [0.05, 0.35, 0.28],
      AMBER_KRAFT: [0.68, 0.44, 0.22],
      MIDNIGHT_GOLD: [0.08, 0.1, 0.18],
      MINIMAL_IVORY: [0.97, 0.95, 0.9],
    };
    const [r, g, b] = coverColors[options.coverStyle];
    cover.drawRectangle({ x: 0, y: 0, width: w, height: h, color: rgb(r, g, b) });
    const lightInk = options.coverStyle === 'MINIMAL_IVORY' ? rgb(0.1, 0.12, 0.16) : rgb(1, 1, 1);
    const safeTitle = options.title.replace(/[^\x20-\x7E]/g, '') || 'SLATE Notebook';
    cover.drawRectangle({
      x: 42,
      y: h * 0.46,
      width: w - 84,
      height: 110,
      borderColor: lightInk,
      borderWidth: 1.5,
      color: rgb(r, g, b),
    });
    cover.drawText(safeTitle.slice(0, 34), {
      x: 62,
      y: h * 0.46 + 62,
      size: 24,
      font,
      color: lightInk,
    });
    cover.drawText(`SLATE Studio • ${todayDateKey()}`, {
      x: 62,
      y: h * 0.46 + 26,
      size: 12,
      font: regular,
      color: lightInk,
    });
    pageIndexOffset = 1;
  }

  const [pr, pg, pb] = argbToRgbTuple(options.pageColorArgb || 0xffffffff);
  for (let i = 0; i < Math.max(1, options.pageCount); i++) {
    const page = doc.addPage([w, h]);
    page.drawRectangle({ x: 0, y: 0, width: w, height: h, color: rgb(pr, pg, pb) });
    if (options.template !== 'BLANK' || options.pageColorArgb !== (0xffffffff | 0)) {
      defaultBackgrounds[i + pageIndexOffset] = {
        kind: bgKind,
        colorArgb: options.pageColorArgb || (0xffffffff | 0),
      };
    }
  }

  const bytes = await doc.save();
  return { bytes: new Uint8Array(bytes), defaultBackgrounds };
}

export async function createPdfFromImages(
  files: Array<{ dataUrl: string; enhanceBw?: boolean; contrastBoost?: boolean }>,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (const item of files) {
    const pngDataUrl = await processImageForPdf(item.dataUrl, Boolean(item.enhanceBw), Boolean(item.contrastBoost));
    const pngBytes = dataUrlToUint8Array(pngDataUrl);
    const img = await doc.embedPng(pngBytes);
    const maxW = 842;
    const scale = Math.min(1.5, maxW / Math.max(1, img.width));
    const pw = img.width * scale;
    const ph = img.height * scale;
    const page = doc.addPage([pw, ph]);
    page.drawImage(img, { x: 0, y: 0, width: pw, height: ph });
  }
  return new Uint8Array(await doc.save());
}

async function processImageForPdf(dataUrl: string, bw: boolean, contrast: boolean): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext('2d');
      if (!ctx) return resolve(dataUrl);
      const filters: string[] = [];
      if (bw) filters.push('grayscale(100%) contrast(155%) brightness(108%)');
      else if (contrast) filters.push('contrast(125%) brightness(105%)');
      if (filters.length) ctx.filter = filters.join(' ');
      ctx.drawImage(img, 0, 0);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = dataUrl;
  });
}

export async function createPdfFromTextLines(title: string, lines: string[]): Promise<Uint8Array> {
  const c = document.createElement('canvas');
  c.width = 1240;
  c.height = 1754;
  const ctx = c.getContext('2d')!;
  const doc = await PDFDocument.create();

  const fontSize = 28;
  const lineH = 44;
  const marginX = 96;
  const maxW = c.width - marginX * 2;

  const wrapped: string[] = [];
  ctx.font = `700 36px 'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif`;
  wrapped.push(`__TITLE__${title}`);
  ctx.font = `400 ${fontSize}px 'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif`;
  for (const raw of lines) {
    if (!raw.trim()) {
      wrapped.push('');
      continue;
    }
    const words = raw.split(' ');
    let cur = '';
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(t).width > maxW && cur) {
        wrapped.push(cur);
        cur = w;
      } else cur = t;
    }
    if (cur) wrapped.push(cur);
  }

  const linesPerPage = 32;
  for (let start = 0; start < wrapped.length; start += linesPerPage) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, c.width, c.height);
    let y = 110;
    const chunk = wrapped.slice(start, start + linesPerPage);
    for (const ln of chunk) {
      if (ln.startsWith('__TITLE__')) {
        ctx.fillStyle = '#0f172a';
        ctx.font = `700 36px 'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif`;
        ctx.fillText(ln.replace('__TITLE__', ''), marginX, y);
        y += 62;
        ctx.font = `400 ${fontSize}px 'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif`;
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.fillText(ln, marginX, y);
        y += lineH;
      }
    }
    const pngBytes = dataUrlToUint8Array(c.toDataURL('image/png'));
    const img = await doc.embedPng(pngBytes);
    const page = doc.addPage(PageSizes.A4);
    page.drawImage(img, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
  }

  return new Uint8Array(await doc.save());
}

export async function importExternalFileToDocumentBytes(
  file: File,
): Promise<
  | { kind: 'SLATE'; slateBytes: Uint8Array }
  | { kind: 'PDF'; pdfBytes: Uint8Array; name: string }
> {
  const lower = file.name.toLowerCase();
  const buf = new Uint8Array(await file.arrayBuffer());

  if (lower.endsWith('.slate') || lower.endsWith('.slate.zip')) {
    return { kind: 'SLATE', slateBytes: buf };
  }
  if (lower.endsWith('.pdf')) {
    return { kind: 'PDF', pdfBytes: buf, name: file.name.replace(/\.pdf$/i, '') };
  }
  if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(lower)) {
    const dataUrl = await blobToDataUrl(file);
    const pdfBytes = await createPdfFromImages([{ dataUrl }]);
    return { kind: 'PDF', pdfBytes, name: file.name.replace(/\.[^.]+$/, '') };
  }
  if (lower.endsWith('.docx') || lower.endsWith('.pptx')) {
    const zip = await JSZip.loadAsync(buf);
    const texts: string[] = [];
    const targetFiles = Object.keys(zip.files)
      .filter((k) =>
        lower.endsWith('.docx')
          ? k === 'word/document.xml'
          : /^ppt\/slides\/slide\d+\.xml$/.test(k),
      )
      .sort();
    for (const k of targetFiles) {
      const xml = await zip.files[k].async('string');
      const stripped = xml
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (stripped) texts.push(stripped);
    }
    const pdfBytes = await createPdfFromTextLines(
      file.name,
      texts.length ? texts : ['Empty Office document'],
    );
    return { kind: 'PDF', pdfBytes, name: file.name.replace(/\.[^.]+$/, '') };
  }
  // Plain text / md / html / csv fallback
  const text = new TextDecoder().decode(buf).replace(/<[^>]+>/g, ' ');
  const pdfBytes = await createPdfFromTextLines(file.name, text.split(/\r?\n/));
  return { kind: 'PDF', pdfBytes, name: file.name.replace(/\.[^.]+$/, '') };
}

export async function getPdfInfo(bytes: Uint8Array): Promise<PdfInfoResult> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const pageAspects: number[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    pageAspects.push(vp.width / Math.max(1, vp.height));
  }
  const toc: PdfTocEntry[] = [];
  try {
    const outline = await pdf.getOutline();
    if (outline && outline.length) {
      const walk = async (items: typeof outline, level: number) => {
        for (const item of items) {
          let pageIdx = 0;
          if (typeof item.dest === 'string') {
            const resolved = await pdf.getDestination(item.dest);
            if (resolved && resolved[0]) {
              pageIdx = await pdf.getPageIndex(resolved[0]);
            }
          } else if (Array.isArray(item.dest) && item.dest[0]) {
            pageIdx = await pdf.getPageIndex(item.dest[0]);
          }
          toc.push({ title: item.title || 'Section', pageIndex: pageIdx, level });
          if (item.items && item.items.length) {
            await walk(item.items, level + 1);
          }
        }
      };
      await walk(outline, 0);
    }
  } catch {
    // ignore outline parsing errors
  }
  const pageCount = pdf.numPages;
  await pdf.destroy();
  return { pageCount, pageAspects, toc };
}

export async function renderPdfPageToCanvas(
  bytes: Uint8Array,
  pageIndex: number,
  canvas: HTMLCanvasElement,
  targetWidthPx: number,
  nightInvert = false,
): Promise<{ width: number; height: number }> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(Math.min(pdf.numPages, Math.max(1, pageIndex + 1)));
  const vp1 = page.getViewport({ scale: 1 });
  const scale = Math.max(0.25, targetWidthPx / Math.max(1, vp1.width));
  const vp = page.getViewport({ scale });
  canvas.width = Math.round(vp.width);
  canvas.height = Math.round(vp.height);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
  if (nightInvert) {
    ctx.save();
    ctx.globalCompositeOperation = 'difference';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
  await pdf.destroy();
  return { width: canvas.width, height: canvas.height };
}

export async function generateThumbnailDataUrl(bytes: Uint8Array, pageIndex = 0): Promise<string> {
  const canvas = document.createElement('canvas');
  await renderPdfPageToCanvas(bytes, pageIndex, canvas, 260, false);
  return canvas.toDataURL('image/jpeg', 0.78);
}

export async function extractTextFromPdfPage(bytes: Uint8Array, pageIndex: number): Promise<string> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(Math.min(pdf.numPages, Math.max(1, pageIndex + 1)));
  const content = await page.getTextContent();
  const str = content.items
    .map((it) => ('str' in it ? it.str : ''))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  await pdf.destroy();
  return str;
}

export async function extractAllPagesText(bytes: Uint8Array): Promise<Record<number, string>> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const out: Record<number, string> = {};
  for (let i = 0; i < pdf.numPages; i++) {
    const p = await pdf.getPage(i + 1);
    const content = await p.getTextContent();
    out[i] = content.items
      .map((it) => ('str' in it ? it.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  await pdf.destroy();
  return out;
}

export async function searchInPdf(bytes: Uint8Array, query: string): Promise<PdfSearchHit[]> {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const hits: PdfSearchHit[] = [];
  let occ = 0;
  for (let i = 0; i < pdf.numPages; i++) {
    const page = await pdf.getPage(i + 1);
    const vp = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    for (const item of content.items) {
      if (!('str' in item) || !item.str) continue;
      if (item.str.toLowerCase().includes(q)) {
        const tx = item.transform;
        const x = tx[4] / vp.width;
        const yBottom = 1 - tx[5] / vp.height;
        const w = (item.width || 40) / vp.width;
        const h = Math.max(12, Math.abs(tx[3] || 14)) / vp.height;
        hits.push({
          pageIndex: i,
          occurrenceInDoc: occ++,
          snippet: item.str,
          rects: [
            {
              left: Math.max(0, x),
              top: Math.max(0, yBottom - h),
              right: Math.min(1, x + w),
              bottom: Math.min(1, yBottom),
            },
          ],
        });
      }
    }
  }
  await pdf.destroy();
  return hits;
}

export async function addBlankPageAt(
  bytes: Uint8Array,
  insertAtIndex: number,
  layout?: PageLayoutConfig | null,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const existing = doc.getPages();
  const ref = existing[Math.min(existing.length - 1, Math.max(0, insertAtIndex - 1))];
  const [w, h] = layout
    ? resolvePageSizePoints(layout.pageSize, layout.orientation)
    : ref
    ? [ref.getWidth(), ref.getHeight()]
    : [PageSizes.A4[0], PageSizes.A4[1]];
  const page = doc.insertPage(Math.max(0, Math.min(existing.length, insertAtIndex)), [w, h]);
  const [r, g, b] = argbToRgbTuple(layout?.pageColorArgb || (0xffffffff | 0));
  page.drawRectangle({ x: 0, y: 0, width: w, height: h, color: rgb(r, g, b) });
  return new Uint8Array(await doc.save());
}

export async function deletePdfPages(bytes: Uint8Array, indices: number[]): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const total = doc.getPageCount();
  const sortedDesc = [...new Set(indices)].filter((i) => i >= 0 && i < total).sort((a, b) => b - a);
  if (sortedDesc.length >= total) {
    throw new Error('Cannot delete the last page');
  }
  for (const idx of sortedDesc) {
    doc.removePage(idx);
  }
  return new Uint8Array(await doc.save());
}

export async function duplicatePdfPages(bytes: Uint8Array, indices: number[]): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const sortedAsc = [...new Set(indices)].sort((a, b) => a - b);
  let shift = 0;
  for (const idx of sortedAsc) {
    const [copied] = await doc.copyPages(doc, [idx + shift]);
    doc.insertPage(idx + shift + 1, copied);
    shift++;
  }
  return new Uint8Array(await doc.save());
}

export async function rotatePdfPages(
  bytes: Uint8Array,
  indices: number[],
  deltaDeg: 90 | 180 | 270,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const pages = doc.getPages();
  for (const idx of indices) {
    const p = pages[idx];
    if (!p) continue;
    const cur = p.getRotation().angle;
    p.setRotation(degrees((cur + deltaDeg) % 360));
  }
  return new Uint8Array(await doc.save());
}

export async function reorderPdfPages(bytes: Uint8Array, newOrder: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes);
  const dest = await PDFDocument.create();
  const copied = await dest.copyPages(src, newOrder);
  copied.forEach((p) => dest.addPage(p));
  return new Uint8Array(await dest.save());
}

export async function mergePdfBytesList(
  list: Uint8Array[],
  fitSameSize = false,
): Promise<Uint8Array> {
  const dest = await PDFDocument.create();
  let targetSize: [number, number] | null = null;
  for (const bytes of list) {
    const src = await PDFDocument.load(bytes);
    const copied = await dest.copyPages(src, src.getPageIndices());
    for (const p of copied) {
      if (fitSameSize) {
        if (!targetSize) targetSize = [p.getWidth(), p.getHeight()];
        else p.setSize(targetSize[0], targetSize[1]);
      }
      dest.addPage(p);
    }
  }
  return new Uint8Array(await dest.save());
}

export async function insertPdfBytesAt(
  baseBytes: Uint8Array,
  insertBytes: Uint8Array,
  insertAtIndex: number,
): Promise<Uint8Array> {
  const base = await PDFDocument.load(baseBytes);
  const src = await PDFDocument.load(insertBytes);
  const copied = await base.copyPages(src, src.getPageIndices());
  let idx = Math.max(0, Math.min(base.getPageCount(), insertAtIndex));
  for (const p of copied) {
    base.insertPage(idx++, p);
  }
  return new Uint8Array(await base.save());
}

export async function extractPdfPages(bytes: Uint8Array, indices: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes);
  const dest = await PDFDocument.create();
  const valid = indices.filter((i) => i >= 0 && i < src.getPageCount());
  const copied = await dest.copyPages(src, valid);
  copied.forEach((p) => dest.addPage(p));
  return new Uint8Array(await dest.save());
}

export async function splitPdfByRanges(
  bytes: Uint8Array,
  ranges: Array<[number, number]>, // 0-based inclusive
): Promise<Uint8Array[]> {
  const out: Uint8Array[] = [];
  for (const [start, end] of ranges) {
    const indices: number[] = [];
    for (let i = start; i <= end; i++) indices.push(i);
    out.push(await extractPdfPages(bytes, indices));
  }
  return out;
}

export async function applyPageDecorations(
  bytes: Uint8Array,
  opts: {
    pageNumbers?: boolean;
    headerText?: string;
    footerText?: string;
    watermarkText?: string;
    tintArgb?: number | null;
  },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  pages.forEach((page, i) => {
    const { width, height } = page.getSize();
    if (opts.tintArgb != null) {
      const [r, g, b] = argbToRgbTuple(opts.tintArgb);
      page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(r, g, b), opacity: 0.14 });
    }
    if (opts.headerText) {
      page.drawText(opts.headerText.replace(/[^\x20-\x7E]/g, ''), {
        x: 36,
        y: height - 24,
        size: 10,
        font,
        color: rgb(0.35, 0.4, 0.48),
      });
    }
    if (opts.footerText) {
      page.drawText(opts.footerText.replace(/[^\x20-\x7E]/g, ''), {
        x: 36,
        y: 16,
        size: 10,
        font,
        color: rgb(0.35, 0.4, 0.48),
      });
    }
    if (opts.pageNumbers) {
      const label = `${i + 1} / ${pages.length}`;
      page.drawText(label, {
        x: width - 64,
        y: 16,
        size: 10,
        font,
        color: rgb(0.35, 0.4, 0.48),
      });
    }
    if (opts.watermarkText) {
      page.drawText(opts.watermarkText.replace(/[^\x20-\x7E]/g, ''), {
        x: width * 0.22,
        y: height * 0.45,
        size: 42,
        font,
        color: rgb(0.5, 0.55, 0.65),
        opacity: 0.18,
        rotate: degrees(32),
      });
    }
  });
  return new Uint8Array(await doc.save());
}

async function preloadImagesForAnnotations(annotations: PageAnnotation[]): Promise<Map<string, HTMLImageElement>> {
  const map = new Map<string, HTMLImageElement>();
  const urls = [...new Set(annotations.map((a) => a.mediaDataUrl).filter((u): u is string => Boolean(u)))];
  await Promise.all(
    urls.map(
      (url) =>
        new Promise<void>((resolve) => {
          const img = new Image();
          img.onload = () => {
            map.set(url, img);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = url;
        }),
    ),
  );
  return map;
}

export async function exportPdfWithAnnotations(
  baseBytes: Uint8Array,
  annotations: PageAnnotation[],
  backgrounds: Record<number, PageBackgroundSpec>,
  saveMode: SaveMode,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(baseBytes);
  doc.setProducer('SLATE Studio');

  if (saveMode === 'EDITABLE') {
    // Store SLATE annotation state cleanly in metadata Subject as JSON payload
    doc.setSubject(
      JSON.stringify({
        slateVersion: 1,
        annotationsCount: annotations.length,
        exportedAt: Date.now(),
      }),
    );
    return new Uint8Array(await doc.save());
  }

  // FLATTEN: render backgrounds & annotations per modified page at high DPI and overlay PNG
  const pages = doc.getPages();
  const imgCache = await preloadImagesForAnnotations(annotations);

  for (let pIdx = 0; pIdx < pages.length; pIdx++) {
    const pageAnns = annotations
      .filter((a) => a.pageIndex === pIdx)
      .sort((a, b) => a.layerOrder - b.layerOrder);
    const bg = backgrounds[pIdx];
    const hasBg = bg && bg.kind !== 'NONE' && (bg.kind !== 'SOLID_COLOR' || (bg.colorArgb & 0xffffff) !== 0xffffff);
    if (pageAnns.length === 0 && !hasBg) continue;

    const page = pages[pIdx];
    const { width, height } = page.getSize();
    const scale = 2;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d')!;

    if (hasBg) {
      drawPageBackgroundOnCanvas(ctx, bg, canvas.width, canvas.height);
    }
    for (const ann of pageAnns) {
      drawSingleAnnotationOnCanvas(ctx, ann, canvas.width, canvas.height, imgCache);
    }

    const overlayBytes = dataUrlToUint8Array(canvas.toDataURL('image/png'));
    const embedded = await doc.embedPng(overlayBytes);
    page.drawImage(embedded, { x: 0, y: 0, width, height });
  }

  return new Uint8Array(await doc.save());
}

export async function exportAnnotatedPageAsPngDataUrl(
  pdfBytes: Uint8Array,
  pageIndex: number,
  annotations: PageAnnotation[],
  bg?: PageBackgroundSpec,
  widthPx = 1400,
): Promise<string> {
  const canvas = document.createElement('canvas');
  await renderPdfPageToCanvas(pdfBytes, pageIndex, canvas, widthPx, false);
  const ctx = canvas.getContext('2d')!;
  if (bg && bg.kind !== 'NONE') {
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = canvas.width;
    bgCanvas.height = canvas.height;
    const bgCtx = bgCanvas.getContext('2d')!;
    drawPageBackgroundOnCanvas(bgCtx, bg, bgCanvas.width, bgCanvas.height);
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.drawImage(bgCanvas, 0, 0);
    ctx.restore();
  }
  const pageAnns = annotations
    .filter((a) => a.pageIndex === pageIndex)
    .sort((a, b) => a.layerOrder - b.layerOrder);
  const cache = await preloadImagesForAnnotations(pageAnns);
  for (const ann of pageAnns) {
    drawSingleAnnotationOnCanvas(ctx, ann, canvas.width, canvas.height, cache);
  }
  return canvas.toDataURL('image/png');
}

export async function exportSlatePackageBlob(docEntity: DocumentEntity): Promise<Blob> {
  const zip = new JSZip();
  const pdfBytes = await db.getPdfBytes(docEntity.id);
  const annotations = await db.getAnnotations(docEntity.id);
  const backgrounds = await db.getPageBackgrounds(docEntity.id);
  const layout = await db.getPageLayout(docEntity.id);

  if (pdfBytes) {
    zip.file('document.pdf', pdfBytes);
  }
  zip.file(
    'manifest.json',
    JSON.stringify(
      {
        format: 'slate-package-v1',
        document: docEntity,
        annotations,
        backgrounds,
        layout,
      },
      null,
      2,
    ),
  );
  return zip.generateAsync({ type: 'blob' });
}

export async function parseSlatePackageBytes(bytes: Uint8Array): Promise<{
  documentMeta: Partial<DocumentEntity>;
  pdfBytes: Uint8Array;
  annotations: PageAnnotation[];
  backgrounds: Record<number, PageBackgroundSpec>;
  layout: PageLayoutConfig | null;
}> {
  const zip = await JSZip.loadAsync(bytes);
  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) throw new Error('Invalid .slate package (manifest.json missing)');
  const manifest = JSON.parse(await manifestFile.async('string'));
  const pdfFile = zip.file('document.pdf');
  const pdfBytes = pdfFile
    ? new Uint8Array(await pdfFile.async('uint8array'))
    : (await createBlankOrNotebookPdf({
        title: manifest.document?.name || 'Imported Note',
        pageCount: 1,
        pageSize: 'A4',
        orientation: 'PORTRAIT',
        template: 'BLANK',
        coverStyle: 'NONE',
        pageColorArgb: 0xffffffff | 0,
      })).bytes;
  return {
    documentMeta: manifest.document || {},
    pdfBytes,
    annotations: manifest.annotations || [],
    backgrounds: manifest.backgrounds || {},
    layout: manifest.layout || null,
  };
}

export async function exportFullWorkspaceBackupZip(): Promise<Blob> {
  const zip = new JSZip();
  const folders = await db.getFolders();
  const documents = await db.getDocuments();
  const tags = await db.getTags();
  const docTagRefs = await db.getDocumentTagRefs();
  const bookmarks = await db.getBookmarks();
  const flashcards = await db.getFlashcards();
  const signatures = await db.getSignatures();
  const studySessions = await db.getStudySessions();

  const annotationsByDoc: Record<string, PageAnnotation[]> = {};
  const backgroundsByDoc: Record<string, Record<number, PageBackgroundSpec>> = {};
  const layoutsByDoc: Record<string, PageLayoutConfig | null> = {};

  for (const d of documents) {
    const bytes = await db.getPdfBytes(d.id);
    if (bytes) zip.file(`pdfs/${d.id}.pdf`, bytes);
    annotationsByDoc[d.id] = await db.getAnnotations(d.id);
    backgroundsByDoc[d.id] = await db.getPageBackgrounds(d.id);
    layoutsByDoc[d.id] = await db.getPageLayout(d.id);
  }

  zip.file(
    'workspace.json',
    JSON.stringify(
      {
        version: 1,
        exportedAt: Date.now(),
        folders,
        documents,
        tags,
        docTagRefs,
        bookmarks,
        flashcards,
        signatures,
        studySessions,
        annotationsByDoc,
        backgroundsByDoc,
        layoutsByDoc,
      },
      null,
      2,
    ),
  );
  return zip.generateAsync({ type: 'blob' });
}

export async function restoreWorkspaceFromBackupZip(file: File): Promise<number> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const wsFile = zip.file('workspace.json');
  if (!wsFile) throw new Error('Invalid SLATE backup ZIP');
  const ws = JSON.parse(await wsFile.async('string'));

  for (const f of ws.folders || []) await db.putFolder(f);
  for (const t of ws.tags || []) await db.putTag(t);
  for (const r of ws.docTagRefs || []) await db.putDocumentTagRef(r);
  for (const b of ws.bookmarks || []) await db.putBookmark(b);
  for (const fc of ws.flashcards || []) await db.putFlashcard(fc);
  for (const sig of ws.signatures || []) await db.putSignature(sig);
  for (const ss of ws.studySessions || []) await db.putStudySession(ss);

  let count = 0;
  for (const d of ws.documents || []) {
    await db.putDocument(d);
    const pdfFile = zip.file(`pdfs/${d.id}.pdf`);
    if (pdfFile) {
      await db.putPdfBytes(d.id, new Uint8Array(await pdfFile.async('uint8array')));
    }
    if (ws.annotationsByDoc?.[d.id]) {
      await db.putAnnotations(d.id, ws.annotationsByDoc[d.id]);
    }
    if (ws.backgroundsByDoc?.[d.id]) {
      await db.putPageBackgrounds(d.id, ws.backgroundsByDoc[d.id]);
    }
    if (ws.layoutsByDoc?.[d.id]) {
      await db.putPageLayout(d.id, ws.layoutsByDoc[d.id]);
    }
    count++;
  }
  return count;
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export { argbToCss, hexToArgb, isLightArgb };
