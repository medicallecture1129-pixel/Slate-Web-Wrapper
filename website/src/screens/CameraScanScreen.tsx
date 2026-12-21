import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Camera, Check, Contrast, ImagePlus, RotateCw, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { blobToDataUrl } from '../services/pdfEngine';

interface ScannedPage {
  id: string;
  dataUrl: string;
  enhanceBw: boolean;
  contrastBoost: boolean;
}

export function CameraScanScreen({ onClose }: { onClose: () => void }) {
  const { resolvedTheme, strings, createPdfFromCapturedImages, openDocumentEditor, notify } = useApp();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [pages, setPages] = useState<ScannedPage[]>([]);
  const [title, setTitle] = useState(`Scan ${new Date().toLocaleDateString()}`);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraActive(true);
    } catch {
      notify('Camera unavailable; upload images below to scan into PDF', 'info');
    }
  };

  const captureFrame = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')?.drawImage(v, 0, 0);
    setPages((prev) => [
      ...prev,
      { id: `${Date.now()}_${Math.random()}`, dataUrl: c.toDataURL('image/png'), enhanceBw: false, contrastBoost: true },
    ]);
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
      added.push({ id: `${Date.now()}_${Math.random()}`, dataUrl, enhanceBw: false, contrastBoost: true });
    }
    setPages((prev) => [...prev, ...added]);
  };

  const buildPdf = async () => {
    if (pages.length === 0) return;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    const doc = await createPdfFromCapturedImages(title, pages);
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
            onClick={startCamera}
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

        {cameraActive && (
          <div className="relative rounded-2xl overflow-hidden bg-black border" style={{ borderColor: resolvedTheme.border }}>
            <video ref={videoRef} autoPlay playsInline className="w-full max-h-72 object-contain mx-auto" />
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
              className="p-2 border rounded-2xl space-y-2"
              style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border }}
            >
              <div className="aspect-[3/4] rounded-xl overflow-hidden bg-white flex items-center justify-center">
                <img
                  src={p.dataUrl}
                  alt={`Scan ${idx + 1}`}
                  className="w-full h-full object-contain"
                  style={{
                    filter: p.enhanceBw
                      ? 'grayscale(100%) contrast(155%)'
                      : p.contrastBoost
                      ? 'contrast(120%)'
                      : 'none',
                  }}
                />
              </div>
              <div className="flex items-center justify-between gap-1 text-[11px]">
                <span className="font-bold tabular-nums">P.{idx + 1}</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setPages((prev) => prev.map((x) => (x.id === p.id ? { ...x, enhanceBw: !x.enhanceBw } : x)))
                    }
                    title="Toggle B&W Scan Filter"
                    className="p-1.5 rounded-lg"
                    style={{
                      background: p.enhanceBw ? resolvedTheme.accent : resolvedTheme.surface2,
                      color: p.enhanceBw ? resolvedTheme.accentFg : resolvedTheme.text,
                    }}
                  >
                    <Contrast size={13} />
                  </button>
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
