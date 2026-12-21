import {
  PDFArray,
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFDropdown,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFObject,
  PDFOptionList,
  PDFRadioGroup,
  PDFRawStream,
  PDFRef,
  PDFStream,
  PDFString,
  PDFTextField,
  PageSizes,
  StandardFonts,
  degrees,
  rgb,
} from 'pdf-lib';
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
  /** True when the file carries a Standard security handler (password). */
  isEncrypted?: boolean;
  title?: string;
  author?: string;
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
  if (lower.endsWith('.epub') || file.type === 'application/epub+zip') {
    const book = await extractEpubChapters(buf);
    const lines: string[] = [];
    for (const ch of book.chapters) {
      lines.push(ch.title, '', ...ch.text.split(/\r?\n/), '');
    }
    const pdfBytes = await createPdfFromTextLines(
      book.title || file.name,
      lines.length ? lines : ['Empty EPUB'],
    );
    return { kind: 'PDF', pdfBytes, name: (book.title || file.name).replace(/\.[^.]+$/, '') };
  }
  if (lower.endsWith('.doc') || lower.endsWith('.ppt')) {
    // Legacy OLE2 Office (LegacyOfficeParser port below).
    const lines = lower.endsWith('.doc')
      ? extractLegacyDocText(buf).split(/\r?\n/)
      : extractLegacyPptSlidesText(buf).flatMap((slide, i) => [`Slide ${i + 1}`, ...slide, '']);
    const pdfBytes = await createPdfFromTextLines(
      file.name,
      lines.some((l) => l.trim()) ? lines : ['No readable text found in legacy Office file'],
    );
    return { kind: 'PDF', pdfBytes, name: file.name.replace(/\.[^.]+$/, '') };
  }
  if (lower.endsWith('.xlsx')) {
    const zip = await JSZip.loadAsync(buf);
    const shared: string[] = [];
    const sharedFile = zip.file('xl/sharedStrings.xml');
    if (sharedFile) {
      const xml = await sharedFile.async('string');
      for (const m of xml.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
        shared.push(decodeXmlEntities(m[1].replace(/<[^>]+>/g, '')));
      }
    }
    const lines: string[] = [];
    const sheetKeys = Object.keys(zip.files)
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/.test(k))
      .sort();
    for (const k of sheetKeys) {
      const xml = await zip.files[k].async('string');
      for (const row of xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)) {
        const cells: string[] = [];
        for (const cell of row[1].matchAll(/<c[^>]*(?:\st="(\w+)")?[^>]*>([\s\S]*?)<\/c>/g)) {
          const v = /<v>([\s\S]*?)<\/v>/.exec(cell[2])?.[1] ?? /<t[^>]*>([\s\S]*?)<\/t>/.exec(cell[2])?.[1] ?? '';
          cells.push(cell[1] === 's' ? (shared[Number(v)] ?? '') : decodeXmlEntities(v));
        }
        if (cells.some((c) => c.trim())) lines.push(cells.join('   '));
      }
      lines.push('');
    }
    const pdfBytes = await createPdfFromTextLines(
      file.name,
      lines.length ? lines : ['Empty spreadsheet'],
    );
    return { kind: 'PDF', pdfBytes, name: file.name.replace(/\.[^.]+$/, '') };
  }
  // Plain text / md / html / csv fallback
  const text = new TextDecoder().decode(buf).replace(/<[^>]+>/g, ' ');
  const pdfBytes = await createPdfFromTextLines(file.name, text.split(/\r?\n/));
  return { kind: 'PDF', pdfBytes, name: file.name.replace(/\.[^.]+$/, '') };
}

export async function getPdfInfo(bytes: Uint8Array, password?: string): Promise<PdfInfoResult> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice(), password });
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
  let title: string | undefined;
  let author: string | undefined;
  try {
    const meta = await pdf.getMetadata();
    const info = meta?.info as { Title?: string; Author?: string } | undefined;
    title = info?.Title || undefined;
    author = info?.Author || undefined;
  } catch {
    // metadata is best-effort
  }
  await pdf.destroy();
  return { pageCount, pageAspects, toc, isEncrypted: isPdfEncrypted(bytes), title, author };
}

export async function renderPdfPageToCanvas(
  bytes: Uint8Array,
  pageIndex: number,
  canvas: HTMLCanvasElement,
  targetWidthPx: number,
  nightInvert = false,
  opts?: { password?: string; includeAnnotations?: boolean },
): Promise<{ width: number; height: number }> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice(), password: opts?.password });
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
  await page.render({
    canvasContext: ctx,
    viewport: vp,
    canvas,
    // pdfjs AnnotationMode: 0=DISABLE, 1=ENABLE, 2=ENABLE_FORMS, 3=ENABLE_STORAGE
    annotationMode: opts?.includeAnnotations ? 1 : 2,
  } as Parameters<typeof page.render>[0]).promise;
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

