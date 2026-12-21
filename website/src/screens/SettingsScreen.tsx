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
  AppLanguage, NotebookCoverStyle, PAGE_SIZE_CATALOG, PAGE_TEMPLATE_CATALOG, COVER_CATALOG,
  PageOrientation, PageSizeOption, PageTemplate, PenStyle, SaveMode, SlateThemeCategory,
  StylusButtonAction, ThemeMode, SCAN_FILTERS, ScanFilterKind, ScanQualityPreset, RecordingQualityPreset,
} from '../types/models';
import { db, formatFileSize, isNativeWrapper, nativeOverlayState } from '../services/db';
import {
  exportFullWorkspaceBackupZip,
  restoreWorkspaceFromBackupZip,
} from '../services/pdfEngine';
import { downloadBlob } from '../services/ocrAndStudy';
import { DriveSyncManager, AutoBackupManager } from '../services/syncEngines';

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
    setAppPin, workspaceInfo, connectWorkspace, listWorkspace, toggleOverlay, stopOverlay,
    vaultItems, vaultUnlocked, setupVault, unlockVault, lockVault, addVaultText, deleteVaultItem,
    enableNotifications, notebookTemplates, createFromTemplate, exportTemplatePack, importTemplatePackFile,
    penPresets, addPenPreset, deletePenPreset, signatures, deleteSignature,
    comments, exportBackupV2, importBackupV2File, documents: allDocs, setOverlayScreen,
  } = useApp();

  const [themeCat, setThemeCat] = useState<SlateThemeCategory>('ALL');
  const [pinInput, setPinInput] = useState('');
  const [vaultSecretInput, setVaultSecretInput] = useState('');
  const [vaultNote, setVaultNote] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [workspaceFiles, setWorkspaceFiles] = useState<string[]>([]);
  const [driveClientId, setDriveClientId] = useState(() => settings.driveClientId ?? '');
  const [driveStatus, setDriveStatus] = useState('');
  const [customSize, setCustomSize] = useState({ name: '', width: 210, height: 297 });
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const templateInputRef = useRef<HTMLInputElement | null>(null);
  const backupV2InputRef = useRef<HTMLInputElement | null>(null);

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
    const rk = await setAppPin(pinInput); setRecoveryKey(rk);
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

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => setOverlayScreen('THEME_STORE')}
          className="p-4 rounded-2xl font-bold text-sm text-left border" style={cardStyle}>
          <Palette size={20} style={{ color: resolvedTheme.accent }} />
          <span className="block mt-2">SLATE Theme Store</span>
          <span className="block text-xs font-medium opacity-70">Themes, animations, icons, buttons</span>
        </button>
        <button type="button" onClick={() => setOverlayScreen('EDITOR_SETTINGS')}
          className="p-4 rounded-2xl font-bold text-sm text-left border" style={cardStyle}>
          <Sliders size={20} style={{ color: resolvedTheme.accent }} />
          <span className="block mt-2">Editor Settings</span>
          <span className="block text-xs font-medium opacity-70">Top tabs, save, stylus, accessibility</span>
        </button>
      </div>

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
              {PAGE_SIZE_CATALOG.map((s) => <option key={s.id} value={s.id}>{s.label} ({s.mm[0]}×{s.mm[1]}mm)</option>)}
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
              {PAGE_TEMPLATE_CATALOG.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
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
      {/* 5. Notebook templates / covers / custom sizes / pen presets / signatures */}
      <section className="p-4 border space-y-3" style={cardStyle}>
        <h2 className="text-sm font-bold">Notebook Templates & Covers</h2>
        <div className="flex flex-wrap gap-2 text-xs">
          {notebookTemplates.map((t) => (
            <button key={t.id} type="button" onClick={() => createFromTemplate(t)}
              className="px-3 py-2 rounded-xl font-semibold border text-left"
              style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border }}>
              {t.name}<span className="block opacity-60 font-normal">{t.pageSize} · {t.template.replace(/_/g, ' ')} · {t.pageCount}p</span>
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold" style={{ color: resolvedTheme.muted }}>Default cover:</span>
          {COVER_CATALOG.map((c) => (
            <button key={c.id} type="button" title={c.label}
              onClick={() => updateSettings({ defaultCoverStyle: c.id as NotebookCoverStyle })}
              className="w-8 h-8 rounded-lg border"
              style={{ background: c.hex, borderColor: settings.defaultCoverStyle === c.id ? resolvedTheme.accent : resolvedTheme.border,
                boxShadow: settings.defaultCoverStyle === c.id ? `0 0 0 2px ${resolvedTheme.accent}` : undefined }} />
          ))}
          <button type="button" onClick={exportTemplatePack} className="px-3 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.surface2 }}>Export template pack</button>
          <button type="button" onClick={() => templateInputRef.current?.click()} className="px-3 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.surface2 }}>Import pack</button>
          <input ref={templateInputRef} type="file" accept=".json,application/json" className="hidden"
            onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { notify(`Imported ${await importTemplatePackFile(f)} template(s)`, 'success'); } catch (err) { notify((err as Error).message, 'error'); } } e.target.value = ''; }} />
        </div>
        <div className="flex flex-wrap gap-2 text-xs items-center">
          <span className="font-semibold" style={{ color: resolvedTheme.muted }}>Custom page size (mm):</span>
          <input value={customSize.name} onChange={(e) => setCustomSize({ ...customSize, name: e.target.value })} placeholder="Name"
            className="px-2.5 py-2 rounded-xl border w-32" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
          <input type="number" value={customSize.width} onChange={(e) => setCustomSize({ ...customSize, width: Number(e.target.value) })} className="px-2.5 py-2 rounded-xl border w-20" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
          <span>×</span>
          <input type="number" value={customSize.height} onChange={(e) => setCustomSize({ ...customSize, height: Number(e.target.value) })} className="px-2.5 py-2 rounded-xl border w-20" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
          <button type="button" className="px-3 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            onClick={() => { if (customSize.width > 0 && customSize.height > 0) { updateSettings({ customPageSizes: [...settings.customPageSizes, { id: `cs_${Date.now()}`, name: customSize.name || `${customSize.width}×${customSize.height}mm`, width: customSize.width, height: customSize.height, unit: 'mm' }] }); notify('Custom size saved', 'success'); } }}>Add</button>
          {settings.customPageSizes.map((cs) => (
            <span key={cs.id} className="px-2.5 py-1.5 rounded-lg flex items-center gap-1.5" style={{ background: resolvedTheme.surface2 }}>
              {cs.name} {cs.width}×{cs.height}{cs.unit}
              <button type="button" aria-label="Delete custom size" onClick={() => updateSettings({ customPageSizes: settings.customPageSizes.filter((x) => x.id !== cs.id) })}><Trash2 size={12} /></button>
            </span>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div><label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>Default pen</label>
            <select value={settings.defaultPenStyle} onChange={(e) => updateSettings({ defaultPenStyle: e.target.value as PenStyle })}
              className="w-full px-3 py-2 rounded-xl border" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}>
              {(['BALLPOINT', 'HARD_TIPPED', 'FOUNTAIN', 'PENCIL', 'MARKER', 'BRUSH', 'CALLIGRAPHY'] as PenStyle[]).map((p) => <option key={p} value={p}>{p.replace(/_/g, ' ')}</option>)}
            </select></div>
          <div><label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>Pen width {settings.defaultPenWidth}</label>
            <input type="range" min={0.5} max={12} step={0.5} value={settings.defaultPenWidth} className="w-full" onChange={(e) => updateSettings({ defaultPenWidth: Number(e.target.value) })} /></div>
          <div><label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>Stylus button</label>
            <select value={settings.stylusButtonAction} onChange={(e) => updateSettings({ stylusButtonAction: e.target.value as StylusButtonAction })}
              className="w-full px-3 py-2 rounded-xl border" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}>
              {(['ERASER', 'LASSO', 'NEXT_TOOL'] as StylusButtonAction[]).map((a) => <option key={a} value={a}>{a.replace(/_/g, ' ')}</option>)}
            </select></div>
        </div>
        <div className="flex flex-wrap gap-2 text-xs items-center">
          <span className="font-semibold" style={{ color: resolvedTheme.muted }}>Pen presets ({penPresets.length}):</span>
          {penPresets.map((p) => (
            <span key={p.id} className="px-2.5 py-1.5 rounded-lg flex items-center gap-1.5" style={{ background: resolvedTheme.surface2 }}>
              {p.name}
              <button type="button" aria-label="Delete preset" onClick={() => deletePenPreset(p.id)}><Trash2 size={12} /></button>
            </span>
          ))}
          <button type="button" className="px-3 py-1.5 rounded-lg font-bold" style={{ background: resolvedTheme.surface2 }}
            onClick={() => addPenPreset({ name: `${settings.defaultPenStyle.replace(/_/g, ' ')} ${settings.defaultPenWidth}`, tool: 'PEN', penStyle: settings.defaultPenStyle, colorArgb: settings.defaultPenColor, width: settings.defaultPenWidth, opacity: settings.defaultPenOpacity, sortOrder: penPresets.length })}>
            Save current pen as preset</button>
        </div>
        {signatures.length > 0 && (
          <div className="flex flex-wrap gap-2 text-xs items-center">
            <span className="font-semibold" style={{ color: resolvedTheme.muted }}>Saved signatures ({signatures.length}):</span>
            {signatures.map((sig) => (
              <span key={sig.id} className="px-2.5 py-1.5 rounded-lg flex items-center gap-2" style={{ background: resolvedTheme.surface2 }}>
                <img src={sig.imageDataUrl} alt={sig.name} className="h-6 bg-white rounded" />{sig.name}
                <button type="button" aria-label="Delete signature" onClick={() => deleteSignature(sig.id)}><Trash2 size={12} /></button>
              </span>
            ))}
          </div>
        )}
        <div className="text-xs opacity-70">Comments in library: {comments.length} · Documents: {allDocs.length}</div>
      </section>

      {/* 6. Workspace folder, overlay, notifications, recording, scanner defaults */}
      <section className="p-4 border space-y-3" style={cardStyle}>
        <h2 className="text-sm font-bold">Workspace Folder, Overlay & Device</h2>
        <div className="text-xs opacity-80">
          {workspaceInfo.connected
            ? `Connected: ${workspaceInfo.name} (via ${workspaceInfo.via === 'native' ? 'Android folder picker' : 'browser File System Access'})`
            : isNativeWrapper() ? 'No folder connected yet — pick one to sync .slate files there.'
            : 'No folder connected. Chrome/Edge can connect a real folder; other browsers use ZIP/.slate export below.'}
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <button type="button" className="px-3.5 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            onClick={async () => { const info = await connectWorkspace(); if (!info.connected) notify('Folder connect unavailable in this browser — use backup export', 'info'); else setWorkspaceFiles(await listWorkspace()); }}>
            Connect folder</button>
          <button type="button" className="px-3.5 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.surface2 }}
            onClick={async () => setWorkspaceFiles(await listWorkspace())}>List folder files</button>
          <button type="button" className="px-3.5 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.surface2 }}
            onClick={() => { const r = toggleOverlay(); updateSettings({ overlayEnabled: r === 'native' }); if (r === 'unavailable') notify('Drawing overlay needs the Android wrapper app (SYSTEM_ALERT_WINDOW)', 'info'); }}>
            Toggle drawing overlay{isNativeWrapper() ? ` (${nativeOverlayState()})` : ''}</button>
          <button type="button" className="px-3.5 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.surface2 }}
            onClick={() => { stopOverlay(); updateSettings({ overlayEnabled: false }); }}>Stop overlay</button>
          <button type="button" className="px-3.5 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.surface2 }}
            onClick={async () => notify(`Notification permission: ${await enableNotifications()}`, 'info')}>Enable notifications</button>
        </div>
        {workspaceFiles.length > 0 && <div className="text-xs max-h-28 overflow-y-auto space-y-0.5">{workspaceFiles.map((f) => <div key={f} className="truncate">📄 {f}</div>)}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div><label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>Recording quality</label>
            <select value={settings.recordingQuality ?? 'HD_720'} onChange={(e) => updateSettings({ recordingQuality: e.target.value as RecordingQualityPreset })}
              className="w-full px-3 py-2 rounded-xl border" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}>
              {(['SD_480', 'HD_720', 'FHD_1080'] as RecordingQualityPreset[]).map((q) => <option key={q} value={q}>{q.replace('_', ' ')}</option>)}
            </select></div>
          <div><label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>Scanner filter</label>
            <select value={settings.scannerDefaultFilter ?? 'ENHANCE'} onChange={(e) => updateSettings({ scannerDefaultFilter: e.target.value as ScanFilterKind })}
              className="w-full px-3 py-2 rounded-xl border" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}>
              {SCAN_FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select></div>
          <div><label className="block font-semibold mb-1" style={{ color: resolvedTheme.muted }}>Scanner quality</label>
            <select value={settings.scannerQuality ?? 'FULL_HD'} onChange={(e) => updateSettings({ scannerQuality: e.target.value as ScanQualityPreset })}
              className="w-full px-3 py-2 rounded-xl border" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }}>
              {(['HD', 'FULL_HD', 'MAX'] as ScanQualityPreset[]).map((q) => <option key={q} value={q}>{q.replace('_', ' ')}</option>)}
            </select></div>
        </div>
        <ToggleRow label="Record microphone with canvas recording" checked={settings.recordingMicEnabled !== false} onChange={(v) => updateSettings({ recordingMicEnabled: v })} />
        <ToggleRow label="Calendar reminders (.ics / native calendar)" checked={!!settings.calendarRemindersEnabled} onChange={(v) => updateSettings({ calendarRemindersEnabled: v })} />
        <ToggleRow label="Auto backup reminder" checked={!!settings.autoBackupEnabled} onChange={(v) => updateSettings({ autoBackupEnabled: v })} />
        <ToggleRow label="Block screenshots (Android wrapper only)" checked={settings.blockScreenshots} onChange={(v) => updateSettings({ blockScreenshots: v })} />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          {([['Auto-save interval (s)', 'autoSaveIntervalSec', 5, 120], ['Recycle bin days', 'recycleBinDays', 1, 90],
             ['Max version snapshots', 'maxVersionHistory', 1, 50], ['Lock timeout (s)', 'secureLockTimeoutSec', 0, 600]] as const).map(([label, key, min, max]) => (
            <label key={key} className="block"><span className="font-semibold block mb-1" style={{ color: resolvedTheme.muted }}>{label}</span>
              <input type="number" min={min} max={max} value={Number(settings[key] ?? 0)}
                onChange={(e) => updateSettings({ [key]: Math.min(max, Math.max(min, Number(e.target.value))) })}
                className="w-full px-2.5 py-2 rounded-xl border" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} /></label>
          ))}
        </div>
      </section>

      {/* Google Drive sync + 24h auto-backup (blueprint engines) */}
      <section className="p-4 border space-y-3" style={cardStyle}>
        <h2 className="text-sm font-bold">Google Drive Sync &amp; Auto-Backup</h2>
        <p className="text-xs opacity-75">Drive sync uses your own Google OAuth Web client ID (Drive API enabled, this site as authorised origin). Files upload to “Slate Backups”; unchanged files are skipped by SHA-256, deletes are soft (trash).</p>
        <input value={driveClientId} onChange={e => setDriveClientId(e.target.value)}
          placeholder="Google OAuth Web client ID" autoComplete="off"
          className="w-full px-3 py-2.5 rounded-xl border text-xs font-mono outline-none"
          style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
        <div className="flex flex-wrap gap-2">
          <button type="button" className="px-4 py-2 rounded-xl font-bold text-xs" style={{ background: resolvedTheme.surface2 }}
            onClick={() => { try { new DriveSyncManager().setClientId(driveClientId || null); updateSettings({ driveClientId }); setDriveStatus(new DriveSyncManager().status().message); } catch (e) { notify((e as Error).message, 'error'); } }}>
            Save client ID</button>
          <button type="button" className="px-4 py-2 rounded-xl font-bold text-xs" style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
            onClick={async () => { const m = new DriveSyncManager(); try { await m.signIn(); const r = await m.syncWorkspaceBackup(); setDriveStatus(`Drive sync: ${r.action} ${r.file?.name ?? ''}`); notify('Workspace backup synced to Drive', 'success'); } catch (e) { setDriveStatus((e as Error).message); notify((e as Error).message, 'error'); } }}>
            Sign in &amp; sync backup</button>
          <button type="button" className="px-4 py-2 rounded-xl font-bold text-xs" style={{ background: resolvedTheme.surface2 }}
            onClick={async () => { const r = await new AutoBackupManager().run({ force: true, interactive: true }); setDriveStatus(r.message); notify(r.message, ['download-started','saved-to-workspace','uploaded-to-drive','skipped-unchanged-drive'].includes(r.status) ? 'success' : 'info'); }}>
            Run auto-backup now</button>
        </div>
        {driveStatus && <p className="text-xs" style={{ color: resolvedTheme.muted }}>{driveStatus}</p>}
        <ToggleRow label="24h auto-backup" checked={!!settings.autoBackupEnabled} onChange={v => updateSettings({ autoBackupEnabled: v })} />
        <ToggleRow label="Wi-Fi only cloud sync" checked={settings.wifiOnlyCloudSync !== false} onChange={v => updateSettings({ wifiOnlyCloudSync: v })} />
      </section>

      {/* 7. Vault (AES-GCM) + backup v2 */}
      <section className="p-4 border space-y-3" style={cardStyle}>
        <h2 className="text-sm font-bold flex items-center gap-2"><Shield size={16} style={{ color: resolvedTheme.accent }} /> Vault (AES-256-GCM)</h2>
        <p className="text-xs opacity-75">Vault items are encrypted with PBKDF2 + AES-GCM before storage. The password is never stored — losing it means losing the vault.</p>
        <div className="flex flex-wrap gap-2 text-xs">
          <input type="password" value={vaultSecretInput} onChange={(e) => setVaultSecretInput(e.target.value)}
            placeholder={settings.vaultEnabled ? 'Vault password' : 'Create vault password (min 6)'}
            className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
          {!settings.vaultEnabled ? (
            <button type="button" className="px-4 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
              onClick={async () => { if (vaultSecretInput.length < 6) { notify('Use at least 6 characters', 'error'); return; } setRecoveryKey(await setupVault(vaultSecretInput)); setVaultSecretInput(''); notify('Vault created', 'success'); }}>Create vault</button>
          ) : vaultUnlocked ? (
            <button type="button" className="px-4 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.surface2 }} onClick={lockVault}>Lock vault</button>
          ) : (
            <button type="button" className="px-4 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
              onClick={async () => { const ok = await unlockVault(vaultSecretInput); notify(ok ? 'Vault unlocked' : 'Wrong vault password', ok ? 'success' : 'error'); setVaultSecretInput(''); }}>Unlock vault</button>
          )}
        </div>
        {recoveryKey && <div className="text-xs p-3 rounded-xl font-mono break-all" style={{ background: resolvedTheme.surface2 }}>Recovery key (save it now, shown once): {recoveryKey}</div>}
        {vaultUnlocked && (
          <div className="flex flex-wrap gap-2 text-xs">
            <input value={vaultNote} onChange={(e) => setVaultNote(e.target.value)} placeholder="Secret note to encrypt…"
              className="flex-1 min-w-[180px] px-3 py-2 rounded-xl border" style={{ background: resolvedTheme.surface2, borderColor: resolvedTheme.border, color: resolvedTheme.text }} />
            <button type="button" className="px-4 py-2 rounded-xl font-bold" style={{ background: resolvedTheme.accent, color: resolvedTheme.accentFg }}
              onClick={async () => { if (vaultNote.trim() && await addVaultText(`Note ${new Date().toLocaleString()}`, vaultNote)) { setVaultNote(''); notify('Encrypted into vault', 'success'); } }}>Encrypt note</button>
          </div>
        )}
        <div className="text-xs space-y-1">
          {vaultItems.map((v) => (
            <div key={v.id} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl" style={{ background: resolvedTheme.surface2 }}>
              <span className="truncate">🔒 {v.name} · {formatFileSize(v.sizeBytes)}</span>
              <button type="button" aria-label="Delete vault item" onClick={() => deleteVaultItem(v.id)}><Trash2 size={13} /></button>
            </div>
          ))}
          {vaultItems.length === 0 && <div className="opacity-60">No vault items yet.</div>}
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <button type="button" className="px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5" style={{ background: resolvedTheme.surface2 }} onClick={exportBackupV2}>
            <Download size={14} /> Backup extras v2 (comments, vault, recordings…)</button>
          <button type="button" className="px-3.5 py-2 rounded-xl font-bold flex items-center gap-1.5" style={{ background: resolvedTheme.surface2 }} onClick={() => backupV2InputRef.current?.click()}>
            <Upload size={14} /> Import backup v2</button>
          <input ref={backupV2InputRef} type="file" accept=".json,application/json" className="hidden"
            onChange={async (e) => { const f = e.target.files?.[0]; if (f) { try { notify(`Imported ${await importBackupV2File(f)} record(s)`, 'success'); } catch (err) { notify((err as Error).message, 'error'); } } e.target.value = ''; }} />
        </div>
      </section>

    </div>
  );
}