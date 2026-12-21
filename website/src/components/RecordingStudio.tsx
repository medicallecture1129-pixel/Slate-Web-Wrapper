import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus, Camera, Cast, Check, ChevronDown, CircleDot, Download, Eye, EyeOff,
  Film, GripVertical, Mic, MicOff, Monitor, Pause, PictureInPicture2, Play, Radio,
  RefreshCw, Scissors, ScrollText, Share2, Smartphone, Square, Trash2, Usb, Video,
  Wifi, X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { blobToDataUrlLocal, db, formatDurationMs, formatFileSize, uid, type CanvasRecorderHandle } from '../services/db';
import { downloadBlob } from '../services/ocrAndStudy';
import type { ResolvedSlateTheme } from '../theme/themes';
import type { RecordingEntity, RecordingQualityPreset } from '../types/models';

/* ============================================================================
   Recording Studio (blueprint: ClassRecordingSetupDialog + floating Recording
   HUD dock + RemoteCamSenderDialog + RecordingsLibraryDialog).

   Real implementation notes:
   - Records a composite canvas (largest editor canvas / display capture /
     camera) with MediaRecorder; facecam or remote-cam frames are drawn in as
     a PiP corner, so what you frame is what is saved.
   - Mic goes through WebAudio GainNode -> AnalyserNode (VU) -> DelayNode
     (sync offset) -> MediaStreamDestination, so gain/mute/VU are real.
   - Finished recordings are persisted through the app context
     (finishRecording with a CanvasRecorderHandle adapter), so they land in
     the same Saved-recordings store as the existing canvas recorder.
   - Remote cam uses BroadcastChannel: it genuinely works between tabs /
     windows of this browser on this device. A web page cannot open a LAN
     listening server, so Wi-Fi/Hotspot/USB IPs are reference fields for a
     native companion — no fake server is pretended.
   ========================================================================== */

type Chapter = { label: string; atMs: number };
type SourceKind = 'canvas' | 'display' | 'camera';
type AspectKind = '16:9' | '4:3' | '9:16' | 'source';
type FormatPref = 'auto' | 'mp4' | 'webm';
type FacePos = 'BR' | 'BL' | 'TR' | 'TL';

const REMOTE_CHANNEL = 'slate-remote-cam-v1';
const GAIN_STEPS = [0.5, 1, 1.5, 2];

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function fmtClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

function extForMime(mime: string): string {
  if (mime.includes('mp4')) return 'mp4';
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('ogg')) return 'ogv';
  if (mime.includes('audio')) return 'webm';
  return 'webm';
}

function pickMime(pref: FormatPref): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const mp4 = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4'];
  const webm = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const order = pref === 'mp4' ? [...mp4, ...webm] : pref === 'webm' ? [...webm, ...mp4] : [...webm, ...mp4];
  return order.find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch { return false; } }) ?? '';
}

function qualitySize(quality: RecordingQualityPreset, aspect: AspectKind, srcW: number, srcH: number): { w: number; h: number } {
  const base = quality === 'FHD_1080' ? 1080 : quality === 'SD_480' ? 480 : 720;
  if (aspect === '16:9') return { w: Math.round((base * 16) / 9 / 2) * 2, h: base };
  if (aspect === '9:16') return { w: base, h: Math.round((base * 16) / 9 / 2) * 2 };
  if (aspect === '4:3') return { w: Math.round((base * 4) / 3 / 2) * 2, h: base };
  const scale = srcH > 0 ? Math.min(1.5, base / srcH) : 1;
  return {
    w: Math.max(320, Math.round(((srcW || 1280) * scale) / 2) * 2),
    h: Math.max(240, Math.round(((srcH || 720) * scale) / 2) * 2),
  };
}

function bitrateFor(quality: RecordingQualityPreset): number {
  return quality === 'FHD_1080' ? 8_000_000 : quality === 'SD_480' ? 1_500_000 : 4_000_000;
}

function stopStream(stream: MediaStream | null | undefined) {
  stream?.getTracks().forEach((t) => { try { t.stop(); } catch { /* already stopped */ } });
}

function makeVideoEl(stream: MediaStream): HTMLVideoElement {
  const v = document.createElement('video');
  v.muted = true;
  v.playsInline = true;
  v.autoplay = true;
  v.srcObject = stream;
  void v.play().catch(() => undefined);
  return v;
}

/** Largest visible editor canvas, excluding this studio's own preview canvases. */
function findLargestCanvas(preferred?: HTMLCanvasElement | null): HTMLCanvasElement | null {
  if (preferred && preferred.isConnected && preferred.width > 0) return preferred;
  const all = Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas'))
    .filter((c) => !c.dataset.recordingStudioPreview && !c.closest('[data-recording-studio]') && c.width > 0 && c.height > 0);
  if (!all.length) return null;
  return all.sort((a, b) => (a.width * a.height) - (b.width * b.height))[all.length - 1];
}

async function shareOrDownload(blob: Blob, filename: string, title: string): Promise<'shared' | 'downloaded'> {
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean;
    share?: (data: ShareData) => Promise<void>;
  };
  try {
    const file = new File([blob], filename, { type: blob.type || 'video/webm' });
    if (nav.share && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], title });
      return 'shared';
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'shared';
    /* fall through to download */
  }
  downloadBlob(blob, filename);
  return 'downloaded';
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

function approxDataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return dataUrl.length;
  return Math.floor(((dataUrl.length - comma - 1) * 3) / 4);
}

/* ------------------------------ small UI ------------------------------ */