export async function searchInPdf(
  bytes: Uint8Array,
  query: string,
  opts?: { caseSensitive?: boolean; wholeWord?: boolean; password?: string; maxHits?: number },
): Promise<PdfSearchHit[]> {
  const q = query.trim();
  if (!q) return [];
  const needle = opts?.caseSensitive ? q : q.toLowerCase();
  const maxHits = opts?.maxHits ?? 2000;
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice(), password: opts?.password });
  const pdf = await loadingTask.promise;
  const hits: PdfSearchHit[] = [];
  let occ = 0;
  for (let i = 0; i < pdf.numPages && hits.length < maxHits; i++) {
    const page = await pdf.getPage(i + 1);
    const vp = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    for (const item of content.items) {
      if (!('str' in item) || !item.str) continue;
      const hay = opts?.caseSensitive ? item.str : item.str.toLowerCase();
      let from = 0;
      for (;;) {
        const at = hay.indexOf(needle, from);
        if (at < 0) break;
        from = at + Math.max(1, needle.length);
        if (opts?.wholeWord) {
          const before = at > 0 ? hay[at - 1] : ' ';
          const after = at + needle.length < hay.length ? hay[at + needle.length] : ' ';
          if (/[\p{L}\p{N}_]/u.test(before) || /[\p{L}\p{N}_]/u.test(after)) continue;
        }
        const tx = item.transform;
        const itemW = item.width || 40;
        // Approximate the matched substring's box inside the text run.
        const fracStart = item.str.length ? at / item.str.length : 0;
        const fracW = item.str.length ? needle.length / item.str.length : 1;
        const x = (tx[4] + itemW * fracStart) / vp.width;
        const yBottom = 1 - tx[5] / vp.height;
        const w = (itemW * fracW) / vp.width;
        const h = Math.max(12, Math.abs(tx[3] || 14)) / vp.height;
        hits.push({
          pageIndex: i,
          occurrenceInDoc: occ++,
          snippet: item.str,
          rects: [
            {
              left: Math.max(0, x),
              top: Math.max(0, yBottom - h),
              right: Math.min(1, x + Math.max(w, 0.01)),
              bottom: Math.min(1, yBottom),
            },
          ],
        });
        if (hits.length >= maxHits) break;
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

export interface PageDecorationOptions {
  pageNumbers?: boolean;
  headerText?: string;
  footerText?: string;
  watermarkText?: string;
  tintArgb?: number | null;
  /** 1-based number printed on the first decorated page (default 1). */
  pageNumberStartAt?: number;
  /** Skip decoration on the first page (cover). */
  skipFirstPage?: boolean;
  /** Format with {n} and {total} placeholders. Default "{n} / {total}". */
  pageNumberFormat?: string;
  pageNumberPosition?: 'bottom-right' | 'bottom-center' | 'bottom-left' | 'top-right' | 'top-center';
  /** Only decorate these 0-based pages; default all. */
  pageIndices?: number[];
}

/**
 * Header / footer / page numbers / watermark / tint, ported from
 * PdfDocumentEngine.applyPageDecoration. The Kotlin version embeds a Bengali
 * font; pdf-lib standard fonts are Latin-only, so any non-Latin text is
 * rendered through a canvas (browser Bengali fonts) and stamped as an image,
 * keeping Bangla headers intact instead of stripping them.
 */
export async function applyPageDecorations(
  bytes: Uint8Array,
  opts: PageDecorationOptions,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  const only = opts.pageIndices ? new Set(opts.pageIndices) : null;
  const startAt = opts.pageNumberStartAt ?? 1;
  const fmt = opts.pageNumberFormat ?? '{n} / {total}';
  const pos = opts.pageNumberPosition ?? 'bottom-right';

  const stampText = async (
    page: (typeof pages)[number],
    text: string,
    x: number,
    y: number,
    size: number,
    opacity = 1,
    rotateDeg = 0,
    align: 'left' | 'center' | 'right' = 'left',
  ) => {
    if (!text) return;
    if (/^[\x20-\x7E]*$/.test(text)) {
      const wText = font.widthOfTextAtSize(text, size);
      const dx = align === 'center' ? -wText / 2 : align === 'right' ? -wText : 0;
      page.drawText(text, {
        x: x + dx,
        y,
        size,
        font,
        color: rgb(0.35, 0.4, 0.48),
        opacity,
        rotate: degrees(rotateDeg),
      });
      return;
    }
    // Non-Latin (e.g. Bangla): rasterise with the browser's Bengali font.
    const scale = 3;
    const canvas = document.createElement('canvas');
    const measure = canvas.getContext('2d')!;
    measure.font = `${size * scale}px 'Noto Sans Bengali', 'Hind Siliguri', sans-serif`;
    const wPx = Math.ceil(measure.measureText(text).width) + 8;
    canvas.width = wPx;
    canvas.height = Math.ceil(size * scale * 1.6);
    const ctx = canvas.getContext('2d')!;
    ctx.font = `${size * scale}px 'Noto Sans Bengali', 'Hind Siliguri', sans-serif`;
    ctx.fillStyle = 'rgb(89,102,122)';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 4, canvas.height / 2);
    const img = await doc.embedPng(dataUrlToUint8Array(canvas.toDataURL('image/png')));
    const wPt = canvas.width / scale;
    const hPt = canvas.height / scale;
    const dx = align === 'center' ? -wPt / 2 : align === 'right' ? -wPt : 0;
    page.drawImage(img, { x: x + dx, y: y - hPt / 3, width: wPt, height: hPt, opacity, rotate: degrees(rotateDeg) });
  };

  for (let i = 0; i < pages.length; i++) {
    if (only && !only.has(i)) continue;
    if (opts.skipFirstPage && i === 0) continue;
    const page = pages[i];
    const { width, height } = page.getSize();
    if (opts.tintArgb != null) {
      const [r, g, b] = argbToRgbTuple(opts.tintArgb);
      page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(r, g, b), opacity: 0.14 });
    }
    if (opts.headerText) await stampText(page, opts.headerText, 36, height - 24, 10);
    if (opts.footerText) await stampText(page, opts.footerText, 36, 16, 10);
    if (opts.pageNumbers) {
      const label = fmt
        .replace('{n}', String(startAt + i - (opts.skipFirstPage ? 1 : 0)))
        .replace('{total}', String(pages.length));
      const top = pos.startsWith('top');
      const y = top ? height - 24 : 16;
      if (pos.endsWith('center')) await stampText(page, label, width / 2, y, 10, 1, 0, 'center');
      else if (pos.endsWith('left')) await stampText(page, label, 36, y, 10);
      else await stampText(page, label, width - 36, y, 10, 1, 0, 'right');
    }
    if (opts.watermarkText) {
      await stampText(page, opts.watermarkText, width * 0.22, height * 0.45, 42, 0.18, 32);
    }
  }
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

/* ================================================================== */
/* Ported from PdfDocumentEngine.kt / PdfEditorViewModel.kt            */
/* (additive API — existing exports above are unchanged in signature)  */
/* ================================================================== */

/** Port of PdfDocumentEngine.parsePageRanges: "1, 3-5, 8" -> 0-based indices. */
export function parsePageRanges(rangeText: string, totalPages: number): number[] {
  const result: number[] = [];
  const seen = new Set<number>();
  const push = (idx: number) => {
    if (idx >= 0 && idx < totalPages && !seen.has(idx)) {
      seen.add(idx);
      result.push(idx);
    }
  };
  for (const partRaw of rangeText.split(',')) {
    const part = partRaw.trim();
    if (!part) continue;
    if (part.includes('-')) {
      const bounds = part.split('-').map((b) => Number.parseInt(b.trim(), 10));
      if (bounds.length === 2 && bounds.every((b) => Number.isFinite(b))) {
        const start = Math.min(totalPages, Math.max(1, bounds[0]));
        const end = Math.min(totalPages, Math.max(1, bounds[1]));
        for (let p = Math.min(start, end); p <= Math.max(start, end); p++) push(p - 1);
      }
    } else {
      const p = Number.parseInt(part, 10);
      if (Number.isFinite(p)) push(p - 1);
    }
  }
  return result;
}

/** Port of splitPdfByEveryN: one PDF per `everyN` pages. */
export async function splitPdfByEveryN(bytes: Uint8Array, everyN: number): Promise<Uint8Array[]> {
  const doc = await PDFDocument.load(bytes);
  const total = doc.getPageCount();
  const n = Math.max(1, Math.floor(everyN) || 1);
  const ranges: Array<[number, number]> = [];
  for (let start = 0; start < total; start += n) {
    ranges.push([start, Math.min(total - 1, start + n - 1)]);
  }
  return splitPdfByRanges(bytes, ranges);
}

/** Port of splitPdfByRange: "2-4,7" -> one PDF with those pages. */
export async function splitPdfByRangeText(bytes: Uint8Array, rangeText: string): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const indices = parsePageRanges(rangeText, doc.getPageCount());
  if (!indices.length) throw new Error('No valid pages in range');
  return extractPdfPages(bytes, indices);
}

/**
 * Port of cropPage (marginPercent of each edge, clamped 0–25% like Kotlin),
 * generalised to several pages and to an explicit normalised crop rect.
 * Cropping sets the CropBox; content outside is hidden, not deleted, so a
 * later crop with margin 0 / full rect restores the page.
 */
export async function cropPdfPages(
  bytes: Uint8Array,
  indices: number[],
  crop: number | { left: number; top: number; right: number; bottom: number },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const pages = doc.getPages();
  for (const idx of indices) {
    const page = pages[idx];
    if (!page) continue;
    const media = page.getMediaBox();
    let left: number, top: number, right: number, bottom: number;
    if (typeof crop === 'number') {
      const m = Math.min(0.25, Math.max(0, crop));
      left = m; top = m; right = 1 - m; bottom = 1 - m;
    } else {
      left = Math.min(0.95, Math.max(0, crop.left));
      top = Math.min(0.95, Math.max(0, crop.top));
      right = Math.min(1, Math.max(left + 0.05, crop.right));
      bottom = Math.min(1, Math.max(top + 0.05, crop.bottom));
    }
    const x = media.x + media.width * left;
    const w = media.width * (right - left);
    const h = media.height * (bottom - top);
    // PDF origin is bottom-left; `top` is measured from the top edge.
    const y = media.y + media.height * (1 - bottom);
    page.setCropBox(x, y, w, h);
  }
  return new Uint8Array(await doc.save());
}

export async function cropPdfPage(bytes: Uint8Array, pageIndex: number, marginPercent: number): Promise<Uint8Array> {
  return cropPdfPages(bytes, [pageIndex], marginPercent);
}

