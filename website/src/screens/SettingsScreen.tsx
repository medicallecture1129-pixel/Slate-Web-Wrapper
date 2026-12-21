import React, { useRef, useState } from 'react';
import {
  Archive,
  Check,
  Download,
  Lock,
  Palette,
  RefreshCw,
  Shield,
  Sliders,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PresetSlateThemes } from '../theme/themes';
import {
  AppLanguage,
  PageOrientation,
  PageSizeOption,
  PageTemplate,
  SaveMode,
  SlateThemeCategory,
  ThemeMode,
} from '../types/models';
import { db, formatFileSize, sha256Hex } from '../services/db';
import {
  exportFullWorkspaceBackupZip,
  restoreWorkspaceFromBackupZip,
} from '../services/pdfEngine';
import { downloadBlob } from '../services/ocrAndStudy';

export function SettingsScreen() {
  const {
    resolvedTheme,
    strings,
    settings,
    updateSettings,
    documents,
    refreshLibrary,
    lockAppNow,
    notify,
    setBusyProgress,
  } = useApp();

  const [themeCat, setThemeCat] = useState<SlateThemeCategory>('ALL');
  const [pinInput, setPinInput] = useState('');
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  const filteredThemes = PresetSlateThemes.filter(
    (t) => themeCat === 'ALL' || t.category === themeCat,
  );

  const totalStorageBytes = documents.reduce((acc, d) => acc + d.sizeBytes, 0);

  const handleSetPin = async () => {
    if (!/^\d{4}$/.test(pinInput)) {
      notify(
        settings.language === 'BANGLA' ? '৪ সংখ্যার পিন দিন' : 'Enter exactly 4 digits',
        'error',
      );
      return;
    }
    const hash = await sha256Hex(pinInput);
    updateSettings({ appLockEnabled: true, pinHash: hash });
    setPinInput('');
    notify(settings.language === 'BANGLA' ? 'অ্যাপ লক সক্রিয় হয়েছে' : 'App Lock enabled', 'success');
  };

  const handleExportZip = async () => {
    setBusyProgress({ label: strings.backupZipExport });
    try {
      const blob = await exportFullWorkspaceBackupZip();
      downloadBlob(blob, `slate_backup_${new Date().toISOString().slice(0, 10)}.zip`);
      notify('Workspace ZIP backup exported', 'success');
    } finally {
      setBusyProgress(null);
    }
  };

  const handleRestoreZip = async (file: File) => {
    setBusyProgress({ label: strings.restoreZipImport });
    try {
      const count = await restoreWorkspaceFromBackupZip(file);
      await refreshLibrary();
      notify(`Restored ${count} document(s) from backup`, 'success');
    } catch (err) {
      notify(`Restore failed: ${(err as Error).message}`, 'error');
    } finally {
      setBusyProgress(null);
    }
  };

  const cardStyle = {
    background: resolvedTheme.surface,
    borderColor: resolvedTheme.border,
    borderRadius: resolvedTheme.preset.radii.cardPx,
  };

  const ToggleRow = ({
    label,
    checked,
    onChange,
  }: {
    label: string;
    checked: boolean;
    onChange: (v: boolean) => void;
  }) => (
    <label className="flex items-center justify-between gap-3 py-2 cursor-pointer text-xs sm:text-sm">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 accent-current cursor-pointer"
        style={{ accentColor: resolvedTheme.accent }}
      />
    </label>
  );

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6 pb-24">
      <h1 className="text-xl font-extrabold flex items-center gap-2">
        <Sliders size={20} style={{ color: resolvedTheme.accent }} />
        {strings.settingsTitle}
      </h1>

      {/* 1. Theme Mode & Language */}
      <section className="p-4 border space-y-4" style={cardStyle}>
        <h2 className="text-sm font-bold flex items-center gap-2">
          <Palette size={16} style={{ color: resolvedTheme.accent }} />
          {strings.themeSection}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <div className="font-semibold mb-1.5" style={{ color: resolvedTheme.muted }}>
              Mode
            </div>
            <div className="flex gap-1.5">
              {([
                ['LIGHT', strings.themeLight],
                ['DARK', strings.themeDark],
                ['SYSTEM', strings.themeSystem],
              ] as Array<[ThemeMode, string]>).map(([mode, lbl]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updateSettings({ themeMode: mode })}
                  className="flex-1 py-2 rounded-xl font-bold border transition"
                  style={{
                    background: settings.themeMode === mode ? resolvedTheme.accent : resolvedTheme.surface2,
                    color: settings.themeMode === mode ? resolvedTheme.accentFg : resolvedTheme.text,
                    borderColor: resolvedTheme.border,
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="font-semibold mb-1.5" style={{ color: resolvedTheme.muted }}>
              {strings.languageLabel}
            </div>
            <div className="flex gap-1.5">
              {([
                ['BANGLA', 'বাংলা (Bangla)'],
                ['ENGLISH', 'English'],
              ] as Array<[AppLanguage, string]>).map(([lang, lbl]) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => updateSettings({ language: lang })}
                  className="flex-1 py-2 rounded-xl font-bold border transition"
                  style={{
                    background: settings.language === lang ? resolvedTheme.accent : resolvedTheme.surface2,
                    color: settings.language === lang ? resolvedTheme.accentFg : resolvedTheme.text,
                    borderColor: resolvedTheme.border,
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>

        <ToggleRow
          label={strings.highContrast}
          checked={settings.highContrast}
          onChange={(v) => updateSettings({ highContrast: v })}
        />

        {/* 8 SLATE themes — same presets as Android */}
        <div className="pt-2 border-t space-y-3" style={{ borderColor: resolvedTheme.border }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold">{strings.designThemeLabel}</span>
            <div className="flex gap-1 overflow-x-auto">
              {([
                ['ALL', strings.themeCatAll],
                ['MINIMAL', strings.themeCatMinimal],
                ['AURORA', strings.themeCatAurora],
                ['SOLAR', strings.themeCatSolar],
                ['PAPER', strings.themeCatPaper],
                ['AMOLED', strings.themeCatAmoled],
              ] as Array<[SlateThemeCategory, string]>).map(([c, lbl]) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setThemeCat(c)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap"
                  style={{
                    background: themeCat === c ? resolvedTheme.accent : resolvedTheme.surface2,
                    color: themeCat === c ? resolvedTheme.accentFg : resolvedTheme.text,
                  }}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {filteredThemes.map((preset) => {
              const p = resolvedTheme.isDark ? preset.dark : preset.light;
              const isSelected = settings.selectedPaletteId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => updateSettings({ selectedPaletteId: preset.id })}
                  className="p-2.5 rounded-2xl border text-left transition hover:scale-[1.02]"
                  style={{
                    background: p.bgBase,
                    borderColor: isSelected ? p.accent : resolvedTheme.border,
                    boxShadow: isSelected ? `0 0 0 2px ${p.accent}` : undefined,
                  }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex gap-1">
                      <span className="w-3 h-3 rounded-full" style={{ background: p.accent }} />
                      <span className="w-3 h-3 rounded-full" style={{ background: p.secondary }} />
                    </div>
                    {isSelected && <Check size={13} style={{ color: p.accent }} />}
                  </div>
                  <div className="text-[11px] font-bold truncate" style={{ color: p.text }}>
                    {preset.name}
                  </div>
                  <div className="text-[10px] truncate opacity-75" style={{ color: p.muted }}>
                    {preset.badge}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Editor & Save Defaults */}
      <section className="p-4 border space-y-3" style={cardStyle}>
        <h2 className="text-sm font-bold">{strings.editorDefaults}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
              {strings.saveModeLabel}
            </label>
            <select
              value={settings.saveMode}
              onChange={(e) => updateSettings({ saveMode: e.target.value as SaveMode })}
              className="w-full px-3 py-2 rounded-xl border outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            >
              <option value="EDITABLE">{strings.saveModeEditable}</option>
              <option value="FLATTEN">{strings.saveModeFlatten}</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
              {strings.pageSizeLabel}
            </label>
            <select
              value={settings.defaultPageSize}
              onChange={(e) => updateSettings({ defaultPageSize: e.target.value as PageSizeOption })}
              className="w-full px-3 py-2 rounded-xl border outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            >
              {(['A4', 'A5', 'LETTER', 'LEGAL', 'WIDESCREEN_16_9', 'STANDARD_4_3'] as PageSizeOption[]).map((s) => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>
              {strings.pageTemplateLabel}
            </label>
            <select
              value={settings.defaultPagePattern}
              onChange={(e) => updateSettings({ defaultPagePattern: e.target.value as PageTemplate })}
              className="w-full px-3 py-2 rounded-xl border outline-none"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            >
              {(['BLANK', 'RULED', 'GRID', 'DOTTED', 'CORNELL', 'FOUR_LINE'] as PageTemplate[]).map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="font-semibold" style={{ color: resolvedTheme.muted }}>
            {strings.pageOrientationLabel}:
          </span>
          {(['PORTRAIT', 'LANDSCAPE'] as PageOrientation[]).map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => updateSettings({ defaultPageOrientation: o })}
              className="px-3 py-1.5 rounded-xl font-bold border"
              style={{
                background: settings.defaultPageOrientation === o ? resolvedTheme.accent : resolvedTheme.surface2,
                color: settings.defaultPageOrientation === o ? resolvedTheme.accentFg : resolvedTheme.text,
                borderColor: resolvedTheme.border,
              }}
            >
              {o}
            </button>
          ))}
        </div>

        <ToggleRow
          label={`${strings.autoSaveLabel} (${settings.autoSaveIntervalSec}s)`}
          checked={settings.autoSaveEnabled}
          onChange={(v) => updateSettings({ autoSaveEnabled: v })}
        />
        <ToggleRow
          label={strings.keepBackupOnReplace}
          checked={settings.keepBackupBeforeReplace}
          onChange={(v) => updateSettings({ keepBackupBeforeReplace: v })}
        />
      </section>

      {/* 3. Stylus & Handwriting + One-Handed */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="p-4 border space-y-1" style={cardStyle}>
          <h2 className="text-sm font-bold mb-2">{strings.stylusSection}</h2>
          <ToggleRow label={strings.palmRejection} checked={settings.palmRejection} onChange={(v) => updateSettings({ palmRejection: v })} />
          <ToggleRow label={strings.stylusOnly} checked={settings.stylusOnlyMode} onChange={(v) => updateSettings({ stylusOnlyMode: v })} />
          <ToggleRow label={strings.handwritingSmoothing} checked={settings.handwritingSmoothing} onChange={(v) => updateSettings({ handwritingSmoothing: v })} />
          <ToggleRow label={strings.scribbleToErase} checked={settings.scribbleToErase} onChange={(v) => updateSettings({ scribbleToErase: v })} />
          <ToggleRow label={strings.shapeRecognition} checked={settings.shapeRecognition} onChange={(v) => updateSettings({ shapeRecognition: v })} />
        </section>

        <section className="p-4 border space-y-2" style={cardStyle}>
          <h2 className="text-sm font-bold mb-2">{strings.oneHandedAndAccess}</h2>
          <ToggleRow label={strings.oneHandedMode} checked={settings.oneHandedMode} onChange={(v) => updateSettings({ oneHandedMode: v })} />
          <ToggleRow label={strings.leftHandedMode} checked={settings.leftHandedMode} onChange={(v) => updateSettings({ leftHandedMode: v })} />
          <ToggleRow label={strings.largeButtonsMode} checked={settings.largeButtonsMode} onChange={(v) => updateSettings({ largeButtonsMode: v })} />
          <div className="pt-1 text-xs">
            <div className="flex justify-between mb-1">
              <span>Font Scale</span>
              <span className="tabular-nums font-bold">{Math.round(settings.fontScale * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.85}
              max={1.25}
              step={0.05}
              value={settings.fontScale}
              onChange={(e) => updateSettings({ fontScale: Number(e.target.value) })}
              className="w-full"
            />
          </div>
        </section>
      </div>

      {/* 4. Security & Storage Backup */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="p-4 border space-y-3" style={cardStyle}>
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Shield size={16} style={{ color: resolvedTheme.accent }} />
            {strings.appLockSection}
          </h2>
          <div className="flex gap-2 text-xs">
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder="4-digit PIN"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              className="flex-1 px-3 py-2 rounded-xl border outline-none font-mono"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}
            />
            <button
              type="button"
              onClick={handleSetPin}
              className="px-4 py-2 rounded-xl font-bold"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              Set PIN
            </button>
          </div>
          {settings.appLockEnabled && (
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={lockAppNow}
                className="flex-1 py-2 rounded-xl font-bold flex items-center justify-center gap-1.5"
                style={{ background: resolvedTheme.surface2 }}
              >
                <Lock size={13} /> Lock Now
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ appLockEnabled: false, pinHash: '' })}
                className="flex-1 py-2 rounded-xl font-bold bg-rose-500/15 text-rose-500"
              >
                Disable Lock
              </button>
            </div>
          )}
        </section>

        <section className="p-4 border space-y-3" style={cardStyle}>
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Archive size={16} style={{ color: resolvedTheme.accent }} />
            {strings.storageAndBackup}
          </h2>
          <div className="text-xs opacity-75 tabular-nums">
            Documents: {documents.length} • Storage Used: {formatFileSize(totalStorageBytes)}
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={handleExportZip}
              className="flex-1 py-2 px-3 rounded-xl font-bold flex items-center justify-center gap-1.5"
              style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            >
              <Download size={14} /> {strings.backupZipExport}
            </button>
            <button
              type="button"
              onClick={() => restoreInputRef.current?.click()}
              className="flex-1 py-2 px-3 rounded-xl font-bold border flex items-center justify-center gap-1.5"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}
            >
              <Upload size={14} /> {strings.restoreZipImport}
            </button>
          </div>
          <button
            type="button"
            onClick={async () => {
              await db.clearAllData();
              await refreshLibrary();
              notify('All local workspace data cleared', 'info');
            }}
            className="w-full py-2 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-500 flex items-center justify-center gap-1.5"
          >
            <Trash2 size={13} /> {strings.clearCache}
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleRestoreZip(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => refreshLibrary()}
            className="w-full py-1.5 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 opacity-70"
          >
            <RefreshCw size={12} /> Refresh Workspace Index
          </button>
        </section>
      </div>
    </div>
  );
}
