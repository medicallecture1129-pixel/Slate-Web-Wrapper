import React, { useState } from 'react';
import { AlertTriangle, FolderOpen, HardDrive, ShieldCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

/** Blueprint OnboardingScreen: All Files Access + SAF sync folder + Limited Mode. */
export function OnboardingScreen() {
  const { settings, updateSettings, connectWorkspace, workspaceInfo, notify, documents } = useApp();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  if (settings.onboardingCompleted || documents.length > 1) return null;
  const finish = (limited: boolean) =>
    updateSettings({ onboardingCompleted: true, limitedMode: limited } as never);
  const connect = async () => {
    setBusy(true);
    try {
      const info = await connectWorkspace();
      if (info?.connected) { notify('Workspace folder connected', 'success'); finish(false); }
      else notify('Folder not connected — Limited Mode is available', 'info');
    } catch { notify('Folder picker unavailable in this browser', 'error'); }
    finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto p-5 flex items-center justify-center"
      style={{ background: 'linear-gradient(180deg,#0A141D,#07191A)', color: '#EDF4F2' }}>
      <div className="w-full max-w-md space-y-4">
        <div className="text-center">
          <div className="text-2xl font-extrabold tracking-wide">NotePDF — SLATE Studio</div>
          <p className="text-sm opacity-70 mt-1">Offline-first PDF annotation &amp; note-taking</p>
          <div className="flex justify-center gap-2 mt-4">{[1,2].map(n=>(
            <span key={n} className="h-1.5 w-10 rounded-full" style={{background: step>=n?'#38B58A':'#ffffff33'}}/>))}
          </div>
        </div>
        {step === 1 ? (
          <section className="rounded-3xl p-5 space-y-3" style={{background:'#14222A'}}>
            <HardDrive size={28} color="#38B58A"/>
            <h2 className="font-bold text-lg">Step 1 · All Files Access</h2>
            <p className="text-sm opacity-80">SLATE keeps your notebooks offline on this device. In the Android app this grants All Files Access so PDFs open in place; on the web your library lives in private browser storage.</p>
            <button type="button" onClick={()=>setStep(2)} className="w-full py-3 rounded-2xl font-bold" style={{background:'#38B58A',color:'#06231A'}}>Continue</button>
          </section>
        ) : (
          <>
          <section className="rounded-3xl p-5 space-y-3" style={{background:'#14222A'}}>
            <FolderOpen size={28} color="#58B8D6"/>
            <h2 className="font-bold text-lg">Step 2 · Sync Folder</h2>
            <p className="text-sm opacity-80">Choose a workspace folder (SAF OpenDocumentTree in the app). Notes sync two-way with that folder.</p>
            <div className="font-mono text-xs rounded-xl px-3 py-2 break-all" style={{background:'#0D171E'}}>
              {workspaceInfo?.connected ? (workspaceInfo.name || 'Connected folder') : 'No folder connected yet'}
            </div>
            <button type="button" disabled={busy} onClick={connect} className="w-full py-3 rounded-2xl font-bold disabled:opacity-50" style={{background:'#38B58A',color:'#06231A'}}>
              {busy ? 'Opening…' : 'Choose Sync Folder'}</button>
          </section>
          <section className="rounded-3xl p-4 flex gap-3" style={{background:'#3A2A10',color:'#FDE68A'}}>
            <AlertTriangle className="shrink-0" size={20}/>
            <p className="text-sm"><b>Limited Mode:</b> without a sync folder, documents stay inside the app only and original files are not replaced in place.</p>
          </section>
          <button type="button" onClick={()=>finish(true)} className="w-full py-3 rounded-2xl font-bold border border-white/25">Skip · Use Limited Mode</button>
          <p className="text-center text-xs opacity-60 flex items-center justify-center gap-1"><ShieldCheck size={13}/> You can connect a folder later in Settings.</p>
          </>
        )}
      </div>
    </div>
  );
}
