import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  FileText,
  Layers,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Star,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatFileSize, todayDateKey } from '../services/db';

export function RecentScreen() {
  const {
    resolvedTheme,
    strings,
    recentDocuments,
    studySessions,
    flashcards,
    openDocumentEditor,
    updateFlashcardStatus,
    addFlashcard,
    toggleFavoriteDocument,
  } = useApp();

  // Pomodoro state
  const [pomSeconds, setPomSeconds] = useState(25 * 60);
  const [pomRunning, setPomRunning] = useState(false);
  const [pomMode, setPomMode] = useState<'FOCUS' | 'BREAK'>('FOCUS');

  useEffect(() => {
    if (!pomRunning) return;
    const t = setInterval(() => {
      setPomSeconds((s) => {
        if (s <= 1) {
          setPomRunning(false);
          const nextMode = pomMode === 'FOCUS' ? 'BREAK' : 'FOCUS';
          setPomMode(nextMode);
          return nextMode === 'FOCUS' ? 25 * 60 : 5 * 60;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [pomRunning, pomMode]);

  // Flashcards deck
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [newQ, setNewQ] = useState('');
  const [newA, setNewA] = useState('');
  const [addingCard, setAddingCard] = useState(false);

  const activeCard = flashcards[cardIdx % Math.max(1, flashcards.length)];

  // 7-day study chart data
  const weeklyStats = useMemo(() => {
    const days: Array<{ key: string; label: string; minutes: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const ts = Date.now() - i * 86400 * 1000;
      const key = todayDateKey(ts);
      const label = new Date(ts).toLocaleDateString(undefined, { weekday: 'short' });
      const totalSec = studySessions
        .filter((s) => s.dateKey === key)
        .reduce((acc, s) => acc + s.durationSeconds, 0);
      days.push({ key, label, minutes: Math.round(totalSec / 60) });
    }
    return days;
  }, [studySessions]);

  const maxMin = Math.max(15, ...weeklyStats.map((d) => d.minutes));

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-6xl mx-auto">
      {/* Study Tools Row: Pomodoro + Weekly Progress + Flashcards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Pomodoro Timer */}
        <div
          className="p-4 border shadow-sm flex flex-col justify-between"
          style={{
            background: resolvedTheme.surface,
            borderColor: resolvedTheme.border,
            borderRadius: resolvedTheme.preset.radii.cardPx,
          }}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold flex items-center gap-2">
              <Clock size={16} style={{ color: resolvedTheme.accent }} />
              {strings.pomodoroTimer}
            </span>
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-md"
              style={{ background: resolvedTheme.dockActiveBg, color: resolvedTheme.accent }}
            >
              {pomMode}
            </span>
          </div>
          <div className="text-4xl font-mono font-extrabold text-center py-4 tabular-nums">
            {String(Math.floor(pomSeconds / 60)).padStart(2, '0')}:
            {String(pomSeconds % 60).padStart(2, '0')}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPomRunning((r) => !r)}
              className="flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              {pomRunning ? <Pause size={14} /> : <Play size={14} />}
              {pomRunning ? strings.pauseTimer : strings.startTimer}
            </button>
            <button
              type="button"
              onClick={() => {
                setPomRunning(false);
                setPomSeconds(pomMode === 'FOCUS' ? 25 * 60 : 5 * 60);
              }}
              className="px-3 py-2 rounded-xl text-xs font-semibold"
              style={{ background: resolvedTheme.surface2 }}
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>

        {/* Weekly Study Progress */}
        <div
          className="p-4 border shadow-sm flex flex-col justify-between"
          style={{
            background: resolvedTheme.surface,
            borderColor: resolvedTheme.border,
            borderRadius: resolvedTheme.preset.radii.cardPx,
          }}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-bold flex items-center gap-2">
              <BookOpen size={16} style={{ color: resolvedTheme.accent }} />
              {strings.studyProgress}
            </span>
            <span className="text-xs font-semibold tabular-nums" style={{ color: resolvedTheme.muted }}>
              {weeklyStats.reduce((a, d) => a + d.minutes, 0)}m / 7d
            </span>
          </div>
          <div className="flex items-end justify-between gap-2 h-28 pt-2">
            {weeklyStats.map((d) => {
              const pct = Math.max(8, Math.round((d.minutes / maxMin) * 100));
              return (
                <div key={d.key} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <span className="text-[10px] tabular-nums opacity-70">{d.minutes}m</span>
                  <div
                    className="w-full max-w-[26px] rounded-t-md transition-all"
                    style={{
                      height: `${pct}%`,
                      background: d.minutes > 0 ? resolvedTheme.accent : resolvedTheme.surface2,
                    }}
                  />
                  <span className="text-[10px] font-semibold opacity-75">{d.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Interactive Flashcards */}
        <div
          className="p-4 border shadow-sm flex flex-col justify-between"
          style={{
            background: resolvedTheme.surface,
            borderColor: resolvedTheme.border,
            borderRadius: resolvedTheme.preset.radii.cardPx,
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-bold flex items-center gap-2">
              <Layers size={16} style={{ color: resolvedTheme.accent }} />
              {strings.flashcards} ({flashcards.length})
            </span>
            <button
              type="button"
              onClick={() => setAddingCard((v) => !v)}
              className="p-1.5 rounded-lg"
              style={{ background: resolvedTheme.surface2 }}
            >
              <Plus size={14} />
            </button>
          </div>

          {addingCard ? (
            <div className="space-y-2 text-xs">
              <input
                type="text"
                placeholder="Question"
                value={newQ}
                onChange={(e) => setNewQ(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
              />
              <input
                type="text"
                placeholder="Answer"
                value={newA}
                onChange={(e) => setNewA(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newQ.trim() || !newA.trim()) return;
                  await addFlashcard({
                    documentId: recentDocuments[0]?.id || 'general',
                    pageIndex: 0,
                    question: newQ.trim(),
                    answer: newA.trim(),
                    status: 'NEW',
                    nextReviewAt: Date.now(),
                  });
                  setNewQ('');
                  setNewA('');
                  setAddingCard(false);
                }}
                className="w-full py-1.5 rounded-lg font-bold"
                style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
              >
                {strings.save}
              </button>
            </div>
          ) : activeCard ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="w-full min-h-[76px] p-3 rounded-xl text-xs font-semibold text-center flex items-center justify-center border"
                style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
              >
                {flipped ? activeCard.answer : activeCard.question}
              </button>
              <div className="flex gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    updateFlashcardStatus(activeCard.id, 'UNKNOWN');
                    setFlipped(false);
                    setCardIdx((i) => i + 1);
                  }}
                  className="flex-1 py-1.5 rounded-lg font-semibold bg-rose-500/15 text-rose-500"
                >
                  {strings.dontKnow}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateFlashcardStatus(activeCard.id, 'KNOWN');
                    setFlipped(false);
                    setCardIdx((i) => i + 1);
                  }}
                  className="flex-1 py-1.5 rounded-lg font-semibold bg-emerald-500/15 text-emerald-500"
                >
                  {strings.knowIt}
                </button>
              </div>
            </div>
          ) : (
            <div className="text-xs text-center py-6 opacity-65">
              Tap + or use Study Assistant to create flashcards
            </div>
          )}
        </div>
      </div>

      {/* Recent Files List */}
      <section className="space-y-3">
        <h2 className="text-base font-bold">{strings.recentFiles}</h2>
        {recentDocuments.length === 0 ? (
          <div className="text-sm opacity-65 py-10 text-center">{strings.emptyFolderTitle}</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentDocuments.map((doc) => (
              <div
                key={doc.id}
                onClick={() => openDocumentEditor(doc.id, doc.lastOpenedPage)}
                className="flex items-center gap-3 p-3 border cursor-pointer hover:scale-[1.01] transition"
                style={{
                  background: resolvedTheme.surface,
                  borderColor: resolvedTheme.border,
                  borderRadius: resolvedTheme.preset.radii.cardPx,
                }}
              >
                <div className="w-12 h-16 rounded-lg overflow-hidden bg-slate-100 shrink-0 flex items-center justify-center border">
                  {doc.thumbDataUrl ? (
                    <img src={doc.thumbDataUrl} alt={doc.name} className="w-full h-full object-cover" />
                  ) : (
                    <FileText size={20} className="text-slate-500" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-sm truncate">{doc.name}</div>
                  <div className="text-xs opacity-70 tabular-nums mt-0.5">
                    {strings.pagesCount(doc.pageCount)} • {formatFileSize(doc.sizeBytes)}
                  </div>
                  <div className="text-[11px] opacity-60 mt-0.5">
                    {new Date(doc.lastOpenedAt).toLocaleDateString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavoriteDocument(doc.id);
                  }}
                  className="p-1.5 rounded-lg"
                >
                  <Star
                    size={16}
                    className={doc.isFavorite ? 'text-amber-400 fill-amber-400' : 'opacity-45'}
                  />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function FavoritesScreen() {
  const {
    resolvedTheme,
    strings,
    favoriteDocuments,
    openDocumentEditor,
    toggleFavoriteDocument,
  } = useApp();

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-6xl mx-auto">
      <h2 className="text-lg font-bold flex items-center gap-2">
        <Star size={18} className="text-amber-400 fill-amber-400" />
        {strings.navFavorites}
      </h2>
      {favoriteDocuments.length === 0 ? (
        <div
          className="p-10 text-center border rounded-2xl text-sm opacity-70"
          style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border }}
        >
          {strings.emptyFolderTitle}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {favoriteDocuments.map((doc) => (
            <div
              key={doc.id}
              onClick={() => openDocumentEditor(doc.id, doc.lastOpenedPage)}
              className="p-2.5 border cursor-pointer hover:scale-[1.01] transition flex flex-col gap-2"
              style={{
                background: resolvedTheme.surface,
                borderColor: resolvedTheme.border,
                borderRadius: resolvedTheme.preset.radii.cardPx,
              }}
            >
              <div className="relative aspect-[3/4] rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center">
                {doc.thumbDataUrl ? (
                  <img src={doc.thumbDataUrl} alt={doc.name} className="w-full h-full object-cover" />
                ) : (
                  <FileText size={28} className="text-slate-400" />
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavoriteDocument(doc.id);
                  }}
                  className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/50 text-amber-400"
                >
                  <Star size={14} className="fill-amber-400" />
                </button>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{doc.name}</div>
                <div className="text-[11px] opacity-65 tabular-nums">
                  {strings.pagesCount(doc.pageCount)} • {formatFileSize(doc.sizeBytes)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
