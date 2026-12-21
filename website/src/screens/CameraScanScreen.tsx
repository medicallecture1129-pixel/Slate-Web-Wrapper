import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, Check, Copy, ImagePlus, RotateCw, SwitchCamera, Trash2, ChevronUp, ChevronDown, Zap } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { blobToDataUrl } from '../services/pdfEngine';
import { bakeScanFilter } from '../services/db';
import { SCAN_FILTERS, SCAN_QUALITY_MAX_DIM, ScanAspectGuide, ScanFilterKind, ScanQualityPreset } from '../types/models';

interface ScannedPage {
  id: string;
  dataUrl: string;
  enhanceBw: boolean;
  contrastBoost: boolean;
  filter: ScanFilterKind;
  brightness: number;
  contrast: number;
  cropInsetPct: number;
}
const newPage = (dataUrl: string, filter: ScanFilterKind): ScannedPage => ({
  id: `${Date.now()}_${Math.random()}`, dataUrl, enhanceBw: filter === 'BW',
  contrastBoost: filter !== 'ORIGINAL', filter, brightness: 0, contrast: 0, cropInsetPct: 0,
});

export function CameraScanScreen({ onClose }: { onClose: () => void }) {
  const { resolvedTheme, strings, createPdfFromCapturedImages, openDocumentEditor, notify, settings, updateSettings } = useApp();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [title, setTitle] = useState(`Scan ${new Date().toLocaleDateString()}`);
  const [filter, setFilter] = useState<ScanFilterKind>(settings.scannerDefaultFilter ?? 'ENHANCE');
  const [quality, setQuality] = useState<ScanQualityPreset>(settings.scannerQuality ?? 'FULL_HD');
  const [aspect, setAspect] = useState<ScanAspectGuide>(settings.scannerAspectGuide ?? 'AUTO');
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [autoCapture, setAutoCapture] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = pages.find((p) => p.id === selectedId) ?? pages[pages.length - 1];
  const patchPage = (id: string, patch: Partial<ScannedPage>) =>
    setPages((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const applyToAll = () => { if (selected) setPages((prev) => prev.map((x) => ({ ...x, filter: selected.filter, brightness: selected.brightness, contrast: selected.contrast, cropInsetPct: selected.cropInsetPct }))); notify(`Filter applied to ${pages.length} page(s)`, 'success'); };
  const movePage = (id: string, dir: -1 | 1) => setPages((prev) => {
    const i = prev.findIndex((x) => x.id === id); const j = i + dir;
    if (i < 0 || j < 0 || j >= prev.length) return prev;
    const next = [...prev]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startCamera = async (mode: 'environment' | 'user' = facing) => {
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const maxDim = SCAN_QUALITY_MAX_DIM[quality];
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: maxDim }, height: { ideal: maxDim } },
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraActive(true);
    } catch {
      notify('Camera unavailable; upload images below to scan into PDF', 'info');
    }
  };

  useEffect(() => {
    if (!autoCapture || !cameraActive) return;
    const t = window.setInterval(() => captureFrame(), 3000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoCapture, cameraActive, filter]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
    if (!track || !caps?.torch) { notify('Torch not supported on this camera', 'info'); return; }
    await track.applyConstraints({ advanced: [{ torch: !torchOn } as MediaTrackConstraintSet] });
    setTorchOn(!torchOn);
  };

  const captureFrame = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')?.drawImage(v, 0, 0);
    const page = newPage(c.toDataURL('image/png'), filter);
    setPages((prev) => [...prev, page]); setSelectedId(page.id);
  };

  const rotatePage = (id: string) => {
    const target = pages.find((p) => p.id === id);
    if (!target) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.naturalHeight;
      c.height = img.naturalWidth;
      const ctx = c.getContext('2d')!;
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      setPages((prev) => prev.map((p) => (p.id === id ? { ...p, dataUrl: c.toDataURL('image/png') } : p)));
    };
    img.src = target.dataUrl;
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    const added: ScannedPage[] = [];
    for (const f of Array.from(files)) {
      const dataUrl = await blobToDataUrl(f);
      added.push(newPage(dataUrl, filter));
    }
    setPages((prev) => [...prev, ...added]);
  };

  const buildPdf = async () => {
    if (pages.length === 0) return;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    const baked = await Promise.all(pages.map(async (p) => ({
      dataUrl: await bakeScanFilter(p.dataUrl, p.filter, {
        brightness: p.brightness, contrast: p.contrast, cropInsetPct: p.cropInsetPct,
        maxDim: SCAN_QUALITY_MAX_DIM[quality],
      }),
      enhanceBw: false, contrastBoost: false,
    })));
    const doc = await createPdfFromCapturedImages(title, baked);
    onClose();
    openDocumentEditor(doc.id, 0);
  };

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
          <h2 className="font-bold text-base">{strings.scanDocument}</h2>
        </div>
        <button
          type="button"
          disabled={pages.length === 0}
          onClick={buildPdf}
          className="px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-40"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
        >
          <Check size={14} /> {strings.create} ({pages.length})
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 max-w-4xl w-full mx-auto space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Scanned PDF Title"
            className="flex-1 min-w-[200px] px-3 py-2 rounded-xl text-sm border outline-none"
            style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
          />
          <button
            type="button"
            onClick={() => void startCamera()}
            className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5"
            style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
          >
            <Camera size={15} /> Open Camera
          </button>
          <label
            className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border"
            style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border }}
          >
            <ImagePlus size={15} /> Add Photos
            <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => handleFiles(e.target.files)} />
          </label>
        </div>

        <div className="flex flex-wrap gap-2 text-xs items-center">
          <select value={filter} onChange={(e) => { const f = e.target.value as ScanFilterKind; setFilter(f); updateSettings({ scannerDefaultFilter: f }); if (selected) patchPage(selected.id, { filter: f }); }}
            className="px-2.5 py-2 rounded-xl border" style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border, color: resolvedTheme.text }}>
            {SCAN_FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
          <select value={quality} onChange={(e) => { const q = e.target.value as ScanQualityPreset; setQuality(q); updateSettings({ scannerQuality: q }); }}
            className="px-2.5 py-2 rounded-xl border" style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border, color: resolvedTheme.text }}>
            {(Object.keys(SCAN_QUALITY_MAX_DIM) as ScanQualityPreset[]).map((q) => <option key={q} value={q}>{q.replace('_', ' ')} ({SCAN_QUALITY_MAX_DIM[q]}px)</option>)}
          </select>
          <select value={aspect} onChange={(e) => { const a = e.target.value as ScanAspectGuide; setAspect(a); updateSettings({ scannerAspectGuide: a }); }}
            className="px-2.5 py-2 rounded-xl border" style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border, color: resolvedTheme.text }}>
            {(['AUTO', 'A4', 'RATIO_4_3', 'RATIO_16_9', 'SQUARE'] as ScanAspectGuide[]).map((a) => <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>)}
          </select>
          {cameraActive && <>
            <button type="button" onClick={() => { const m = facing === 'environment' ? 'user' : 'environment'; setFacing(m); void startCamera(m); }}
              className="px-3 py-2 rounded-xl font-bold flex items-center gap-1" style={{ background: resolvedTheme.surface2 }}><SwitchCamera size={14} /> Flip</button>
            <button type="button" onClick={toggleTorch}
              className="px-3 py-2 rounded-xl font-bold flex items-center gap-1" style={{ background: torchOn ? resolvedTheme.accent : resolvedTheme.surface2, color: torchOn ? resolvedTheme.accentFg : resolvedTheme.text }}><Zap size={14} /> Torch</button>
            <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={autoCapture} onChange={(e) => setAutoCapture(e.target.checked)} /> Auto-capture 3s</label>
          </>}
          {pages.length > 1 && <button type="button" onClick={applyToAll} className="px-3 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.surface2 }}>Apply filter to all ({pages.length})</button>}
        </div>

        {selected && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs p-3 border rounded-2xl" style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border }}>
            {([['Brightness', 'brightness', -50, 50], ['Contrast', 'contrast', -50, 50], ['Crop inset %', 'cropInsetPct', 0, 30]] as const).map(([label, key, min, max]) => (
              <label key={key} className="block">
                <span className="flex justify-between font-semibold"><span>{label} (page {pages.indexOf(selected) + 1})</span><span className="tabular-nums">{selected[key]}</span></span>
                <input type="range" min={min} max={max} value={selected[key]} className="w-full"
                  onChange={(e) => patchPage(selected.id, { [key]: Number(e.target.value) })} />
              </label>
            ))}
          </div>
        )}

        {cameraActive && (
          <div className="relative rounded-2xl overflow-hidden bg-black border" style={{ borderColor: resolvedTheme.border }}>
            <video ref={videoRef} autoPlay playsInline className="w-full max-h-72 object-contain mx-auto" />
            {aspect !== 'AUTO' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="border-2 border-dashed rounded-lg" style={{
                  borderColor: resolvedTheme.accent, height: '88%',
                  aspectRatio: aspect === 'A4' ? '0.707' : aspect === 'RATIO_4_3' ? '0.75' : aspect === 'RATIO_16_9' ? '0.5625' : '1',
                }} />
              </div>
            )}
            <button
              type="button"
              onClick={captureFrame}
              className="absolute bottom-3 left-1/2 -translate-x-1/2 px-5 py-2 rounded-full font-bold text-xs shadow-lg"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              Capture Page
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {pages.map((p, idx) => (
            <div
              key={p.id}
              onClick={() => setSelectedId(p.id)}
              className="p-2 border rounded-2xl space-y-2 cursor-pointer"
              style={{ background: resolvedTheme.surface, borderColor: selected?.id === p.id ? resolvedTheme.accent : resolvedTheme.border, boxShadow: selected?.id === p.id ? `0 0 0 2px ${resolvedTheme.accent}` : undefined }}
            >
              <div className="aspect-[3/4] rounded-xl overflow-hidden bg-white flex items-center justify-center">
                <img
                  src={p.dataUrl}
                  alt={`Scan ${idx + 1}`}
                  className="w-full h-full object-contain"
                  style={{ filter: `${SCAN_FILTERS.find((f) => f.id === p.filter)?.css ?? 'none'} brightness(${100 + p.brightness}%) contrast(${100 + p.contrast}%)` }}
                />
              </div>
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <span className="font-bold tabular-nums">P.{idx + 1}</span>
                <div className="flex gap-1">
                  <button type="button" title="Move earlier" onClick={(e) => { e.stopPropagation(); movePage(p.id, -1); }} className="p-1.5 rounded-lg" style={{ background: resolvedTheme.surface2 }}><ChevronUp size={13} /></button>
                  <button type="button" title="Move later" onClick={(e) => { e.stopPropagation(); movePage(p.id, 1); }} className="p-1.5 rounded-lg" style={{ background: resolvedTheme.surface2 }}><ChevronDown size={13} /></button>
                  <button type="button" title="Duplicate page" onClick={(e) => { e.stopPropagation(); setPages((prev) => { const i = prev.findIndex((x) => x.id === p.id); const copy = { ...p, id: `${Date.now()}_${Math.random()}` }; return [...prev.slice(0, i + 1), copy, ...prev.slice(i + 1)]; }); }} className="p-1.5 rounded-lg" style={{ background: resolvedTheme.surface2 }}><Copy size={13} /></button>
                  <button
                    type="button"
                    onClick={() => rotatePage(p.id)}
                    className="p-1.5 rounded-lg"
                    style={{ background: resolvedTheme.surface2 }}
                  >
                    <RotateCw size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPages((prev) => prev.filter((x) => x.id !== p.id))}
                    className="p-1.5 rounded-lg text-rose-500"
                    style={{ background: resolvedTheme.surface2 }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
