import React, { useMemo, useState } from 'react';
import { ArrowLeft, FileText, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { GlobalSearchHit } from '../types/models';
import { formatFileSize } from '../services/db';

export function GlobalSearchScreen({ onClose }: { onClose: () => void }) {
  const {
    resolvedTheme,
    strings,
    documents,
    tags,
    docTagRefs,
    pageOcrList,
    openDocumentEditor,
  } = useApp();
  const [query, setQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'TITLE' | 'OCR' | 'NOTE' | 'TAG'>('ALL');

  const hits = useMemo<GlobalSearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const out: GlobalSearchHit[] = [];
    const activeDocs = documents.filter((d) => !d.deletedAt);

    for (const doc of activeDocs) {
      if ((sourceFilter === 'ALL' || sourceFilter === 'TITLE') && doc.name.toLowerCase().includes(q)) {
        out.push({ document: doc, pageIndex: null, matchSnippet: doc.name, matchSource: 'TITLE' });
      }
      if ((sourceFilter === 'ALL' || sourceFilter === 'NOTE') && doc.notes.toLowerCase().includes(q)) {
        out.push({ document: doc, pageIndex: null, matchSnippet: doc.notes, matchSource: 'NOTE' });
      }
      if (sourceFilter === 'ALL' || sourceFilter === 'TAG') {
        const docTagIds = docTagRefs.filter((r) => r.documentId === doc.id).map((r) => r.tagId);
        const matchedTags = tags.filter((t) => docTagIds.includes(t.id) && t.name.toLowerCase().includes(q));
        for (const mt of matchedTags) {
          out.push({ document: doc, pageIndex: null, matchSnippet: `#${mt.name}`, matchSource: 'TAG' });
        }
      }
      if (sourceFilter === 'ALL' || sourceFilter === 'OCR') {
        const ocrHits = pageOcrList.filter(
          (o) => o.documentId === doc.id && o.extractedText.toLowerCase().includes(q),
        );
        for (const o of ocrHits) {
          const idx = o.extractedText.toLowerCase().indexOf(q);
          const snippet = o.extractedText.slice(Math.max(0, idx - 35), idx + q.length + 55);
          out.push({ document: doc, pageIndex: o.pageIndex, matchSnippet: snippet, matchSource: 'OCR' });
        }
      }
    }
    return out;
  }, [query, sourceFilter, documents, docTagRefs, tags, pageOcrList]);

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-hidden"
      style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}
    >
      <header
        className="flex items-center gap-2 px-4 py-3 border-b backdrop-blur-xl"
        style={{ background: resolvedTheme.dockBg, borderColor: resolvedTheme.dockBorder }}
      >
        <button type="button" onClick={onClose} className="p-2 rounded-xl hover:opacity-80">
          <ArrowLeft size={18} />
        </button>
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-2.5 opacity-60" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={strings.searchPlaceholder}
            className="w-full pl-9 pr-4 py-2 rounded-xl text-sm border outline-none"
            style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
          />
        </div>
      </header>

      <div className="flex gap-1.5 px-4 py-2 border-b overflow-x-auto" style={{ borderColor: resolvedTheme.border }}>
        {(['ALL', 'TITLE', 'OCR', 'NOTE', 'TAG'] as const).map((src) => (
          <button
            key={src}
            type="button"
            onClick={() => setSourceFilter(src)}
            className="px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap"
            style={{
              background: sourceFilter === src ? resolvedTheme.accent : resolvedTheme.surface2,
              color: sourceFilter === src ? resolvedTheme.accentFg : resolvedTheme.text,
            }}
          >
            {src}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 max-w-4xl w-full mx-auto space-y-2.5">
        {!query.trim() ? (
          <div className="text-center py-12 text-sm opacity-65">{strings.searchPlaceholder}</div>
        ) : hits.length === 0 ? (
          <div className="text-center py-12 text-sm opacity-65">No matches found</div>
        ) : (
          hits.map((h, i) => (
            <button
              key={`${h.document.id}_${h.matchSource}_${i}`}
              type="button"
              onClick={() => openDocumentEditor(h.document.id, h.pageIndex ?? 0)}
              className="w-full flex items-center gap-3 p-3 border text-left hover:scale-[1.005] transition"
              style={{
                background: resolvedTheme.surface,
                borderColor: resolvedTheme.border,
                borderRadius: resolvedTheme.preset.radii.cardPx,
              }}
            >
              <FileText size={18} style={{ color: resolvedTheme.accent }} className="shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm truncate">{h.document.name}</span>
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                    style={{ background: resolvedTheme.dockActiveBg, color: resolvedTheme.accent }}
                  >
                    {h.matchSource}
                    {h.pageIndex != null ? ` • P.${h.pageIndex + 1}` : ''}
                  </span>
                </div>
                <div className="text-xs opacity-75 truncate mt-0.5">{h.matchSnippet}</div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export function RecycleBinScreen({ onClose }: { onClose: () => void }) {
  const {
    resolvedTheme,
    strings,
    deletedDocuments,
    restoreDocuments,
    permanentlyDeleteDocuments,
    emptyRecycleBin,
  } = useApp();

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col overflow-hidden"
      style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}
    >
      <header
        className="flex items-center justify-between px-4 py-3 border-b backdrop-blur-xl"
        style={{ background: resolvedTheme.dockBg, borderColor: resolvedTheme.dockBorder }}
      >
        <div className="flex items-center gap-2">
          <button type="button" onClick={onClose} className="p-2 rounded-xl hover:opacity-80">
            <ArrowLeft size={18} />
          </button>
          <h2 className="font-bold text-base">{strings.recycleBin}</h2>
        </div>
        {deletedDocuments.length > 0 && (
          <button
            type="button"
            onClick={emptyRecycleBin}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 text-white flex items-center gap-1.5"
          >
            <Trash2 size={14} /> {strings.emptyRecycleBin}
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto p-4 max-w-4xl w-full mx-auto space-y-2.5">
        {deletedDocuments.length === 0 ? (
          <div className="text-center py-14 text-sm opacity-65">Recycle Bin is empty</div>
        ) : (
          deletedDocuments.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between gap-3 p-3 border"
              style={{
                background: resolvedTheme.surface,
                borderColor: resolvedTheme.border,
                borderRadius: resolvedTheme.preset.radii.cardPx,
              }}
            >
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm truncate">{doc.name}</div>
                <div className="text-xs opacity-70 tabular-nums">
                  {strings.pagesCount(doc.pageCount)} • {formatFileSize(doc.sizeBytes)} • Deleted{' '}
                  {new Date(doc.deletedAt || doc.updatedAt).toLocaleDateString()}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => restoreDocuments([doc.id])}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1"
                  style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
                >
                  <RotateCcw size={13} /> {strings.restore}
                </button>
                <button
                  type="button"
                  onClick={() => permanentlyDeleteDocuments([doc.id])}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-500"
                >
                  {strings.deleteForever}
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
