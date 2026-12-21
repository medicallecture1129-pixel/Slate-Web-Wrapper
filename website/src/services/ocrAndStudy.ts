import { AppLanguage, PageAnnotation } from '../types/models';

export type StudyAction = 'SUMMARIZE' | 'TRANSLATE_BN_EN' | 'EXPLAIN_SIMPLE' | 'GENERATE_MCQ';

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
