import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, Camera, Check, Copy, Crop, Download, FileText, Grid3x3, ImagePlus,
  PenLine, RotateCw, ScanLine, SwitchCamera, Trash2, ChevronUp, ChevronDown, Zap, ZapOff,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { blobToDataUrl } from '../services/pdfEngine';
import { bakeScanFilter } from '../services/db';
import {
  EDITOR_FILTERS, FLASH_MODES, QUALITY_PRESETS, RATIO_MODES, aspectGuideToRatio,
  cropCanvasToRatio, detectDocumentQuad, detectDocumentQuadInDataUrl, extractTextFromScan,
  frameMeanLuminance, isBrowserOcrSupported, makeCanvas, nextFlashMode, nextQuality,
  nextRatioMode, processScanPage, processScanPageToCanvas, ratioToAspectGuide, ratioValue,
  saveCanvasAsJpg, scaleQuad, warpPerspective, dataUrlToCanvas,
  type FlashMode, type Quad, type RatioMode,
} from '../services/scannerEngine';
import { SCAN_FILTERS, SCAN_QUALITY_MAX_DIM, ScanFilterKind, ScanQualityPreset } from '../types/models';

interface ScannedPage {
  id: string;
  dataUrl: string;
  enhanceBw: boolean;
  contrastBoost: boolean;
  filter: ScanFilterKind;
  brightness: number;
  contrast: number;
  /** 0..100, convolution sharpening applied on save/PDF. */
  sharpness: number;
  cropInsetPct: number;
  /** Auto Sign stamp on export. */
  signed: boolean;
}
const newPage = (dataUrl: string, filter: ScanFilterKind): ScannedPage => ({
  id: `${Date.now()}_${Math.random()}`, dataUrl, enhanceBw: filter === 'BW',
  contrastBoost: filter !== 'ORIGINAL', filter, brightness: 0, contrast: 0,
  sharpness: 25, cropInsetPct: 0, signed: false,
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
  const [ratio, setRatio] = useState<RatioMode>(aspectGuideToRatio(settings.scannerAspectGuide ?? 'AUTO'));
  const [flash, setFlash] = useState<FlashMode>('AUTO');
  const [gridOn, setGridOn] = useState(true);
  const [autoCrop, setAutoCrop] = useState(true);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [autoCapture, setAutoCapture] = useState(false);
  const [liveQuad, setLiveQuad] = useState<Quad | null>(null);
  const [videoSize, setVideoSize] = useState<{ w: number; h: number } | null>(null);
  const [signName, setSignName] = useState('');
  const [ocrText, setOcrText] = useState('');
  const [ocrBusy, setOcrBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = pages.find((p) => p.id === selectedId) ?? pages[pages.length - 1];
  const patchPage = (id: string, patch: Partial<ScannedPage>) =>
    setPages((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  /** Crop/All: this page's filter + adjustments + crop onto every page. */
  const applyToAll = () => {
    if (!selected) return;
    setPages((prev) => prev.map((x) => ({
      ...x, filter: selected.filter, brightness: selected.brightness,
      contrast: selected.contrast, sharpness: selected.sharpness, cropInsetPct: selected.cropInsetPct,
    })));
    notify(`Filter applied to ${pages.length} page(s)`, 'success');
  };
  const movePage = (id: string, dir: -1 | 1) => setPages((prev) => {
    const i = prev.findIndex((x) => x.id === id); const j = i + dir;
    if (i < 0 || j < 0 || j >= prev.length) return prev;
    const next = [...prev]; [next[i], next[j]] = [next[j], next[i]]; return next;
  });

  useEffect(() => () => { streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);

  const setTorch = async (on: boolean): Promise<boolean> => {
    const track = streamRef.current?.getVideoTracks()[0];
    const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
    if (!track || !caps?.torch) return false;
    try {
      await track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] });
      setTorchOn(on);
      return true;
    } catch { return false; }
  };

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
      setTorchOn(false);
      if (flash === 'ON') void setTorch(true);
    } catch {
      notify('Camera unavailable; upload images below to scan into PDF', 'info');
    }
  };

  /** HUD Flash AUTO -> ON -> OFF. ON = torch held on; AUTO = burst when dark. */
  const cycleFlash = async () => {
    const next = nextFlashMode(flash);
    setFlash(next);
    if (cameraActive) {
      const ok = await setTorch(next === 'ON');
      if (!ok && next === 'ON') notify('Torch not supported on this camera', 'info');
    }
  };

  /* Live Sobel document-quad detection for the HUD overlay (~1.2 fps). */
  useEffect(() => {
    if (!cameraActive) { setLiveQuad(null); return; }
    const t = window.setInterval(() => {
      const v = videoRef.current;
      if (!v || !v.videoWidth) return;
      setVideoSize((prev) => (prev?.w === v.videoWidth && prev?.h === v.videoHeight
        ? prev : { w: v.videoWidth, h: v.videoHeight }));
      const scale = Math.min(1, 400 / Math.max(v.videoWidth, v.videoHeight));
      const c = makeCanvas(v.videoWidth * scale, v.videoHeight * scale);
      const ctx = c.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(v, 0, 0, c.width, c.height);
      const found = detectDocumentQuad(ctx.getImageData(0, 0, c.width, c.height));
      setLiveQuad(found?.normalized ?? null);
    }, 800);
    return () => window.clearInterval(t);
  }, [cameraActive]);

  useEffect(() => {
    if (!autoCapture || !cameraActive) return;
    const t = window.setInterval(() => { void captureFrame(); }, 3000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoCapture, cameraActive, filter, ratio, flash, autoCrop]);

  const captureFrame = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    // Flash AUTO: dark frame -> torch burst, capture, torch back off.
    let burst = false;
    if (flash === 'AUTO' && !torchOn && frameMeanLuminance(v) < 70) {
      burst = await setTorch(true);
      if (burst) await new Promise((r) => window.setTimeout(r, 280));
    }
    let c = makeCanvas(v.videoWidth, v.videoHeight);
    c.getContext('2d')?.drawImage(v, 0, 0);
    if (burst) void setTorch(false);
    c = cropCanvasToRatio(c, ratioValue(ratio));
    // Auto-crop: Sobel quad -> perspective warp to a flat page.
    if (autoCrop) {
      const small = makeCanvas(c.width * Math.min(1, 480 / Math.max(c.width, c.height)),
        c.height * Math.min(1, 480 / Math.max(c.width, c.height)));
      const sCtx = small.getContext('2d', { willReadFrequently: true })!;
      sCtx.drawImage(c, 0, 0, small.width, small.height);
      const found = detectDocumentQuad(sCtx.getImageData(0, 0, small.width, small.height));
      if (found) {
        c = warpPerspective(c, scaleQuad(found.normalized, c.width, c.height),
          { maxDim: SCAN_QUALITY_MAX_DIM[quality] });
      }
    }
    const page = newPage(c.toDataURL('image/png'), selected?.filter ?? filter);
    setPages((prev) => [...prev, page]);
    setSelectedId(page.id);
  };

  const rotatePage = (id: string) => {
    const target = pages.find((p) => p.id === id);
    if (!target) return;
    const img = new Image();
    img.onload = () => {
      const c = makeCanvas(img.naturalHeight, img.naturalWidth);
      const ctx = c.getContext('2d')!;
      ctx.translate(c.width / 2, c.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      patchPage(id, { dataUrl: c.toDataURL('image/png') });
    };
    img.src = target.dataUrl;
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    const added: ScannedPage[] = [];
    for (const f of Array.from(files)) {
      let dataUrl = await blobToDataUrl(f);
      if (autoCrop) {
        const found = await detectDocumentQuadInDataUrl(dataUrl).catch(() => null);
        if (found) {
          const src = await dataUrlToCanvas(dataUrl);
          dataUrl = warpPerspective(src, scaleQuad(found.normalized, src.width, src.height),
            { maxDim: SCAN_QUALITY_MAX_DIM[quality] }).toDataURL('image/png');
        }
      }
      added.push(newPage(dataUrl, filter));
    }
    setPages((prev) => [...prev, ...added]);
    if (added.length) setSelectedId(added[added.length - 1].id);
  };

  /** Editor Auto-Crop on an already-captured page (replaces its image). */
  const autoCropSelected = async () => {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const found = await detectDocumentQuadInDataUrl(selected.dataUrl);
      if (!found) { notify('No document edges detected on this page — use Crop inset instead', 'info'); return; }
      const src = await dataUrlToCanvas(selected.dataUrl);
      const warped = warpPerspective(src, scaleQuad(found.normalized, src.width, src.height),
        { maxDim: SCAN_QUALITY_MAX_DIM[quality] });
      patchPage(selected.id, { dataUrl: warped.toDataURL('image/png'), cropInsetPct: 0 });
      notify('Page auto-cropped & straightened', 'success');
    } finally { setBusy(false); }
  };

  const processOpts = (p: ScannedPage) => ({
    filter: p.filter, brightness: p.brightness, contrast: p.contrast,
    sharpness: p.sharpness, cropInsetPct: p.cropInsetPct,
    maxDim: SCAN_QUALITY_MAX_DIM[quality],
    signatureName: p.signed ? signName : undefined,
  });

  /** Save JPG (blueprint: Pictures/SLATE — web downloads SLATE_*.jpg). */
  const saveJpgSelected = async () => {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const canvas = await processScanPageToCanvas(selected.dataUrl, processOpts(selected));
      const name = saveCanvasAsJpg(canvas, title, pages.indexOf(selected));
      notify(`Saved ${name} — keep it in Pictures/SLATE`, 'success');
    } catch { notify('Could not save JPG', 'error'); } finally { setBusy(false); }
  };

  /** Extract Text (OCR via ocrAndStudy; honest message when unsupported). */
  const extractText = async () => {
    if (!selected || ocrBusy) return;
    setOcrBusy(true);
    setOcrText('');
    try {
      const processed = await processScanPage(selected.dataUrl, processOpts(selected));
      const result = await extractTextFromScan(processed);
      if (result.source === 'unavailable') {
        notify(result.reason ?? 'OCR is not available in this browser', 'info');
      } else if (!result.text.trim()) {
        notify('No text recognised on this page', 'info');
      } else {
        setOcrText(result.text);
      }
    } catch { notify('OCR failed on this page', 'error'); } finally { setOcrBusy(false); }
  };

  const copyOcrText = async () => {
    try {
      await navigator.clipboard.writeText(ocrText);
      notify('Extracted text copied', 'success');
    } catch { notify('Copy failed — select the text and copy manually', 'info'); }
  };

  const buildPdf = async () => {
    if (pages.length === 0 || busy) return;
    setBusy(true);
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const baked = await Promise.all(pages.map(async (p) => {
        let dataUrl: string;
        try {
          dataUrl = await processScanPage(p.dataUrl, processOpts(p));
        } catch {
          dataUrl = await bakeScanFilter(p.dataUrl, p.filter, {
            brightness: p.brightness, contrast: p.contrast, cropInsetPct: p.cropInsetPct,
            maxDim: SCAN_QUALITY_MAX_DIM[quality],
          });
        }
        return { dataUrl, enhanceBw: false, contrastBoost: false };
      }));
      const doc = await createPdfFromCapturedImages(title, baked);
      onClose();
      openDocumentEditor(doc.id, 0);
    } finally { setBusy(false); }
  };

  const chip = (active: boolean): React.CSSProperties => ({
    background: active ? resolvedTheme.accent : resolvedTheme.surface2,
    color: active ? resolvedTheme.accentFg : resolvedTheme.text,
  });
  const hudChip: React.CSSProperties = {
    background: 'rgba(0,0,0,0.55)', color: '#fff', backdropFilter: 'blur(6px)',
  };
  const previewFilter = (p: ScannedPage) =>
    `${SCAN_FILTERS.find((f) => f.id === p.filter)?.css ?? 'none'} brightness(${100 + p.brightness}%) contrast(${100 + p.contrast}%)`;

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
          disabled={pages.length === 0 || busy}
          onClick={buildPdf}
          className="px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-40"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
        >
          <Check size={14} /> {strings.create} ({pages.length})
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 max-w-4xl w-full mx-auto space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex-1 min-w-[200px]">
            <span className="block text-[11px] font-bold mb-1" style={{ color: resolvedTheme.muted }}>PDF file name</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Scanned PDF Title"
              className="w-full px-3 py-2 rounded-xl text-sm border outline-none"
              style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            />
          </label>
          <button
            type="button"
            onClick={() => void startCamera()}
            className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 mt-5"
            style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
          >
            <Camera size={15} /> Open Camera
          </button>
          <label
            className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border mt-5"
            style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border }}
          >
            <ImagePlus size={15} /> Add Photos
            <input type="file" multiple accept="image/*" className="hidden" onChange={(e) => void handleFiles(e.target.files)} />
          </label>
        </div>

        {/* Scanner options (also on the camera HUD while capturing) */}
        <div className="flex flex-wrap gap-2 text-xs items-center">
          <button type="button" onClick={() => void cycleFlash()} className="px-3 py-2 rounded-xl font-bold flex items-center gap-1" style={chip(flash !== 'OFF')}>
            {flash === 'OFF' ? <ZapOff size={14} /> : <Zap size={14} />} Flash {flash}
          </button>
          <button type="button" onClick={() => setGridOn(!gridOn)} className="px-3 py-2 rounded-xl font-bold flex items-center gap-1" style={chip(gridOn)}>
            <Grid3x3 size={14} /> Grid 3×3
          </button>
          <button type="button" onClick={() => { const r = nextRatioMode(ratio); setRatio(r); updateSettings({ scannerAspectGuide: ratioToAspectGuide(r) }); }}
            className="px-3 py-2 rounded-xl font-bold" style={chip(ratio !== 'AUTO')}>
            Ratio {RATIO_MODES.find((r) => r.id === ratio)?.label}
          </button>
          <button type="button" onClick={() => { const q = nextQuality(quality); setQuality(q); updateSettings({ scannerQuality: q }); }}
            className="px-3 py-2 rounded-xl font-bold" style={chip(true)}>
            {QUALITY_PRESETS.find((q) => q.id === quality)?.label}
          </button>
          <button type="button" onClick={() => setAutoCrop(!autoCrop)} className="px-3 py-2 rounded-xl font-bold flex items-center gap-1" style={chip(autoCrop)}>
            <ScanLine size={14} /> Auto-crop
          </button>
          {cameraActive && <>
            <button type="button" onClick={() => { const m = facing === 'environment' ? 'user' : 'environment'; setFacing(m); void startCamera(m); }}
              className="px-3 py-2 rounded-xl font-bold flex items-center gap-1" style={{ background: resolvedTheme.surface2 }}><SwitchCamera size={14} /> Flip</button>
            <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={autoCapture} onChange={(e) => setAutoCapture(e.target.checked)} /> Auto-capture 3s</label>
          </>}
        </div>

        {/* Camera HUD */}
        {cameraActive && (
          <div
            className="relative rounded-2xl overflow-hidden bg-black border mx-auto w-full"
            style={{
              borderColor: resolvedTheme.border,
              aspectRatio: videoSize ? `${videoSize.w} / ${videoSize.h}` : '4 / 3',
              maxHeight: '62vh',
            }}
          >
            <video ref={videoRef} autoPlay playsInline className="absolute inset-0 w-full h-full object-fill" />
            {gridOn && (
              <div className="absolute inset-0 pointer-events-none">
                {[1, 2].map((i) => (
                  <React.Fragment key={i}>
                    <div className="absolute top-0 bottom-0 w-px bg-white/35" style={{ left: `${(i * 100) / 3}%` }} />
                    <div className="absolute left-0 right-0 h-px bg-white/35" style={{ top: `${(i * 100) / 3}%` }} />
                  </React.Fragment>
                ))}
              </div>
            )}
            {ratio !== 'AUTO' && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="border-2 border-dashed rounded-lg" style={{
                  borderColor: resolvedTheme.accent, height: '88%',
                  aspectRatio: String(ratioValue(ratio) ?? 0.707),
                }} />
              </div>
            )}
            {liveQuad && (
              <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
                <polygon
                  points={[liveQuad.tl, liveQuad.tr, liveQuad.br, liveQuad.bl]
                    .map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                  fill="rgba(127,181,152,0.18)" stroke={resolvedTheme.accent} strokeWidth={0.7}
                />
              </svg>
            )}
            {/* HUD top bar */}
            <div className="absolute top-2 left-2 right-2 flex flex-wrap gap-1.5 text-[11px]">
              <button type="button" onClick={() => void cycleFlash()} className="px-2.5 py-1.5 rounded-full font-bold flex items-center gap-1" style={hudChip}>
                {flash === 'OFF' ? <ZapOff size={12} /> : <Zap size={12} />} {flash}
              </button>
              <button type="button" onClick={() => setGridOn(!gridOn)} className="px-2.5 py-1.5 rounded-full font-bold flex items-center gap-1" style={hudChip}>
                <Grid3x3 size={12} /> {gridOn ? 'On' : 'Off'}
              </button>
              <button type="button" onClick={() => { const r = nextRatioMode(ratio); setRatio(r); updateSettings({ scannerAspectGuide: ratioToAspectGuide(r) }); }}
                className="px-2.5 py-1.5 rounded-full font-bold" style={hudChip}>
                {RATIO_MODES.find((r) => r.id === ratio)?.label}
              </button>
              <button type="button" onClick={() => { const q = nextQuality(quality); setQuality(q); updateSettings({ scannerQuality: q }); }}
                className="px-2.5 py-1.5 rounded-full font-bold" style={hudChip}>
                {QUALITY_PRESETS.find((q) => q.id === quality)?.label}
              </button>
              <span className="ml-auto px-2.5 py-1.5 rounded-full font-bold" style={hudChip}>
                {liveQuad ? 'Page detected' : 'Find page edges…'}
              </span>
            </div>
            {/* Batch thumbnails */}
            {pages.length > 0 && (
              <div className="absolute bottom-3 left-3 flex items-end gap-1.5 max-w-[45%] overflow-x-auto pb-0.5">
                {pages.slice(-6).map((p, i) => (
                  <button key={p.id} type="button" onClick={() => setSelectedId(p.id)}
                    className="shrink-0 w-10 h-[52px] rounded-md overflow-hidden border-2 bg-white"
                    style={{ borderColor: selected?.id === p.id ? resolvedTheme.accent : 'rgba(255,255,255,0.6)' }}
                    title={`Page ${pages.length - Math.min(6, pages.length) + i + 1}`}>
                    <img src={p.dataUrl} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
                <span className="shrink-0 px-2 py-1 rounded-full text-[11px] font-bold" style={hudChip}>{pages.length}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => void captureFrame()}
              className="absolute bottom-3 left-1/2 -translate-x-1/2 px-5 py-2 rounded-full font-bold text-xs shadow-lg"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              Capture Page
            </button>
          </div>
        )}

        {/* UniversalCamScannerEditor for the selected page */}
        {selected && (
          <div className="p-3 border rounded-2xl space-y-3" style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border }}>
            <div className="relative rounded-xl overflow-hidden bg-white max-h-[46vh] flex items-center justify-center">
              <img src={selected.dataUrl} alt={`Page ${pages.indexOf(selected) + 1}`}
                className="max-h-[46vh] w-auto object-contain" style={{ filter: previewFilter(selected) }} />
              {selected.signed && signName.trim() && (
                <span className="absolute bottom-3 right-4 text-2xl italic font-semibold pointer-events-none"
                  style={{ color: '#1a2a6b', fontFamily: '"Segoe Script","Brush Script MT",cursive' }}>
                  {signName.trim()}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {EDITOR_FILTERS.map((f) => (
                <button key={f.id} type="button"
                  onClick={() => { setFilter(f.id); updateSettings({ scannerDefaultFilter: f.id }); patchPage(selected.id, { filter: f.id }); }}
                  className="px-3 py-1.5 rounded-full font-bold" style={chip(selected.filter === f.id)}>
                  {f.label}
                </button>
              ))}
              {!EDITOR_FILTERS.some((f) => f.id === selected.filter) && (
                <span className="px-3 py-1.5 rounded-full font-bold" style={chip(true)}>
                  {SCAN_FILTERS.find((f) => f.id === selected.filter)?.label ?? selected.filter}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {([
                ['Brightness', 'brightness', -50, 50],
                ['Contrast', 'contrast', -50, 50],
                ['Sharpness', 'sharpness', 0, 100],
                ['Crop inset %', 'cropInsetPct', 0, 30],
              ] as const).map(([label, key, min, max]) => (
                <label key={key} className="block">
                  <span className="flex justify-between font-semibold">
                    <span>{label} (page {pages.indexOf(selected) + 1})</span>
                    <span className="tabular-nums">{selected[key]}</span>
                  </span>
                  <input type="range" min={min} max={max} value={selected[key]} className="w-full"
                    onChange={(e) => patchPage(selected.id, { [key]: Number(e.target.value) })} />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 text-xs items-center">
              <button type="button" disabled={busy} onClick={() => void autoCropSelected()}
                className="px-3 py-2 rounded-xl font-bold flex items-center gap-1 disabled:opacity-40" style={{ background: resolvedTheme.surface2 }}>
                <Crop size={14} /> Auto-Crop Page
              </button>
              {pages.length > 1 && (
                <button type="button" onClick={applyToAll} className="px-3 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.surface2 }}>
                  Apply to All ({pages.length})
                </button>
              )}
              <button type="button" disabled={ocrBusy} onClick={() => void extractText()}
                className="px-3 py-2 rounded-xl font-bold flex items-center gap-1 disabled:opacity-40" style={{ background: resolvedTheme.surface2 }}>
                <FileText size={14} /> {ocrBusy ? 'Extracting…' : 'Extract Text'}
              </button>
              <button type="button" disabled={busy} onClick={() => void saveJpgSelected()}
                className="px-3 py-2 rounded-xl font-bold flex items-center gap-1 disabled:opacity-40"
                style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}>
                <Download size={14} /> Save JPG
              </button>
              {!isBrowserOcrSupported() && (
                <span style={{ color: resolvedTheme.muted }}>OCR needs a browser with built-in text detection</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 text-xs items-center">
              <PenLine size={14} />
              <input type="text" value={signName} onChange={(e) => setSignName(e.target.value)}
                placeholder="Auto Sign — your name"
                className="flex-1 min-w-[160px] px-3 py-2 rounded-xl border outline-none"
                style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
              <label className="flex items-center gap-1.5 font-semibold">
                <input type="checkbox" checked={selected.signed} disabled={!signName.trim()}
                  onChange={(e) => patchPage(selected.id, { signed: e.target.checked })} />
                Sign page {pages.indexOf(selected) + 1}
              </label>
              {pages.length > 1 && signName.trim() && (
                <button type="button" onClick={() => setPages((prev) => prev.map((x) => ({ ...x, signed: true })))}
                  className="px-3 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.surface2 }}>
                  Sign All
                </button>
              )}
            </div>
            {ocrText && (
              <div className="space-y-2">
                <textarea readOnly value={ocrText} rows={6}
                  className="w-full px-3 py-2 rounded-xl border text-sm outline-none"
                  style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
                <button type="button" onClick={() => void copyOcrText()}
                  className="px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1" style={{ background: resolvedTheme.surface2 }}>
                  <Copy size={14} /> Copy Text
                </button>
              </div>
            )}
            <p className="text-[11px]" style={{ color: resolvedTheme.muted }}>
              Sharpness, No Shadow / Magic Pro shadow removal and Auto Sign are baked in on Save JPG / Create PDF.
              JPG downloads as SLATE_*.jpg (web cannot write straight into Pictures/SLATE).
              Flash modes: {FLASH_MODES.join(' / ')}.
            </p>
          </div>
        )}

        {/* Batch pages */}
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
                  style={{ filter: previewFilter(p) }}
                />
              </div>
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <span className="font-bold tabular-nums">P.{idx + 1}{p.signed ? ' ✍' : ''}</span>
                <div className="flex gap-1">
                  <button type="button" title="Move earlier" onClick={(e) => { e.stopPropagation(); movePage(p.id, -1); }} className="p-1.5 rounded-lg" style={{ background: resolvedTheme.surface2 }}><ChevronUp size={13} /></button>
                  <button type="button" title="Move later" onClick={(e) => { e.stopPropagation(); movePage(p.id, 1); }} className="p-1.5 rounded-lg" style={{ background: resolvedTheme.surface2 }}><ChevronDown size={13} /></button>
                  <button type="button" title="Duplicate page" onClick={(e) => { e.stopPropagation(); setPages((prev) => { const i = prev.findIndex((x) => x.id === p.id); const copy = { ...p, id: `${Date.now()}_${Math.random()}` }; return [...prev.slice(0, i + 1), copy, ...prev.slice(i + 1)]; }); }} className="p-1.5 rounded-lg" style={{ background: resolvedTheme.surface2 }}><Copy size={13} /></button>
                  <button
                    type="button"
                    title="Rotate page"
                    onClick={(e) => { e.stopPropagation(); rotatePage(p.id); }}
                    className="p-1.5 rounded-lg"
                    style={{ background: resolvedTheme.surface2 }}
                  >
                    <RotateCw size={13} />
                  </button>
                  <button
                    type="button"
                    title="Delete page"
                    onClick={(e) => { e.stopPropagation(); setPages((prev) => prev.filter((x) => x.id !== p.id)); }}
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