function Shell({
  title, subtitle, onClose, children, wide = false, z = 70,
}: {
  title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; wide?: boolean; z?: number;
}) {
  const { resolvedTheme: th } = useApp();
  return (
    <div
      className="fixed inset-0 flex items-end sm:items-center justify-center bg-black/55 p-3"
      style={{ zIndex: z }}
      onClick={onClose}
      data-recording-studio="shell"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${wide ? 'max-w-3xl' : 'max-w-xl'} rounded-2xl border shadow-2xl max-h-[92vh] overflow-y-auto`}
        style={{ background: th.solidPopupBg, borderColor: th.dockBorder, color: th.text }}
        role="dialog"
        aria-label={title}
      >
        <div className="sticky top-0 z-10 flex items-start gap-2 px-4 pt-4 pb-2" style={{ background: th.solidPopupBg }}>
          <div className="flex-1 min-w-0">
            <div className="font-bold text-sm flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-white" style={{ background: '#e11d48' }}>
                <Video size={15} />
              </span>
              {title}
            </div>
            {subtitle && <div className="text-[11px] mt-0.5" style={{ color: th.muted }}>{subtitle}</div>}
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg" style={{ background: th.surface2 }} aria-label="Close">
            <X size={15} />
          </button>
        </div>
        <div className="px-4 pb-4 space-y-3">{children}</div>
      </div>
    </div>
  );
}

function ToggleRow({
  th, label, hint, value, onChange, disabled = false,
}: {
  th: ResolvedSlateTheme; label: string; hint?: string; value: boolean;
  onChange: (v: boolean) => void; disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onChange(!value)}
      className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left disabled:opacity-40"
      style={{ background: th.surface2 }}
      aria-pressed={value}
    >
      <span className="flex-1 min-w-0">
        <span className="block text-xs font-bold">{label}</span>
        {hint && <span className="block text-[11px]" style={{ color: th.muted }}>{hint}</span>}
      </span>
      <span
        className="relative h-6 w-11 shrink-0 rounded-full transition-colors"
        style={{ background: value ? th.accent : th.border }}
      >
        <span
          className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all"
          style={{ left: value ? 22 : 2 }}
        />
      </span>
    </button>
  );
}

function Segmented<T extends string>({
  th, label, value, options, onChange,
}: {
  th: ResolvedSlateTheme; label: string; value: T;
  options: Array<{ id: T; label: string }>; onChange: (v: T) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="text-[11px] font-bold" style={{ color: th.muted }}>{label}</div>
      <div className="flex flex-wrap gap-1 rounded-xl p-1" style={{ background: th.surface2 }}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            className="flex-1 min-w-[64px] rounded-lg px-2 py-1.5 text-[11px] font-bold whitespace-nowrap"
            style={value === o.id
              ? { background: th.accent, color: th.accentFg }
              : { color: th.muted }}
            aria-pressed={value === o.id}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function SliderRow({
  th, label, value, min, max, step, format, onChange,
}: {
  th: ResolvedSlateTheme; label: string; value: number; min: number; max: number;
  step: number; format: (v: number) => string; onChange: (v: number) => void;
}) {
  return (
    <label className="block rounded-xl px-3 py-2.5" style={{ background: th.surface2 }}>
      <span className="flex items-center justify-between text-xs font-bold">
        <span>{label}</span>
        <span className="tabular-nums" style={{ color: th.accent }}>{format(value)}</span>
      </span>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full mt-1.5 accent-rose-600"
        aria-label={label}
      />
    </label>
  );
}

/** 14-segment VU meter; level 0..1 (RMS, already scaled for display). */
function VuMeter({ level, muted = false, compact = false }: { level: number; muted?: boolean; compact?: boolean }) {
  const lit = muted ? 0 : Math.round(clamp(level, 0, 1) * 14);
  return (
    <div className="flex items-end gap-[2px]" role="meter" aria-label="Microphone level" aria-valuenow={Math.round(level * 100)}>
      {Array.from({ length: 14 }, (_, i) => (
        <span
          key={i}
          className="rounded-sm transition-opacity duration-75"
          style={{
            width: compact ? 3 : 4,
            height: (compact ? 6 : 8) + i * (compact ? 0.9 : 1.1),
            background: i >= 12 ? '#f43f5e' : i >= 9 ? '#f59e0b' : '#22c55e',
            opacity: i < lit ? 1 : 0.18,
          }}
        />
      ))}
    </div>
  );
}

function useAnalyserLevel(getAnalyser: () => AnalyserNode | null, active: boolean): number {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!active) { setLevel(0); return; }
    let raf = 0;
    let last = 0;
    const buf = new Uint8Array(512);
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      if (t - last < 90) return;
      last = t;
      const analyser = getAnalyser();
      if (!analyser) { setLevel(0); return; }
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = (buf[i] - 128) / 128;
        sum += v * v;
      }
      const rms = Math.sqrt(sum / buf.length);
      setLevel(clamp(rms * 3.2, 0, 1));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // getAnalyser is a ref reader; intentionally not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  return level;
}

/* ------------------------- RemoteCamSenderDialog -------------------------
   Companion sender: this device's camera/mic as a remote cam for a Slate
   studio tab. Transport is BroadcastChannel (same browser, this device) —
   frames really are sent and drawn into the studio PiP. LAN IPs cannot be
   listened on from a web page, so they are stored reference fields for a
   native companion app, labelled as such. Cancellable at every stage. */

type RemoteMsg = {
  type: string; id?: string; ts?: number; from?: string;
  dataUrl?: string; w?: number; h?: number;
};

function RemoteCamSenderDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { resolvedTheme: th, notify } = useApp();
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [muted, setMuted] = useState(false);
  const [sendFrames, setSendFrames] = useState(true);
  const [clients, setClients] = useState(0);
  const [fps, setFps] = useState(0);
  const [rtt, setRtt] = useState<number | null>(null);
  const [transport, setTransport] = useState<'wifi' | 'hotspot' | 'usb'>('wifi');
  const [ips, setIps] = useState<{ wifi: string; hotspot: string; usb: string }>(() => {
    try {
      const raw = localStorage.getItem('slate_remote_cam_ips');
      if (raw) return { wifi: '', hotspot: '', usb: '', ...JSON.parse(raw) };
    } catch { /* fresh */ }
    return { wifi: '', hotspot: '', usb: '' };
  });

  const senderIdRef = useRef(uid('sender'));
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const cancelledRef = useRef(false);
  const clientsRef = useRef(new Map<string, number>());
  const sendFramesRef = useRef(sendFrames);
  sendFramesRef.current = sendFrames;

  const level = useAnalyserLevel(() => analyserRef.current, status === 'live' && !muted);

  const stopAll = useCallback((notifyStudio = true) => {
    cancelledRef.current = true;
    try {
      if (notifyStudio) channelRef.current?.postMessage({ type: 'sender-bye', id: senderIdRef.current, ts: Date.now() } satisfies RemoteMsg);
    } catch { /* channel closed */ }
    channelRef.current?.close();
    channelRef.current = null;
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    analyserRef.current = null;
    void audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    clientsRef.current.clear();
    setClients(0);
    setFps(0);
    setRtt(null);
    setStatus('idle');
  }, []);

  useEffect(() => {
    if (!open) stopAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => () => stopAll(), [stopAll]);

  useEffect(() => {
    try { localStorage.setItem('slate_remote_cam_ips', JSON.stringify(ips)); } catch { /* private mode */ }
  }, [ips]);

  const start = async () => {
    cancelledRef.current = false;
    setStatus('connecting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (cancelledRef.current) { stopStream(stream); return; }
      streamRef.current = stream;
      stream.getAudioTracks().forEach((t) => { t.enabled = !muted; });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        void videoRef.current.play().catch(() => undefined);
      }
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      analyserRef.current = analyser;

      const channel = new BroadcastChannel(REMOTE_CHANNEL);
      channelRef.current = channel;
      channel.onmessage = (e: MessageEvent<RemoteMsg>) => {
        const msg = e.data;
        if (!msg || msg.id === senderIdRef.current) return;
        if (msg.type === 'studio-ack' && msg.id) {
          clientsRef.current.set(msg.id, Date.now());
          setClients(clientsRef.current.size);
        } else if (msg.type === 'pong' && typeof msg.ts === 'number') {
          setRtt(Math.max(0, Date.now() - msg.ts));
        } else if (msg.type === 'ping' && msg.from === 'studio') {
          try { channel.postMessage({ type: 'pong', id: senderIdRef.current, ts: msg.ts } satisfies RemoteMsg); } catch { /* closed */ }
        }
      };
      const hello = () => {
        try { channel.postMessage({ type: 'sender-hello', id: senderIdRef.current, ts: Date.now() } satisfies RemoteMsg); } catch { /* closed */ }
      };
      hello();
      setStatus('live');
      notify('Remote cam sender is live. Open the studio in another tab/window of this browser.', 'success');
    } catch (err) {
      if (cancelledRef.current) return;
      setStatus('error');
      notify(err instanceof Error ? `Camera/mic unavailable: ${err.message}` : 'Camera/mic unavailable', 'error');
    }
  };

  /* Heartbeat + ping + client pruning + frame sending while live. */
  useEffect(() => {
    if (status !== 'live') return;
    const frameCanvas = document.createElement('canvas');
    const beat = window.setInterval(() => {
      const ch = channelRef.current;
      if (!ch) return;
      try {
        ch.postMessage({ type: 'sender-hello', id: senderIdRef.current, ts: Date.now() } satisfies RemoteMsg);
        ch.postMessage({ type: 'ping', id: senderIdRef.current, from: 'sender', ts: Date.now() } satisfies RemoteMsg);
      } catch { /* closed */ }
      const cutoff = Date.now() - 4500;
      clientsRef.current.forEach((seen, id) => { if (seen < cutoff) clientsRef.current.delete(id); });
      setClients(clientsRef.current.size);
    }, 1500);
    const frames = window.setInterval(() => {
      const ch = channelRef.current;
      const video = videoRef.current;
      if (!ch || !video || !sendFramesRef.current || video.videoWidth === 0) return;
      const w = 480;
      const h = Math.max(2, Math.round((video.videoHeight / video.videoWidth) * w));
      frameCanvas.width = w;
      frameCanvas.height = h;
      const ctx = frameCanvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, w, h);
      try {
        ch.postMessage({
          type: 'sender-frame', id: senderIdRef.current, ts: Date.now(),
          dataUrl: frameCanvas.toDataURL('image/jpeg', 0.55), w, h,
        } satisfies RemoteMsg);
      } catch { /* closed */ }
    }, 500);
    return () => { window.clearInterval(beat); window.clearInterval(frames); };
  }, [status]);

  /* Measured camera fps (requestVideoFrameCallback where available). */
  useEffect(() => {
    if (status !== 'live') return;
    const video = videoRef.current;
    if (!video) return;
    let frames = 0;
    let last = performance.now();
    let raf = 0;
    let stopped = false;
    const count = () => {
      frames += 1;
      const now = performance.now();
      if (now - last >= 1000) {
        setFps(Math.round((frames * 1000) / (now - last)));
        frames = 0;
        last = now;
      }
    };
    const vfc = (video as HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
    }).requestVideoFrameCallback;
    if (vfc) {
      const loop = () => { if (stopped) return; count(); vfc.call(video, loop); };
      vfc.call(video, loop);
    } else {
      const loop = () => { if (stopped) return; count(); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    }
    return () => { stopped = true; cancelAnimationFrame(raf); };
  }, [status]);

  if (!open) return null;

  const ipValid = (v: string) => v === '' || /^(\d{1,3}\.){3}\d{1,3}(:\d{1,5})?$/.test(v.trim());
  const activeIp = ips[transport].trim();

  return (
    <Shell
      title="Remote Cam Sender"
      subtitle="Use this device's camera + mic as the studio facecam (companion sender)"
      onClose={() => { stopAll(); onClose(); }}
      z={78}
    >
      <div className="relative overflow-hidden rounded-2xl bg-black aspect-video">
        <video ref={videoRef} muted playsInline autoPlay className="h-full w-full object-cover -scale-x-100" />
        {status !== 'live' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white/80">
            <Cast size={28} />
            <span className="text-xs font-bold">
              {status === 'connecting' ? 'Connecting… (waiting for camera permission)' : 'Sender is off'}
            </span>
          </div>
        )}
        <span
          className="absolute left-2 top-2 rounded-full px-2 py-0.5 text-[10px] font-black tracking-wide text-white"
          style={{ background: status === 'live' ? '#e11d48' : 'rgba(0,0,0,.55)' }}
        >
          {status === 'live' ? '● SENDING' : status.toUpperCase()}
        </span>
        <span className="absolute right-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white tabular-nums">
          {clients} studio{clients === 1 ? '' : 's'} · {fps} fps · RTT {rtt === null ? '—' : `${rtt}ms`}
        </span>
      </div>

      <div className="flex items-center gap-2 rounded-xl px-3 py-2.5" style={{ background: th.surface2 }}>
        <button
          type="button"
          onClick={() => {
            const next = !muted;
            setMuted(next);
            streamRef.current?.getAudioTracks().forEach((t) => { t.enabled = !next; });
          }}
          className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-white"
          style={{ background: muted ? '#e11d48' : th.accent }}
          aria-pressed={muted}
        >
          {muted ? <MicOff size={13} /> : <Mic size={13} />} {muted ? 'Muted' : 'Mic on'}
        </button>
        <VuMeter level={level} muted={muted} />
        <span className="ml-auto text-[11px] font-bold tabular-nums" style={{ color: th.muted }}>
          clients {clients} · {fps} fps
        </span>
      </div>

      <ToggleRow
        th={th} label="Send preview frames to studio"
        hint="~2 fps JPEG frames over BroadcastChannel; drawn into the studio PiP"
        value={sendFrames} onChange={setSendFrames}
      />

      <Segmented
        th={th} label="Companion connection (for a native helper app)"
        value={transport}
        options={[
          { id: 'wifi', label: 'Wi-Fi' },
          { id: 'hotspot', label: 'Hotspot' },
          { id: 'usb', label: 'USB' },
        ]}
        onChange={setTransport}
      />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {([
          ['wifi', 'Wi-Fi IP', Wifi, '192.168.1.20'],
          ['hotspot', 'Hotspot IP', Smartphone, '192.168.43.1'],
          ['usb', 'USB IP', Usb, '192.168.42.129'],
        ] as const).map(([key, label, Icon, placeholder]) => (
          <label key={key} className="block">
            <span className="flex items-center gap-1 text-[11px] font-bold" style={{ color: th.muted }}>
              <Icon size={12} /> {label}
            </span>
            <input
              value={ips[key]}
              onChange={(e) => setIps((p) => ({ ...p, [key]: e.target.value }))}
              placeholder={placeholder}
              inputMode="decimal"
              className="mt-1 w-full rounded-xl border px-2.5 py-2 text-xs outline-none tabular-nums"
              style={{
                background: th.surface2, color: th.text,
                borderColor: ipValid(ips[key]) ? th.border : '#e11d48',
              }}
              aria-label={label}
            />
          </label>
        ))}
      </div>
      {activeIp && (
        <button
          type="button"
          className="text-[11px] font-bold"
          style={{ color: th.accent }}
          onClick={() => {
            void navigator.clipboard?.writeText(activeIp).then(
              () => notify(`Copied ${transport} address ${activeIp}`, 'success'),
              () => notify('Clipboard unavailable in this browser', 'error'),
            );
          }}
        >
          Copy {transport} address ({activeIp})
        </button>
      )}

      <p className="rounded-xl border px-3 py-2.5 text-[11px] leading-relaxed" style={{ borderColor: th.border, color: th.muted }}>
        Honest limit: a web page cannot open a listening server on your Wi-Fi / hotspot / USB
        network, so Slate does not pretend to. The sender above really works between tabs or
        windows of <b>this browser on this device</b> (BroadcastChannel). The IP fields are saved
        reference addresses for a native companion app on the same local network.
      </p>

      <div className="flex gap-2">
        {status === 'live' ? (
          <button
            type="button"
            onClick={() => { stopAll(); onClose(); }}
            className="flex-1 rounded-xl bg-rose-600 py-2.5 text-xs font-black text-white"
          >
            ■ Stop sender &amp; close
          </button>
        ) : status === 'connecting' ? (
          <button
            type="button"
            onClick={() => { stopAll(); notify('Remote cam connection cancelled', 'info'); }}
            className="flex-1 rounded-xl py-2.5 text-xs font-black text-white"
            style={{ background: '#e11d48' }}
          >
            Cancel connection
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void start()}
            className="flex-1 rounded-xl py-2.5 text-xs font-black"
            style={{ background: th.accent, color: th.accentFg }}
          >
            <Radio size={13} className="inline -mt-0.5 mr-1" /> Start sender
          </button>
        )}
        <button
          type="button"
          onClick={() => { stopAll(); onClose(); }}
          className="rounded-xl px-4 py-2.5 text-xs font-bold"
          style={{ background: th.surface2 }}
        >
          Close
        </button>
      </div>
    </Shell>
  );
}

/* ------------------------- RecordingStudioDialog -------------------------
   ClassRecordingSetupDialog (Video / Camera & Sync / Extras tabs, framing
   preview, 3-2-1 countdown) that hands over to a floating draggable
   Recording HUD dock while recording. */

export function RecordingStudioDialog({
  open, onClose, canvasRef, documentId, cleanMode, onCleanModeChange,
}: {
  open: boolean;
  onClose: () => void;
  canvasRef?: React.RefObject<HTMLCanvasElement | null>;
  documentId?: string | null;
  cleanMode: boolean;
  onCleanModeChange: (v: boolean) => void;
}) {
  const { resolvedTheme: th, notify, settings, updateSettings, documents, finishRecording } = useApp();

  const [phase, setPhase] = useState<'setup' | 'countdown' | 'recording'>('setup');
  const [tab, setTab] = useState<'video' | 'camera' | 'extras'>('video');
  const [title, setTitle] = useState('');
  const [source, setSource] = useState<SourceKind>('canvas');
  const [aspect, setAspect] = useState<AspectKind>('16:9');
  const [quality, setQuality] = useState<RecordingQualityPreset>(settings.recordingQuality ?? 'HD_720');
  const [fps, setFps] = useState(30);
  const [format, setFormat] = useState<FormatPref>('auto');
  const [fit, setFit] = useState<'contain' | 'cover'>('contain');
  const [bg, setBg] = useState<'black' | 'white'>('black');
  const [srcDims, setSrcDims] = useState<{ w: number; h: number } | null>(null);

  const [withMic, setWithMic] = useState(settings.recordingMicEnabled !== false);
  const [gain, setGain] = useState(1);
  const [muted, setMuted] = useState(false);
  const [micReady, setMicReady] = useState(false);
  const [syncDelayMs, setSyncDelayMs] = useState(0);

  const [faceEnabled, setFaceEnabled] = useState(false);
  const [faceReady, setFaceReady] = useState(false);
  const [facePos, setFacePos] = useState<FacePos>('BR');
  const [faceSize, setFaceSize] = useState(0.24);
  const [remoteOpen, setRemoteOpen] = useState(false);
  const [remotePip, setRemotePip] = useState(false);
  const [remoteClients, setRemoteClients] = useState(0);
  const [remoteRtt, setRemoteRtt] = useState<number | null>(null);
  const [remoteThumb, setRemoteThumb] = useState<string | null>(null);

  const [countdownEnabled, setCountdownEnabled] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [autoChapter, setAutoChapter] = useState(true);
  const [chapterPrefix, setChapterPrefix] = useState('Chapter');
  const [downloadAfterSave, setDownloadAfterSave] = useState(false);
  const [teleText, setTeleText] = useState('');
  const [teleSpeed, setTeleSpeed] = useState(36);
  const [teleFont, setTeleFont] = useState(28);
  const [teleOpen, setTeleOpen] = useState(false);
  const [telePlaying, setTelePlaying] = useState(false);
  const [teleOffset, setTeleOffset] = useState(0);
  const [teleEditing, setTeleEditing] = useState(false);

  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [chapterDraft, setChapterDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [discardArm, setDiscardArm] = useState(false);
  const [flash, setFlash] = useState(false);
  const [hudPos, setHudPos] = useState<{ x: number; y: number } | null>(null);
  const [starting, setStarting] = useState(false);

  /* refs (draw loop / recorder read these, not stale state) */
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const sourceRef = useRef(source); sourceRef.current = source;
  const fitRef = useRef(fit); fitRef.current = fit;
  const bgRef = useRef(bg); bgRef.current = bg;
  const faceEnabledRef = useRef(faceEnabled); faceEnabledRef.current = faceEnabled;
  const facePosRef = useRef(facePos); facePosRef.current = facePos;
  const faceSizeRef = useRef(faceSize); faceSizeRef.current = faceSize;
  const remotePipRef = useRef(remotePip); remotePipRef.current = remotePip;
  const gainRef = useRef(gain); gainRef.current = gain;
  const mutedRef = useRef(muted); mutedRef.current = muted;
  const syncDelayRef = useRef(syncDelayMs); syncDelayRef.current = syncDelayMs;
  const chaptersRef = useRef(chapters); chaptersRef.current = chapters;
  const elapsedRef = useRef(0);

  const sourceCanvasElRef = useRef<HTMLCanvasElement | null>(null);
  const displayStreamRef = useRef<MediaStream | null>(null);
  const displayVideoRef = useRef<HTMLVideoElement | null>(null);
  const faceStreamRef = useRef<MediaStream | null>(null);
  const faceVideoRef = useRef<HTMLVideoElement | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const delayNodeRef = useRef<DelayNode | null>(null);
  const destNodeRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const micConnectedRef = useRef(false);
  const displayAudioConnectedRef = useRef(false);

  const compositeRef = useRef<HTMLCanvasElement | null>(null);
  if (!compositeRef.current && typeof document !== 'undefined') {
    compositeRef.current = document.createElement('canvas');
  }
  const drawRafRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const adapterRef = useRef<CanvasRecorderHandle | null>(null);
  const stopPromiseRef = useRef<Promise<{ blob: Blob; durationMs: number; chapters: Chapter[] }> | null>(null);
  const lastBlobRef = useRef<Blob | null>(null);
  const startedAtRef = useRef(0);
  const pausedAccumRef = useRef(0);
  const pauseStartRef = useRef(0);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<{ dx: number; dy: number } | null>(null);
  const titleForDocRef = useRef<string | null>(null);
  const stopAndSaveRef = useRef<(() => Promise<void>) | null>(null);

  const studioIdRef = useRef(uid('studio'));
  const remoteImgRef = useRef<HTMLImageElement | null>(null);
  const remoteLastFrameRef = useRef(0);
  const remoteSendersRef = useRef(new Map<string, number>());

  const vuActive = micReady || phase === 'recording';
  const vuLevel = useAnalyserLevel(() => analyserRef.current, vuActive && !muted);

  const docName = useMemo(
    () => documents.find((d) => d.id === documentId)?.name,
    [documents, documentId],
  );

  useEffect(() => {
    if (open && titleForDocRef.current !== (documentId ?? '')) {
      titleForDocRef.current = documentId ?? '';
      setTitle(docName ? `${docName} — class recording` : 'Class recording');
    }
  }, [open, documentId, docName]);

  /* ---------- audio graph: mic/display -> gain -> analyser -> delay -> dest ---------- */
  const ensureAudioGraph = useCallback(() => {
    if (audioCtxRef.current) {
      void audioCtxRef.current.resume().catch(() => undefined);
      return audioCtxRef.current;
    }
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const gainNode = ctx.createGain();
    gainNode.gain.value = mutedRef.current ? 0 : gainRef.current;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    const delay = ctx.createDelay(1);
    delay.delayTime.value = syncDelayRef.current / 1000;
    const dest = ctx.createMediaStreamDestination();
    gainNode.connect(analyser);
    analyser.connect(delay);
    delay.connect(dest);
    audioCtxRef.current = ctx;
    gainNodeRef.current = gainNode;
    analyserRef.current = analyser;
    delayNodeRef.current = delay;
    destNodeRef.current = dest;
    return ctx;
  }, []);

  useEffect(() => {
    if (gainNodeRef.current && audioCtxRef.current) {
      gainNodeRef.current.gain.setTargetAtTime(muted ? 0 : gain, audioCtxRef.current.currentTime, 0.03);
    }
  }, [gain, muted]);
  useEffect(() => {
    if (delayNodeRef.current && audioCtxRef.current) {
      delayNodeRef.current.delayTime.setTargetAtTime(syncDelayMs / 1000, audioCtxRef.current.currentTime, 0.03);
    }
  }, [syncDelayMs]);

  const ensureMic = useCallback(async (): Promise<boolean> => {
    if (micStreamRef.current?.getAudioTracks().some((t) => t.readyState === 'live')) {
      setMicReady(true);
      return true;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      micStreamRef.current = stream;
      const ctx = ensureAudioGraph();
      if (!micConnectedRef.current && gainNodeRef.current) {
        ctx.createMediaStreamSource(stream).connect(gainNodeRef.current);
        micConnectedRef.current = true;
      }
      setMicReady(true);
      return true;
    } catch {
      setMicReady(false);
      return false;
    }
  }, [ensureAudioGraph]);

  const ensureFace = useCallback(async (): Promise<boolean> => {
    if (faceStreamRef.current?.getVideoTracks().some((t) => t.readyState === 'live')) {
      setFaceReady(true);
      return true;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      faceStreamRef.current = stream;
      faceVideoRef.current = makeVideoEl(stream);
      setFaceReady(true);
      return true;
    } catch {
      setFaceReady(false);
      return false;
    }
  }, []);

  const ensureDisplay = useCallback(async (): Promise<boolean> => {
    if (displayStreamRef.current?.getVideoTracks().some((t) => t.readyState === 'live')) return true;
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 30 } },
        audio: true,
      });
      displayStreamRef.current = stream;
      displayVideoRef.current = makeVideoEl(stream);
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (phaseRef.current === 'recording') {
          notify('Screen share ended — stopping and saving the recording.', 'info');
          void stopAndSaveRef.current?.();
        }
      });
      return true;
    } catch {
      return false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notify]);

  const releasePreviews = useCallback(() => {
    stopStream(micStreamRef.current); micStreamRef.current = null; micConnectedRef.current = false;
    stopStream(faceStreamRef.current); faceStreamRef.current = null; faceVideoRef.current = null;
    stopStream(displayStreamRef.current); displayStreamRef.current = null; displayVideoRef.current = null;
    displayAudioConnectedRef.current = false;
    analyserRef.current = null;
    gainNodeRef.current = null;
    delayNodeRef.current = null;
    destNodeRef.current = null;
    void audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    setMicReady(false);
    setFaceReady(false);
  }, []);

  /* Release camera/mic if the parent closes the setup dialog. */
  useEffect(() => {
    if (!open && phaseRef.current === 'setup') releasePreviews();
  }, [open, releasePreviews]);

  /* ---------- remote-cam receiver (BroadcastChannel) ---------- */
  useEffect(() => {
    if (!open && phase === 'setup') return;
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(REMOTE_CHANNEL);
    channel.onmessage = (e: MessageEvent<RemoteMsg>) => {
      const msg = e.data;
      if (!msg || msg.id === studioIdRef.current) return;
      if (msg.type === 'sender-hello' && msg.id) {
        remoteSendersRef.current.set(msg.id, Date.now());
        setRemoteClients(remoteSendersRef.current.size);
        try { channel.postMessage({ type: 'studio-ack', id: studioIdRef.current, ts: Date.now() } satisfies RemoteMsg); } catch { /* closed */ }
      } else if (msg.type === 'sender-frame' && msg.dataUrl) {
        if (!remoteImgRef.current) remoteImgRef.current = new Image();
        remoteImgRef.current.src = msg.dataUrl;
        remoteLastFrameRef.current = Date.now();
        setRemoteThumb(msg.dataUrl);
        if (msg.id) remoteSendersRef.current.set(msg.id, Date.now());
        setRemoteClients(remoteSendersRef.current.size);
      } else if (msg.type === 'sender-bye' && msg.id) {
        remoteSendersRef.current.delete(msg.id);
        setRemoteClients(remoteSendersRef.current.size);
      } else if (msg.type === 'ping' && msg.from === 'sender') {
        try { channel.postMessage({ type: 'pong', id: studioIdRef.current, ts: msg.ts } satisfies RemoteMsg); } catch { /* closed */ }
      } else if (msg.type === 'pong' && typeof msg.ts === 'number') {
        setRemoteRtt(Math.max(0, Date.now() - msg.ts));
      }
    };
    const beat = window.setInterval(() => {
      try { channel.postMessage({ type: 'ping', id: studioIdRef.current, from: 'studio', ts: Date.now() } satisfies RemoteMsg); } catch { /* closed */ }
      const cutoff = Date.now() - 4500;
      remoteSendersRef.current.forEach((seen, id) => { if (seen < cutoff) remoteSendersRef.current.delete(id); });
      setRemoteClients(remoteSendersRef.current.size);
      if (remoteSendersRef.current.size === 0) setRemoteRtt(null);
    }, 2000);
    return () => { window.clearInterval(beat); channel.close(); };
  }, [open, phase]);

  /* ---------- composite drawing ---------- */
  const drawCompositeFrame = useCallback(() => {
    const canvas = compositeRef.current;
    if (!canvas || canvas.width === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.fillStyle = bgRef.current === 'white' ? '#ffffff' : '#000000';
    ctx.fillRect(0, 0, W, H);

    let src: CanvasImageSource | null = null;
    let sw = 0;
    let sh = 0;
    if (sourceRef.current === 'display' && displayVideoRef.current?.videoWidth) {
      src = displayVideoRef.current; sw = displayVideoRef.current.videoWidth; sh = displayVideoRef.current.videoHeight;
    } else if (sourceRef.current === 'camera' && faceVideoRef.current?.videoWidth) {
      src = faceVideoRef.current; sw = faceVideoRef.current.videoWidth; sh = faceVideoRef.current.videoHeight;
    } else {
      const el = sourceCanvasElRef.current?.isConnected
        ? sourceCanvasElRef.current
        : findLargestCanvas(canvasRef?.current);
      if (el) { sourceCanvasElRef.current = el; src = el; sw = el.width; sh = el.height; }
    }
    if (src && sw > 0 && sh > 0) {
      const scale = fitRef.current === 'cover'
        ? Math.max(W / sw, H / sh)
        : Math.min(W / sw, H / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      try { ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh); } catch { /* tainted/transient */ }
    }

    /* PiP: remote cam (fresh frames) wins over local facecam. */
    if (sourceRef.current !== 'camera') {
      let pip: CanvasImageSource | null = null;
      let pw = 0;
      let ph = 0;
      const remoteFresh = Date.now() - remoteLastFrameRef.current < 2500;
      if (remotePipRef.current && remoteFresh && remoteImgRef.current?.complete && remoteImgRef.current.naturalWidth > 0) {
        pip = remoteImgRef.current; pw = remoteImgRef.current.naturalWidth; ph = remoteImgRef.current.naturalHeight;
      } else if (faceEnabledRef.current && faceVideoRef.current?.videoWidth) {
        pip = faceVideoRef.current; pw = faceVideoRef.current.videoWidth; ph = faceVideoRef.current.videoHeight;
      }
      if (pip && pw > 0 && ph > 0) {
        const boxW = Math.round(W * faceSizeRef.current);
        const boxH = Math.round(boxW * 9 / 16);
        const margin = Math.round(W * 0.02);
        const x = facePosRef.current.includes('L') ? margin : W - boxW - margin;
        const y = facePosRef.current.includes('T') ? margin : H - boxH - margin;
        const scale = Math.max(boxW / pw, boxH / ph);
        const dw = pw * scale;
        const dh = ph * scale;
        ctx.save();
        ctx.beginPath();
        const r = Math.min(18, boxH / 6);
        ctx.roundRect(x, y, boxW, boxH, r);
        ctx.clip();
        try { ctx.drawImage(pip, x + (boxW - dw) / 2, y + (boxH - dh) / 2, dw, dh); } catch { /* transient */ }
        ctx.restore();
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, boxW, boxH, r);
        ctx.strokeStyle = 'rgba(255,255,255,.85)';
        ctx.lineWidth = Math.max(2, W / 640);
        ctx.stroke();
        ctx.restore();
      }
    }
  }, [canvasRef]);

  const startDrawLoop = useCallback(() => {
    cancelAnimationFrame(drawRafRef.current);
    const loop = () => {
      drawCompositeFrame();
      drawRafRef.current = requestAnimationFrame(loop);
    };
    loop();
  }, [drawCompositeFrame]);

  /* Framing preview in the Video tab (real pixels from the source). */
  useEffect(() => {
    if (!open || phase !== 'setup' || tab !== 'video') return;
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const preview = previewCanvasRef.current;
      if (!preview) return;
      const ctx = preview.getContext('2d');
      if (!ctx) return;
      const W = preview.width;
      const H = preview.height;
      ctx.fillStyle = bg === 'white' ? '#f8fafc' : '#0b0f14';
      ctx.fillRect(0, 0, W, H);
      let src: CanvasImageSource | null = null;
      let sw = 0;
      let sh = 0;
      if (source === 'display' && displayVideoRef.current?.videoWidth) {
        src = displayVideoRef.current; sw = displayVideoRef.current.videoWidth; sh = displayVideoRef.current.videoHeight;
      } else if (source === 'camera' && faceVideoRef.current?.videoWidth) {
        src = faceVideoRef.current; sw = faceVideoRef.current.videoWidth; sh = faceVideoRef.current.videoHeight;
      } else if (source === 'canvas') {
        const el = findLargestCanvas(canvasRef?.current);
        if (el) { src = el; sw = el.width; sh = el.height; }
      }
      if (src && sw > 0) {
        setSrcDims((prev) => (prev?.w === sw && prev?.h === sh ? prev : { w: sw, h: sh }));
        const scale = fit === 'cover' ? Math.max(W / sw, H / sh) : Math.min(W / sw, H / sh);
        try { ctx.drawImage(src, (W - sw * scale) / 2, (H - sh * scale) / 2, sw * scale, sh * scale); } catch { /* transient */ }
      } else {
        setSrcDims((prev) => (prev === null ? prev : null));
        ctx.fillStyle = bg === 'white' ? '#64748b' : '#94a3b8';
        ctx.font = '600 26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          source === 'canvas' ? 'No editor canvas found yet' : 'Preview starts when you press Start (permission prompt)',
          W / 2, H / 2,
        );
      }
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [open, phase, tab, source, fit, bg, canvasRef]);

  /* ---------- recording engine ---------- */
  const currentElapsed = useCallback(() => {
    if (!startedAtRef.current) return 0;
    const now = Date.now();
    const pausedNow = pauseStartRef.current ? now - pauseStartRef.current : 0;
    return Math.max(0, now - startedAtRef.current - pausedAccumRef.current - pausedNow);
  }, []);

  useEffect(() => {
    if (phase !== 'recording') return;
    const t = window.setInterval(() => {
      const ms = currentElapsed();
      elapsedRef.current = ms;
      setElapsed(ms);
    }, 200);
    return () => window.clearInterval(t);
  }, [phase, currentElapsed]);

  const cleanupRecordingResources = useCallback(() => {
    cancelAnimationFrame(drawRafRef.current);
    releasePreviews();
  }, [releasePreviews]);

  const stopInternal = useCallback((): Promise<{ blob: Blob; durationMs: number; chapters: Chapter[] }> => {
    if (stopPromiseRef.current) return stopPromiseRef.current;
    const promise = new Promise<{ blob: Blob; durationMs: number; chapters: Chapter[] }>((resolve) => {
      const recorder = recorderRef.current;
      const finish = () => {
        const blob = new Blob(chunksRef.current, { type: recorder?.mimeType || pickMime('auto') || 'video/webm' });
        lastBlobRef.current = blob;
        const result = { blob, durationMs: currentElapsed(), chapters: [...chaptersRef.current] };
        recorderRef.current = null;
        cleanupRecordingResources();
        resolve(result);
      };
      if (!recorder || recorder.state === 'inactive') { finish(); return; }
      recorder.onstop = finish;
      try { recorder.stop(); } catch { finish(); }
    });
    stopPromiseRef.current = promise;
    return promise;
  }, [cleanupRecordingResources, currentElapsed]);

  const resetAfterRecording = useCallback(() => {
    setPhase('setup');
    setElapsed(0);
    elapsedRef.current = 0;
    setPaused(false);
    setChapters([]);
    setChapterDraft('');
    setDiscardArm(false);
    setTelePlaying(false);
    stopPromiseRef.current = null;
    adapterRef.current = null;
    chunksRef.current = [];
    startedAtRef.current = 0;
    pausedAccumRef.current = 0;
    pauseStartRef.current = 0;
  }, []);

  const pauseRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder?.state === 'recording') {
      recorder.pause();
      pauseStartRef.current = Date.now();
      setPaused(true);
    }
  }, []);

  const resumeRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder?.state === 'paused') {
      recorder.resume();
      if (pauseStartRef.current) pausedAccumRef.current += Date.now() - pauseStartRef.current;
      pauseStartRef.current = 0;
      setPaused(false);
    }
  }, []);

  const addChapter = useCallback((label?: string) => {
    const atMs = currentElapsed();
    const text = (label ?? '').trim() || `${chapterPrefix.trim() || 'Chapter'} ${chaptersRef.current.length + 1}`;
    setChapters((prev) => [...prev, { label: text, atMs }]);
    notify(`Chapter “${text}” at ${fmtClock(atMs)}`, 'success');
  }, [chapterPrefix, currentElapsed, notify]);

  const beginRecording = () => {
    const composite = compositeRef.current;
    if (!composite || typeof MediaRecorder === 'undefined' || !composite.captureStream) {
      notify('MediaRecorder / canvas capture is not supported in this browser.', 'error');
      setPhase('setup');
      return;
    }
    let sw = 1280;
    let sh = 720;
    if (source === 'canvas') {
      const el = sourceCanvasElRef.current ?? findLargestCanvas(canvasRef?.current);
      if (el) { sourceCanvasElRef.current = el; sw = el.width; sh = el.height; }
    } else if (source === 'display' && displayVideoRef.current?.videoWidth) {
      sw = displayVideoRef.current.videoWidth; sh = displayVideoRef.current.videoHeight;
    } else if (source === 'camera' && faceVideoRef.current?.videoWidth) {
      sw = faceVideoRef.current.videoWidth; sh = faceVideoRef.current.videoHeight;
    }
    const size = qualitySize(quality, aspect, sw, sh);
    composite.width = size.w;
    composite.height = size.h;
    drawCompositeFrame();
    startDrawLoop();

    const stream = composite.captureStream(fps);
    /* Audio: mic and/or shared-tab audio through the gain/analyser/delay graph. */
    let audioAdded = false;
    const addDestTrack = () => {
      const track = destNodeRef.current?.stream.getAudioTracks()[0];
      if (track && !audioAdded) { stream.addTrack(track); audioAdded = true; }
    };
    if (withMic && micStreamRef.current) { ensureAudioGraph(); addDestTrack(); }
    const displayAudio = displayStreamRef.current?.getAudioTracks() ?? [];
    if (source === 'display' && displayAudio.length && displayStreamRef.current) {
      const ctx = ensureAudioGraph();
      if (!displayAudioConnectedRef.current && gainNodeRef.current) {
        try {
          ctx.createMediaStreamSource(new MediaStream(displayAudio)).connect(gainNodeRef.current);
          displayAudioConnectedRef.current = true;
        } catch { /* some browsers refuse display-audio routing */ }
      }
      addDestTrack();
    }

    const mime = pickMime(format);
    if (format === 'mp4' && mime && !mime.includes('mp4')) {
      notify('This browser cannot record MP4 — recording WebM instead (Safari records MP4).', 'info');
    }
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, {
        mimeType: mime || undefined,
        videoBitsPerSecond: bitrateFor(quality),
        audioBitsPerSecond: 128_000,
      });
    } catch (err) {
      cancelAnimationFrame(drawRafRef.current);
      notify(err instanceof Error ? `Could not start recorder: ${err.message}` : 'Could not start recorder', 'error');
      setPhase('setup');
      return;
    }
    chunksRef.current = [];
    stopPromiseRef.current = null;
    lastBlobRef.current = null;
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunksRef.current.push(e.data); };
    recorder.onerror = () => notify('Recorder error — the take may be incomplete.', 'error');
    recorderRef.current = recorder;
    startedAtRef.current = Date.now();
    pausedAccumRef.current = 0;
    pauseStartRef.current = 0;
    elapsedRef.current = 0;
    setElapsed(0);
    setPaused(false);
    setDiscardArm(false);
    const initialChapters: Chapter[] = autoChapter ? [{ label: 'Start', atMs: 0 }] : [];
    chaptersRef.current = initialChapters;
    setChapters(initialChapters);
    adapterRef.current = {
      startedAt: startedAtRef.current,
      stop: stopInternal,
      pause: pauseRecording,
      resume: resumeRecording,
      addChapter: (label: string) => {
        const ch = { label, atMs: currentElapsed() };
        chaptersRef.current = [...chaptersRef.current, ch];
        setChapters(chaptersRef.current);
      },
      setMicMuted: (m: boolean) => setMuted(m),
    };
    recorder.start(1000);
    setCountdown(null);
    setPhase('recording');
    if (teleOpen && teleText.trim()) setTelePlaying(true);
    notify(`Recording ${size.w}×${size.h} · ${fps} fps${audioAdded ? ' · with audio' : ' · video only'}`, 'success');
  };
  const beginRef = useRef(beginRecording);
  beginRef.current = beginRecording;

  const prepareAndStart = async () => {
    if (phase !== 'setup' || starting) return;
    if (typeof MediaRecorder === 'undefined') {
      notify('MediaRecorder is not supported in this browser.', 'error');
      return;
    }
    setStarting(true);
    try {
      if (source === 'canvas') {
        const el = findLargestCanvas(canvasRef?.current);
        if (!el) {
          notify('No editor canvas found. Open a document, or choose Screen / Camera as the source.', 'error');
          return;
        }
        sourceCanvasElRef.current = el;
      }
      if (source === 'display' && !(await ensureDisplay())) {
        notify('Screen/window capture was cancelled or is unavailable — nothing recorded.', 'error');
        return;
      }
      if (source === 'camera' && !(await ensureFace())) {
        notify('Camera permission denied or no camera found — nothing recorded.', 'error');
        return;
      }
      if (faceEnabled && source !== 'camera' && !(await ensureFace())) {
        notify('Facecam unavailable — recording without it.', 'info');
        setFaceEnabled(false);
      }
      if (remotePip && remoteClients === 0) {
        notify('No remote-cam sender connected yet — PiP will appear if one connects.', 'info');
      }
      if (withMic && !(await ensureMic())) {
        notify('Microphone unavailable — recording video only.', 'info');
      }
      if (countdownEnabled) {
        setCountdown(3);
        setPhase('countdown');
      } else {
        beginRecording();
      }
    } finally {
      setStarting(false);
    }
  };

  useEffect(() => {
    if (phase !== 'countdown' || countdown === null) return;
    if (countdown <= 0) { beginRef.current(); return; }
    const t = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [phase, countdown]);

  const cancelCountdown = () => {
    setCountdown(null);
    setPhase('setup');
    stopStream(displayStreamRef.current);
    displayStreamRef.current = null;
    displayVideoRef.current = null;
    notify('Recording cancelled before it started.', 'info');
  };

  const stopAndSave = async () => {
    if (phaseRef.current !== 'recording' || saving) return;
    const adapter = adapterRef.current;
    if (!adapter) return;
    setSaving(true);
    try {
      const rec = await finishRecording(adapter, title.trim() || 'Class recording', documentId ?? null);
      notify(`Saved “${rec.title}” (${fmtClock(rec.durationMs)}) to Recordings.`, 'success');
      if (downloadAfterSave) {
        const blob = await dataUrlToBlob(rec.dataUrl);
        downloadBlob(blob, `${rec.title.replace(/[^\w-]+/g, '_')}.${extForMime(rec.mimeType)}`);
      }
      resetAfterRecording();
      onClose();
    } catch (err) {
      /* IndexedDB quota etc: never lose the take — hand it over as a download. */
      if (lastBlobRef.current) {
        downloadBlob(lastBlobRef.current, `${(title.trim() || 'class_recording').replace(/[^\w-]+/g, '_')}.${extForMime(lastBlobRef.current.type)}`);
        notify('Could not save into Recordings (storage full?) — the video was downloaded instead.', 'error');
      } else {
        notify(err instanceof Error ? err.message : 'Could not save recording.', 'error');
      }
      resetAfterRecording();
    } finally {
      setSaving(false);
    }
  };
  stopAndSaveRef.current = stopAndSave;

  const discardRecording = async () => {
    if (!discardArm) { setDiscardArm(true); return; }
    await stopInternal().catch(() => undefined);
    resetAfterRecording();
    notify('Recording discarded.', 'info');
  };

  const snapshot = () => {
    const composite = compositeRef.current;
    let canvas: HTMLCanvasElement | null = null;
    if (composite && composite.width > 0 && phaseRef.current === 'recording') {
      drawCompositeFrame();
      canvas = composite;
    } else {
      canvas = findLargestCanvas(canvasRef?.current);
    }
    if (!canvas) { notify('Nothing to snapshot yet.', 'error'); return; }
    setFlash(true);
    window.setTimeout(() => setFlash(false), 180);
    canvas.toBlob((blob) => {
      if (!blob) { notify('Snapshot failed (canvas is protected).', 'error'); return; }
      downloadBlob(blob, `slate-snapshot-${new Date().toISOString().replace(/[:.]/g, '-')}.png`);
      notify('Snapshot PNG downloaded.', 'success');
    }, 'image/png');
  };

  const cycleGain = () => {
    const next = GAIN_STEPS.find((g) => g > gain + 0.001) ?? GAIN_STEPS[0];
    setGain(next);
  };

  const toggleFace = async (next: boolean) => {
    setFaceEnabled(next);
    if (next && !(await ensureFace())) {
      setFaceEnabled(false);
      notify('Facecam unavailable (camera permission?).', 'error');
    }
  };

  const attachFacePreview = (el: HTMLVideoElement | null) => {
    if (el && faceStreamRef.current && el.srcObject !== faceStreamRef.current) {
      el.srcObject = faceStreamRef.current;
      void el.play().catch(() => undefined);
    }
  };

  /* Teleprompter scroll (DOM overlay only — never burned into the video). */
  useEffect(() => {
    if (!teleOpen || !telePlaying) return;
    const t = window.setInterval(() => setTeleOffset((o) => o + teleSpeed * 0.05), 50);
    return () => window.clearInterval(t);
  }, [teleOpen, telePlaying, teleSpeed]);

  /* Unmount: stop everything so camera/mic lights never stay on. */
  useEffect(() => () => {
    cancelAnimationFrame(drawRafRef.current);
    try { if (recorderRef.current?.state !== 'inactive') recorderRef.current?.stop(); } catch { /* gone */ }
    releasePreviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeSetup = () => {
    if (phase !== 'setup') return;
    releasePreviews();
    onClose();
  };

  const mp4Supported = useMemo(() => pickMime('mp4').includes('mp4'), []);
  const outSize = qualitySize(quality, aspect, srcDims?.w ?? 1280, srcDims?.h ?? 720);

  const hudBtn = 'flex flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[9px] font-bold leading-none text-white/90 hover:bg-white/15 disabled:opacity-40 min-w-[52px]';
  const guideWidthPct = aspect === '4:3' ? 75 : aspect === '9:16' ? 31.6 : 100;

  return (
    <>
      {flash && <div className="fixed inset-0 z-[95] bg-white pointer-events-none" aria-hidden />}

      {/* 3-2-1 countdown */}
      {phase === 'countdown' && countdown !== null && (
        <div className="fixed inset-0 z-[90] flex flex-col items-center justify-center bg-black/70 text-white" data-recording-studio="countdown">
          <div className="text-[11px] font-black tracking-[0.3em] text-white/70">RECORDING STARTS IN</div>
          <div key={countdown} className="text-[120px] leading-none font-black tabular-nums animate-pulse">
            {Math.max(1, countdown)}
          </div>
          <div className="text-xs text-white/70 mb-5">{title || 'Class recording'} · {outSize.w}×{outSize.h} · {fps} fps</div>
          <button
            type="button" onClick={cancelCountdown}
            className="rounded-xl bg-white px-5 py-2.5 text-xs font-black text-black"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Teleprompter overlay (not recorded) */}
      {teleOpen && (
        <div
          className="fixed left-1/2 top-3 z-[86] w-[min(720px,94vw)] -translate-x-1/2 rounded-2xl bg-black/88 text-white shadow-2xl backdrop-blur"
          data-recording-studio="teleprompter"
        >
          <div className="flex flex-wrap items-center gap-2 px-3 py-2">
            <span className="flex items-center gap-1.5 text-xs font-black"><ScrollText size={14} /> Teleprompter</span>
            <span className="text-[10px] text-white/60">overlay only — not in the video</span>
            <span className="ml-auto flex items-center gap-1.5">
              <button type="button" className="rounded-lg bg-white/15 px-2 py-1 text-[11px] font-bold"
                onClick={() => { setTeleOffset(0); }}>
                Restart
              </button>
              <button type="button" className="rounded-lg bg-white/15 px-2 py-1 text-[11px] font-bold"
                onClick={() => setTeleEditing((v) => !v)}>
                {teleEditing ? 'Done' : 'Edit'}
              </button>
              <button type="button" className="rounded-lg bg-white px-3 py-1 text-[11px] font-black text-black"
                onClick={() => setTelePlaying((p) => !p)}>
                {telePlaying ? 'Pause' : 'Play'}
              </button>
              <button type="button" className="rounded-lg bg-white/15 p-1.5" aria-label="Close teleprompter"
                onClick={() => { setTelePlaying(false); setTeleOpen(false); }}>
                <X size={13} />
              </button>
            </span>
          </div>
          {teleEditing ? (
            <textarea
              value={teleText} onChange={(e) => setTeleText(e.target.value)} rows={5}
              placeholder="Paste your script…"
              className="mx-3 mb-2 w-[calc(100%-24px)] rounded-xl border border-white/25 bg-white/10 p-3 text-sm outline-none"
            />
          ) : (
            <div className="relative mx-3 mb-2 h-36 overflow-hidden rounded-xl bg-white/5">
              <div
                className="absolute inset-x-0 px-4 pt-16 font-bold leading-snug whitespace-pre-wrap"
                style={{ fontSize: teleFont, transform: `translateY(${-teleOffset}px)` }}
              >
                {teleText || 'No script yet — tap Edit and paste your lines.'}
              </div>
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-rose-500/70" />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 pb-2.5 text-[11px] font-bold text-white/80">
            <label className="flex items-center gap-1.5">Speed
              <input type="range" min={5} max={120} value={teleSpeed}
                onChange={(e) => setTeleSpeed(Number(e.target.value))} className="accent-rose-500" aria-label="Teleprompter speed" />
              <span className="tabular-nums">{teleSpeed}px/s</span>
            </label>
            <label className="flex items-center gap-1.5">Text
              <input type="range" min={16} max={48} value={teleFont}
                onChange={(e) => setTeleFont(Number(e.target.value))} className="accent-rose-500" aria-label="Teleprompter text size" />
              <span className="tabular-nums">{teleFont}px</span>
            </label>
          </div>
        </div>
      )}

      {/* Floating draggable Recording HUD dock */}
      {phase === 'recording' && (
        <div
          className="fixed z-[84] w-[min(580px,calc(100vw-20px))] select-none rounded-2xl bg-black/88 text-white shadow-2xl backdrop-blur"
          style={hudPos ? { left: hudPos.x, top: hudPos.y } : { right: 10, bottom: 10 }}
          data-recording-studio="hud"
          role="toolbar"
          aria-label="Recording controls"
        >
          <div
            className="flex cursor-grab items-center gap-2 px-3 pt-2.5 active:cursor-grabbing"
            style={{ touchAction: 'none' }}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button,input')) return;
              const rect = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
              dragRef.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              setHudPos({
                x: clamp(e.clientX - dragRef.current.dx, 4, Math.max(4, window.innerWidth - 220)),
                y: clamp(e.clientY - dragRef.current.dy, 4, Math.max(4, window.innerHeight - 120)),
              });
            }}
            onPointerUp={() => { dragRef.current = null; }}
            title="Drag to move"
          >
            <GripVertical size={15} className="text-white/50" />
            <span
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-black tracking-wide ${paused ? 'bg-amber-500 text-black' : 'bg-rose-600 text-white'}`}
            >
              <span className={`h-2 w-2 rounded-full bg-white ${paused ? '' : 'animate-pulse'}`} />
              {paused ? 'PAUSED' : 'REC'}
            </span>
            <span className="text-lg font-black tabular-nums leading-none">{fmtClock(elapsed)}</span>
            <span className="rounded-full bg-white/12 px-2 py-1 text-[10px] font-bold tabular-nums" title="Remote-cam round-trip time (0ms = local canvas)">
              RTT {remoteRtt ?? 0}ms
            </span>
            <span className="ml-auto flex items-center gap-2">
              <VuMeter level={vuLevel} muted={muted || !withMic} compact />
              <button
                type="button" onClick={() => setMuted((m) => !m)}
                className={`rounded-lg p-1.5 ${muted ? 'bg-rose-600' : 'bg-white/15'}`}
                aria-label={muted ? 'Unmute microphone' : 'Mute microphone'} aria-pressed={muted}
              >
                {muted ? <MicOff size={14} /> : <Mic size={14} />}
              </button>
              <button
                type="button" onClick={cycleGain}
                className="rounded-full bg-white/15 px-2 py-1 text-[11px] font-black tabular-nums"
                title="Microphone gain — tap to cycle"
              >
                {gain.toFixed(1)}x
              </button>
            </span>
          </div>

          {(faceEnabled && faceReady) || (remotePip && remoteThumb) ? (
            <div className="flex items-center gap-2 px-3 pt-2">
              {faceEnabled && faceReady && (
                <video ref={attachFacePreview} muted playsInline autoPlay
                  className="h-14 w-24 rounded-xl object-cover -scale-x-100 ring-1 ring-white/40" aria-label="Facecam preview" />
              )}
              {remotePip && remoteThumb && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={remoteThumb} alt="Remote cam preview" className="h-14 w-24 rounded-xl object-cover ring-1 ring-white/40" />
              )}
              <span className="text-[10px] font-bold text-white/60">
                {remotePip && remoteThumb ? 'Remote cam PiP' : 'Facecam PiP'} · burned into the video corner
              </span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-stretch gap-1 px-2 py-2">
            <button type="button" className={hudBtn} aria-pressed={faceEnabled}
              onClick={() => void toggleFace(!faceEnabled)}>
              <PictureInPicture2 size={16} /> Facecam
            </button>
            <button type="button" className={hudBtn} aria-pressed={cleanMode}
              onClick={() => onCleanModeChange(!cleanMode)}>
              {cleanMode ? <EyeOff size={16} /> : <Eye size={16} />} Clean
            </button>
            <button type="button" className={hudBtn} aria-pressed={teleOpen}
              onClick={() => { setTeleOpen((v) => !v); if (!teleOpen && teleText.trim()) setTelePlaying(true); }}>
              <ScrollText size={16} /> Prompter
            </button>
            <button type="button" className={hudBtn} onClick={snapshot}>
              <Camera size={16} /> Snapshot
            </button>
            <button type="button" className={hudBtn} onClick={() => addChapter(chapterDraft)}>
              <BookmarkPlus size={16} /> Chapter
            </button>
            <button type="button" className={hudBtn}
              onClick={() => (paused ? resumeRecording() : pauseRecording())}>
              {paused ? <Play size={16} /> : <Pause size={16} />} {paused ? 'Resume' : 'Pause'}
            </button>
            <button type="button" className={hudBtn}
              onClick={() => void discardRecording()}
              title="Discard this take without saving">
              <Trash2 size={16} className={discardArm ? 'text-rose-400' : ''} />
              {discardArm ? 'Sure?' : 'Discard'}
            </button>
            <button
              type="button" disabled={saving}
              onClick={() => void stopAndSave()}
              className="ml-auto flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-black text-white disabled:opacity-50"
            >
              <Square size={13} fill="currentColor" /> {saving ? 'Saving…' : 'Stop / Save'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 px-3 pb-2.5">
            <input
              value={chapterDraft}
              onChange={(e) => setChapterDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { addChapter(chapterDraft); setChapterDraft(''); } }}
              placeholder="Next chapter title (optional)…"
              className="min-w-0 flex-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 text-[11px] outline-none placeholder:text-white/40"
              aria-label="Next chapter title"
            />
            <span className="text-[10px] font-bold text-white/60 tabular-nums">
              {chapters.length} chapter{chapters.length === 1 ? '' : 's'}
            </span>
          </div>
          {chapters.length > 0 && (
            <div className="max-h-20 overflow-y-auto px-3 pb-3">
              <div className="flex flex-wrap gap-1">
                {chapters.map((ch, i) => (
                  <span key={`${ch.atMs}-${i}`} className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] font-bold tabular-nums">
                    {ch.label} · {fmtClock(ch.atMs)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Setup dialog */}
      {open && phase === 'setup' && (
        <Shell
          title="Class Recording Studio"
          subtitle={`${docName ? `${docName} · ` : ''}Frame it, count down, teach — saved to Recordings`}
          onClose={closeSetup}
          wide
          z={70}
        >
          <div className="flex gap-1 rounded-xl p-1" style={{ background: th.surface2 }} role="tablist" aria-label="Recording setup tabs">
            {([
              ['video', 'Video', Video],
              ['camera', 'Camera & Sync', Camera],
              ['extras', 'Extras', ScrollText],
            ] as const).map(([id, label, Icon]) => (
              <button
                key={id} type="button" role="tab" aria-selected={tab === id}
                onClick={() => setTab(id)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-black"
                style={tab === id ? { background: th.accent, color: th.accentFg } : { color: th.muted }}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>

          {tab === 'video' && (
            <div className="space-y-3">
              <label className="block">
                <span className="text-[11px] font-bold" style={{ color: th.muted }}>Recording title</span>
                <input
                  value={title} onChange={(e) => setTitle(e.target.value)}
                  placeholder="Class recording"
                  className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm font-semibold outline-none"
                  style={{ background: th.surface2, borderColor: th.border, color: th.text }}
                />
              </label>

              <Segmented
                th={th} label="Source" value={source}
                options={[
                  { id: 'canvas', label: 'Editor canvas' },
                  { id: 'display', label: 'Screen / window' },
                  { id: 'camera', label: 'Camera only' },
                ]}
                onChange={setSource}
              />

              {/* Framing preview */}
              <div className="relative overflow-hidden rounded-2xl bg-black aspect-video ring-1 ring-black/20">
                <canvas
                  ref={previewCanvasRef} width={960} height={540}
                  data-recording-studio-preview="1"
                  className="h-full w-full"
                  aria-label="Framing preview"
                />
                <div
                  className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 border-2 border-dashed"
                  style={{ width: `${guideWidthPct}%`, borderColor: th.accent }}
                >
                  <div className="absolute inset-[5%] border border-dashed border-white/35" />
                  <span className="absolute left-1.5 top-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-black text-white tabular-nums">
                    {aspect} · {outSize.w}×{outSize.h}
                  </span>
                </div>
                {faceEnabled && faceReady && source !== 'camera' && (
                  <video ref={attachFacePreview} muted playsInline autoPlay
                    className="absolute bottom-2 right-2 h-16 w-28 rounded-xl object-cover -scale-x-100 ring-2 ring-white/70"
                    aria-label="Facecam framing preview" />
                )}
                {remotePip && remoteThumb && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={remoteThumb} alt="Remote cam framing preview"
                    className="absolute bottom-2 left-2 h-16 w-28 rounded-xl object-cover ring-2 ring-white/70" />
                )}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-semibold tabular-nums" style={{ color: th.muted }}>
                <span>Source: {srcDims ? `${srcDims.w}×${srcDims.h}` : '—'}</span>
                <span>Output: {outSize.w}×{outSize.h} · {fps} fps · ~{(bitrateFor(quality) / 1_000_000).toFixed(1)} Mbps</span>
                <span>Format: {(pickMime(format) || 'browser default').split(';')[0]}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Segmented
                  th={th} label="Aspect ratio" value={aspect}
                  options={[
                    { id: '16:9', label: '16:9' }, { id: '4:3', label: '4:3' },
                    { id: '9:16', label: '9:16' }, { id: 'source', label: 'Source' },
                  ]}
                  onChange={setAspect}
                />
                <Segmented
                  th={th} label="Quality" value={quality}
                  options={[
                    { id: 'SD_480', label: '480p' }, { id: 'HD_720', label: '720p' }, { id: 'FHD_1080', label: '1080p' },
                  ]}
                  onChange={(v) => { setQuality(v); updateSettings({ recordingQuality: v }); }}
                />
                <Segmented
                  th={th} label="Frame rate" value={String(fps)}
                  options={[
                    { id: '15', label: '15 fps' }, { id: '24', label: '24 fps' },
                    { id: '30', label: '30 fps' }, { id: '60', label: '60 fps' },
                  ]}
                  onChange={(v) => setFps(Number(v))}
                />
                <Segmented
                  th={th} label="File format" value={format}
                  options={[
                    { id: 'auto', label: 'Auto' },
                    { id: 'mp4', label: mp4Supported ? 'MP4' : 'MP4 (n/a)' },
                    { id: 'webm', label: 'WebM' },
                  ]}
                  onChange={setFormat}
                />
                <Segmented
                  th={th} label="Framing fit" value={fit}
                  options={[{ id: 'contain', label: 'Fit whole page' }, { id: 'cover', label: 'Fill frame (crop)' }]}
                  onChange={setFit}
                />
                <Segmented
                  th={th} label="Letterbox background" value={bg}
                  options={[{ id: 'black', label: 'Black' }, { id: 'white', label: 'White' }]}
                  onChange={setBg}
                />
              </div>
              {!mp4Supported && format === 'mp4' && (
                <p className="text-[11px]" style={{ color: th.muted }}>
                  This browser's MediaRecorder cannot encode MP4 (Chrome/Firefox record WebM; Safari records MP4).
                  Choosing MP4 here records WebM and says so — the file is never just renamed.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ToggleRow
                  th={th} label="Microphone" hint={micReady ? 'Mic is live — watch the VU meter' : 'Record your voice with the class'}
                  value={withMic}
                  onChange={(v) => { setWithMic(v); updateSettings({ recordingMicEnabled: v }); }}
                />
                <div className="flex items-center gap-2 rounded-xl px-3 py-2.5" style={{ background: th.surface2 }}>
                  <button
                    type="button" disabled={!withMic}
                    onClick={() => void ensureMic().then((ok) => notify(ok ? 'Microphone live — speak to test the level.' : 'Microphone unavailable (permission?).', ok ? 'success' : 'error'))}
                    className="rounded-lg px-2.5 py-1.5 text-[11px] font-black disabled:opacity-40"
                    style={{ background: th.accent, color: th.accentFg }}
                  >
                    Test mic
                  </button>
                  <VuMeter level={vuLevel} muted={muted || !withMic} />
                  <button
                    type="button" onClick={() => setMuted((m) => !m)} aria-pressed={muted}
                    className="ml-auto rounded-lg p-1.5 text-white" style={{ background: muted ? '#e11d48' : th.accent }}
                    aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                  >
                    {muted ? <MicOff size={14} /> : <Mic size={14} />}
                  </button>
                </div>
              </div>
              <SliderRow
                th={th} label="Microphone gain" value={gain} min={0} max={2.5} step={0.1}
                format={(v) => `${v.toFixed(1)}x`} onChange={setGain}
              />
            </div>
          )}

          {tab === 'camera' && (
            <div className="space-y-3">
              <ToggleRow
                th={th} label="Facecam picture-in-picture"
                hint="Your camera in the corner of the video (also toggleable from the HUD)"
                value={faceEnabled} onChange={(v) => void toggleFace(v)}
              />
              <div className="relative overflow-hidden rounded-2xl bg-black aspect-video">
                {faceReady ? (
                  <video ref={attachFacePreview} muted playsInline autoPlay
                    className="h-full w-full object-cover -scale-x-100" aria-label="Facecam preview" />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-white/70">
                    <Camera size={26} />
                    <span className="text-xs font-bold">Facecam preview appears here</span>
                    <button type="button" onClick={() => void toggleFace(true)}
                      className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-black text-black">
                      Turn on camera
                    </button>
                  </div>
                )}
                <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-black text-white">
                  {faceReady ? '● CAMERA LIVE' : 'CAMERA OFF'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Segmented
                  th={th} label="PiP corner" value={facePos}
                  options={[
                    { id: 'TL', label: 'Top-left' }, { id: 'TR', label: 'Top-right' },
                    { id: 'BL', label: 'Bottom-left' }, { id: 'BR', label: 'Bottom-right' },
                  ]}
                  onChange={setFacePos}
                />
                <SliderRow
                  th={th} label="PiP size" value={Math.round(faceSize * 100)} min={14} max={42} step={1}
                  format={(v) => `${v}% of width`} onChange={(v) => setFaceSize(v / 100)}
                />
              </div>

              <div className="rounded-2xl border p-3 space-y-2.5" style={{ borderColor: th.border }}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-black"><Cast size={14} /> Remote cam</span>
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-black tabular-nums" style={{ background: th.surface2, color: th.muted }}>
                    {remoteClients} sender{remoteClients === 1 ? '' : 's'} · RTT {remoteRtt ?? 0}ms
                  </span>
                  {remoteThumb && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={remoteThumb} alt="Latest remote cam frame" className="h-10 w-[72px] rounded-lg object-cover" />
                  )}
                  <button
                    type="button" onClick={() => setRemoteOpen(true)}
                    className="ml-auto rounded-xl px-3 py-2 text-[11px] font-black"
                    style={{ background: th.accent, color: th.accentFg }}
                  >
                    Open Remote Cam Sender
                  </button>
                </div>
                <ToggleRow
                  th={th} label="Use remote cam as PiP"
                  hint="Frames from a sender tab/window of this browser are drawn into the corner"
                  value={remotePip} onChange={setRemotePip}
                />
                <p className="text-[11px] leading-relaxed" style={{ color: th.muted }}>
                  The sender works between tabs/windows of this browser on this device. A web page
                  cannot listen on your Wi-Fi/hotspot/USB network, so no LAN server is faked — the
                  sender dialog keeps those IPs as reference for a native companion.
                </p>
              </div>

              <SliderRow
                th={th} label="Audio sync delay (mic vs picture)" value={syncDelayMs} min={0} max={500} step={10}
                format={(v) => `${v} ms`} onChange={setSyncDelayMs}
              />
              <p className="text-[11px]" style={{ color: th.muted }}>
                Real WebAudio DelayNode on the microphone path — raise it if your voice lands
                ahead of your pen strokes in test recordings.
              </p>
            </div>
          )}

          {tab === 'extras' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ToggleRow th={th} label="Clean mode" hint="Hide editor bars while recording"
                  value={cleanMode} onChange={onCleanModeChange} />
                <ToggleRow th={th} label="3-2-1 countdown" hint="Breathing room before REC"
                  value={countdownEnabled} onChange={setCountdownEnabled} />
                <ToggleRow th={th} label="Auto chapter at start" hint="Marks 00:00 as “Start”"
                  value={autoChapter} onChange={setAutoChapter} />
                <ToggleRow th={th} label="Download after save" hint="Also save the file to Downloads"
                  value={downloadAfterSave} onChange={setDownloadAfterSave} />
              </div>
              <label className="block">
                <span className="text-[11px] font-bold" style={{ color: th.muted }}>Chapter title prefix</span>
                <input
                  value={chapterPrefix} onChange={(e) => setChapterPrefix(e.target.value)}
                  placeholder="Chapter"
                  className="mt-1 w-full rounded-xl border px-3 py-2.5 text-sm font-semibold outline-none"
                  style={{ background: th.surface2, borderColor: th.border, color: th.text }}
                />
              </label>

              <div className="rounded-2xl border p-3 space-y-2.5" style={{ borderColor: th.border }}>
                <div className="flex items-center gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-black"><ScrollText size={14} /> Teleprompter script</span>
                  <button
                    type="button"
                    onClick={() => { setTeleOffset(0); setTeleOpen(true); setTelePlaying(!!teleText.trim()); }}
                    className="ml-auto rounded-xl px-3 py-1.5 text-[11px] font-black"
                    style={{ background: th.accent, color: th.accentFg }}
                  >
                    Preview prompter
                  </button>
                </div>
                <textarea
                  value={teleText} onChange={(e) => setTeleText(e.target.value)} rows={5}
                  placeholder="Paste the lines you want to read while teaching… (overlay only, never in the video)"
                  className="w-full rounded-xl border p-3 text-sm outline-none resize-y"
                  style={{ background: th.surface2, borderColor: th.border, color: th.text }}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <SliderRow th={th} label="Scroll speed" value={teleSpeed} min={5} max={120} step={1}
                    format={(v) => `${v}px/s`} onChange={setTeleSpeed} />
                  <SliderRow th={th} label="Text size" value={teleFont} min={16} max={48} step={1}
                    format={(v) => `${v}px`} onChange={setTeleFont} />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={snapshot}
                  className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-[11px] font-black"
                  style={{ background: th.surface2 }}>
                  <Camera size={13} /> Instant snapshot (PNG)
                </button>
                <span className="text-[11px]" style={{ color: th.muted }}>
                  Also in the HUD while recording.
                </span>
              </div>
              <p className="rounded-xl px-3 py-2.5 text-[11px] leading-relaxed" style={{ background: th.surface2, color: th.muted }}>
                Recordings are stored inside Slate (IndexedDB) with their chapters, and appear in
                the Recordings library for playback, quick trim, share and download. Long 1080p
                takes are large — if storage fills up, Stop/Save hands you the file as a download
                instead of losing it.
              </p>
            </div>
          )}

          <div className="sticky bottom-0 -mx-4 -mb-4 px-4 py-3 flex items-center gap-2 border-t"
            style={{ background: th.solidPopupBg, borderColor: th.dockBorder }}>
            <span className="hidden sm:block text-[11px] font-bold tabular-nums" style={{ color: th.muted }}>
              {source === 'canvas' ? 'Editor canvas' : source === 'display' ? 'Screen / window' : 'Camera'}
              {' · '}{outSize.w}×{outSize.h} · {fps} fps{withMic ? ' · mic' : ''}{faceEnabled ? ' · facecam' : ''}
            </span>
            <button type="button" onClick={closeSetup}
              className="rounded-xl px-4 py-2.5 text-xs font-bold" style={{ background: th.surface2 }}>
              Cancel
            </button>
            <button
              type="button" disabled={starting}
              onClick={() => void prepareAndStart()}
              className="flex-1 sm:flex-none sm:px-8 rounded-xl bg-rose-600 py-2.5 text-xs font-black text-white disabled:opacity-50"
            >
              <CircleDot size={14} className="inline -mt-0.5 mr-1" />
              {starting ? 'Preparing…' : countdownEnabled ? 'Start · 3-2-1' : '● Start recording'}
            </button>
          </div>
        </Shell>
      )}

      <RemoteCamSenderDialog open={remoteOpen} onClose={() => setRemoteOpen(false)} />
    </>
  );
}

/* ------------------------- RecordingsLibraryDialog -------------------------
   Saved class recordings: player (play/pause/seek/speed/fullscreen/chapters),
   Quick Trim (real re-record of the chosen segment), share, delete, and
   MP4/WebM download matching what the browser actually recorded. */

export function RecordingsLibraryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { resolvedTheme: th, notify, recordings, deleteRecording, refreshLibrary, documents } = useApp();
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [playerDuration, setPlayerDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [trimBusy, setTrimBusy] = useState(false);
  const [trimProgress, setTrimProgress] = useState(0);
  const [deleteArmId, setDeleteArmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewSegmentRef = useRef(false);
  const trimCancelRef = useRef(false);
  const durationFixRef = useRef(false);

  const sorted = useMemo(
    () => [...recordings].sort((a, b) => b.createdAt - a.createdAt),
    [recordings],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((r) => r.title.toLowerCase().includes(q));
  }, [sorted, query]);
  const selected: RecordingEntity | null = useMemo(
    () => filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId],
  );
  const durationSec = playerDuration > 0 ? playerDuration : (selected ? selected.durationMs / 1000 : 0);
  const isVideo = selected?.kind === 'canvas-video';
  const selectedExt = selected ? extForMime(selected.mimeType) : 'webm';

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setPlayerDuration(0);
    setTrimStart(0);
    setTrimEnd(selected ? Math.max(0, selected.durationMs / 1000) : 0);
    setDeleteArmId(null);
    previewSegmentRef.current = false;
    durationFixRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = speed;
  }, [speed, selected?.id]);

  useEffect(() => () => { trimCancelRef.current = true; }, []);

  if (!open) return null;

  const docTitle = (r: RecordingEntity) =>
    r.documentId ? documents.find((d) => d.id === r.documentId)?.name : undefined;

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    previewSegmentRef.current = false;
    if (v.paused) void v.play().catch(() => undefined);
    else v.pause();
  };

  const seekTo = (sec: number, play = false) => {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = clamp(sec, 0, Math.max(0, durationSec - 0.05));
    setCurrentTime(v.currentTime);
    if (play) void v.play().catch(() => undefined);
  };

  const playSegment = () => {
    previewSegmentRef.current = true;
    seekTo(trimStart, true);
  };

  const download = async (r: RecordingEntity) => {
    setBusyId(r.id);
    try {
      const blob = await dataUrlToBlob(r.dataUrl);
      downloadBlob(blob, `${r.title.replace(/[^\w-]+/g, '_')}.${extForMime(r.mimeType)}`);
      notify(`Downloading ${extForMime(r.mimeType).toUpperCase()} (${formatFileSize(blob.size)}).`, 'success');
    } catch {
      notify('Could not read this recording for download.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const share = async (r: RecordingEntity) => {
    setBusyId(r.id);
    try {
      const blob = await dataUrlToBlob(r.dataUrl);
      const how = await shareOrDownload(blob, `${r.title.replace(/[^\w-]+/g, '_')}.${extForMime(r.mimeType)}`, r.title);
      notify(how === 'shared' ? 'Shared.' : 'Share sheet unavailable here — downloaded instead.', 'success');
    } catch {
      notify('Could not share this recording.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (r: RecordingEntity) => {
    if (deleteArmId !== r.id) { setDeleteArmId(r.id); return; }
    setDeleteArmId(null);
    if (selected?.id === r.id) setSelectedId(null);
    await deleteRecording(r.id);
    notify(`Deleted “${r.title}”.`, 'success');
  };

  /* Quick Trim: play the segment into a canvas + WebAudio tap and re-record
     it with MediaRecorder. Real output file; takes as long as the segment. */
  const saveTrim = async () => {
    if (!selected || !isVideo || trimBusy) return;
    const start = Math.max(0, trimStart);
    const end = Math.min(durationSec || trimEnd, trimEnd);
    if (end - start < 0.5) {
      notify('Trim range is too short — pick at least half a second.', 'error');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      notify('MediaRecorder is not supported in this browser, so trimming is unavailable.', 'error');
      return;
    }
    setTrimBusy(true);
    setTrimProgress(0);
    trimCancelRef.current = false;
    videoRef.current?.pause();

    const src = document.createElement('video');
    src.src = selected.dataUrl;
    src.playsInline = true;
    src.preload = 'auto';
    let audioCtx: AudioContext | null = null;
    try {
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error('Recording took too long to load for trimming.')), 15000);
        src.onloadedmetadata = () => { window.clearTimeout(timer); resolve(); };
        src.onerror = () => { window.clearTimeout(timer); reject(new Error('Could not load this recording for trimming.')); };
      });
      const canvas = document.createElement('canvas');
      canvas.width = src.videoWidth || 1280;
      canvas.height = src.videoHeight || 720;
      const ctx2d = canvas.getContext('2d');
      if (!ctx2d || !canvas.captureStream) throw new Error('Canvas capture is not supported in this browser.');
      const stream = canvas.captureStream(30);
      try {
        const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new Ctx();
        const dest = audioCtx.createMediaStreamDestination();
        audioCtx.createMediaElementSource(src).connect(dest);
        const track = dest.stream.getAudioTracks()[0];
        if (track) stream.addTrack(track);
        await audioCtx.resume().catch(() => undefined);
      } catch {
        /* video-only trim if the audio tap is refused */
      }
      const mime = pickMime(selected.mimeType.includes('mp4') ? 'mp4' : 'auto');
      const recorder = new MediaRecorder(stream, {
        mimeType: mime || undefined,
        videoBitsPerSecond: 6_000_000,
        audioBitsPerSecond: 128_000,
      });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
      const stopped = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });

      await new Promise<void>((resolve) => {
        src.onseeked = () => resolve();
        src.currentTime = start;
        window.setTimeout(resolve, 3000);
      });
      ctx2d.drawImage(src, 0, 0, canvas.width, canvas.height);
      recorder.start(250);
      await src.play();

      await new Promise<void>((resolve) => {
        const loop = () => {
          if (trimCancelRef.current || src.ended || src.currentTime >= end) { resolve(); return; }
          try { ctx2d.drawImage(src, 0, 0, canvas.width, canvas.height); } catch { /* transient */ }
          setTrimProgress(clamp((src.currentTime - start) / (end - start), 0, 1));
          requestAnimationFrame(loop);
        };
        loop();
      });
      src.pause();
      if (recorder.state !== 'inactive') recorder.stop();
      await stopped;

      if (trimCancelRef.current) {
        notify('Trim cancelled — nothing saved.', 'info');
        return;
      }
      const blob = new Blob(chunks, { type: recorder.mimeType || 'video/webm' });
      if (blob.size === 0) throw new Error('Trim produced an empty file.');
      const entity: RecordingEntity = {
        id: uid('rec'),
        documentId: selected.documentId ?? null,
        title: `${selected.title} (trim ${fmtClock(start * 1000)}–${fmtClock(end * 1000)})`,
        kind: 'canvas-video',
        mimeType: blob.type,
        dataUrl: await blobToDataUrlLocal(blob),
        durationMs: Math.round((end - start) * 1000),
        chapters: selected.chapters
          .filter((ch) => ch.atMs >= start * 1000 && ch.atMs <= end * 1000)
          .map((ch) => ({ label: ch.label, atMs: Math.round(ch.atMs - start * 1000) })),
        createdAt: Date.now(),
      };
      await db.putRecording(entity);
      await refreshLibrary();
      setSelectedId(entity.id);
      notify(`Trimmed clip saved (${fmtClock(entity.durationMs)}, ${formatFileSize(blob.size)}).`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Trim failed.', 'error');
    } finally {
      src.pause();
      src.removeAttribute('src');
      void audioCtx?.close().catch(() => undefined);
      setTrimBusy(false);
      setTrimProgress(0);
    }
  };

  return (
    <Shell
      title="Recordings Library"
      subtitle={`${sorted.length} saved recording${sorted.length === 1 ? '' : 's'} · play, quick-trim, share, download`}
      onClose={onClose}
      wide
      z={70}
    >
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search recordings…"
        className="w-full rounded-xl border px-3 py-2.5 text-sm outline-none"
        style={{ background: th.surface2, borderColor: th.border, color: th.text }}
        aria-label="Search recordings"
      />

      {sorted.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center">
          <Film size={30} style={{ color: th.muted }} />
          <div className="text-sm font-bold">No recordings yet</div>
          <p className="max-w-sm text-xs leading-relaxed" style={{ color: th.muted }}>
            Open the Class Recording Studio from a document, frame your page, and press
            Start. Finished takes land here with their chapters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] gap-3 items-start">
          {/* List */}
          <div className="space-y-1.5 max-h-[62vh] overflow-y-auto pr-0.5">
            {filtered.length === 0 && (
              <p className="text-xs py-4 text-center" style={{ color: th.muted }}>No recordings match “{query}”.</p>
            )}
            {filtered.map((r) => {
              const active = selected?.id === r.id;
              return (
                <button
                  key={r.id} type="button" onClick={() => setSelectedId(r.id)}
                  className="w-full rounded-xl px-3 py-2.5 text-left border"
                  style={{
                    background: active ? th.dockActiveBg : th.surface2,
                    borderColor: active ? th.accent : 'transparent',
                    color: th.text,
                  }}
                  aria-pressed={active}
                >
                  <span className="flex items-center gap-1.5">
                    {r.kind === 'canvas-video' ? <Video size={13} /> : <Mic size={13} />}
                    <span className="min-w-0 flex-1 truncate text-xs font-bold">{r.title}</span>
                    <span className="rounded px-1 py-px text-[9px] font-black uppercase" style={{ background: th.surface, color: th.muted }}>
                      {extForMime(r.mimeType)}
                    </span>
                  </span>
                  <span className="mt-0.5 block text-[11px] tabular-nums" style={{ color: th.muted }}>
                    {new Date(r.createdAt).toLocaleString()} · {formatDurationMs(r.durationMs)}
                    {' · '}{formatFileSize(approxDataUrlBytes(r.dataUrl))}
                    {r.chapters.length > 0 ? ` · ${r.chapters.length} chapters` : ''}
                    {docTitle(r) ? ` · ${docTitle(r)}` : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Player + actions */}
          {selected && (
            <div className="space-y-3 min-w-0">
              <div className="min-w-0">
                <div className="truncate text-sm font-black">{selected.title}</div>
                <div className="text-[11px] tabular-nums" style={{ color: th.muted }}>
                  {new Date(selected.createdAt).toLocaleString()} · {formatDurationMs(selected.durationMs)}
                  {' · '}{selected.mimeType.split(';')[0]} · {formatFileSize(approxDataUrlBytes(selected.dataUrl))}
                </div>
              </div>

              {isVideo ? (
                <>
                  <div className="relative overflow-hidden rounded-2xl bg-black aspect-video">
                    <video
                      key={selected.id}
                      ref={videoRef}
                      src={selected.dataUrl}
                      playsInline
                      className="h-full w-full"
                      onClick={togglePlay}
                      onPlay={() => setPlaying(true)}
                      onPause={() => setPlaying(false)}
                      onEnded={() => setPlaying(false)}
                      onLoadedMetadata={(e) => {
                        const v = e.currentTarget;
                        v.playbackRate = speed;
                        if (Number.isFinite(v.duration) && v.duration > 0) {
                          setPlayerDuration(v.duration);
                          setTrimEnd((prev) => (prev <= 0 || prev > v.duration ? v.duration : prev));
                        } else if (!durationFixRef.current) {
                          /* WebM from MediaRecorder often reports Infinity until seeked. */
                          durationFixRef.current = true;
                          v.currentTime = 1e7;
                        }
                      }}
                      onDurationChange={(e) => {
                        const v = e.currentTarget;
                        if (Number.isFinite(v.duration) && v.duration > 0) {
                          setPlayerDuration(v.duration);
                          setTrimEnd((prev) => (prev <= 0 || prev > v.duration ? v.duration : prev));
                          if (v.currentTime > v.duration) v.currentTime = 0;
                        }
                      }}
                      onTimeUpdate={(e) => {
                        const t = e.currentTarget.currentTime;
                        setCurrentTime(t);
                        if (previewSegmentRef.current && t >= trimEnd) {
                          e.currentTarget.pause();
                          previewSegmentRef.current = false;
                        }
                      }}
                      aria-label={`Player: ${selected.title}`}
                    />
                    {!playing && (
                      <button
                        type="button" onClick={togglePlay} aria-label="Play"
                        className="absolute inset-0 flex items-center justify-center bg-black/25"
                      >
                        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-xl">
                          <Play size={24} fill="currentColor" className="ml-1" />
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={togglePlay}
                      className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black text-white bg-rose-600"
                      aria-label={playing ? 'Pause' : 'Play'}>
                      {playing ? <Pause size={14} /> : <Play size={14} />} {playing ? 'Pause' : 'Play'}
                    </button>
                    <span className="text-[11px] font-bold tabular-nums" style={{ color: th.muted }}>
                      {fmtClock(currentTime * 1000)} / {fmtClock(durationSec * 1000)}
                    </span>
                    <input
                      type="range" min={0} max={Math.max(0.1, durationSec)} step={0.1} value={Math.min(currentTime, durationSec)}
                      onChange={(e) => seekTo(Number(e.target.value))}
                      className="min-w-[120px] flex-1 accent-rose-600" aria-label="Seek"
                    />
                    <label className="flex items-center gap-1 text-[11px] font-bold" style={{ color: th.muted }}>
                      Speed
                      <select
                        value={speed} onChange={(e) => setSpeed(Number(e.target.value))}
                        className="rounded-lg border px-1.5 py-1.5 text-[11px] font-bold outline-none"
                        style={{ background: th.surface2, borderColor: th.border, color: th.text }}
                        aria-label="Playback speed"
                      >
                        {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
                          <option key={s} value={s}>{s}x</option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => void videoRef.current?.requestFullscreen?.().catch(() => undefined)}
                      className="rounded-xl px-3 py-2 text-[11px] font-black" style={{ background: th.surface2 }}
                    >
                      Fullscreen
                    </button>
                  </div>

                  {selected.chapters.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {selected.chapters.map((ch, i) => (
                        <button
                          key={`${ch.atMs}-${i}`} type="button"
                          onClick={() => seekTo(ch.atMs / 1000, true)}
                          className="rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums"
                          style={{ background: th.surface2, color: th.accent }}
                        >
                          {ch.label} · {fmtClock(ch.atMs)}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Quick Trim */}
                  <div className="rounded-2xl border p-3 space-y-2.5" style={{ borderColor: th.border }}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="flex items-center gap-1.5 text-xs font-black">
                        <Scissors size={14} /> Quick Trim
                      </span>
                      <span className="text-[11px] font-bold tabular-nums" style={{ color: th.muted }}>
                        {fmtClock(trimStart * 1000)} → {fmtClock(trimEnd * 1000)}
                        {' · '}{fmtClock(Math.max(0, (trimEnd - trimStart) * 1000))} clip
                      </span>
                      <span className="ml-auto flex gap-1.5">
                        <button type="button" disabled={trimBusy} onClick={playSegment}
                          className="rounded-lg px-2.5 py-1.5 text-[11px] font-black disabled:opacity-40"
                          style={{ background: th.surface2 }}>
                          <Play size={12} className="inline -mt-0.5 mr-1" />Play segment
                        </button>
                        {trimBusy ? (
                          <button type="button" onClick={() => { trimCancelRef.current = true; }}
                            className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-[11px] font-black text-white">
                            Cancel trim
                          </button>
                        ) : (
                          <button type="button" onClick={() => void saveTrim()}
                            className="rounded-lg px-2.5 py-1.5 text-[11px] font-black"
                            style={{ background: th.accent, color: th.accentFg }}>
                            <Check size={12} className="inline -mt-0.5 mr-1" />Save trimmed clip
                          </button>
                        )}
                      </span>
                    </div>
                    <label className="block text-[11px] font-bold" style={{ color: th.muted }}>
                      <span className="flex justify-between"><span>Trim start</span><span className="tabular-nums">{fmtClock(trimStart * 1000)}</span></span>
                      <input
                        type="range" min={0} max={Math.max(0.1, durationSec)} step={0.1} value={trimStart}
                        disabled={trimBusy}
                        onChange={(e) => {
                          const v = Math.min(Number(e.target.value), Math.max(0, trimEnd - 0.1));
                          setTrimStart(v);
                          seekTo(v);
                        }}
                        className="w-full accent-emerald-600" aria-label="Trim start"
                      />
                    </label>
                    <label className="block text-[11px] font-bold" style={{ color: th.muted }}>
                      <span className="flex justify-between"><span>Trim end</span><span className="tabular-nums">{fmtClock(trimEnd * 1000)}</span></span>
                      <input
                        type="range" min={0} max={Math.max(0.1, durationSec)} step={0.1} value={trimEnd}
                        disabled={trimBusy}
                        onChange={(e) => {
                          const v = Math.max(Number(e.target.value), trimStart + 0.1);
                          setTrimEnd(v);
                          seekTo(Math.max(0, v - 0.2));
                        }}
                        className="w-full accent-rose-600" aria-label="Trim end"
                      />
                    </label>
                    {trimBusy ? (
                      <div className="space-y-1">
                        <div className="h-2 overflow-hidden rounded-full" style={{ background: th.surface2 }}>
                          <div className="h-full rounded-full bg-rose-600 transition-all" style={{ width: `${Math.round(trimProgress * 100)}%` }} />
                        </div>
                        <p className="text-[11px] font-bold tabular-nums" style={{ color: th.muted }}>
                          Re-recording segment in real time… {Math.round(trimProgress * 100)}%
                        </p>
                      </div>
                    ) : (
                      <p className="text-[11px] leading-relaxed" style={{ color: th.muted }}>
                        Trimming re-records just the chosen segment (canvas + audio) into a new
                        recording, so it takes as long as the clip itself. The original is kept.
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <audio controls src={selected.dataUrl} className="w-full" aria-label={`Audio player: ${selected.title}`} />
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" disabled={busyId === selected.id} onClick={() => void download(selected)}
                  className="flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-black disabled:opacity-40"
                  style={{ background: th.accent, color: th.accentFg }}>
                  <Download size={14} /> Download {selectedExt.toUpperCase()}
                </button>
                <button type="button" disabled={busyId === selected.id} onClick={() => void share(selected)}
                  className="flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-black disabled:opacity-40"
                  style={{ background: th.surface2 }}>
                  <Share2 size={14} /> Share
                </button>
                <button type="button" onClick={() => void remove(selected)}
                  className="ml-auto flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-black text-white"
                  style={{ background: deleteArmId === selected.id ? '#e11d48' : th.muted }}>
                  <Trash2 size={14} /> {deleteArmId === selected.id ? 'Tap again to delete' : 'Delete'}
                </button>
              </div>
              {selectedExt !== 'mp4' && isVideo && (
                <p className="flex items-start gap-1.5 text-[11px] leading-relaxed" style={{ color: th.muted }}>
                  <RefreshCw size={12} className="mt-0.5 shrink-0" />
                  This take is {selectedExt.toUpperCase()} because that is what this browser's
                  MediaRecorder encodes. MP4 recording is available in Safari; Slate never
                  relabels a WebM file as .mp4.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </Shell>
  );
}
