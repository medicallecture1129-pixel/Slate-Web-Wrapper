import React, { useState } from 'react';
import { Delete, Fingerprint, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import slateLogoSplash from '../assets/slate_logo_splash.png';

export function SplashOverlay() {
  const { resolvedTheme } = useApp();
  // Android SplashScreen: theme background + 164dp logo only, no text.
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: resolvedTheme.backgroundCss }}
    >
      <img src={slateLogoSplash} alt="SLATE" className="w-[164px] h-[164px] object-contain" />
    </div>
  );
}

export function AppLockScreen() {
  const { resolvedTheme, strings, unlockApp, unlockWithRecoveryKey, unlockBiometric, notify } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState('');

  const pressDigit = async (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError(false);
    if (next.length === 4) {
      const ok = await unlockApp(next);
      if (!ok) {
        setError(true);
        setTimeout(() => setPin(''), 350);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}
    >
      <div
        className="w-full max-w-xs rounded-3xl p-6 shadow-2xl border backdrop-blur-xl flex flex-col items-center gap-4"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder }}
      >
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center"
          style={{ background: resolvedTheme.dockActiveBg, color: resolvedTheme.accent }}
        >
          <Lock size={24} />
        </div>
        <div className="text-center">
          <h2 className="font-bold text-base">{strings.lockPromptTitle}</h2>
          <p className="text-xs mt-0.5" style={{ color: error ? '#ef4444' : resolvedTheme.muted }}>
            {error ? strings.wrongPin : strings.enterPin}
          </p>
        </div>

        <div className="flex gap-3 my-1">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="w-3.5 h-3.5 rounded-full border-2 transition-all"
              style={{
                borderColor: error ? '#ef4444' : resolvedTheme.accent,
                background: idx < pin.length ? (error ? '#ef4444' : resolvedTheme.accent) : 'transparent',
              }}
            />
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2.5 w-full">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => pressDigit(d)}
              className="h-12 rounded-2xl font-bold text-lg transition active:scale-95"
              style={{ background: resolvedTheme.surface2 }}
            >
              {d}
            </button>
          ))}
          <button type="button" aria-label="Biometric unlock"
            onClick={async () => { const ok = await unlockBiometric(); if (!ok) notify('Biometric unavailable — use PIN or recovery key', 'info'); }}
            className="h-12 rounded-2xl flex flex-col items-center justify-center transition active:scale-95 text-[10px] font-bold"
            style={{ background: resolvedTheme.surface2, color: resolvedTheme.accent }}>
            <Fingerprint size={18} /> BIO
          </button>
          <button
            type="button"
            onClick={() => pressDigit('0')}
            className="h-12 rounded-2xl font-bold text-lg transition active:scale-95"
            style={{ background: resolvedTheme.surface2 }}
          >
            0
          </button>
          <button
            type="button"
            onClick={() => setPin((p) => p.slice(0, -1))}
            className="h-12 rounded-2xl flex items-center justify-center transition active:scale-95"
            style={{ background: resolvedTheme.surface2 }}
          >
            <Delete size={18} />
          </button>
        </div>
        {!recoveryMode ? (
          <button type="button" onClick={() => setRecoveryMode(true)}
            className="text-xs font-bold flex items-center gap-1" style={{ color: resolvedTheme.accent }}>
            <KeyRound size={13} /> Use AES-256 Recovery Key
          </button>
        ) : (
          <div className="w-full space-y-2">
            <input value={recoveryKey} onChange={e => setRecoveryKey(e.target.value)}
              placeholder="Recovery key" autoComplete="off"
              className="w-full px-3 py-2.5 rounded-xl border text-sm font-mono outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
            <button type="button" className="w-full py-2.5 rounded-xl font-bold text-sm"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
              onClick={async () => { const ok = await unlockWithRecoveryKey(recoveryKey); if (!ok) { setError(true); notify('Wrong recovery key', 'error'); } }}>
              Unlock with Recovery Key
            </button>
            <button type="button" onClick={() => setRecoveryMode(false)} className="w-full text-xs font-semibold" style={{ color: resolvedTheme.muted }}>Back to PIN</button>
          </div>
        )}
      </div>
    </div>
  );
}

export function PinPromptModal({
  open,
  title,
  onVerify,
  onClose,
}: {
  open: boolean;
  title?: string;
  onVerify: (pin: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const { resolvedTheme, strings } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onVerify(pin);
    if (ok) {
      setPin('');
      setError(false);
      onClose();
    } else {
      setError(true);
      setPin('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xs rounded-2xl p-5 shadow-2xl border space-y-3"
        style={{ background: resolvedTheme.solidDockBg, borderColor: resolvedTheme.dockBorder, color: resolvedTheme.text }}
      >
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm flex items-center gap-1.5">
            <ShieldCheck size={16} style={{ color: resolvedTheme.accent }} />
            {title || strings.enterPin}
          </span>
          <button type="button" onClick={onClose} className="p-1">
            <X size={16} />
          </button>
        </div>
        <input
          type="password"
          inputMode="numeric"
          maxLength={4}
          autoFocus
          value={pin}
          onChange={(e) => {
            setError(false);
            setPin(e.target.value.replace(/\D/g, '').slice(0, 4));
          }}
          placeholder="••••"
          className="w-full text-center tracking-[0.6em] text-xl font-mono py-2.5 rounded-xl border outline-none"
          style={{ background: resolvedTheme.surface2, borderColor: error ? '#ef4444' : resolvedTheme.border, color: resolvedTheme.text }}
        />
        {error && <div className="text-xs text-rose-500 text-center">{strings.wrongPin}</div>}
        <button
          type="submit"
          disabled={pin.length !== 4}
          className="w-full py-2 rounded-xl text-xs font-bold disabled:opacity-45"
          style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
        >
          {strings.confirm}
        </button>
      </form>
    </div>
  );
}
