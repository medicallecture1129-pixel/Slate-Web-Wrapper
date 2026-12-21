import { AppLanguage, PageAnnotation } from '../types/models';

export type StudyAction =
  | 'SUMMARIZE'
  | 'TRANSLATE_BN_EN'
  | 'EXPLAIN_SIMPLE'
  | 'GENERATE_MCQ'
  | 'FLASHCARDS'
  | 'KEYWORDS'
  | 'KEY_POINTS';

export interface McqItem {
  question: string;
  options: string[];
  answerIndex: number;
}

const SIMPLE_DICT: Record<string, string> = {
  abstract: 'সারসংক্ষেপ',
  analysis: 'বিশ্লেষণ',
  chapter: 'অধ্যায়',
  conclusion: 'উপসংহার',
  data: 'তথ্য',
  definition: 'সংজ্ঞা',
  document: 'নথি',
  energy: 'শক্তি',
  equation: 'সমীকরণ',
  example: 'উদাহরণ',
  experiment: 'পরীক্ষা',
  formula: 'সূত্র',
  function: 'ফাংশন',
  important: 'গুরুত্বপূর্ণ',
  introduction: 'ভূমিকা',
  law: 'নীতি / সূত্র',
  matter: 'পদার্থ',
  method: 'পদ্ধতি',
  molecule: 'অণু',
  atom: 'পরমাণু',
  note: 'নোট',
  notes: 'নোটসমূহ',
  page: 'পৃষ্ঠা',
  physics: 'পদার্থবিজ্ঞান',
  chemistry: 'রসায়ন',
  mathematics: 'গণিত',
  biology: 'জীববিজ্ঞান',
  question: 'প্রশ্ন',
  answer: 'উত্তর',
  result: 'ফলাফল',
  solution: 'সমাধান',
  summary: 'সারসংক্ষেপ',
  theorem: 'উপপাদ্য',
  theory: 'তত্ত্ব',
  force: 'বল',
  velocity: 'বেগ',
  mass: 'ভর',
  reaction: 'বিক্রিয়া',
  acid: 'অ্যাসিড',
  base: 'ক্ষার',
};

export function collectPageNotesText(annotations: PageAnnotation[]): string {
  const texts = annotations
    .filter((a) => a.text && a.text.trim().length > 0)
    .map((a) => a.text.trim());
  return texts.join('\n');
}

