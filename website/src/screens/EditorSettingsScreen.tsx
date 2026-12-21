import React from 'react';
import { ArrowLeft, PenTool } from 'lucide-react';
import { useApp } from '../context/AppContext';

/** Blueprint EditorSettingsRoute. */
export function EditorSettingsScreen({ onClose }: { onClose: () => void }) {
  const { settings, updateSettings, resolvedTheme } = useApp();
  const card = { background: resolvedTheme.surface, borderColor: resolvedTheme.border, borderRadius: 16 };
  const Toggle = ({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) => (
    <label className="flex items-center justify-between gap-3 py-2 text-sm cursor-pointer">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)}
        className="w-4 h-4" style={{ accentColor: resolvedTheme.accent }} />
    </label>
  );
  const Seg = ({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) => (
    <div className="py-2">
      <div className="text-sm mb-1.5">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map(o => (
          <button key={o} type="button" onClick={() => onChange(o)}
            className="px-3 py-1.5 rounded-full text-xs font-bold"
            style={value === o
              ? { background: resolvedTheme.accent, color: resolvedTheme.accentFg }
              : { background: resolvedTheme.surface2, color: resolvedTheme.text }}>
            {o.replace(/_/g, ' ')}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <div className="fixed inset-0 z-40 overflow-y-auto" style={{ background: resolvedTheme.backgroundCss, color: resolvedTheme.text }}>
      <header className="sticky top-0 z-10 backdrop-blur-xl border-b flex items-center gap-2 h-16 px-3"
        style={{ background: resolvedTheme.surface, borderColor: resolvedTheme.border }}>
        <button type="button" aria-label="Back" onClick={onClose} className="w-10 h-10 flex items-center justify-center rounded-full"><ArrowLeft size={22} /></button>
        <h1 className="text-[20px] font-semibold flex items-center gap-2"><PenTool size={20} style={{ color: resolvedTheme.accent }} /> Editor Settings</h1>
      </header>
      <div className="p-4 max-w-3xl mx-auto space-y-4 pb-24">
        <section className="p-4 border" style={card}>
          <h2 className="font-bold text-sm mb-1">Top Tabs &amp; Save</h2>
          <Seg label="Top Tabs Bar mode" value={settings.topTabsMode ?? 'AUTO_HIDE_PULL_DOWN'}
            options={['AUTO_HIDE_PULL_DOWN', 'ALWAYS_ON', 'ALWAYS_OFF']}
            onChange={v => updateSettings({ topTabsMode: v })} />
          <Seg label="Save mode" value={settings.saveMode} options={['EDITABLE', 'FLATTEN']}
            onChange={v => updateSettings({ saveMode: v as never })} />
          <Toggle label="Auto-save" checked={settings.autoSaveEnabled} onChange={v => updateSettings({ autoSaveEnabled: v })} />
          <Seg label="Auto-save interval" value={String(settings.autoSaveIntervalSec)} options={['15', '30', '60']}
            onChange={v => updateSettings({ autoSaveIntervalSec: Number(v) })} />
          <Toggle label="Keep backup before replace" checked={settings.keepBackupBeforeReplace} onChange={v => updateSettings({ keepBackupBeforeReplace: v })} />
          <label className="block text-sm py-2">Version history limit ({settings.maxVersionHistory})
            <input type="range" min={3} max={20} value={settings.maxVersionHistory}
              onChange={e => updateSettings({ maxVersionHistory: Number(e.target.value) })} className="w-full" />
          </label>
        </section>
        <section className="p-4 border" style={card}>
          <h2 className="font-bold text-sm mb-1">Stylus &amp; Handwriting</h2>
          <Toggle label="Palm rejection" checked={settings.palmRejection} onChange={v => updateSettings({ palmRejection: v })} />
          <Toggle label="Stylus only mode" checked={settings.stylusOnlyMode} onChange={v => updateSettings({ stylusOnlyMode: v })} />
          <Toggle label="Handwriting smoothing" checked={settings.handwritingSmoothing} onChange={v => updateSettings({ handwritingSmoothing: v })} />
          <Toggle label="Scribble to erase" checked={settings.scribbleToErase} onChange={v => updateSettings({ scribbleToErase: v })} />
          <Toggle label="Shape recognition" checked={settings.shapeRecognition} onChange={v => updateSettings({ shapeRecognition: v })} />
          <Seg label="Stylus button action" value={settings.stylusButtonAction} options={['ERASER', 'LASSO', 'NEXT_TOOL']}
            onChange={v => updateSettings({ stylusButtonAction: v as never })} />
        </section>
        <section className="p-4 border" style={card}>
          <h2 className="font-bold text-sm mb-1">Reading &amp; Accessibility</h2>
          <Toggle label="Vertical scroll mode" checked={settings.verticalScrollMode} onChange={v => updateSettings({ verticalScrollMode: v })} />
          <Toggle label="One-handed mode" checked={settings.oneHandedMode} onChange={v => updateSettings({ oneHandedMode: v })} />
          <Toggle label="Left-handed mode" checked={settings.leftHandedMode} onChange={v => updateSettings({ leftHandedMode: v })} />
          <Toggle label="Large buttons" checked={settings.largeButtonsMode} onChange={v => updateSettings({ largeButtonsMode: v })} />
          <label className="block text-sm py-2">Font scale ({Math.round(settings.fontScale * 100)}%)
            <input type="range" min={85} max={135} value={Math.round(settings.fontScale * 100)}
              onChange={e => updateSettings({ fontScale: Number(e.target.value) / 100 })} className="w-full" />
          </label>
        </section>
      </div>
    </div>
  );
}