/** Insert one image as a full page (insertImagePage in the editor). */
export async function insertImagePageAt(
  bytes: Uint8Array,
  imageDataUrl: string,
  insertAtIndex: number,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const pngDataUrl = await processImageForPdf(imageDataUrl, false, false);
  const img = await doc.embedPng(dataUrlToUint8Array(pngDataUrl));
  const ref = doc.getPages()[Math.min(doc.getPageCount() - 1, Math.max(0, insertAtIndex - 1))];
  const [pw, ph] = ref ? [ref.getWidth(), ref.getHeight()] : [PageSizes.A4[0], PageSizes.A4[1]];
  const scale = Math.min(pw / img.width, ph / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  const page = doc.insertPage(Math.max(0, Math.min(doc.getPageCount(), insertAtIndex)), [pw, ph]);
  page.drawRectangle({ x: 0, y: 0, width: pw, height: ph, color: rgb(1, 1, 1) });
  page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
  return new Uint8Array(await doc.save());
}

/** Insert only selected pages of another PDF (merge-input page ranges). */
export async function insertPdfPagesAt(
  baseBytes: Uint8Array,
  insertBytes: Uint8Array,
  insertAtIndex: number,
  pageIndices?: number[],
): Promise<Uint8Array> {
  if (!pageIndices || !pageIndices.length) return insertPdfBytesAt(baseBytes, insertBytes, insertAtIndex);
  const base = await PDFDocument.load(baseBytes);
  const src = await PDFDocument.load(insertBytes);
  const valid = pageIndices.filter((i) => i >= 0 && i < src.getPageCount());
  const copied = await base.copyPages(src, valid);
  let idx = Math.max(0, Math.min(base.getPageCount(), insertAtIndex));
  for (const p of copied) base.insertPage(idx++, p);
  return new Uint8Array(await base.save());
}

export interface MergeSource {
  bytes: Uint8Array;
  label?: string;
  /** e.g. "1-3,5"; empty = all pages. */
  rangeText?: string;
  password?: string;
}

/**
 * Port of mergePdfs with MergeInputSource: per-source ranges + passwords,
 * corrupt sources skipped and reported instead of failing the whole merge.
 */
export async function mergePdfSources(
  sources: MergeSource[],
  opts?: { fitSameSize?: boolean; skipCorrupt?: boolean; onProgress?: (fraction: number) => void },
): Promise<{ bytes: Uint8Array; pageCount: number; skipped: string[] }> {
  const dest = await PDFDocument.create();
  const skipped: string[] = [];
  let targetSize: [number, number] | null = null;
  for (let s = 0; s < sources.length; s++) {
    opts?.onProgress?.(sources.length ? s / sources.length : 1);
    const src = sources[s];
    try {
      let bytes = src.bytes;
      if (isPdfEncrypted(bytes)) {
        if (!src.password) throw new Error('Password required');
        bytes = await unlockPdfWithPassword(bytes, src.password);
      }
      const doc = await PDFDocument.load(bytes);
      const indices = src.rangeText?.trim()
        ? parsePageRanges(src.rangeText, doc.getPageCount())
        : doc.getPageIndices();
      const copied = await dest.copyPages(doc, indices);
      for (const p of copied) {
        if (opts?.fitSameSize) {
          if (!targetSize) targetSize = [p.getWidth(), p.getHeight()];
          else p.setSize(targetSize[0], targetSize[1]);
        }
        dest.addPage(p);
      }
    } catch (err) {
      if (opts?.skipCorrupt === false) throw err;
      skipped.push(src.label ?? `Source ${s + 1}`);
    }
  }
  if (dest.getPageCount() === 0) throw new Error('No valid pages to merge');
  opts?.onProgress?.(1);
  return {
    bytes: new Uint8Array(await dest.save()),
    pageCount: dest.getPageCount(),
    skipped,
  };
}

/** Lossless re-save with object streams (drops unused objects). */
export async function optimizePdf(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const out = new Uint8Array(await doc.save({ useObjectStreams: true }));
  return out.length < bytes.length ? out : bytes;
}

export interface CompressReport {
  bytes: Uint8Array;
  originalSize: number;
  compressedSize: number;
  /** False when the original was kept because re-encoding grew the file. */
  reduced: boolean;
}

/**
 * Port of compressPdf: rasterise each page to JPEG (Kotlin: 1080px wide,
 * quality 0.80, unified 595pt page width) and keep the result only when it
 * is actually smaller. NOTE: like the Android version this flattens text
 * into images — use optimizePdf() for a lossless shrink.
 */
export async function compressPdfWithReport(
  bytes: Uint8Array,
  opts?: {
    maxWidthPx?: number;
    jpegQuality?: number;
    password?: string;
    onProgress?: (fraction: number) => void;
  },
): Promise<CompressReport> {
  const maxWidthPx = opts?.maxWidthPx ?? 1080;
  const quality = opts?.jpegQuality ?? 0.8;
  const info = await getPdfInfo(bytes, opts?.password);
  const dest = await PDFDocument.create();
  const canvas = document.createElement('canvas');
  for (let i = 0; i < info.pageCount; i++) {
    await renderPdfPageToCanvas(bytes, i, canvas, maxWidthPx, false, { password: opts?.password });
    const jpg = dataUrlToUint8Array(canvas.toDataURL('image/jpeg', quality));
    const img = await dest.embedJpg(jpg);
    const pageW = 595;
    const pageH = (pageW * canvas.height) / Math.max(1, canvas.width);
    const page = dest.addPage([pageW, pageH]);
    page.drawImage(img, { x: 0, y: 0, width: pageW, height: pageH });
    opts?.onProgress?.((i + 1) / Math.max(1, info.pageCount));
  }
  const out = new Uint8Array(await dest.save({ useObjectStreams: true }));
  if (out.length >= bytes.length) {
    return { bytes, originalSize: bytes.length, compressedSize: bytes.length, reduced: false };
  }
  return { bytes: out, originalSize: bytes.length, compressedSize: out.length, reduced: true };
}

export async function compressPdf(
  bytes: Uint8Array,
  opts?: Parameters<typeof compressPdfWithReport>[1],
): Promise<Uint8Array> {
  return (await compressPdfWithReport(bytes, opts)).bytes;
}

export interface ExportedPageImage {
  pageIndex: number;
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
}

/** Port of exportPagesAsImages (1600px wide, PNG or JPEG q92 by default). */
export async function exportPagesAsImages(
  bytes: Uint8Array,
  pageIndices: number[],
  opts?: {
    format?: 'png' | 'jpeg';
    widthPx?: number;
    annotations?: PageAnnotation[];
    backgrounds?: Record<number, PageBackgroundSpec>;
    includeAnnotations?: boolean;
    password?: string;
  },
): Promise<ExportedPageImage[]> {
  const format = opts?.format ?? 'png';
  const widthPx = opts?.widthPx ?? 1600;
  const out: ExportedPageImage[] = [];
  for (const idx of pageIndices) {
    let dataUrl: string;
    const canvas = document.createElement('canvas');
    await renderPdfPageToCanvas(bytes, idx, canvas, widthPx, false, {
      password: opts?.password,
      includeAnnotations: true,
    });
    const bg = opts?.backgrounds?.[idx];
    if (bg && bg.kind !== 'NONE') {
      const bgCanvas = document.createElement('canvas');
      bgCanvas.width = canvas.width;
      bgCanvas.height = canvas.height;
      drawPageBackgroundOnCanvas(bgCanvas.getContext('2d')!, bg, bgCanvas.width, bgCanvas.height);
      const ctx = canvas.getContext('2d')!;
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.drawImage(bgCanvas, 0, 0);
      ctx.restore();
    }
    if (opts?.includeAnnotations && opts.annotations?.length) {
      const pageAnns = opts.annotations
        .filter((a) => a.pageIndex === idx)
        .sort((a, b) => a.layerOrder - b.layerOrder);
      const cache = await preloadImagesForAnnotations(pageAnns);
      const ctx = canvas.getContext('2d')!;
      for (const ann of pageAnns) drawSingleAnnotationOnCanvas(ctx, ann, canvas.width, canvas.height, cache);
    }
    dataUrl = canvas.toDataURL(format === 'png' ? 'image/png' : 'image/jpeg', 0.92);
    out.push({
      pageIndex: idx,
      blob: new Blob([dataUrlToUint8Array(dataUrl) as BlobPart], {
        type: format === 'png' ? 'image/png' : 'image/jpeg',
      }),
      dataUrl,
      width: canvas.width,
      height: canvas.height,
    });
  }
  return out;
}

export async function exportPagesAsImagesZip(
  bytes: Uint8Array,
  pageIndices: number[],
  baseName: string,
  opts?: Parameters<typeof exportPagesAsImages>[2],
): Promise<Blob> {
  const images = await exportPagesAsImages(bytes, pageIndices, opts);
  const zip = new JSZip();
  const ext = (opts?.format ?? 'png') === 'png' ? 'png' : 'jpg';
  for (const img of images) {
    zip.file(`${baseName}_p${img.pageIndex + 1}.${ext}`, img.blob);
  }
  return zip.generateAsync({ type: 'blob' });
}

/** Port of printPdfFile: hand the PDF to the browser print dialog. */
export function printPdfBytes(bytes: Uint8Array, title = 'SLATE Document'): boolean {
  try {
    const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.title = title;
    iframe.src = url;
    iframe.onload = () => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.open(url, '_blank');
      }
      setTimeout(() => {
        iframe.remove();
        URL.revokeObjectURL(url);
      }, 60_000);
    };
    document.body.appendChild(iframe);
    return true;
  } catch {
    return false;
  }
}

export interface PdfMetadata {
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string[];
  creator?: string;
  producer?: string;
  creationDate?: Date;
  modificationDate?: Date;
}

export async function getPdfMetadata(bytes: Uint8Array): Promise<PdfMetadata> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  return {
    title: doc.getTitle() || undefined,
    author: doc.getAuthor() || undefined,
    subject: doc.getSubject() || undefined,
    keywords: doc.getKeywords()?.split(/[,;]/).map((k) => k.trim()).filter(Boolean),
    creator: doc.getCreator() || undefined,
    producer: doc.getProducer() || undefined,
    creationDate: doc.getCreationDate() || undefined,
    modificationDate: doc.getModificationDate() || undefined,
  };
}

export async function setPdfMetadata(bytes: Uint8Array, meta: PdfMetadata): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  if (meta.title !== undefined) doc.setTitle(meta.title);
  if (meta.author !== undefined) doc.setAuthor(meta.author);
  if (meta.subject !== undefined) doc.setSubject(meta.subject);
  if (meta.keywords !== undefined) doc.setKeywords(meta.keywords);
  if (meta.creator !== undefined) doc.setCreator(meta.creator);
  if (meta.producer !== undefined) doc.setProducer(meta.producer);
  doc.setModificationDate(new Date());
  return new Uint8Array(await doc.save());
}

/** Alias matching Kotlin extractToc. */
export async function extractToc(bytes: Uint8Array, password?: string): Promise<PdfTocEntry[]> {
  return (await getPdfInfo(bytes, password)).toc;
}

/**
 * Write/replace the PDF outline (bookmarks panel TOC) from flat entries with
 * levels — the write-side counterpart of extractToc, which Android only read.
 */