export function runOfflineStudyAssistant(
  action: StudyAction,
  sourceText: string,
  lang: AppLanguage,
): { output: string; mcqs: McqItem[] } {
  const clean = sourceText
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) {
    return {
      output:
        lang === 'BANGLA'
          ? 'এই পৃষ্ঠায় কোনো টেক্সট বা নোট পাওয়া যায়নি। প্রথমে পৃষ্ঠায় টেক্সট যোগ করুন বা OCR চালান।'
          : 'No readable text or notes found on this page. Add text annotations or run OCR first.',
      mcqs: [],
    };
  }

  const sentences = sourceText
    .split(/[\n।.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 6);

  if (action === 'SUMMARIZE') {
    const keyPoints = (sentences.length > 0 ? sentences : [clean]).slice(0, 6);
    const wordCount = clean.split(/\s+/).length;
    const header =
      lang === 'BANGLA'
        ? `পৃষ্ঠার সারসংক্ষেপ (${wordCount} শব্দ • অফলাইন বিশ্লেষণ):`
        : `Page Summary (${wordCount} words • Offline Analysis):`;
    const bullets = keyPoints.map((p, i) => `${i + 1}. ${p}`).join('\n');
    return { output: `${header}\n\n${bullets}`, mcqs: [] };
  }

  if (action === 'EXPLAIN_SIMPLE') {
    const top = sentences.slice(0, 5);
    const keywords = extractTopKeywords(clean, 6);
    if (lang === 'BANGLA') {
      const intro = 'সহজ ভাষায় মূল ধারণা:';
      const body = top.map((s) => `• ${s}`).join('\n');
      const kwLine = keywords.length > 0 ? `\n\nগুরুত্বপূর্ণ শব্দ: ${keywords.join(', ')}` : '';
      return { output: `${intro}\n\n${body}${kwLine}`, mcqs: [] };
    }
    const intro = 'Simplified Key Takeaways:';
    const body = top.map((s) => `• ${s}`).join('\n');
    const kwLine = keywords.length > 0 ? `\n\nKey terms: ${keywords.join(', ')}` : '';
    return { output: `${intro}\n\n${body}${kwLine}`, mcqs: [] };
  }

  if (action === 'TRANSLATE_BN_EN') {
    const isMostlyBangla = /[\u0980-\u09FF]/.test(clean);
    if (isMostlyBangla) {
      const reverseMap: Record<string, string> = {};
      Object.entries(SIMPLE_DICT).forEach(([en, bn]) => {
        reverseMap[bn] = en;
      });
      const words = clean.split(/\s+/);
      const translated = words
        .map((w) => {
          const stripped = w.replace(/[।,.;:!?]/g, '');
          return reverseMap[stripped] ? `${reverseMap[stripped]}` : w;
        })
        .join(' ');
      return {
        output:
          `[Bangla → English Glossary Assist]\n\nOriginal:\n${clean.slice(0, 500)}\n\nMapped Terms:\n${translated.slice(0, 500)}`,
        mcqs: [],
      };
    } else {
      const words = clean.split(/\s+/);
      const translated = words
        .map((w) => {
          const low = w.toLowerCase().replace(/[^a-z]/g, '');
          return SIMPLE_DICT[low] ? `${w} (${SIMPLE_DICT[low]})` : w;
        })
        .join(' ');
      return {
        output:
          `[English → বাংলা শব্দার্থ সহায়তা]\n\n${translated.slice(0, 900)}`,
        mcqs: [],
      };
    }
  }

  if (action === 'KEYWORDS') {
    const keywords = extractTopKeywords(clean, 20);
    const header = lang === 'BANGLA' ? 'গুরুত্বপূর্ণ শব্দ:' : 'Key terms:';
    return { output: `${header}\n${keywords.map((k, i) => `${i + 1}. ${k}`).join('\n')}`, mcqs: [] };
  }

  if (action === 'KEY_POINTS') {
    const points = extractKeyPoints(sourceText, 8);
    const header = lang === 'BANGLA' ? 'মূল পয়েন্ট:' : 'Key points:';
    return { output: `${header}\n${points.map((p) => `• ${p}`).join('\n')}`, mcqs: [] };
  }

  if (action === 'FLASHCARDS') {
    const cards = buildFlashcards(sourceText, 10);
    const formatted = cards
      .map((c, i) => `${i + 1}. Q: ${c.front}\n   A: ${c.back}`)
      .join('\n\n');
    return {
      output:
        formatted ||
        (lang === 'BANGLA' ? 'ফ্ল্যাশকার্ড বানানোর মতো টেক্সট পাওয়া যায়নি।' : 'Not enough text to build flashcards.'),
      mcqs: [],
    };
  }

  // GENERATE_MCQ
  const mcqs = buildOfflineMcqs(sentences.length > 0 ? sentences : [clean], lang);
  const formatted = mcqs
    .map(
      (q, i) =>
        `Q${i + 1}. ${q.question}\n` +
        q.options.map((opt, idx) => `   ${String.fromCharCode(65 + idx)}) ${opt}`).join('\n') +
        `\n   ${lang === 'BANGLA' ? 'সঠিক উত্তর' : 'Answer'}: ${String.fromCharCode(65 + q.answerIndex)}`,
    )
    .join('\n\n');
  return { output: formatted, mcqs };
}

