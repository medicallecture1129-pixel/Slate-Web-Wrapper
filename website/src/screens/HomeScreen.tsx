import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  Camera,
  CheckSquare,
  ChevronRight,
  Copy,
  Download,
  FilePlus,
  FileText,
  Folder,
  FolderInput,
  FolderPlus,
  Grid,
  Home,
  ImagePlus,
  List,
  Lock,
  Merge,
  Palette,
  RefreshCw,
  Mic,
  LayoutGrid,
  MoreVertical,
  Pin,
  Plus,
  Presentation,
  Scissors,
  Search,
  Square,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DocumentEntity, FolderEntity } from '../types/models';
import { FolderColorPalette } from '../theme/themes';
import { formatFileSize } from '../services/db';
import { CreateBlankPdfModal } from '../components/EditorAndHomeDialogs';
import { PinPromptModal } from './SplashAndLockScreen';

export function HomeScreen() {
  const {
    resolvedTheme,
    strings,
    folders,
    documents,
    deletedDocuments,
    tags,
    docTagRefs,
    currentFolderId,
    setCurrentFolderId,
    smartFilter,
    setSmartFilter,
    selectedTagFilterId,
    setSelectedTagFilterId,
    sortField,
    setSortField,
    sortOrder,
    setSortOrder,
    isGridView,
    setIsGridView,
    unlockedFolders,
    unlockFolderWithPin,
    setOverlayScreen,
    setActiveTab,
    openDocumentEditor,
    createFolder,
    renameFolder,
    updateFolderColor,
    togglePinFolder,
    toggleLockFolder,
    deleteFolder,
    createNotebookOrWhiteboard,
    importExternalFiles,
    createPdfFromCapturedImages,
    renameDocument,
    moveDocuments,
    duplicateDocument,
    toggleFavoriteDocument,
    updateDocumentMeta,
    softDeleteDocuments,
    createTag,
    toggleDocumentTag,
    mergeSelectedDocuments,
    splitDocumentByRangesAction,
    downloadDocumentPdf,
    downloadDocumentSlatePackage,
    downloadDocumentImages,
    notify,
    refreshLibrary,
  } = useApp();

  const [plusMenuOpen, setPlusMenuOpen] = useState(false);
  const [blankModalOpen, setBlankModalOpen] = useState(false);
  const [blankWhiteboardMode, setBlankWhiteboardMode] = useState(false);

  const [multiSelect, setMultiSelect] = useState(false);
  const [selectedDocIds, setSelectedDocIds] = useState<Set<string>>(() => new Set());
  const [openMenuDocId, setOpenMenuDocId] = useState<string | null>(null);
  const [openMenuFolderId, setOpenMenuFolderId] = useState<string | null>(null);

  // Dialog states
  const [folderDialog, setFolderDialog] = useState<null | { mode: 'CREATE' | 'RENAME'; folder?: FolderEntity }>(null);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [folderColorInput, setFolderColorInput] = useState(FolderColorPalette[0]);

  const [renameDocModal, setRenameDocModal] = useState<DocumentEntity | null>(null);
  const [renameDocInput, setRenameDocInput] = useState('');

  const [moveModalDocIds, setMoveModalDocIds] = useState<string[] | null>(null);
  const [tagsNotesDoc, setTagsNotesDoc] = useState<DocumentEntity | null>(null);
  const [notesInput, setNotesInput] = useState('');
  const [newTagInput, setNewTagInput] = useState('');

  const [splitDocModal, setSplitDocModal] = useState<DocumentEntity | null>(null);
  const [splitRangeStr, setSplitRangeStr] = useState('1-1, 2-2');

  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [mergeName, setMergeName] = useState('Merged Study Notes');

  const [pinFolderPromptId, setPinFolderPromptId] = useState<string | null>(null);
  const [duplicateReportOpen, setDuplicateReportOpen] = useState(false);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);

  const importInputRef = useRef<HTMLInputElement | null>(null);
  const imgToPdfInputRef = useRef<HTMLInputElement | null>(null);

  // Breadcrumb path
  const breadcrumbs = useMemo(() => {
    const chain: FolderEntity[] = [];
    let cur = currentFolderId;
    while (cur) {
      const f = folders.find((x) => x.id === cur);
      if (!f) break;
      chain.unshift(f);
      cur = f.parentId;
    }
    return chain;
  }, [folders, currentFolderId]);

  const visibleFolders = useMemo(() => {
    if (smartFilter !== 'NONE') return [];
    return folders
      .filter((f) => f.parentId === currentFolderId)
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
  }, [folders, currentFolderId, smartFilter]);

  const visibleDocuments = useMemo(() => {
    const active = documents.filter((d) => !d.deletedAt);
    const weekAgo = Date.now() - 7 * 86400 * 1000;
    let list = active;
    if (smartFilter === 'SYNCED') {
      list = active.filter((d) => d.originType === 'WORKSPACE');
    } else if (smartFilter === 'EXTERNAL') {
      list = active.filter((d) => d.originType !== 'WORKSPACE');
    } else if (smartFilter === 'THIS_WEEK') {
      list = active.filter((d) => d.lastOpenedAt >= weekAgo);
    } else if (smartFilter === 'FAVORITES') {
      list = active.filter((d) => d.isFavorite);
    } else if (smartFilter === 'LARGE_FILES') {
      list = active.filter((d) => d.sizeBytes >= 500 * 1024);
    } else if (smartFilter === 'BY_TAG' && selectedTagFilterId) {
      const matchingIds = new Set(
        docTagRefs.filter((r) => r.tagId === selectedTagFilterId).map((r) => r.documentId),
      );
      list = active.filter((d) => matchingIds.has(d.id));
    } else {
      list = active.filter((d) => d.folderId === currentFolderId);
    }

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'NAME') cmp = a.name.localeCompare(b.name);
      else if (sortField === 'SIZE') cmp = a.sizeBytes - b.sizeBytes;
      else cmp = a.updatedAt - b.updatedAt;
      return sortOrder === 'ASC' ? cmp : -cmp;
    });
  }, [documents, smartFilter, selectedTagFilterId, docTagRefs, currentFolderId, sortField, sortOrder]);

  const duplicateGroups = useMemo(() => {
    const map = new Map<string, DocumentEntity[]>();
    for (const d of documents.filter((x) => !x.deletedAt)) {
      const key = `${d.name.toLowerCase()}::${d.pageCount}`;
      const arr = map.get(key) ?? [];
      arr.push(d);
      map.set(key, arr);
    }
    return Array.from(map.values()).filter((g) => g.length > 1);
  }, [documents]);

  const handleFolderClick = (f: FolderEntity) => {
    if (f.isLocked && !unlockedFolders.has(f.id)) {
      setPinFolderPromptId(f.id);
      return;
    }
    setSmartFilter('NONE');
    setCurrentFolderId(f.id);
  };

  const toggleDocSelection = (id: string) => {
    setSelectedDocIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div>
      {/* Android TopAppBar: surface bar, titleLarge title, icon-only actions */}
      <header
        className="sticky top-0 z-20 border-b"
        style={{ background: resolvedTheme.isDark ? 'rgba(20,18,12,0.97)' : resolvedTheme.surface, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center h-[62px] pl-4 pr-1.5">
          <h1 className="flex-1 text-[21px] leading-[26px] font-medium truncate">{strings.homeTitle}</h1>
          <button type="button" aria-label="Rescan workspace" onClick={() => void refreshLibrary()}
            className="w-11 h-11 flex items-center justify-center rounded-full active:scale-95">
            <RefreshCw size={23} color="#2DD4BF" />
          </button>
          <button type="button" aria-label="Search" onClick={() => setOverlayScreen('SEARCH')}
            className="w-11 h-11 flex items-center justify-center rounded-full active:scale-95">
            <Search size={24} color="#38BDF8" />
          </button>
          <button type="button" aria-label="Theme Store" onClick={() => setOverlayScreen('THEME_STORE')}
            className="w-11 h-11 flex items-center justify-center rounded-full active:scale-95">
            <Palette size={24} color="#C084FC" />
          </button>
          <button type="button" aria-label={isGridView ? strings.listView : strings.gridView}
            onClick={() => setIsGridView(!isGridView)}
            className="w-11 h-11 flex items-center justify-center rounded-full active:scale-95">
            {isGridView ? <LayoutGrid size={23} color="#F5F0E1" /> : <Grid size={23} color="#F5F0E1" />}
          </button>
          <div className="relative">
            <button type="button" aria-label="Sort" onClick={() => setSortMenuOpen((v) => !v)}
              className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-black/5">
              <ArrowDownUp size={23} color="#F5F0E1" />
            </button>
            {sortMenuOpen && (
              <div className="absolute right-0 top-11 z-30 w-56 rounded-xl p-1.5 shadow-2xl border text-sm space-y-0.5"
                style={{ background: resolvedTheme.solidPopupBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}>
                {([
                  [`${strings.sortName} (A-Z)`, 'NAME', 'ASC'],
                  [`${strings.sortName} (Z-A)`, 'NAME', 'DESC'],
                  [`${strings.sortDate} (${strings.descending})`, 'DATE', 'DESC'],
                  [`${strings.sortDate} (${strings.ascending})`, 'DATE', 'ASC'],
                  [`${strings.sortSize} (${strings.descending})`, 'SIZE', 'DESC'],
                ] as const).map(([lbl, f, o]) => (
                  <button key={lbl} type="button"
                    onClick={() => { setSortField(f); setSortOrder(o); setSortMenuOpen(false); }}
                    className="w-full text-left px-3 py-2 rounded-lg hover:bg-black/10"
                    style={sortField === f && sortOrder === o ? { color: resolvedTheme.accent, fontWeight: 700 } : undefined}>
                    {lbl}
                  </button>
                ))}
                <button type="button" onClick={() => { setSortMenuOpen(false); setDuplicateReportOpen(true); }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-black/10">
                  {strings.duplicateCheck}
                </button>
                <button type="button"
                  onClick={() => { setSortMenuOpen(false); setMultiSelect((m) => !m); setSelectedDocIds(new Set()); }}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-black/10">
                  {multiSelect ? strings.doneLabel : 'Select'}
                </button>
              </div>
            )}
          </div>
          <button type="button" aria-label="Voice search" onClick={() => setOverlayScreen('SEARCH')}
            className="w-11 h-11 flex items-center justify-center rounded-full active:scale-95">
            <Mic size={24} color="#FB7185" />
          </button>
          <button type="button" aria-label={strings.recycleBin} onClick={() => setOverlayScreen('RECYCLE_BIN')}
            className="w-11 h-11 flex items-center justify-center rounded-full active:scale-95">
            <Trash2 size={23} color="#F87171" />
          </button>
        </div>
      </header>

      <div className="px-[14px] space-y-2.5 pb-32 pt-2">
      {/* Multi-select action bar */}
      {multiSelect && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl border"
          style={{ background: resolvedTheme.dockBg, borderColor: resolvedTheme.dockBorder }}
        >
          <span className="text-xs font-bold px-2 tabular-nums">
            {strings.selectedCount(selectedDocIds.size)}
          </span>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <button
              type="button"
              disabled={selectedDocIds.size < 2}
              onClick={() => setMergeModalOpen(true)}
              className="px-3 py-1.5 rounded-xl font-bold flex items-center gap-1 disabled:opacity-40"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              <Merge size={13} /> {strings.mergePdfs}
            </button>
            <button
              type="button"
              disabled={selectedDocIds.size === 0}
              onClick={() => setMoveModalDocIds(Array.from(selectedDocIds))}
              className="px-3 py-1.5 rounded-xl font-semibold disabled:opacity-40 flex items-center gap-1"
              style={{ background: resolvedTheme.surface2 }}
            >
              <FolderInput size={13} /> {strings.move}
            </button>
            <button
              type="button"
              disabled={selectedDocIds.size === 0}
              onClick={async () => {
                await softDeleteDocuments(Array.from(selectedDocIds));
                setSelectedDocIds(new Set());
                setMultiSelect(false);
              }}
              className="px-3 py-1.5 rounded-xl font-semibold bg-rose-500/15 text-rose-500 disabled:opacity-40 flex items-center gap-1"
            >
              <Trash2 size={13} /> {strings.delete}
            </button>
          </div>
        </div>
      )}

      {/* Smart Folders Quick Strip — Android chip order and colours */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1 -mx-3 px-3">
        {([
          ['NONE', strings.filterAll],
          ['SYNCED', strings.filterSynced],
          ['EXTERNAL', strings.filterExternal],
          ['THIS_WEEK', strings.smartThisWeek],
          ['FAVORITES', strings.smartFavorites],
          ['LARGE_FILES', strings.smartLargeFiles],
        ] as const).map(([f, lbl]) => {
          const selected = f === 'NONE'
            ? smartFilter === 'NONE' && currentFolderId === null
            : smartFilter === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => {
                if (f === 'NONE') { setSmartFilter('NONE'); setCurrentFolderId(null); }
                else setSmartFilter(f);
                setSelectedTagFilterId(null);
              }}
              className="px-4 h-[34px] rounded-full text-[14px] font-medium whitespace-nowrap border transition"
              style={{
                background: selected ? resolvedTheme.accent : resolvedTheme.surface,
                color: selected ? resolvedTheme.accentFg : resolvedTheme.muted,
                borderColor: selected ? resolvedTheme.accent : resolvedTheme.border,
              }}
            >
              {lbl}
            </button>
          );
        })}
        {tags.map((t) => {
          const selected = smartFilter === 'BY_TAG' && selectedTagFilterId === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => { setSmartFilter('BY_TAG'); setSelectedTagFilterId(t.id); }}
              className="px-4 h-[34px] rounded-full text-[14px] font-medium whitespace-nowrap border transition"
              style={{
                background: selected ? resolvedTheme.accent : resolvedTheme.surface,
                color: selected ? resolvedTheme.accentFg : resolvedTheme.muted,
                borderColor: selected ? resolvedTheme.accent : resolvedTheme.border,
              }}
            >
              #{t.name}
            </button>
          );
        })}
      </div>

      {/* Breadcrumb (Android: below chips, only inside a folder) */}
      {smartFilter === 'NONE' && (
        <div className="flex items-center gap-1 overflow-x-auto px-1 py-1 text-sm">
          <button type="button" onClick={() => setCurrentFolderId(null)}
            className="flex items-center gap-1.5 text-[14px] whitespace-nowrap" style={{ color: resolvedTheme.muted }}>
            <Folder size={15} color="#D4B059" fill="#D4B059" /> Slate
          </button>
          {breadcrumbs.map((b) => (
            <React.Fragment key={b.id}>
              <ChevronRight size={18} className="opacity-60 shrink-0" />
              <button type="button" onClick={() => setCurrentFolderId(b.id)}
                className="font-semibold whitespace-nowrap truncate max-w-[160px]"
                style={{ color: b.id === currentFolderId ? resolvedTheme.text : resolvedTheme.accent }}>
                {b.name}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Folders Section */}
      {visibleFolders.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex items-center gap-3"><h2 className="text-[14px] font-medium" style={{color:resolvedTheme.accent}}>Folders ({visibleFolders.length})</h2><div className="flex-1 h-px" style={{background:resolvedTheme.dockBorder}} /></div>
          <div className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-4 gap-[10px]">
            {visibleFolders.map((f) => (
              <div
                key={f.id}
                onClick={() => handleFolderClick(f)}
                className="relative px-3.5 h-[68px] border-[1.5px] cursor-pointer transition flex items-center justify-between gap-2"
                style={{
                  background: resolvedTheme.surface,
                  borderColor: resolvedTheme.border,
                  borderRadius: resolvedTheme.preset.radii.cardPx,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-[38px] h-[38px] rounded-[10px] flex items-center justify-center shrink-0"
                    style={{ background: `${f.colorHex}22`, color: f.colorHex }}
                  >
                    {f.isLocked ? <Lock size={18} /> : <Folder size={18} />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-base font-semibold truncate flex items-center gap-1">
                      {f.isPinned && <Pin size={14} style={{ color: resolvedTheme.secondary }} />}
                      <span className="truncate">{f.name}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuFolderId(openMenuFolderId === f.id ? null : f.id);
                  }}
                  className="p-1 rounded-lg hover:opacity-75"
                >
                  <span className="flex flex-col items-center gap-[3px] py-1" aria-hidden><span className="w-[5px] h-[5px] rounded-full bg-sky-400"/><span className="w-[5px] h-[5px] rounded-full bg-amber-400"/><span className="w-[5px] h-[5px] rounded-full bg-teal-300"/></span>
                </button>

                {openMenuFolderId === f.id && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute right-2 top-12 z-30 w-44 rounded-xl p-1.5 shadow-2xl border text-xs space-y-0.5"
                    style={{ background: resolvedTheme.solidPopupBg, borderColor: resolvedTheme.dockBorder }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuFolderId(null);
                        setFolderNameInput(f.name);
                        setFolderColorInput(f.colorHex);
                        setFolderDialog({ mode: 'RENAME', folder: f });
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-black/10"
                    >
                      {strings.rename} & {strings.changeColor}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuFolderId(null);
                        togglePinFolder(f.id);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-black/10"
                    >
                      {f.isPinned ? strings.unpinFolder : strings.pinFolder}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuFolderId(null);
                        toggleLockFolder(f.id);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-black/10"
                    >
                      {f.isLocked ? strings.unlockFolder : strings.lockFolder}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuFolderId(null);
                        deleteFolder(f.id);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                    >
                      {strings.delete}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Documents Section */}
      <section className="space-y-2.5">
        {visibleDocuments.length > 0 && (
          <div className="flex items-center gap-3 pt-1"><h2 className="text-[14px] font-medium" style={{color:resolvedTheme.accent}}>Documents ({visibleDocuments.length})</h2><div className="flex-1 h-px" style={{background:resolvedTheme.dockBorder}} /></div>
        )}

        {visibleDocuments.length === 0 && visibleFolders.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center gap-2.5 py-24 px-8">
            <FileText size={64} style={{ color: resolvedTheme.muted, opacity: 0.55 }} />
            <div className="text-base font-semibold">{strings.emptyFolderTitle}</div>
          </div>
        ) : visibleDocuments.length === 0 ? null : isGridView ? (
          <div className="grid grid-cols-2 md:grid-cols-3 2xl:grid-cols-4 gap-[10px]">
            {visibleDocuments.map((doc) => {
              const isSel = selectedDocIds.has(doc.id);
              const docTags = tags.filter((t) =>
                docTagRefs.some((r) => r.documentId === doc.id && r.tagId === t.id),
              );
              return (
                <div
                  key={doc.id}
                  onClick={() => (multiSelect ? toggleDocSelection(doc.id) : openDocumentEditor(doc.id, doc.lastOpenedPage))}
                  className="relative border-[1.5px] overflow-hidden cursor-pointer transition flex flex-col"
                  style={{
                    background: resolvedTheme.surface,
                    borderColor: isSel ? resolvedTheme.accent : resolvedTheme.border,
                    borderRadius: resolvedTheme.preset.radii.cardPx,
                  }}
                >
                  <div className="relative aspect-[1.28] overflow-hidden bg-[#111] flex items-center justify-center">
                    {doc.thumbDataUrl ? (
                      <img src={doc.thumbDataUrl} alt={doc.name} className="w-full h-full object-cover" />
                    ) : (
                      <FileText size={28} className="text-slate-400" />
                    )}

                    {multiSelect && (
                      <div className="absolute top-2 left-2 p-1 rounded-lg bg-white/90 text-slate-900 shadow">
                        {isSel ? <CheckSquare size={15} /> : <Square size={15} />}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavoriteDocument(doc.id);
                      }}
                      className="absolute top-2 right-2 w-8 h-8 flex items-center justify-center rounded-full bg-black/55 text-white"
                    >
                      <Star size={17} className={doc.isFavorite ? 'text-amber-400 fill-amber-400' : 'text-amber-400'} />
                    </button>
                  </div>

                  <div className="flex items-start justify-between gap-1 px-3 pt-2.5 pb-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-medium truncate">{doc.name}</div>
                      <div className="text-[12px] tabular-nums truncate" style={{ color: resolvedTheme.muted }}>
                        {doc.pageCount} pages • {formatFileSize(doc.sizeBytes)} • {new Date(doc.updatedAt).toLocaleDateString('en-GB',{day:'numeric',month:'short'})}
                      </div>
                      <div className="flex gap-1.5 mt-1.5">
                        <span className="px-2 py-[2px] rounded-md text-[11px] border" style={{ color:'#34D399', borderColor:'rgba(52,211,153,.55)', background:'rgba(52,211,153,.10)' }}>Synced</span>
                        <span className="px-2 py-[2px] rounded-md text-[11px] border" style={{ color:'#38BDF8', borderColor:'rgba(56,189,248,.55)', background:'rgba(56,189,248,.10)' }}>Vector</span>
                      </div>
                      {docTags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {docTags.slice(0, 2).map((t) => (
                            <span
                              key={t.id}
                              className="px-1.5 py-0.5 rounded text-[9px] font-bold text-white"
                              style={{ background: t.colorHex }}
                            >
                              {t.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setOpenMenuDocId(openMenuDocId === doc.id ? null : doc.id);
                      }}
                      className="p-1 rounded-lg hover:opacity-75"
                    >
                      <span className="flex flex-col items-center gap-[3px] py-1" aria-hidden><span className="w-[5px] h-[5px] rounded-full bg-sky-400"/><span className="w-[5px] h-[5px] rounded-full bg-amber-400"/><span className="w-[5px] h-[5px] rounded-full bg-teal-300"/></span>
                    </button>
                  </div>

                  {openMenuDocId === doc.id && (
                    <DocumentContextMenu
                      doc={doc}
                      onClose={() => setOpenMenuDocId(null)}
                      onRename={() => {
                        setRenameDocModal(doc);
                        setRenameDocInput(doc.name);
                      }}
                      onMove={() => setMoveModalDocIds([doc.id])}
                      onDuplicate={() => duplicateDocument(doc.id)}
                      onTagsNotes={() => {
                        setTagsNotesDoc(doc);
                        setNotesInput(doc.notes);
                      }}
                      onSplit={() => setSplitDocModal(doc)}
                      onDownloadPdf={() => downloadDocumentPdf(doc.id)}
                      onDownloadSlate={() => downloadDocumentSlatePackage(doc.id)}
                      onDownloadImages={() => downloadDocumentImages(doc.id)}
                      onDelete={() => softDeleteDocuments([doc.id])}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            {visibleDocuments.map((doc) => (
              <div
                key={doc.id}
                onClick={() => (multiSelect ? toggleDocSelection(doc.id) : openDocumentEditor(doc.id, doc.lastOpenedPage))}
                className="relative flex items-center gap-3 p-3 border cursor-pointer hover:opacity-95"
                style={{
                  background: resolvedTheme.surface,
                  borderColor: selectedDocIds.has(doc.id) ? resolvedTheme.accent : resolvedTheme.border,
                  borderRadius: resolvedTheme.preset.radii.cardPx,
                }}
              >
                <FileText size={20} style={{ color: resolvedTheme.accent }} />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold truncate">{doc.name}</div>
                  <div className="text-xs opacity-65 tabular-nums">
                    {strings.pagesCount(doc.pageCount)} • {formatFileSize(doc.sizeBytes)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavoriteDocument(doc.id);
                  }}
                  className="p-1.5"
                >
                  <Star size={16} className={doc.isFavorite ? 'text-amber-400 fill-amber-400' : 'opacity-40'} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpenMenuDocId(openMenuDocId === doc.id ? null : doc.id);
                  }}
                  className="p-1.5"
                >
                  <MoreVertical size={16} />
                </button>
                {openMenuDocId === doc.id && (
                  <DocumentContextMenu
                    doc={doc}
                    onClose={() => setOpenMenuDocId(null)}
                    onRename={() => {
                      setRenameDocModal(doc);
                      setRenameDocInput(doc.name);
                    }}
                    onMove={() => setMoveModalDocIds([doc.id])}
                    onDuplicate={() => duplicateDocument(doc.id)}
                    onTagsNotes={() => {
                      setTagsNotesDoc(doc);
                      setNotesInput(doc.notes);
                    }}
                    onSplit={() => setSplitDocModal(doc)}
                    onDownloadPdf={() => downloadDocumentPdf(doc.id)}
                    onDownloadSlate={() => downloadDocumentSlatePackage(doc.id)}
                    onDownloadImages={() => downloadDocumentImages(doc.id)}
                    onDelete={() => softDeleteDocuments([doc.id])}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Floating + Action Button & Creation Menu */}
      <div className="fixed bottom-24 md:bottom-6 right-5 z-30">
        {plusMenuOpen && (
          <div
            className="mb-3 w-72 rounded-2xl p-2 shadow-2xl border space-y-1 text-xs backdrop-blur-xl"
            style={{ background: resolvedTheme.solidPopupBg, borderColor: resolvedTheme.dockBorder }}
          >
            <div className="px-3 py-2 mb-1 rounded-lg text-center text-[12px] font-semibold" style={{background:'#06112F',color:'#BFDBFE'}}>Creates inside your Sync Folder only</div>
            <button
              type="button"
              onClick={() => {
                setPlusMenuOpen(false);
                setBlankWhiteboardMode(false);
                setBlankModalOpen(true);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-semibold hover:bg-black/10"
            >
              <FilePlus size={16} style={{ color: resolvedTheme.accent }} />
              <span>{strings.newBlankPdf}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusMenuOpen(false);
                setBlankWhiteboardMode(true);
                setBlankModalOpen(true);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-semibold hover:bg-black/10"
            >
              <Presentation size={16} style={{ color: resolvedTheme.secondary }} />
              <span>{strings.newWhiteboard}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusMenuOpen(false);
                importInputRef.current?.click();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-semibold hover:bg-black/10"
            >
              <FileText size={16} style={{ color: resolvedTheme.accent }} />
              <span className="text-left">{strings.importPdf}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusMenuOpen(false);
                imgToPdfInputRef.current?.click();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-semibold hover:bg-black/10"
            >
              <ImagePlus size={16} style={{ color: resolvedTheme.accent }} />
              <span>{strings.pdfFromImages}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusMenuOpen(false);
                setOverlayScreen('SCANNER');
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-semibold hover:bg-black/10"
            >
              <Camera size={16} style={{ color: resolvedTheme.accent }} />
              <span>{strings.scanDocument}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlusMenuOpen(false);
                setFolderNameInput('');
                setFolderColorInput(FolderColorPalette[0]);
                setFolderDialog({ mode: 'CREATE' });
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-semibold hover:bg-black/10"
            >
              <FolderPlus size={16} style={{ color: resolvedTheme.accent }} />
              <span>{strings.newFolder}</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setPlusMenuOpen((v) => !v)}
          aria-label="Add"
          className="ml-auto flex items-center justify-center w-[58px] h-[58px] shadow-2xl transition active:scale-95"
          style={{
            background: resolvedTheme.accent,
            color: resolvedTheme.accentFg,
            borderRadius: resolvedTheme.preset.radii.fabPx,
          }}
        >
          <Plus size={24} style={{ transform: plusMenuOpen ? 'rotate(45deg)' : undefined, transition: 'transform .15s' }} />
        </button>
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={importInputRef}
        type="file"
        multiple
        accept=".pdf,.slate,.docx,.pptx,.txt,.md,.html,image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) importExternalFiles(e.target.files, currentFolderId);
          e.target.value = '';
        }}
      />
      <input
        ref={imgToPdfInputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          if (!e.target.files || e.target.files.length === 0) return;
          const items = await Promise.all(
            Array.from(e.target.files).map(
              (f) =>
                new Promise<{ dataUrl: string }>((res) => {
                  const r = new FileReader();
                  r.onload = () => res({ dataUrl: String(r.result) });
                  r.readAsDataURL(f);
                }),
            ),
          );
          const doc = await createPdfFromCapturedImages(`Images (${items.length})`, items, currentFolderId);
          openDocumentEditor(doc.id, 0);
          e.target.value = '';
        }}
      />

      {/* Modals */}
      <CreateBlankPdfModal
        open={blankModalOpen}
        defaultWhiteboard={blankWhiteboardMode}
        onClose={() => setBlankModalOpen(false)}
        onCreate={(opts) => {
          createNotebookOrWhiteboard({ ...opts, folderId: currentFolderId, openImmediately: true });
        }}
      />

      {folderDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setFolderDialog(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl p-4 shadow-2xl border space-y-3 text-xs"
            style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
          >
            <div className="font-bold text-sm">
              {folderDialog.mode === 'CREATE' ? strings.newFolder : strings.rename}
            </div>
            <input
              type="text"
              autoFocus
              value={folderNameInput}
              onChange={(e) => setFolderNameInput(e.target.value)}
              placeholder="Folder Name"
              className="w-full px-3 py-2 rounded-xl border outline-none text-sm"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            />
            <div className="flex flex-wrap gap-2">
              {FolderColorPalette.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setFolderColorInput(hex)}
                  className="w-7 h-7 rounded-full border-2"
                  style={{
                    background: hex,
                    borderColor: folderColorInput === hex ? resolvedTheme.text : 'transparent',
                  }}
                />
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setFolderDialog(null)} className="px-3 py-1.5 rounded-xl font-semibold" style={{ background: resolvedTheme.surface2 }}>
                {strings.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (folderDialog.mode === 'CREATE') {
                    await createFolder(folderNameInput || 'New Folder', currentFolderId, folderColorInput);
                  } else if (folderDialog.folder) {
                    await renameFolder(folderDialog.folder.id, folderNameInput || folderDialog.folder.name);
                    await updateFolderColor(folderDialog.folder.id, folderColorInput);
                  }
                  setFolderDialog(null);
                }}
                className="px-4 py-1.5 rounded-xl font-bold"
                style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
              >
                {strings.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {renameDocModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setRenameDocModal(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl p-4 shadow-2xl border space-y-3 text-xs"
            style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
          >
            <div className="font-bold text-sm">{strings.rename}</div>
            <input
              type="text"
              autoFocus
              value={renameDocInput}
              onChange={(e) => setRenameDocInput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border outline-none text-sm"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameDocModal(null)} className="px-3 py-1.5 rounded-xl font-semibold" style={{ background: resolvedTheme.surface2 }}>
                {strings.cancel}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await renameDocument(renameDocModal.id, renameDocInput);
                  setRenameDocModal(null);
                }}
                className="px-4 py-1.5 rounded-xl font-bold"
                style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
              >
                {strings.save}
              </button>
            </div>
          </div>
        </div>
      )}

      {moveModalDocIds && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setMoveModalDocIds(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl p-4 shadow-2xl border space-y-2 text-xs"
            style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
          >
            <div className="font-bold text-sm">{strings.move}</div>
            <button
              type="button"
              onClick={async () => {
                await moveDocuments(moveModalDocIds, null);
                setMoveModalDocIds(null);
              }}
              className="w-full text-left px-3 py-2 rounded-xl font-semibold"
              style={{ background: resolvedTheme.surface2 }}
            >
              / Workspace Root
            </button>
            <div className="max-h-56 overflow-y-auto space-y-1">
              {folders.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={async () => {
                    await moveDocuments(moveModalDocIds, f.id);
                    setMoveModalDocIds(null);
                  }}
                  className="w-full text-left px-3 py-2 rounded-xl font-semibold flex items-center gap-2"
                  style={{ background: resolvedTheme.surface2 }}
                >
                  <Folder size={14} style={{ color: f.colorHex }} />
                  <span className="truncate">{f.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tagsNotesDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setTagsNotesDoc(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl p-4 shadow-2xl border space-y-3 text-xs"
            style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">{strings.tagsAndNotes}</span>
              <button type="button" onClick={() => setTagsNotesDoc(null)}><X size={15} /></button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t) => {
                const active = docTagRefs.some((r) => r.documentId === tagsNotesDoc.id && r.tagId === t.id);
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => toggleDocumentTag(tagsNotesDoc.id, t.id)}
                    className="px-2.5 py-1 rounded-lg font-bold border"
                    style={{
                      background: active ? t.colorHex : resolvedTheme.surface2,
                      color: active ? '#fff' : resolvedTheme.text,
                      borderColor: t.colorHex,
                    }}
                  >
                    #{t.name}
                  </button>
                );
              })}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newTagInput}
                onChange={(e) => setNewTagInput(e.target.value)}
                placeholder="New tag..."
                className="flex-1 px-2.5 py-1.5 rounded-xl border outline-none"
                style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newTagInput.trim()) return;
                  const t = await createTag(newTagInput, FolderColorPalette[tags.length % FolderColorPalette.length]);
                  await toggleDocumentTag(tagsNotesDoc.id, t.id);
                  setNewTagInput('');
                }}
                className="px-3 py-1.5 rounded-xl font-bold"
                style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
              >
                + Tag
              </button>
            </div>
            <textarea
              rows={3}
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Document notes..."
              className="w-full p-2.5 rounded-xl border outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            />
            <button
              type="button"
              onClick={async () => {
                await updateDocumentMeta(tagsNotesDoc.id, { notes: notesInput });
                setTagsNotesDoc(null);
              }}
              className="w-full py-2 rounded-xl font-bold"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              {strings.save}
            </button>
          </div>
        </div>
      )}

      {splitDocModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setSplitDocModal(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl p-4 shadow-2xl border space-y-3 text-xs"
            style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
          >
            <div className="font-bold text-sm">{strings.splitPdf} ({splitDocModal.pageCount}p)</div>
            <input
              type="text"
              value={splitRangeStr}
              onChange={(e) => setSplitRangeStr(e.target.value)}
              placeholder="e.g. 1-2, 3-5"
              className="w-full px-3 py-2 rounded-xl border outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            />
            <button
              type="button"
              onClick={async () => {
                const ranges: Array<[number, number]> = [];
                for (const part of splitRangeStr.split(',')) {
                  const [a, b] = part.trim().split('-').map((n) => Number(n.trim()));
                  if (Number.isFinite(a) && Number.isFinite(b) && a >= 1 && b >= a && b <= splitDocModal.pageCount) {
                    ranges.push([a - 1, b - 1]);
                  }
                }
                if (ranges.length === 0) {
                  notify('Enter valid 1-based ranges like 1-2, 3-4', 'error');
                  return;
                }
                await splitDocumentByRangesAction(splitDocModal.id, ranges);
                setSplitDocModal(null);
              }}
              className="w-full py-2 rounded-xl font-bold"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              {strings.splitPdf}
            </button>
          </div>
        </div>
      )}

      {mergeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setMergeModalOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs rounded-2xl p-4 shadow-2xl border space-y-3 text-xs"
            style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
          >
            <div className="font-bold text-sm">{strings.mergePdfs}</div>
            <input
              type="text"
              value={mergeName}
              onChange={(e) => setMergeName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            />
            <button
              type="button"
              onClick={async () => {
                await mergeSelectedDocuments(Array.from(selectedDocIds), mergeName);
                setMergeModalOpen(false);
                setMultiSelect(false);
                setSelectedDocIds(new Set());
              }}
              className="w-full py-2 rounded-xl font-bold"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              {strings.mergePdfs}
            </button>
          </div>
        </div>
      )}

      {duplicateReportOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setDuplicateReportOpen(false)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl p-4 shadow-2xl border space-y-3 text-xs"
            style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm">{strings.duplicateCheck}</span>
              <button type="button" onClick={() => setDuplicateReportOpen(false)}><X size={15} /></button>
            </div>
            {duplicateGroups.length === 0 ? (
              <div className="py-6 text-center opacity-70">No duplicate documents detected</div>
            ) : (
              duplicateGroups.map((grp, i) => (
                <div key={i} className="p-2.5 rounded-xl border" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}>
                  <div className="font-bold">{grp[0].name} ({grp.length} copies)</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      </div>

      <PinPromptModal
        open={Boolean(pinFolderPromptId)}
        title={strings.unlockFolder}
        onVerify={async (pin) => {
          if (!pinFolderPromptId) return false;
          const ok = await unlockFolderWithPin(pinFolderPromptId, pin);
          if (ok) {
            setSmartFilter('NONE');
            setCurrentFolderId(pinFolderPromptId);
          }
          return ok;
        }}
        onClose={() => setPinFolderPromptId(null)}
      />
    </div>
  );
}

function DocumentContextMenu({
  doc,
  onClose,
  onRename,
  onMove,
  onDuplicate,
  onTagsNotes,
  onSplit,
  onDownloadPdf,
  onDownloadSlate,
  onDownloadImages,
  onDelete,
}: {
  doc: DocumentEntity;
  onClose: () => void;
  onRename: () => void;
  onMove: () => void;
  onDuplicate: () => void;
  onTagsNotes: () => void;
  onSplit: () => void;
  onDownloadPdf: () => void;
  onDownloadSlate: () => void;
  onDownloadImages: () => void;
  onDelete: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  const act = (fn: () => void) => {
    onClose();
    fn();
  };
  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="absolute right-2 bottom-10 z-30 w-48 rounded-xl p-1.5 shadow-2xl border text-xs space-y-0.5"
      style={{ background: resolvedTheme.solidPopupBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
    >
      <button type="button" onClick={() => act(onRename)} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-black/10">{strings.rename}</button>
      <button type="button" onClick={() => act(onMove)} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-black/10">{strings.move}</button>
      <button type="button" onClick={() => act(onDuplicate)} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-black/10 flex items-center gap-1.5"><Copy size={12} /> {strings.duplicate}</button>
      <button type="button" onClick={() => act(onTagsNotes)} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-black/10 flex items-center gap-1.5"><Tag size={12} /> {strings.tagsAndNotes}</button>
      <button type="button" onClick={() => act(onSplit)} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-black/10 flex items-center gap-1.5"><Scissors size={12} /> {strings.splitPdf} ({doc.pageCount}p)</button>
      <button type="button" onClick={() => act(onDownloadPdf)} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-black/10 flex items-center gap-1.5"><Download size={12} /> {strings.share} (PDF)</button>
      <button type="button" onClick={() => act(onDownloadSlate)} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-black/10">{strings.sendToDevice}</button>
      <button type="button" onClick={() => act(onDownloadImages)} className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-black/10">{strings.exportImages}</button>
      <button type="button" onClick={() => act(onDelete)} className="w-full text-left px-2.5 py-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 flex items-center gap-1.5"><Trash2 size={12} /> {strings.delete}</button>
    </div>
  );
}