export async function setPdfTableOfContents(
  bytes: Uint8Array,
  entries: PdfTocEntry[],
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const ctx = doc.context;
  const catalog = doc.catalog;
  if (!entries.length) {
    catalog.delete(PDFName.of('Outlines'));
    catalog.delete(PDFName.of('PageMode'));
    return new Uint8Array(await doc.save());
  }
  const pages = doc.getPages();
  interface Node {
    entry: PdfTocEntry;
    ref: PDFRef;
    dict: PDFDict;
    children: Node[];
    parent: Node | null;
  }
  const roots: Node[] = [];
  const stack: Node[] = [];
  for (const entry of entries) {
    const dict = PDFDict.withContext(ctx);
    const node: Node = { entry, ref: ctx.register(dict), dict, children: [], parent: null };
    while (stack.length && stack[stack.length - 1].entry.level >= entry.level) stack.pop();
    const parent = stack[stack.length - 1] ?? null;
    node.parent = parent;
    if (parent) parent.children.push(node);
    else roots.push(node);
    stack.push(node);
  }
  const outlinesDict = PDFDict.withContext(ctx);
  const outlinesRef = ctx.register(outlinesDict);
  const countVisible = (nodes: Node[]): number =>
    nodes.reduce((acc, n) => acc + 1 + countVisible(n.children), 0);
  const wire = (nodes: Node[], parentRef: PDFRef) => {
    nodes.forEach((node, i) => {
      const page = pages[Math.min(pages.length - 1, Math.max(0, node.entry.pageIndex))];
      node.dict.set(PDFName.of('Title'), PDFHexString.fromText(node.entry.title || 'Section'));
      node.dict.set(PDFName.of('Parent'), parentRef);
      if (page) {
        const dest = PDFArray.withContext(ctx);
        dest.push(page.ref);
        dest.push(PDFName.of('XYZ'));
        dest.push(PDFNumber.of(0));
        dest.push(PDFNumber.of(page.getHeight()));
        dest.push(PDFNumber.of(0));
        node.dict.set(PDFName.of('Dest'), dest);
      }
      if (i > 0) node.dict.set(PDFName.of('Prev'), nodes[i - 1].ref);
      if (i < nodes.length - 1) node.dict.set(PDFName.of('Next'), nodes[i + 1].ref);
      if (node.children.length) {
        node.dict.set(PDFName.of('First'), node.children[0].ref);
        node.dict.set(PDFName.of('Last'), node.children[node.children.length - 1].ref);
        node.dict.set(PDFName.of('Count'), PDFNumber.of(countVisible(node.children)));
        wire(node.children, node.ref);
      }
    });
  };
  wire(roots, outlinesRef);
  outlinesDict.set(PDFName.of('Type'), PDFName.of('Outlines'));
  outlinesDict.set(PDFName.of('First'), roots[0].ref);
  outlinesDict.set(PDFName.of('Last'), roots[roots.length - 1].ref);
  outlinesDict.set(PDFName.of('Count'), PDFNumber.of(countVisible(roots)));
  catalog.set(PDFName.of('Outlines'), outlinesRef);
  catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'));
  return new Uint8Array(await doc.save());
}

export interface PdfTextSpan {
  text: string;
  pageIndex: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Port of extractTextSpans: word boxes, normalised 0–1, top-left origin. */
export async function extractTextSpans(
  bytes: Uint8Array,
  password?: string,
): Promise<Record<number, PdfTextSpan[]>> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice(), password });
  const pdf = await loadingTask.promise;
  const out: Record<number, PdfTextSpan[]> = {};
  for (let i = 0; i < pdf.numPages; i++) {
    const page = await pdf.getPage(i + 1);
    const vp = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const spans: PdfTextSpan[] = [];
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const tx = item.transform;
      const h = Math.max(8, Math.abs(tx[3] || item.height || 12));
      const words = item.str.split(/(\s+)/);
      let cursor = 0;
      for (const word of words) {
        const start = cursor;
        cursor += word.length;
        if (!word.trim()) continue;
        const fracStart = item.str.length ? start / item.str.length : 0;
        const fracEnd = item.str.length ? cursor / item.str.length : 1;
        const left = (tx[4] + (item.width || 0) * fracStart) / vp.width;
        const right = (tx[4] + (item.width || 0) * fracEnd) / vp.width;
        const bottom = 1 - tx[5] / vp.height;
        spans.push({
          text: word,
          pageIndex: i,
          left: Math.max(0, Math.min(1, left)),
          top: Math.max(0, Math.min(1, bottom - h / vp.height)),
          right: Math.max(0, Math.min(1, right)),
          bottom: Math.max(0, Math.min(1, bottom)),
        });
      }
    }
    if (spans.length) out[i] = spans;
  }
  await pdf.destroy();
  return out;
}

/* ---------------- AcroForm fields (readFormFields/saveFormFields) -------- */

export interface PdfFormFieldInfo {
  fieldName: string;
  type: 'TEXT' | 'CHECKBOX' | 'RADIO' | 'DROPDOWN' | 'OPTION_LIST' | 'BUTTON' | 'SIGNATURE' | 'UNKNOWN';
  pageIndex: number;
  /** Normalised 0–1 rect, top-left origin (same convention as Kotlin). */
  left: number;
  top: number;
  right: number;
  bottom: number;
  value: string;
  isChecked: boolean;
  options: string[];
  readOnly: boolean;
}

export async function readPdfFormFields(bytes: Uint8Array): Promise<PdfFormFieldInfo[]> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const pages = doc.getPages();
  const out: PdfFormFieldInfo[] = [];
  for (const field of form.getFields()) {
    let type: PdfFormFieldInfo['type'] = 'UNKNOWN';
    let value = '';
    let isChecked = false;
    let options: string[] = [];
    if (field instanceof PDFTextField) {
      type = 'TEXT';
      value = field.getText() ?? '';
    } else if (field instanceof PDFCheckBox) {
      type = 'CHECKBOX';
      isChecked = field.isChecked();
      value = isChecked ? 'Yes' : 'Off';
    } else if (field instanceof PDFRadioGroup) {
      type = 'RADIO';
      value = field.getSelected() ?? '';
      options = field.getOptions();
    } else if (field instanceof PDFDropdown) {
      type = 'DROPDOWN';
      value = field.getSelected()[0] ?? '';
      options = field.getOptions();
    } else if (field instanceof PDFOptionList) {
      type = 'OPTION_LIST';
      value = field.getSelected()[0] ?? '';
      options = field.getOptions();
    } else if (field.constructor.name === 'PDFButton') {
      type = 'BUTTON';
    } else if (field.constructor.name === 'PDFSignature') {
      type = 'SIGNATURE';
    }
    const widgets = field.acroField.getWidgets();
    if (!widgets.length) {
      out.push({
        fieldName: field.getName(), type, pageIndex: 0,
        left: 0, top: 0, right: 0, bottom: 0,
        value, isChecked, options, readOnly: field.isReadOnly(),
      });
      continue;
    }
    for (const widget of widgets) {
      const pageRef = widget.P();
      let pageIndex = pageRef ? pages.findIndex((p) => p.ref === pageRef) : -1;
      if (pageIndex < 0) {
        // Fall back to scanning page Annots for this widget.
        const widgetRef = doc.context.getObjectRef(widget.dict);
        pageIndex = pages.findIndex((p) => {
          const annots = p.node.Annots();
          return annots?.asArray().some((a) => a === widgetRef) ?? false;
        });
      }
      const page = pages[Math.max(0, pageIndex)];
      const rect = widget.getRectangle();
      const pw = page?.getWidth() || 1;
      const ph = page?.getHeight() || 1;
      out.push({
        fieldName: field.getName(),
        type,
        pageIndex: Math.max(0, pageIndex),
        left: Math.max(0, Math.min(1, rect.x / pw)),
        right: Math.max(0, Math.min(1, (rect.x + rect.width) / pw)),
        top: Math.max(0, Math.min(1, 1 - (rect.y + rect.height) / ph)),
        bottom: Math.max(0, Math.min(1, 1 - rect.y / ph)),
        value,
        isChecked,
        options,
        readOnly: field.isReadOnly(),
      });
    }
  }
  return out;
}

export interface PdfFormFieldUpdate {
  fieldName: string;
  value?: string;
  isChecked?: boolean;
}

/** Port of saveFormFields. Returns updated bytes; unknown fields are skipped. */
export async function fillPdfFormFields(
  bytes: Uint8Array,
  updates: PdfFormFieldUpdate[],
  opts?: { flatten?: boolean },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const form = doc.getForm();
  for (const update of updates) {
    const field = form.getFieldMaybe(update.fieldName);
    if (!field) continue;
    try {
      if (field instanceof PDFTextField && update.value !== undefined) field.setText(update.value);
      else if (field instanceof PDFCheckBox) {
        if (update.isChecked) field.check();
        else field.uncheck();
      } else if (field instanceof PDFRadioGroup && update.value) field.select(update.value);
      else if (field instanceof PDFDropdown && update.value) field.select(update.value);
      else if (field instanceof PDFOptionList && update.value) field.select(update.value);
    } catch {
      // e.g. selecting a value that is not among the options — skip it
    }
  }
  if (opts?.flatten) form.flatten();
  return new Uint8Array(await doc.save());
}

/** Bake form appearances into page content and remove the fields. */
export async function flattenPdfForm(bytes: Uint8Array): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  doc.getForm().flatten();
  return new Uint8Array(await doc.save());
}