function extractTopKeywords(text: string, limit: number): string[] {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was', 'were', 'have', 'has', 'had',
    'into', 'not', 'but', 'you', 'your', 'can', 'will', 'all', 'one', 'two', 'এবং', 'করে', 'হয়', 'থেকে', 'জন্য',
  ]);
  const counts = new Map<string, number>();
  for (const raw of text.split(/[\s,.;:!?()[\]{}"']+/) ) {
    const token = raw.trim();
    if (token.length < 3) continue;
    const low = token.toLowerCase();
    if (stop.has(low)) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([k]) => k);
}

function buildOfflineMcqs(sentences: string[], lang: AppLanguage): McqItem[] {
  const out: McqItem[] = [];
  const allWords = extractTopKeywords(sentences.join(' '), 16);

  for (let i = 0; i < Math.min(4, sentences.length); i++) {
    const s = sentences[i];
    const words = s.split(/\s+/).filter((w) => w.replace(/[.,!?।]/g, '').length >= 4);
    const target = words.find((w) => !/^\d+$/.test(w)) ?? words[0];
    if (!target) continue;
    const cleanTarget = target.replace(/[.,!?।]/g, '');
    const prompt = s.replace(target, '______');
    const distractors = allWords
      .filter((w) => w.toLowerCase() !== cleanTarget.toLowerCase())
      .slice(0, 3);
    while (distractors.length < 3) {
      distractors.push(lang === 'BANGLA' ? `বিকল্প ${distractors.length + 1}` : `Option ${distractors.length + 1}`);
    }
    const options = [cleanTarget, ...distractors];
    // deterministic rotation based on i
    const answerIndex = i % 4;
    if (answerIndex !== 0) {
      const tmp = options[answerIndex];
      options[answerIndex] = options[0];
      options[0] = tmp;
    }
    out.push({
      question:
        lang === 'BANGLA'
          ? `শূন্যস্থান পূরণ করুন: "${prompt}"`
          : `Fill in the blank: "${prompt}"`,
      options,
      answerIndex,
    });
  }

  if (out.length === 0) {
    out.push({
      question:
        lang === 'BANGLA'
          ? 'এই নথির মূল বিষয় কোনটি?'
          : 'Which statement best matches this note?',
      options: [
        sentences[0]?.slice(0, 60) || 'Primary concept from page',
        lang === 'BANGLA' ? 'সম্পর্কহীন তথ্য' : 'Unrelated hypothesis',
        lang === 'BANGLA' ? 'খালি পৃষ্ঠা' : 'Empty placeholder',
        lang === 'BANGLA' ? 'কোনোটিই নয়' : 'None of the above',
      ],
      answerIndex: 0,
    });
  }
  return out;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function speakText(text: string, lang: AppLanguage, rate = 1): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  window.speechSynthesis.cancel();
  if (!text.trim()) return false;
  const utter = new SpeechSynthesisUtterance(text.slice(0, 2000));
  utter.lang = /[\u0980-\u09FF]/.test(text) ? 'bn-BD' : lang === 'BANGLA' ? 'bn-BD' : 'en-US';
  utter.rate = Math.max(0.6, Math.min(2, rate));
  window.speechSynthesis.speak(utter);
  return true;
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function isVoiceDictationSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function startVoiceDictation(
  lang: AppLanguage,
  onTranscript: (text: string, isFinal: boolean) => void,
  onEnd: () => void,
  onError: (msg: string) => void,
): () => void {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) {
    onError(lang === 'BANGLA' ? 'এই ব্রাউজারে ভয়েস টাইপিং সাপোর্ট নেই' : 'Voice typing not supported in this browser');
    return () => {};
  }
  const rec = new Ctor();
  rec.lang = lang === 'BANGLA' ? 'bn-BD' : 'en-US';
  rec.continuous = true;
  rec.interimResults = true;
  rec.onresult = (ev: SpeechRecognitionEventLike) => {
    let interim = '';
    let finalText = '';
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    if (finalText) onTranscript(finalText.trim(), true);
    else if (interim) onTranscript(interim.trim(), false);
  };
  rec.onerror = (err: { error?: string }) => {
    onError(err.error ?? 'Speech recognition error');
  };
  rec.onend = () => onEnd();
  rec.start();
  return () => {
    try {
      rec.stop();
    } catch {
      // ignore
    }
  };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((err: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

/* ================================================================== */
/* OCR + study helpers + TTS controls                                  */
/* Ported intent from OcrAndAiService / PdfEditorViewModel:            */
/*  - Android used ML Kit (Latin) + Gemini Vision (Bengali). The web    */
/*    has no bundled OCR engine and no API key, so OCR here is:        */
/*    1) the PDF's embedded text layer when present (exact), else      */
/*    2) the browser Shape Detection TextDetector when available       */
/*       (Chrome/Android WebView), else an honest 'unavailable'.       */
/*    No text is ever fabricated.                                      */
/* ================================================================== */

export interface OcrResult {
  text: string;
  source: 'text-layer' | 'text-detector' | 'unavailable';
  /** Present when source is 'unavailable': why, for the UI to show. */
  reason?: string;
}

interface DetectedTextLike {
  rawValue?: string;
  boundingBox?: { x: number; y: number; width: number; height: number };
}

interface TextDetectorLike {
  detect: (source: CanvasImageSource) => Promise<DetectedTextLike[]>;
}

export function isBrowserOcrSupported(): boolean {
  return typeof window !== 'undefined' && 'TextDetector' in window;
}

export async function recognizeTextFromCanvas(canvas: HTMLCanvasElement): Promise<OcrResult> {
  const w = window as unknown as { TextDetector?: new () => TextDetectorLike };
  if (!w.TextDetector) {
    return {
      text: '',
      source: 'unavailable',
      reason:
        'This browser has no built-in OCR (TextDetector). Scanned pages need the Android app OCR or an AI key; embedded-text PDFs still work.',
    };
  }
  try {
    const detector = new w.TextDetector();
    const blocks = await detector.detect(canvas);
    const sorted = [...blocks].sort((a, b) => {
      const ay = a.boundingBox?.y ?? 0;
      const by = b.boundingBox?.y ?? 0;
      if (Math.abs(ay - by) > 12) return ay - by;
      return (a.boundingBox?.x ?? 0) - (b.boundingBox?.x ?? 0);
    });
    const text = sorted.map((b) => b.rawValue ?? '').filter(Boolean).join('\n').trim();
    return { text, source: 'text-detector' };
  } catch (err) {
    return {
      text: '',
      source: 'unavailable',
      reason: err instanceof Error ? err.message : 'OCR failed',
    };
  }
}

export async function recognizeTextFromImageDataUrl(dataUrl: string): Promise<OcrResult> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to decode image'));
    el.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d')!.drawImage(img, 0, 0);
  return recognizeTextFromCanvas(canvas);
}

/**
 * OCR one PDF page: exact text layer first; only rasterise + detect when the
 * page has no usable text (scanned page), mirroring the Android flow where
 * OCR text is saved per page for search/study.
 */
export async function recognizeTextFromPdfPage(
  pdfBytes: Uint8Array,
  pageIndex: number,
  opts?: { password?: string; widthPx?: number },
): Promise<OcrResult> {
  const { extractTextFromPdfPage, renderPdfPageToCanvas } = await import('./pdfEngine');
  const layerText = await extractTextFromPdfPage(pdfBytes, pageIndex).catch(() => '');
  if (layerText.trim().length >= 20) {
    return { text: layerText.trim(), source: 'text-layer' };
  }
  if (!isBrowserOcrSupported()) {
    return layerText.trim()
      ? { text: layerText.trim(), source: 'text-layer' }
      : {
          text: '',
          source: 'unavailable',
          reason:
            'Scanned page with no text layer, and this browser has no built-in OCR (TextDetector).',
        };
  }
  const canvas = document.createElement('canvas');
  await renderPdfPageToCanvas(pdfBytes, pageIndex, canvas, opts?.widthPx ?? 1700, false, {
    password: opts?.password,
  });
  const detected = await recognizeTextFromCanvas(canvas);
  if (detected.text.trim()) return detected;
  return layerText.trim() ? { text: layerText.trim(), source: 'text-layer' } : detected;
}

export async function recognizeTextFromPdf(
  pdfBytes: Uint8Array,
  opts?: {
    password?: string;
    pageIndices?: number[];
    onProgress?: (done: number, total: number) => void;
  },
): Promise<Record<number, OcrResult>> {
  const { getPdfInfo } = await import('./pdfEngine');
  const info = await getPdfInfo(pdfBytes, opts?.password);
  const indices = opts?.pageIndices ?? Array.from({ length: info.pageCount }, (_, i) => i);
  const out: Record<number, OcrResult> = {};
  for (let n = 0; n < indices.length; n++) {
    out[indices[n]] = await recognizeTextFromPdfPage(pdfBytes, indices[n], opts);
    opts?.onProgress?.(n + 1, indices.length);
  }
  return out;
}

/* ---------------- Offline study extras ---------------------------------- */

export interface FlashcardDraft {
  front: string;
  back: string;
}

function splitSentences(text: string): string[] {
  return text
    .split(/[\n।.!?]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 6);
}

/** Extractive key points: sentences scored by keyword frequency. */
export function extractKeyPoints(text: string, limit = 8): string[] {
  const sentences = splitSentences(text);
  if (sentences.length <= limit) return sentences;
  const keywords = new Set(extractTopKeywords(text, 24).map((k) => k.toLowerCase()));
  const scored = sentences.map((sentence, index) => {
    const words = sentence.toLowerCase().split(/[\s,.;:!?()[\]{}"']+/).filter(Boolean);
    const hits = words.filter((w) => keywords.has(w)).length;
    const score = hits / Math.sqrt(Math.max(4, words.length)) + (index < 3 ? 0.35 : 0);
    return { sentence, index, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .sort((a, b) => a.index - b.index)
    .map((s) => s.sentence);
}

export function extractKeywords(text: string, limit = 20): string[] {
  return extractTopKeywords(text, limit);
}

/** Definition-style flashcards from "X is/means/refers to Y" sentences. */
export function buildFlashcards(text: string, limit = 10): FlashcardDraft[] {
  const cards: FlashcardDraft[] = [];
  const seen = new Set<string>();
  for (const sentence of splitSentences(text)) {
    if (cards.length >= limit) break;
    const match =
      /^(.{2,60}?)\s+(?:is|are|means|refers to|defined as|হলো|হচ্ছে|বলে)\s+(.+)$/i.exec(sentence);
    if (match) {
      const front = match[1].replace(/^(the|a|an)\s+/i, '').trim();
      const key = front.toLowerCase();
      if (front.length >= 2 && !seen.has(key)) {
        seen.add(key);
        cards.push({ front: `What is ${front}?`, back: sentence });
        continue;
      }
    }
    // Colon definitions: "Term: explanation"
    const colon = /^([^:：]{2,50})[:：]\s*(.{10,})$/.exec(sentence);
    if (colon && !seen.has(colon[1].trim().toLowerCase())) {
      seen.add(colon[1].trim().toLowerCase());
      cards.push({ front: colon[1].trim(), back: colon[2].trim() });
    }
  }
  if (!cards.length) {
    for (const point of extractKeyPoints(text, Math.min(limit, 5))) {
      const words = point.split(/\s+/);
      if (words.length > 6) {
        cards.push({
          front: `Complete: ${words.slice(0, 5).join(' ')} …`,
          back: point,
        });
      }
    }
  }
  return cards;
}

export function generateMcqsFromText(text: string, lang: AppLanguage, count = 4): McqItem[] {
  const sentences = splitSentences(text);
  return buildOfflineMcqs(sentences.length ? sentences : [text], lang).slice(0, count);
}

/* ---------------- TTS controls (speakText companion API) ---------------- */

export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  voiceURI?: string;
  onEnd?: () => void;
  onError?: (message: string) => void;
}

export function listSpeechVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function isSpeaking(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    (window.speechSynthesis.speaking || window.speechSynthesis.pending)
  );
}

export function pauseSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.pause();
  }
}

export function resumeSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.resume();
  }
}

/**
 * Long-text TTS: chunks into sentences (browsers cut off single long
 * utterances; Android capped at 3500 chars) and queues them in order.
 * speakText() above keeps its original short-text behaviour.
 */
export function speakLongText(text: string, lang: AppLanguage, opts?: SpeakOptions): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return false;
  window.speechSynthesis.cancel();
  const chunks: string[] = [];
  let current = '';
  for (const sentence of clean.split(/(?<=[।.!?])\s+/)) {
    if (current && (current + ' ' + sentence).length > 240) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
    while (current.length > 480) {
      chunks.push(current.slice(0, 480));
      current = current.slice(480);
    }
  }
  if (current) chunks.push(current);
  const voiceLang = /[\u0980-\u09FF]/.test(clean) ? 'bn-BD' : lang === 'BANGLA' ? 'bn-BD' : 'en-US';
  const voices = window.speechSynthesis.getVoices();
  const voice =
    voices.find((v) => v.voiceURI === opts?.voiceURI) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(voiceLang.slice(0, 2)));
  chunks.forEach((chunk, i) => {
    const utter = new SpeechSynthesisUtterance(chunk);
    utter.lang = voiceLang;
    if (voice) utter.voice = voice;
    utter.rate = Math.max(0.5, Math.min(2.5, opts?.rate ?? 1));
    utter.pitch = Math.max(0.5, Math.min(2, opts?.pitch ?? 1));
    if (i === chunks.length - 1) {
      utter.onend = () => opts?.onEnd?.();
      utter.onerror = (ev) => opts?.onError?.(ev.error ?? 'Speech error');
    }
    window.speechSynthesis.speak(utter);
  });
  return true;
}

export function downloadBytes(bytes: Uint8Array, filename: string, mimeType = 'application/pdf'): void {
  downloadBlob(new Blob([bytes as BlobPart], { type: mimeType }), filename);
}

/** Web Share API with file, falling back to a download. */
export async function shareBlob(blob: Blob, filename: string, title?: string): Promise<'shared' | 'downloaded'> {
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
    share?: (data: { files: File[]; title?: string }) => Promise<void>;
  };
  const file = new File([blob], filename, { type: blob.type });
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    await nav.share({ files: [file], title: title ?? filename });
    return 'shared';
  }
  downloadBlob(blob, filename);
  return 'downloaded';
}