/** Create a new fillable text/checkbox field on a page (normalised rect). */
export async function addPdfFormField(
  bytes: Uint8Array,
  field: {
    name: string;
    type: 'TEXT' | 'CHECKBOX';
    pageIndex: number;
    left: number;
    top: number;
    right: number;
    bottom: number;
    value?: string;
    fontSize?: number;
  },
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const page = doc.getPages()[Math.min(doc.getPageCount() - 1, Math.max(0, field.pageIndex))];
  const pw = page.getWidth();
  const ph = page.getHeight();
  const rect = {
    x: field.left * pw,
    y: (1 - field.bottom) * ph,
    width: Math.max(8, (field.right - field.left) * pw),
    height: Math.max(8, (field.bottom - field.top) * ph),
  };
  const form = doc.getForm();
  if (field.type === 'CHECKBOX') {
    const box = form.createCheckBox(field.name);
    box.addToPage(page, rect);
    if (field.value === 'Yes' || field.value === 'true') box.check();
  } else {
    const text = form.createTextField(field.name);
    if (field.value) text.setText(field.value);
    text.addToPage(page, rect);
    text.setFontSize(field.fontSize ?? 11);
  }
  return new Uint8Array(await doc.save());
}

/* ---------------- Flatten native annotations ---------------------------- */

/**
 * Flatten annotations already inside the PDF (comments, highlights, stamps
 * from other apps). 'rasterize' renders each annotated page with pdfjs
 * (annotations visible) and replaces it with that image — visually exact,
 * but the page text layer is lost, so it is opt-in. 'remove' simply strips
 * the Annots arrays. Slate's own annotations are flattened separately by
 * exportPdfWithAnnotations(..., 'FLATTEN').
 */
export async function flattenPdfAnnotations(
  bytes: Uint8Array,
  opts?: { mode?: 'rasterize' | 'remove'; widthPx?: number; password?: string },
): Promise<Uint8Array> {
  const mode = opts?.mode ?? 'rasterize';
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const pages = doc.getPages();
  const annotated: number[] = [];
  pages.forEach((page, i) => {
    const annots = page.node.Annots();
    if (annots && annots.size() > 0) annotated.push(i);
  });
  if (!annotated.length) return bytes;
  if (mode === 'remove') {
    for (const i of annotated) pages[i].node.delete(PDFName.of('Annots'));
    return new Uint8Array(await doc.save());
  }
  const widthPx = opts?.widthPx ?? 1700;
  const canvas = document.createElement('canvas');
  for (const i of annotated) {
    await renderPdfPageToCanvas(bytes, i, canvas, widthPx, false, {
      password: opts?.password,
      includeAnnotations: true,
    });
    const page = pages[i];
    const { width, height } = page.getSize();
    const img = await doc.embedJpg(dataUrlToUint8Array(canvas.toDataURL('image/jpeg', 0.92)));
    // Replace page contents with the rendered image.
    const contentRef = doc.context.register(
      doc.context.flateStream(
        `q ${width} 0 0 ${height} 0 0 cm /FlatImg${i} Do Q`,
      ),
    );
    let resources = page.node.Resources();
    if (!resources) {
      resources = PDFDict.withContext(doc.context);
      page.node.set(PDFName.of('Resources'), resources);
    }
    let xobjects = resources.lookupMaybe(PDFName.of('XObject'), PDFDict);
    if (!xobjects) {
      xobjects = PDFDict.withContext(doc.context);
      resources.set(PDFName.of('XObject'), xobjects);
    }
    xobjects.set(PDFName.of(`FlatImg${i}`), img.ref);
    page.node.set(PDFName.of('Contents'), contentRef);
    page.node.delete(PDFName.of('Annots'));
  }
  return new Uint8Array(await doc.save());
}

/* ---------------- DOCX / PPTX export (exportDocumentAsWordDocx etc.) ---- */

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(Number.parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number.parseInt(d, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

/**
 * Text-layer export to .docx (one section per page). Like the Kotlin export
 * this carries extracted text, not a pixel-perfect layout clone; scanned
 * pages without a text layer export empty unless OCR text is supplied.
 */
export async function exportDocumentAsDocx(
  bytes: Uint8Array,
  opts?: { title?: string; password?: string; ocrTextByPage?: Record<number, string> },
): Promise<Blob> {
  const texts = await extractAllPagesText(bytes);
  const pageCount = Object.keys(texts).length;
  const paragraphs: string[] = [];
  if (opts?.title) {
    paragraphs.push(
      `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(opts.title)}</w:t></w:r></w:p>`,
    );
  }
  for (let i = 0; i < pageCount; i++) {
    const text = (texts[i]?.trim() ? texts[i] : opts?.ocrTextByPage?.[i] ?? '').trim();
    for (const line of text.split(/\n+/).filter((l) => l.trim())) {
      paragraphs.push(`<w:p><w:r><w:t xml:space="preserve">${escapeXml(line.trim())}</w:t></w:r></w:p>`);
    }
    if (i < pageCount - 1) paragraphs.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  }
  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  );
  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:rPr><w:b/><w:sz w:val="40"/></w:rPr></w:style></w:styles>`,
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>`,
  );
  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

/** Text-layer export to .pptx: one slide per page (title = first line). */
export async function exportDocumentAsPptx(
  bytes: Uint8Array,
  opts?: { password?: string; ocrTextByPage?: Record<number, string> },
): Promise<Blob> {
  const texts = await extractAllPagesText(bytes);
  const pageCount = Math.max(1, Object.keys(texts).length);
  const zip = new JSZip();
  const slideOverrides = Array.from({ length: pageCount }, (_, i) =>
    `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`,
  ).join('');
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>${slideOverrides}</Types>`,
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`,
  );
  const sldIds = Array.from({ length: pageCount }, (_, i) =>
    `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`,
  ).join('');
  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${sldIds}</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/></p:presentation>`,
  );
  const presRels = [
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>',
    ...Array.from({ length: pageCount }, (_, i) =>
      `<Relationship Id="rId${i + 2}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${i + 1}.xml"/>`,
    ),
  ].join('');
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${presRels}</Relationships>`,
  );
  zip.file(
    'ppt/slideMasters/slideMaster1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`,
  );
  zip.file(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>`,
  );
  zip.file(
    'ppt/slideLayouts/slideLayout1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld></p:sldLayout>`,
  );
  zip.file(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`,
  );
  zip.file(
    'ppt/theme/theme1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Slate"><a:themeElements><a:clrScheme name="Slate"><a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F497D"/></a:dk2><a:lt2><a:srgbClr val="EEECE1"/></a:lt2><a:accent1><a:srgbClr val="4F81BD"/></a:accent1><a:accent2><a:srgbClr val="C0504D"/></a:accent2><a:accent3><a:srgbClr val="9BBB59"/></a:accent3><a:accent4><a:srgbClr val="8064A2"/></a:accent4><a:accent5><a:srgbClr val="4BACC6"/></a:accent5><a:accent6><a:srgbClr val="F79646"/></a:accent6><a:hlink><a:srgbClr val="0000FF"/></a:hlink><a:folHlink><a:srgbClr val="800080"/></a:folHlink></a:clrScheme><a:fontScheme name="Slate"><a:majorFont><a:latin typeface="Calibri"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/></a:minorFont></a:fontScheme><a:fmtScheme name="Slate"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`,
  );
  const textBox = (id: number, name: string, x: number, y: number, cx: number, cy: number, lines: string[], size: number, bold: boolean) =>
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>${lines
      .map(
        (line) =>
          `<a:p><a:r><a:rPr lang="en-US" sz="${size}"${bold ? ' b="1"' : ''}/><a:t>${escapeXml(line)}</a:t></a:r></a:p>`,
      )
      .join('')}</p:txBody></p:sp>`;
  for (let i = 0; i < pageCount; i++) {
    const text = (texts[i]?.trim() ? texts[i] : opts?.ocrTextByPage?.[i] ?? '').trim();
    const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    const title = lines[0]?.slice(0, 120) || `Page ${i + 1}`;
    const body = lines.slice(1, 24);
    zip.file(
      `ppt/slides/slide${i + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${textBox(2, 'Title', 457200, 274638, 11277600, 1143000, [title], 3200, true)}${textBox(3, 'Body', 457200, 1600200, 11277600, 4525963, body.length ? body : [''], 1800, false)}</p:spTree></p:cSld></p:sld>`,
    );
    zip.file(
      `ppt/slides/_rels/slide${i + 1}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/></Relationships>`,
    );
  }
  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

/* ---------------- Password protect / unlock ----------------------------- */
/*
 * pdf-lib cannot encrypt, so this is a self-contained implementation of the
 * PDF Standard security handler, revision 3 (128-bit RC4) — the same scheme
 * PdfDocumentEngine.protectPdfWithPassword uses via PDFBox
 * (StandardProtectionPolicy, 128-bit). Unlock supports R2–R4 RC4 files
 * (V1/V2, and V4 with the V2 crypt filter). AES-256 (R5/R6) files throw a
 * clear error instead of producing a corrupt file; pdfjs can still *open*
 * them with a password for viewing via getPdfInfo/render password options.
 */

const PDF_PASSWORD_PADDING = new Uint8Array([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08,
  0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c, 0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

function md5(input: Uint8Array): Uint8Array {
  const S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
  const origLen = input.length;
  const paddedLen = (((origLen + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(paddedLen);
  buf.set(input);
  buf[origLen] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, (origLen << 3) >>> 0, true);
  view.setUint32(paddedLen - 4, Math.floor(origLen / 536870912), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  const M = new Uint32Array(16);
  for (let chunk = 0; chunk < paddedLen; chunk += 64) {
    for (let i = 0; i < 16; i++) M[i] = view.getUint32(chunk + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F: number, g: number;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[g]) >>> 0;
      A = D; D = C; C = B;
      B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, a0, true); ov.setUint32(4, b0, true);
  ov.setUint32(8, c0, true); ov.setUint32(12, d0, true);
  return out;
}

function rc4(key: Uint8Array, data: Uint8Array): Uint8Array {
  const s = new Uint8Array(256);
  for (let i = 0; i < 256; i++) s[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i++) {
    j = (j + s[i] + key[i % key.length]) & 0xff;
    const t = s[i]; s[i] = s[j]; s[j] = t;
  }
  const out = new Uint8Array(data.length);
  let a = 0, b = 0;
  for (let n = 0; n < data.length; n++) {
    a = (a + 1) & 0xff;
    b = (b + s[a]) & 0xff;
    const t = s[a]; s[a] = s[b]; s[b] = t;
    out[n] = data[n] ^ s[(s[a] + s[b]) & 0xff];
  }
  return out;
}

function padPassword(password: string): Uint8Array {
  // Standard handler passwords are byte strings (Latin-1-ish); truncate at 32.
  const bytes = new Uint8Array(32);
  const raw = new TextEncoder().encode(password);
  const take = Math.min(32, raw.length);
  bytes.set(raw.subarray(0, take));
  bytes.set(PDF_PASSWORD_PADDING.subarray(0, 32 - take), take);
  return bytes;
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((acc, p) => acc + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

function computeOwnerKey(ownerPassword: string, userPassword: string, keyLen: number, revision: number): Uint8Array {
  let digest = md5(padPassword(ownerPassword || userPassword));
  if (revision >= 3) {
    for (let i = 0; i < 50; i++) digest = md5(digest.subarray(0, keyLen));
  }
  const key = digest.subarray(0, keyLen);
  let data = padPassword(userPassword);
  if (revision >= 3) {
    data = rc4(key, data);
    for (let i = 1; i <= 19; i++) {
      data = rc4(key.map((b) => b ^ i), data);
    }
    return data;
  }
  return rc4(key, data);
}

function computeEncryptionKey(
  userPassword: string,
  ownerKey: Uint8Array,
  permissions: number,
  fileId: Uint8Array,
  keyLen: number,
  revision: number,
  encryptMetadata = true,
): Uint8Array {
  const pBytes = new Uint8Array(4);
  new DataView(pBytes.buffer).setInt32(0, permissions, true);
  const parts = [padPassword(userPassword), ownerKey, pBytes, fileId];
  if (revision >= 4 && !encryptMetadata) parts.push(new Uint8Array([0xff, 0xff, 0xff, 0xff]));
  let digest = md5(concatBytes(...parts));
  if (revision >= 3) {
    for (let i = 0; i < 50; i++) digest = md5(digest.subarray(0, keyLen));
  }
  return digest.subarray(0, keyLen);
}

function computeUserKey(encKey: Uint8Array, fileId: Uint8Array, revision: number): Uint8Array {
  if (revision < 3) return rc4(encKey, PDF_PASSWORD_PADDING);
  let data = md5(concatBytes(PDF_PASSWORD_PADDING, fileId));
  data = rc4(encKey, data);
  for (let i = 1; i <= 19; i++) data = rc4(encKey.map((b) => b ^ i), data);
  const out = new Uint8Array(32);
  out.set(data);
  out.set(PDF_PASSWORD_PADDING.subarray(0, 16), 16); // arbitrary padding bytes
  return out;
}

function objectKey(encKey: Uint8Array, ref: PDFRef): Uint8Array {
  const suffix = new Uint8Array([
    ref.objectNumber & 0xff, (ref.objectNumber >> 8) & 0xff, (ref.objectNumber >> 16) & 0xff,
    ref.generationNumber & 0xff, (ref.generationNumber >> 8) & 0xff,
  ]);
  const digest = md5(concatBytes(encKey, suffix));
  return digest.subarray(0, Math.min(encKey.length + 5, 16));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Encrypt/decrypt every string and stream in place (RC4 is symmetric). */
function transformPdfObjects(
  doc: PDFDocument,
  encKey: Uint8Array,
  excludeRef: PDFRef | null,
): void {
  const ctx = doc.context;
  const transformValue = (value: PDFObject, key: Uint8Array, seen: Set<PDFObject>): PDFObject => {
    if (value instanceof PDFString || value instanceof PDFHexString) {
      return PDFHexString.of(bytesToHex(rc4(key, value.asBytes())));
    }
    if (value instanceof PDFDict && !(value instanceof PDFStream)) {
      if (seen.has(value)) return value;
      seen.add(value);
      for (const [name, entry] of value.entries()) {
        value.set(name, transformValue(entry, key, seen));
      }
      return value;
    }
    if (value instanceof PDFArray) {
      if (seen.has(value)) return value;
      seen.add(value);
      for (let i = 0; i < value.size(); i++) {
        value.set(i, transformValue(value.get(i), key, seen));
      }
      return value;
    }
    return value;
  };
  for (const [ref, object] of ctx.enumerateIndirectObjects()) {
    if (excludeRef && ref === excludeRef) continue;
    const key = objectKey(encKey, ref);
    if (object instanceof PDFStream) {
      transformValue(object.dict, key, new Set());
      const contents = object instanceof PDFRawStream ? object.contents : object.getContents();
      ctx.assign(ref, PDFRawStream.of(object.dict, rc4(key, contents)));
    } else {
      const transformed = transformValue(object, key, new Set());
      if (transformed !== object) ctx.assign(ref, transformed);
    }
  }
}

/** Quick trailer scan — does this file declare an /Encrypt dictionary? */
export function isPdfEncrypted(bytes: Uint8Array): boolean {
  const tail = bytes.subarray(Math.max(0, bytes.length - 65536));
  const text = new TextDecoder('latin1').decode(tail);
  return /\/Encrypt\b/.test(text);
}

export interface PdfPermissions {
  print?: boolean;
  modify?: boolean;
  copy?: boolean;
  annotate?: boolean;
  fillForms?: boolean;
  extractForAccessibility?: boolean;
  assemble?: boolean;
  printHighResolution?: boolean;
}

export async function protectPdfWithPassword(
  bytes: Uint8Array,
  password: string,
  opts?: { ownerPassword?: string; permissions?: PdfPermissions },
): Promise<Uint8Array> {
  if (!password) throw new Error('Password must not be empty');
  if (isPdfEncrypted(bytes)) throw new Error('PDF is already password-protected');
  const doc = await PDFDocument.load(bytes);
  const ctx = doc.context;
  const revision = 3;
  const keyLen = 16; // 128-bit, matching the Android implementation
  const perms = opts?.permissions ?? {};
  const allow = (v: boolean | undefined, bit: number) => (v === false ? 0 : bit);
  const permissions =
    -3904 +
    allow(perms.print, 0x4) +
    allow(perms.modify, 0x8) +
    allow(perms.copy, 0x10) +
    allow(perms.annotate, 0x20) +
    allow(perms.fillForms, 0x100) +
    allow(perms.extractForAccessibility, 0x200) +
    allow(perms.assemble, 0x400) +
    allow(perms.printHighResolution, 0x800);
  const fileId = md5(concatBytes(bytes.subarray(0, 4096), new TextEncoder().encode(String(Date.now()))));
  const ownerKey = computeOwnerKey(opts?.ownerPassword ?? password, password, keyLen, revision);
  const encKey = computeEncryptionKey(password, ownerKey, permissions, fileId, keyLen, revision);
  const userKey = computeUserKey(encKey, fileId, revision);

  const encryptDict = PDFDict.withContext(ctx);
  encryptDict.set(PDFName.of('Filter'), PDFName.of('Standard'));
  encryptDict.set(PDFName.of('V'), PDFNumber.of(2));
  encryptDict.set(PDFName.of('R'), PDFNumber.of(revision));
  encryptDict.set(PDFName.of('Length'), PDFNumber.of(128));
  encryptDict.set(PDFName.of('P'), PDFNumber.of(permissions));
  encryptDict.set(PDFName.of('O'), PDFHexString.of(bytesToHex(ownerKey)));
  encryptDict.set(PDFName.of('U'), PDFHexString.of(bytesToHex(userKey)));
  const encryptRef = ctx.register(encryptDict);

  transformPdfObjects(doc, encKey, encryptRef);

  const idArray = PDFArray.withContext(ctx);
  idArray.push(PDFHexString.of(bytesToHex(fileId)));
  idArray.push(PDFHexString.of(bytesToHex(fileId)));
  ctx.trailerInfo.Encrypt = encryptRef;
  ctx.trailerInfo.ID = idArray;
  // Object streams must stay off: strings inside them would be encrypted twice.
  return new Uint8Array(await doc.save({ useObjectStreams: false }));
}

/**
 * Remove password protection (port of unlockPdfWithPassword). Accepts the
 * user or the owner password. Throws on a wrong password or on AES files.
 */
export async function unlockPdfWithPassword(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  if (!isPdfEncrypted(bytes)) return bytes;
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  const ctx = doc.context;
  const encryptObj = ctx.trailerInfo.Encrypt;
  const encryptDict = encryptObj ? ctx.lookupMaybe(encryptObj, PDFDict) : undefined;
  if (!encryptDict) throw new Error('Encrypted PDF without a readable /Encrypt dictionary');
  const num = (name: string, fallback: number) =>
    encryptDict.lookupMaybe(PDFName.of(name), PDFNumber)?.asNumber() ?? fallback;
  const revision = num('R', 2);
  const version = num('V', 1);
  const permissions = num('P', -4);
  const keyLen = version >= 2 ? Math.max(5, Math.floor(num('Length', 40) / 8)) : 5;
  if (revision >= 5 || version >= 5) {
    throw new Error('AES-256 (R5/R6) protected PDFs cannot be unlocked in the browser yet; open with the password to view/print instead');
  }
  if (version === 4) {
    const cf = encryptDict.lookupMaybe(PDFName.of('CF'), PDFDict);
    const stmF = encryptDict.lookupMaybe(PDFName.of('StmF'), PDFName)?.decodeText() ?? 'Identity';
    const filterDict = cf?.lookupMaybe(PDFName.of(stmF), PDFDict);
    const cfm = filterDict?.lookupMaybe(PDFName.of('CFM'), PDFName)?.decodeText() ?? 'V2';
    if (cfm !== 'V2' && cfm !== 'None') {
      throw new Error(`Unsupported crypt filter ${cfm} (AES); cannot unlock in the browser yet`);
    }
  }
  const strBytes = (name: string): Uint8Array => {
    const v = encryptDict.lookup(PDFName.of(name));
    if (v instanceof PDFString || v instanceof PDFHexString) return v.asBytes();
    throw new Error(`Missing /${name} in encryption dictionary`);
  };
  const ownerKey = strBytes('O');
  const userKey = strBytes('U');
  const idObj = ctx.trailerInfo.ID;
  const idArray = idObj ? ctx.lookupMaybe(idObj, PDFArray) : undefined;
  const idFirst = idArray?.lookup(0);
  const fileId =
    idFirst instanceof PDFString || idFirst instanceof PDFHexString
      ? idFirst.asBytes()
      : new Uint8Array(0);
  const encryptMetadata =
    encryptDict.lookup(PDFName.of('EncryptMetadata'))?.toString() !== 'false';

  const matchesUser = (encKey: Uint8Array): boolean => {
    const expected = computeUserKey(encKey, fileId, revision);
    const compareLen = revision >= 3 ? 16 : 32;
    return expected.subarray(0, compareLen).every((b, i) => b === userKey[i]);
  };

  // Try as user password first, then as owner password (Algorithm 3.7).
  let encKey = computeEncryptionKey(password, ownerKey, permissions, fileId, keyLen, revision, encryptMetadata);
  if (!matchesUser(encKey)) {
    let digest = md5(padPassword(password));
    if (revision >= 3) {
      for (let i = 0; i < 50; i++) digest = md5(digest.subarray(0, keyLen));
    }
    const ownerDecKey = digest.subarray(0, keyLen);
    let userPad: Uint8Array;
    if (revision >= 3) {
      userPad = ownerKey;
      for (let i = 19; i >= 0; i--) {
        userPad = rc4(ownerDecKey.map((b) => b ^ i), userPad);
      }
    } else {
      userPad = rc4(ownerDecKey, ownerKey);
    }
    // Recompute the file key from the recovered padded user password.
    const pBytes = new Uint8Array(4);
    new DataView(pBytes.buffer).setInt32(0, permissions, true);
    const parts = [userPad, ownerKey, pBytes, fileId];
    if (revision >= 4 && !encryptMetadata) parts.push(new Uint8Array([0xff, 0xff, 0xff, 0xff]));
    let keyDigest = md5(concatBytes(...parts));
    if (revision >= 3) {
      for (let i = 0; i < 50; i++) keyDigest = md5(keyDigest.subarray(0, keyLen));
    }
    encKey = keyDigest.subarray(0, keyLen);
    if (!matchesUser(encKey)) throw new Error('Incorrect password');
  }

  const encryptRef = encryptObj instanceof PDFRef ? encryptObj : null;
  transformPdfObjects(doc, encKey, encryptRef);
  delete ctx.trailerInfo.Encrypt;
  if (encryptRef) ctx.delete(encryptRef);
  return new Uint8Array(await doc.save({ useObjectStreams: false }));
}

/** True when `password` opens the file (user or owner), without modifying it. */
export async function verifyPdfPassword(bytes: Uint8Array, password: string): Promise<boolean> {
  if (!isPdfEncrypted(bytes)) return true;
  try {
    await unlockPdfWithPassword(bytes, password);
    return true;
  } catch {
    return false;
  }
}

/* ---------------- EPUB import (EpubImporter.kt port) -------------------- */

export interface EpubChapter {
  title: string;
  text: string;
}

export interface EpubBook {
  title: string;
  chapters: EpubChapter[];
}

export function isEpubFile(fileName?: string | null, mimeType?: string | null): boolean {
  return mimeType === 'application/epub+zip' || /\.epub$/i.test(fileName ?? '');
}

function stripHtmlToText(html: string): string {
  return decodeXmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<\/(p|div|h[1-6]|li|tr|blockquote)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .filter((l, i, arr) => l.length > 0 || (i > 0 && arr[i - 1].length > 0))
    .join('\n')
    .trim();
}

function resolveZipHref(baseDir: string, href: string): string {
  const clean = decodeURIComponent(href.split('#')[0]);
  const parts = (baseDir ? `${baseDir}/${clean}` : clean).split('/');
  const out: string[] = [];
  for (const part of parts) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  return out.join('/');
}

export async function extractEpubChapters(bytes: Uint8Array): Promise<EpubBook> {
  const zip = await JSZip.loadAsync(bytes);
  const containerFile = zip.file('META-INF/container.xml');
  if (!containerFile) throw new Error('EPUB is missing META-INF/container.xml');
  const containerXml = await containerFile.async('string');
  const opfPath = /full-path="([^"]+)"/.exec(containerXml)?.[1];
  if (!opfPath) throw new Error('EPUB container.xml has no rootfile');
  const opfFile = zip.file(opfPath);
  if (!opfFile) throw new Error(`EPUB is missing its OPF package document: ${opfPath}`);
  const opf = await opfFile.async('string');
  const opfDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/')) : '';
  const title =
    decodeXmlEntities(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/.exec(opf)?.[1]?.replace(/<[^>]+>/g, '') ?? '').trim() ||
    'EPUB Book';
  const manifest = new Map<string, string>();
  for (const m of opf.matchAll(/<item\b[^>]*>/g)) {
    const tag = m[0];
    const id = /\bid="([^"]+)"/.exec(tag)?.[1];
    const href = /\bhref="([^"]+)"/.exec(tag)?.[1];
    if (id && href) manifest.set(id, href);
  }
  const spineIds = [...opf.matchAll(/<itemref\b[^>]*\bidref="([^"]+)"/g)].map((m) => m[1]);
  const hrefs = spineIds.length
    ? spineIds.map((id) => manifest.get(id)).filter((h): h is string => Boolean(h))
    : [...manifest.values()].filter((h) => /\.x?html?$/i.test(h));
  const chapters: EpubChapter[] = [];
  for (const href of hrefs) {
    const file = zip.file(resolveZipHref(opfDir, href));
    if (!file) continue;
    const html = await file.async('string');
    const text = stripHtmlToText(html);
    if (!text) continue;
    const heading =
      decodeXmlEntities(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/i.exec(html)?.[1]?.replace(/<[^>]+>/g, '') ?? '').trim() ||
      decodeXmlEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '').trim() ||
      href.split('/').pop()?.replace(/\.[^.]+$/, '') ||
      `Chapter ${chapters.length + 1}`;
    chapters.push({ title: heading, text });
  }
  if (!chapters.length) throw new Error('EPUB contained no readable chapters');
  return { title, chapters };
}

/* ---------------- Legacy Office .doc/.ppt (LegacyOfficeParser port) ----- */
/*
 * Compact port: OLE2 compound-file reader + Word piece-table text and
 * PowerPoint text atoms. Formatting/tables/images from the Kotlin parser are
 * reduced to plain text lines here (the web import path renders text pages).
 */

function parseOle2Streams(bytes: Uint8Array): Map<string, Uint8Array> | null {
  const OLE_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  if (bytes.length < 512 || !OLE_MAGIC.every((b, i) => bytes[i] === b)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const sectorShift = view.getUint16(30, true);
  const sectorSize = 1 << sectorShift;
  const miniSectorSize = 1 << view.getUint16(32, true);
  const numFatSectors = view.getUint32(44, true);
  const firstDirSector = view.getUint32(48, true);
  const miniCutoff = view.getUint32(56, true);
  const firstMiniFatSector = view.getUint32(60, true);
  const numMiniFatSectors = view.getUint32(64, true);
  const firstDifatSector = view.getUint32(68, true);
  const sectorOffset = (sec: number) => 512 + sec * sectorSize;
  const readSector = (sec: number): Uint8Array =>
    bytes.subarray(sectorOffset(sec), Math.min(bytes.length, sectorOffset(sec) + sectorSize));

  // DIFAT: 109 entries in the header, then chained DIFAT sectors.
  const fatSectorIds: number[] = [];
  for (let i = 0; i < 109; i++) {
    const id = view.getUint32(76 + i * 4, true);
    if (id < 0xfffffffa) fatSectorIds.push(id);
  }
  let difatSec = firstDifatSector;
  let guard = 0;
  while (difatSec < 0xfffffffa && guard++ < 1024) {
    const sec = readSector(difatSec);
    const sv = new DataView(sec.buffer, sec.byteOffset, sec.byteLength);
    const perSector = sectorSize / 4 - 1;
    for (let i = 0; i < perSector; i++) {
      const id = sv.getUint32(i * 4, true);
      if (id < 0xfffffffa) fatSectorIds.push(id);
    }
    difatSec = sv.getUint32(perSector * 4, true);
  }
  const fat: number[] = [];
  for (const id of fatSectorIds.slice(0, Math.max(numFatSectors, fatSectorIds.length))) {
    const sec = readSector(id);
    const sv = new DataView(sec.buffer, sec.byteOffset, sec.byteLength);
    for (let i = 0; i + 4 <= sec.length; i += 4) fat.push(sv.getUint32(i, true));
  }
  const readChain = (start: number, size?: number): Uint8Array => {
    const chunks: Uint8Array[] = [];
    let sec = start;
    let steps = 0;
    while (sec < 0xfffffffa && steps++ < 100000) {
      chunks.push(readSector(sec));
      sec = fat[sec] ?? 0xfffffffe;
    }
    const joined = concatBytes(...chunks);
    return size !== undefined ? joined.subarray(0, size) : joined;
  };

  interface DirEntry { name: string; type: number; start: number; size: number }
  const dirBytes = readChain(firstDirSector);
  const entries: DirEntry[] = [];
  for (let off = 0; off + 128 <= dirBytes.length; off += 128) {
    const dv = new DataView(dirBytes.buffer, dirBytes.byteOffset + off, 128);
    const nameLen = dv.getUint16(64, true);
    if (nameLen < 2) continue;
    const nameBytes = dirBytes.subarray(off, off + nameLen - 2);
    const name = new TextDecoder('utf-16le').decode(nameBytes);
    entries.push({
      name,
      type: dirBytes[off + 66],
      start: dv.getUint32(116, true),
      size: Number(dv.getBigUint64(120, true)),
    });
  }
  const root = entries.find((e) => e.type === 5);
  const miniStream = root ? readChain(root.start, root.size) : new Uint8Array(0);
  const miniFatBytes =
    firstMiniFatSector < 0xfffffffa ? readChain(firstMiniFatSector, numMiniFatSectors * sectorSize) : new Uint8Array(0);
  const miniFat: number[] = [];
  {
    const mv = new DataView(miniFatBytes.buffer, miniFatBytes.byteOffset, miniFatBytes.byteLength);
    for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) miniFat.push(mv.getUint32(i, true));
  }
  const readMiniChain = (start: number, size: number): Uint8Array => {
    const chunks: Uint8Array[] = [];
    let sec = start;
    let steps = 0;
    while (sec < 0xfffffffa && steps++ < 100000) {
      chunks.push(miniStream.subarray(sec * miniSectorSize, (sec + 1) * miniSectorSize));
      sec = miniFat[sec] ?? 0xfffffffe;
    }
    return concatBytes(...chunks).subarray(0, size);
  };

  const streams = new Map<string, Uint8Array>();
  for (const entry of entries) {
    if (entry.type !== 2) continue;
    const data =
      entry.size < miniCutoff && miniStream.length
        ? readMiniChain(entry.start, entry.size)
        : readChain(entry.start, entry.size);
    streams.set(entry.name.toLowerCase(), data);
  }
  return streams;
}

export function isOle2File(bytes: Uint8Array): boolean {
  return bytes.length >= 8 && [0xd0, 0xcf, 0x11, 0xe0].every((b, i) => bytes[i] === b);
}

/** Legacy Word .doc -> plain text (piece table, like LegacyOfficeParser). */
export function extractLegacyDocText(bytes: Uint8Array): string {
  const streams = parseOle2Streams(bytes);
  const word = streams?.get('worddocument');
  if (!word || word.length < 0x200) return '';
  const view = new DataView(word.buffer, word.byteOffset, word.byteLength);
  const flags = view.getUint16(0x0a, true);
  if (flags & 0x0100) return ''; // encrypted
  const table = streams?.get(flags & 0x0200 ? '1table' : '0table');
  const ccpText = Math.max(0, view.getInt32(0x4c, true));
  const cp1252 = new TextDecoder('windows-1252');
  let fullText = '';
  if (table && word.length > 0x01aa) {
    const fcClx = view.getInt32(0x01a2, true);
    const lcbClx = view.getInt32(0x01a6, true);
    if (fcClx >= 0 && lcbClx > 5 && fcClx + lcbClx <= table.length) {
      let pos = fcClx;
      const endPos = fcClx + lcbClx;
      while (pos + 3 <= endPos && table[pos] === 0x01) {
        pos += 3 + (table[pos + 1] | (table[pos + 2] << 8));
      }
      if (pos + 5 <= endPos && table[pos] === 0x02) {
        const tv = new DataView(table.buffer, table.byteOffset, table.byteLength);
        const lcbPcdt = tv.getInt32(pos + 1, true);
        const plcStart = pos + 5;
        if (lcbPcdt >= 12 && plcStart + lcbPcdt <= endPos) {
          const pieceCount = Math.floor((lcbPcdt - 4) / 12);
          if (pieceCount >= 1 && pieceCount <= 65536) {
            const cps: number[] = [];
            for (let i = 0; i <= pieceCount; i++) cps.push(tv.getInt32(plcStart + i * 4, true));
            const pcdBase = plcStart + (pieceCount + 1) * 4;
            for (let i = 0; i < pieceCount; i++) {
              const charCount = Math.max(0, cps[i + 1] - cps[i]);
              if (!charCount) continue;
              const rawFc = tv.getInt32(pcdBase + i * 8 + 2, true);
              const compressed = (rawFc & 0x40000000) !== 0;
              const fcOffset = rawFc & 0x3fffffff;
              if (compressed) {
                const byteOff = Math.floor(fcOffset / 2);
                fullText += cp1252.decode(word.subarray(byteOff, byteOff + charCount));
              } else {
                const slice = word.subarray(fcOffset, fcOffset + charCount * 2);
                fullText += new TextDecoder('utf-16le').decode(slice.subarray(0, slice.length - (slice.length % 2)));
              }
            }
          }
        }
      }
    }
  }
  if (!fullText) {
    const fcMin = Math.min(word.length, Math.max(0, view.getInt32(0x18, true)));
    const fcMac = Math.min(word.length, Math.max(fcMin, view.getInt32(0x1c, true)));
    fullText = cp1252.decode(word.subarray(fcMin, fcMac));
  }
  const main = ccpText > 0 && ccpText <= fullText.length ? fullText.slice(0, ccpText) : fullText;
  return main
    .replace(/[\x13][^\x14]*[\x14]/g, '') // field instructions
    .replace(/[\x01-\x08\x0e-\x12\x15-\x1f]/g, '')
    .replace(/\x0b/g, '\n')
    .replace(/\x07/g, '\t')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Legacy PowerPoint .ppt -> text lines per slide (TextChars/TextBytes atoms). */
export function extractLegacyPptSlidesText(bytes: Uint8Array): string[][] {
  const streams = parseOle2Streams(bytes);
  const ppt = streams?.get('powerpoint document');
  if (!ppt || ppt.length < 16) return [];
  const view = new DataView(ppt.buffer, ppt.byteOffset, ppt.byteLength);
  const cp1252 = new TextDecoder('windows-1252');
  const slides: string[][] = [];
  // Walk records; RT_Slide (1006) starts a slide, text atoms 4000/4008 fill it.
  const walk = (start: number, end: number, current: { lines: string[] } | null) => {
    let pos = start;
    while (pos + 8 <= end) {
      const verInst = view.getUint16(pos, true);
      const type = view.getUint16(pos + 2, true);
      const len = view.getUint32(pos + 4, true);
      const bodyStart = pos + 8;
      const bodyEnd = Math.min(end, bodyStart + len);
      if (bodyEnd < bodyStart) break;
      const isContainer = (verInst & 0x000f) === 0x000f;
      if (type === 1006) {
        const slide = { lines: [] as string[] };
        slides.push(slide.lines);
        walk(bodyStart, bodyEnd, slide);
      } else if (isContainer) {
        walk(bodyStart, bodyEnd, current);
      } else if (current && (type === 4000 || type === 4008)) {
        const raw =
          type === 4000
            ? new TextDecoder('utf-16le').decode(ppt.subarray(bodyStart, bodyEnd - ((bodyEnd - bodyStart) % 2)))
            : cp1252.decode(ppt.subarray(bodyStart, bodyEnd));
        for (const line of raw.replace(/\r/g, '\n').split('\n')) {
          const clean = line.replace(/[\x00-\x08\x0e-\x1f]/g, '').trim();
          if (clean) current.lines.push(clean);
        }
      }
      pos = bodyEnd;
    }
  };
  walk(0, ppt.length, null);
  return slides.filter((s) => s.length > 0);
}
