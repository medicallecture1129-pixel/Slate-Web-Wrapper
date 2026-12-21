import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft, Bell, BookOpen, Bookmark, Calendar, Camera, Check, Clock, Eraser,
  Eye, EyeOff, FileText, Folder, Heart, Highlighter, Home, Image as ImageIcon,
  Layers, LayoutGrid, Lock, Moon, MousePointerClick, Music, Palette, PenLine,
  Plus, RotateCcw, Search, Settings as SettingsIcon, Shapes, Sparkles, Star,
  Sun, Trash2, Type, Volume2, VolumeX, Zap, type LucideIcon,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PresetSlateThemes, hexWithAlpha, type ResolvedSlateTheme, type SlateThemePreset } from '../theme/themes';
import type { SlateThemeCategory } from '../types/models';
import {
  BG_ANIMATIONS, BORDER_STYLES, BUTTON_SHAPES, BUTTON_STYLES,
  CUSTOMIZATION_KEYFRAMES_CSS, CUSTOMIZATION_SLIDERS, DEFAULT_CUSTOMIZATION,
  DOCK_STYLES, FOLDER_STYLES, ICON_FRAME_SHAPES, ICON_GLYPHS, ICON_PACKS,
  ICON_SLOTS, LAUNCHER_ICONS, SELECTION_RINGS, SOUND_PROFILES, SURFACE_STYLES,
  THEME_CATEGORIES, THEME_STORE_TABS, TOOL_ICON_STYLES, TOP_TABS_MODES, UI_FONTS,
  backgroundCssFor, borderCss, buttonCss, buttonShapeCss, countCustomizations,
  dockCss, folderCss, fontFamilyFor, glyphForSlot, iconFrameCss, iconPackCss,
  launcherIconCss, resolveCustomization, selectionRingCss, soundProfileTone,
  surfaceCss, toolIconFrameCss,
  type BgAnimation, type CatalogOption, type CustomizationState, type SliderKey,
  type SoundProfile, type ThemeStoreTab,
} from '../blueprint/customization';

const GLYPH_ICONS: Record<string, LucideIcon> = {
  HOME: Home, CLOCK: Clock, STAR: Star, HEART: Heart, BOOKMARK: Bookmark,
  BELL: Bell, CALENDAR: Calendar, MUSIC: Music, ZAP: Zap, SPARKLES: Sparkles,
  BOOK: BookOpen, FOLDER: Folder, FILE: FileText, PEN: PenLine,
  HIGHLIGHTER: Highlighter, ERASER: Eraser, SHAPES: Shapes, TYPE: Type,
  IMAGE: ImageIcon, CAMERA: Camera, SEARCH: Search, SETTINGS: SettingsIcon,
  PALETTE: Palette, LOCK: Lock, TRASH: Trash2, PLUS: Plus,
};

const TAB_ICONS: Record<ThemeStoreTab, LucideIcon> = {
  THEMES: Palette, ANIMATIONS: Sparkles, ICONS: LayoutGrid, BUTTONS: MousePointerClick,
};


/* Sub-views live outside the screen component so their DOM nodes (slider
   inputs, animated swatches) are not remounted on every settings change. */

interface ChromeProps {
  theme: ResolvedSlateTheme;
  c: CustomizationState;
  cardStyle: React.CSSProperties;
}

function SlotIcon({ slot, size = 20, active = false, c, theme }: {
  slot: string; size?: number; active?: boolean;
  c: CustomizationState; theme: ResolvedSlateTheme;
}) {
  const Icon = GLYPH_ICONS[glyphForSlot(c, slot)] ?? Sparkles;
  const pack = iconPackCss(c.iconPack, theme, active);
  return (
    <Icon size={size} color={pack.color} fill={pack.fill} strokeWidth={pack.strokeWidth}
      style={{ filter: pack.filter }} />
  );
}

function Section({ title, hint, cardStyle, muted, children }: {
  title: string; hint?: string; cardStyle: React.CSSProperties;
  muted: string; children: React.ReactNode;
}) {
  return (
    <section className="p-4" style={cardStyle}>
      <h2 className="text-sm font-bold">{title}</h2>
      {hint && <p className="text-xs mt-0.5 mb-3" style={{ color: muted }}>{hint}</p>}
      {!hint && <div className="mb-3" />}
      {children}
    </section>
  );
}

function OptionGrid<T extends string>({
  options, value, onPick, cols = 'grid-cols-2 sm:grid-cols-3', swatch, theme, c, cardStyle,
}: ChromeProps & {
  options: Array<CatalogOption<T>>;
  value: T;
  onPick: (id: T) => void;
  cols?: string;
  swatch?: (id: T, selected: boolean) => React.ReactNode;
}) {
  return (
    <div className={`grid ${cols} gap-2.5`}>
      {options.map((o) => {
        const selected = o.id === value;
        return (
          <button key={o.id} type="button" onClick={() => onPick(o.id)}
            aria-pressed={selected}
            className="relative text-left p-3 transition active:scale-[0.98]"
            style={{
              ...cardStyle,
              ...(selected ? (selectionRingCss(c.selectionRing, theme) as React.CSSProperties) : {}),
              ...(selected ? { borderColor: theme.accent } : {}),
            }}>
            {selected && (
              <span className="absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center z-10"
                style={{ background: theme.accent, color: theme.accentFg }}>
                <Check size={13} strokeWidth={3} />
              </span>
            )}
            {swatch && <div className="mb-2">{swatch(o.id, selected)}</div>}
            <div className="text-[13px] font-bold leading-tight pr-5">{o.label}</div>
            <div className="text-[11px] leading-snug mt-0.5" style={{ color: theme.muted }}>
              {o.description}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function SliderRow({ sliderKey, c, theme, onChange }: {
  sliderKey: SliderKey; c: CustomizationState; theme: ResolvedSlateTheme;
  onChange: (key: SliderKey, value: number) => void;
}) {
  const def = CUSTOMIZATION_SLIDERS.find((s) => s.key === sliderKey)!;
  const value = c[sliderKey];
  return (
    <div className="py-2">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={`slider-${sliderKey}`} className="text-[13px] font-bold">{def.label}</label>
        <span className="text-xs font-bold tabular-nums px-2 py-0.5"
          style={{ background: hexWithAlpha(theme.accent, 0.14), color: theme.accent, borderRadius: 999 }}>
          {Number(value.toFixed(1))}{def.unit}
        </span>
      </div>
      <p className="text-[11px]" style={{ color: theme.muted }}>{def.description}</p>
      <input id={`slider-${sliderKey}`} type="range" className="w-full mt-1"
        min={def.min} max={def.max} step={def.step} value={value}
        style={{ accentColor: theme.accent }}
        onChange={(e) => onChange(sliderKey, Number(e.target.value))} />
      <div className="flex justify-between text-[10px] tabular-nums" style={{ color: theme.muted }}>
        <span>{def.min}{def.unit}</span><span>{def.max}{def.unit}</span>
      </div>
    </div>
  );
}

/**
 * Blueprint ThemeStoreRoute: sticky live preview + THEMES / ANIMATIONS /
 * ICONS / BUTTONS tabs. Every control persists immediately through
 * updateSettings; the preview (and this screen's chrome) re-render from the
 * same resolved customization, so theme, mode, radius, blur and button
 * style changes are visible live.
 */
export function ThemeStoreScreen({ onClose }: { onClose: () => void }) {
  const { settings, updateSettings, resolvedTheme: theme, strings } = useApp();
  const c = useMemo(
    () => resolveCustomization(settings as unknown as Record<string, unknown>),
    [settings],
  );
  const [tab, setTab] = useState<ThemeStoreTab>('THEMES');
  const [category, setCategory] = useState<SlateThemeCategory>('ALL');
  const [selectedSlot, setSelectedSlot] = useState<string>('HOME');
  const [previewOpen, setPreviewOpen] = useState(true);
  const [confirmReset, setConfirmReset] = useState(false);

  const set = (patch: Partial<CustomizationState>) =>
    updateSettings(patch as Record<string, unknown> as never);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!confirmReset) return;
    const t = setTimeout(() => setConfirmReset(false), 3500);
    return () => clearTimeout(t);
  }, [confirmReset]);

  const playSound = (profile: SoundProfile) => {
    const tone = soundProfileTone(profile);
    if (!tone) return;
    try {
      const Ctx = window.AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = tone.type;
      osc.frequency.value = tone.frequency;
      gain.gain.setValueAtTime(tone.gain, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + tone.durationMs / 1000);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + tone.durationMs / 1000);
      osc.onended = () => { void ctx.close(); };
    } catch { /* audio unavailable: selection still persists */ }
  };

  const handleReset = () => {
    if (!confirmReset) { setConfirmReset(true); return; }
    set({ ...DEFAULT_CUSTOMIZATION, iconSlots: {} });
    setConfirmReset(false);
  };

  const bg = backgroundCssFor(c.bgAnimation, theme);
  const cardStyle: React.CSSProperties = {
    ...(surfaceCss(c.surfaceStyle, theme, c.glassBlur) as React.CSSProperties),
    ...(borderCss(c.borderStyle, theme.border, c.borderStroke, theme.accent) as React.CSSProperties),
    borderRadius: c.cardRoundness,
  };
  const btnOpts = {
    shape: c.buttonShape, roundness: c.buttonRoundness,
    borderStyle: c.borderStyle, borderStroke: c.borderStroke, glassBlur: c.glassBlur,
  };

  /* ---------------------------------------------------------- sub-views */

  /* ------------------------------------------------------------- preview */

  const dock = dockCss(c.dockStyle, theme, c.toolbarRoundness, c.glassBlur);
  const dockItems = [
    { slot: 'HOME', label: strings.navHome, active: true },
    { slot: 'RECENT', label: strings.navRecent, active: false },
    { slot: 'FAVORITES', label: strings.navFavorites, active: false },
    { slot: 'SETTINGS', label: strings.navSettings, active: false },
  ];
  const toolSlots = ['PEN', 'HIGHLIGHTER', 'ERASER', 'SHAPES'];
  const PlusIcon = GLYPH_ICONS[glyphForSlot(c, 'PLUS')] ?? Plus;

  const preview = (
    <div className="relative overflow-hidden"
      style={{
        background: bg.base, color: theme.text, fontFamily: fontFamilyFor(c.uiFont),
        ...(borderCss(c.borderStyle, theme.border, c.borderStroke, theme.accent) as React.CSSProperties),
        borderRadius: c.cardRoundness,
      }}>
      <div className="slate-anim-layer" style={bg.layer as React.CSSProperties} aria-hidden />
      <div className="relative p-3 space-y-2.5">
        {/* app bar */}
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 shrink-0 flex items-center justify-center text-[15px] font-black"
            style={launcherIconCss(c.launcherIcon, c.buttonRoundness) as React.CSSProperties}>S</span>
          <div className="flex-1 min-w-0 leading-tight">
            <div className="text-[14px] font-black tracking-wide">SLATE</div>
            <div className="text-[10px] truncate" style={{ color: theme.muted }}>
              {theme.preset.name} • {theme.isDark ? strings.themeDark : strings.themeLight}
            </div>
          </div>
          {['SEARCH', 'SETTINGS'].map((slot) => (
            <span key={slot} className="w-8 h-8 shrink-0 flex items-center justify-center"
              style={{
                background: iconPackCss(c.iconPack, theme).frameBackground,
                ...(iconFrameCss(c.iconFrameShape, c.buttonRoundness) as React.CSSProperties),
              }}>
              <SlotIcon c={c} theme={theme} slot={slot} size={17} />
            </span>
          ))}
        </div>

        {/* editor top tabs, per topTabsMode */}
        {c.topTabsMode === 'ALWAYS_OFF' ? (
          <div className="flex justify-center py-0.5" aria-hidden>
            <span className="w-10 h-1 rounded-full" style={{ background: theme.border }} />
          </div>
        ) : (
          <div style={{ opacity: c.topTabsMode === 'AUTO_HIDE_PULL_DOWN' ? 0.55 : 1 }}>
            <div className="flex gap-1.5">
              {['Notes', 'Favorites', 'Recent'].map((label, i) => (
                <span key={label} className="px-2.5 py-1 text-[10px] font-bold"
                  style={buttonCss(c.buttonStyle, theme, { ...btnOpts, selected: i === 0 }) as React.CSSProperties}>
                  {label}
                </span>
              ))}
              {c.topTabsMode === 'AUTO_HIDE_PULL_DOWN' && (
                <span className="self-center text-[9px] font-semibold" style={{ color: theme.muted }}>
                  pull down
                </span>
              )}
            </div>
          </div>
        )}

        {/* folder + document cards */}
        <div className="flex gap-2.5">
          <div className="flex-1 min-w-0 p-2.5 relative"
            style={folderCss(c.folderStyle, theme, c.cardRoundness, c.glassBlur) as React.CSSProperties}>
            {c.folderStyle === 'CLASSIC_TAB' && (
              <span className="absolute -top-[7px] left-3 w-10 h-[8px] rounded-t-md"
                style={{ background: hexWithAlpha(theme.accent, theme.isDark ? 0.5 : 0.4) }} aria-hidden />
            )}
            <SlotIcon c={c} theme={theme} slot="FOLDER" size={20} active />
            <div className="text-[12px] font-bold truncate mt-1">Lecture Notes</div>
            <div className="text-[10px]" style={{ color: theme.muted }}>12 notes</div>
          </div>
          <div className="flex-1 min-w-0 p-2.5" style={cardStyle}>
            <SlotIcon c={c} theme={theme} slot="DOCUMENT" size={20} />
            <div className="text-[12px] font-bold truncate mt-1">Biology Ch. 4</div>
            <div className="mt-1.5 space-y-1" aria-hidden>
              <div className="h-1.5 rounded-full w-11/12" style={{ background: theme.surface2 }} />
              <div className="h-1.5 rounded-full w-2/3" style={{ background: theme.surface2 }} />
            </div>
          </div>
        </div>

        {/* tools + sample buttons */}
        <div className="flex items-center gap-2">
          {toolSlots.map((slot) => {
            const Icon = GLYPH_ICONS[glyphForSlot(c, slot)] ?? Sparkles;
            const glyphColor = c.toolIconStyle === 'NEON_CYBER'
              ? theme.accent
              : c.toolIconStyle === 'SKETCH_NOTE' ? theme.text : iconPackCss(c.iconPack, theme, true).color;
            return (
              <span key={slot} className="w-9 h-9 shrink-0 flex items-center justify-center"
                style={toolIconFrameCss(c.toolIconStyle, theme, c.buttonRoundness) as React.CSSProperties}>
                <Icon size={18} color={glyphColor} strokeWidth={2} />
              </span>
            );
          })}
          <span className="flex-1" />
          <span className="inline-flex items-center gap-1 px-3 py-2 text-[11px] font-bold"
            style={buttonCss(c.buttonStyle, theme, { ...btnOpts, selected: true }) as React.CSSProperties}>
            <PlusIcon size={13} strokeWidth={3} /> New Note
          </span>
          <span className="px-3 py-2 text-[11px] font-bold"
            style={buttonCss(c.buttonStyle, theme, { ...btnOpts, selected: false }) as React.CSSProperties}>
            Open
          </span>
        </div>

        {/* dock */}
        <div className={dock.widthClass}>
          <div className="flex items-stretch justify-around"
            style={dock.container as React.CSSProperties}>
            {dockItems.map((item) => (
              <span key={item.slot} className="flex flex-col items-center gap-0.5 px-2 py-1">
                <span className="w-8 h-8 flex items-center justify-center"
                  style={{
                    background: iconPackCss(c.iconPack, theme, item.active).frameBackground,
                    ...(iconFrameCss(c.iconFrameShape, c.buttonRoundness) as React.CSSProperties),
                  }}>
                  <SlotIcon c={c} theme={theme} slot={item.slot} size={18} active={item.active} />
                </span>
                <span className="text-[9px] leading-none"
                  style={{
                    color: item.active ? theme.accent : theme.muted,
                    fontWeight: item.active ? 800 : 500,
                  }}>
                  {item.label}
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  /* ------------------------------------------------------------ THEMES tab */

  const customCount = countCustomizations(c);
  const visibleThemes: SlateThemePreset[] =
    category === 'ALL' ? PresetSlateThemes
      : category === 'CUSTOM' ? [theme.preset]
        : PresetSlateThemes.filter((t) => t.category === category);

  const categoryLabel = (cat: SlateThemeCategory): string => {
    switch (cat) {
      case 'ALL': return strings.themeCatAll;
      case 'MINIMAL': return strings.themeCatMinimal;
      case 'CYBER': return strings.themeCatCyber;
      case 'AURORA': return strings.themeCatAurora;
      case 'NEBULA': return strings.themeCatNebula;
      case 'SOLAR': return strings.themeCatSolar;
      case 'PAPER': return strings.themeCatPaper;
      case 'AMOLED': return strings.themeCatAmoled;
      case 'CUSTOM': return 'Custom';
      default: return cat;
    }
  };

  const themesTab = (
    <div className="space-y-4">
      <Section cardStyle={cardStyle} muted={theme.muted} title="Theme presets" hint="8 palettes, each with its own light and dark colours.">
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
          {THEME_CATEGORIES.map((cat) => {
            const selected = category === cat.id;
            return (
              <button key={cat.id} type="button" onClick={() => setCategory(cat.id)}
                aria-pressed={selected}
                className="shrink-0 px-3 py-1.5 text-xs font-bold transition active:scale-95"
                style={buttonCss(c.buttonStyle, theme, { ...btnOpts, selected }) as React.CSSProperties}>
                {categoryLabel(cat.id)}
              </button>
            );
          })}
        </div>

        {category === 'CUSTOM' && (
          <p className="text-xs mt-2 px-3 py-2" style={{ ...cardStyle, color: theme.muted }}>
            {customCount === 0
              ? 'No custom tweaks yet — change any font, animation, icon or button option and your mix will live here.'
              : `Your custom mix: ${theme.preset.name} with ${customCount} tweak${customCount === 1 ? '' : 's'} from the defaults. It is already applied and saved.`}
          </p>
        )}

        {visibleThemes.length === 0 ? (
          <p className="text-sm py-8 text-center" style={{ color: theme.muted }}>
            No presets in this category yet.
          </p>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-3">
            {visibleThemes.map((preset) => {
              const p = theme.isDark ? preset.dark : preset.light;
              const selected = settings.selectedPaletteId === preset.id;
              return (
                <button key={preset.id} type="button" aria-pressed={selected}
                  onClick={() => updateSettings({ selectedPaletteId: preset.id })}
                  className="relative text-left overflow-hidden transition active:scale-[0.98]"
                  style={{
                    ...(borderCss(c.borderStyle, theme.border, c.borderStroke, theme.accent) as React.CSSProperties),
                    borderRadius: c.cardRoundness,
                    ...(selected ? (selectionRingCss(c.selectionRing, theme) as React.CSSProperties) : {}),
                    ...(selected ? { borderColor: theme.accent } : {}),
                    background: `radial-gradient(circle at 20% 12%, ${hexWithAlpha(p.glow1, 0.4)} 0%, transparent 60%), radial-gradient(circle at 84% 88%, ${hexWithAlpha(p.glow2, 0.36)} 0%, transparent 58%), linear-gradient(180deg, ${p.linearTop ?? p.bgBase}, ${p.bgBase} 55%, ${p.linearBot ?? p.bgBase})`,
                    color: p.text,
                  }}>
                  {selected && (
                    <span className="absolute top-2 right-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black"
                      style={{ background: p.accent, color: p.accentFg }}>
                      <Check size={11} strokeWidth={3.5} /> {strings.activeThemeBadge}
                    </span>
                  )}
                  <div className="p-3">
                    <div className="p-2.5 mb-2.5"
                      style={{
                        background: hexWithAlpha(p.surface, p.surfaceAlpha),
                        border: `1px solid ${hexWithAlpha(p.border, p.borderAlpha)}`,
                        borderRadius: Math.min(c.cardRoundness, 14),
                        backdropFilter: `blur(${c.glassBlur}px)`,
                        WebkitBackdropFilter: `blur(${c.glassBlur}px)`,
                      }}>
                      <div className="h-2 rounded-full w-3/4 mb-1.5" style={{ background: p.accent }} />
                      <div className="h-1.5 rounded-full w-full mb-1" style={{ background: hexWithAlpha(p.muted, 0.45) }} />
                      <div className="h-1.5 rounded-full w-2/3" style={{ background: hexWithAlpha(p.muted, 0.3) }} />
                      <div className="flex gap-1.5 mt-2.5">
                        <span className="w-4 h-4 rounded-full" style={{ background: p.accent }} />
                        <span className="w-4 h-4 rounded-full" style={{ background: p.secondary }} />
                        <span className="w-4 h-4 rounded-full" style={{ background: p.glow1 }} />
                      </div>
                    </div>
                    <div className="text-[13px] font-black leading-tight">{preset.name}</div>
                    <div className="text-[11px]" style={{ color: p.muted }}>{preset.badge}</div>
                    <div className="text-[10px] font-bold uppercase tracking-wider mt-1" style={{ color: p.accent }}>
                      {categoryLabel(preset.category)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Section>

      <Section cardStyle={cardStyle} muted={theme.muted} title="UI font" hint="Applied to the preview and saved for the whole interface.">
        <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={UI_FONTS} value={c.uiFont} onPick={(id) => set({ uiFont: id })}
          swatch={(id) => (
            <span className="block text-[17px] font-bold leading-snug"
              style={{ fontFamily: fontFamilyFor(id) }}>
              {UI_FONTS.find((f) => f.id === id)?.sample}
            </span>
          )} />
      </Section>

      <Section cardStyle={cardStyle} muted={theme.muted} title="Surface style" hint="How cards and panels are filled. Glass styles use the blur slider in ANIMATIONS.">
        <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={SURFACE_STYLES} value={c.surfaceStyle} onPick={(id) => set({ surfaceStyle: id })}
          cols="grid-cols-2 lg:grid-cols-4"
          swatch={(id) => (
            <span className="block relative overflow-hidden h-14"
              style={{ background: bg.base, borderRadius: Math.min(c.cardRoundness, 14) }}>
              <span className="slate-anim-layer" style={bg.layer as React.CSSProperties} aria-hidden />
              <span className="absolute inset-x-3 top-3 bottom-3 flex items-center justify-center text-[11px] font-bold"
                style={{
                  ...(surfaceCss(id, theme, c.glassBlur) as React.CSSProperties),
                  border: `1px solid ${theme.border}`, borderRadius: Math.min(c.cardRoundness, 12),
                }}>
                Card
              </span>
            </span>
          )} />
      </Section>

      <Section cardStyle={cardStyle} muted={theme.muted} title="Editor top tabs" hint="Visibility of the tab bar inside the editor.">
        <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={TOP_TABS_MODES} value={c.topTabsMode} onPick={(id) => set({ topTabsMode: id })}
          swatch={(id) => (
            <span className="flex h-9 items-center justify-center gap-1.5">
              {id === 'ALWAYS_OFF'
                ? <span className="w-10 h-1 rounded-full" style={{ background: theme.border }} />
                : ['Notes', 'Recent'].map((label, i) => (
                  <span key={label} className="px-2 py-1 text-[10px] font-bold"
                    style={{
                      ...(buttonCss(c.buttonStyle, theme, { ...btnOpts, selected: i === 0 }) as React.CSSProperties),
                      opacity: id === 'AUTO_HIDE_PULL_DOWN' ? 0.55 : 1,
                    }}>
                    {label}
                  </span>
                ))}
            </span>
          )} />
      </Section>

      <Section cardStyle={cardStyle} muted={theme.muted} title="Card shape">
        <SliderRow sliderKey="cardRoundness" c={c} theme={theme} onChange={(k, v) => set({ [k]: v } as Partial<CustomizationState>)} />
      </Section>
    </div>
  );

  /* -------------------------------------------------------- ANIMATIONS tab */

  const animationSwatch = (id: BgAnimation) => {
    const sample = backgroundCssFor(id, theme);
    return (
      <span className="block relative overflow-hidden h-16"
        style={{ background: sample.base, borderRadius: Math.min(c.cardRoundness, 14) }}>
        <span className="slate-anim-layer" style={sample.layer as React.CSSProperties} aria-hidden />
        <span className="absolute left-2.5 top-2.5 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider"
          style={{
            background: theme.surface, color: theme.muted, borderRadius: 999,
            border: `1px solid ${theme.border}`,
          }}>
          {sample.dynamic ? 'Dynamic' : 'Static'}
        </span>
      </span>
    );
  };

  const animationsTab = (
    <div className="space-y-4">
      <Section cardStyle={cardStyle} muted={theme.muted} title="Static backgrounds" hint="Still patterns tinted by the active theme.">
        <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={BG_ANIMATIONS.filter((a) => !a.dynamic)} value={c.bgAnimation}
          onPick={(id) => set({ bgAnimation: id })} cols="grid-cols-2 lg:grid-cols-3"
          swatch={animationSwatch} />
      </Section>
      <Section cardStyle={cardStyle} muted={theme.muted} title="Dynamic backgrounds"
        hint="Animated layers behind the interface. They pause automatically when your system asks for reduced motion.">
        <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={BG_ANIMATIONS.filter((a) => a.dynamic)} value={c.bgAnimation}
          onPick={(id) => set({ bgAnimation: id })} cols="grid-cols-2 lg:grid-cols-3"
          swatch={animationSwatch} />
      </Section>
      <Section cardStyle={cardStyle} muted={theme.muted} title="Glass">
        <SliderRow sliderKey="glassBlur" c={c} theme={theme} onChange={(k, v) => set({ [k]: v } as Partial<CustomizationState>)} />
      </Section>
    </div>
  );

  /* ------------------------------------------------------------- ICONS tab */

  const packSwatchIcons: LucideIcon[] = [Home, Star, SettingsIcon];
  const iconsTab = (
    <div className="space-y-4">
      <Section cardStyle={cardStyle} muted={theme.muted} title="Icon pack" hint="Glyph treatment for dock, folders and interface icons.">
        <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={ICON_PACKS} value={c.iconPack} onPick={(id) => set({ iconPack: id })}
          swatch={(id) => {
            const pack = iconPackCss(id, theme, true);
            return (
              <span className="flex gap-2">
                {packSwatchIcons.map((Icon, i) => (
                  <span key={i} className="w-10 h-10 flex items-center justify-center"
                    style={{
                      background: pack.frameBackground,
                      ...(iconFrameCss(c.iconFrameShape, c.buttonRoundness) as React.CSSProperties),
                    }}>
                    <Icon size={20} color={pack.color} fill={pack.fill}
                      strokeWidth={pack.strokeWidth} style={{ filter: pack.filter }} />
                  </span>
                ))}
              </span>
            );
          }} />
      </Section>

      <Section cardStyle={cardStyle} muted={theme.muted} title="Tool icon style" hint="Tiles behind the editor tools (pen, highlighter, eraser, shapes).">
        <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={TOOL_ICON_STYLES} value={c.toolIconStyle}
          onPick={(id) => set({ toolIconStyle: id })} cols="grid-cols-2 lg:grid-cols-4"
          swatch={(id) => (
            <span className="flex gap-2">
              {[PenLine, Highlighter].map((Icon, i) => (
                <span key={i} className="w-11 h-11 flex items-center justify-center"
                  style={toolIconFrameCss(id, theme, c.buttonRoundness) as React.CSSProperties}>
                  <Icon size={21}
                    color={id === 'NEON_CYBER' ? theme.accent : id === 'SKETCH_NOTE' ? theme.text : theme.accent}
                    strokeWidth={2} />
                </span>
              ))}
            </span>
          )} />
      </Section>

      <div className="grid md:grid-cols-2 gap-4">
        <Section cardStyle={cardStyle} muted={theme.muted} title="Icon frame shape">
          <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={ICON_FRAME_SHAPES} value={c.iconFrameShape}
            onPick={(id) => set({ iconFrameShape: id })} cols="grid-cols-2"
            swatch={(id) => (
              <span className="w-11 h-11 flex items-center justify-center"
                style={{
                  background: hexWithAlpha(theme.accent, theme.isDark ? 0.3 : 0.18),
                  ...(iconFrameCss(id, c.buttonRoundness) as React.CSSProperties),
                }}>
                <Star size={20} color={theme.accent} fill={hexWithAlpha(theme.accent, 0.35)} />
              </span>
            )} />
        </Section>

        <Section cardStyle={cardStyle} muted={theme.muted} title="Folder style">
          <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={FOLDER_STYLES} value={c.folderStyle}
            onPick={(id) => set({ folderStyle: id })} cols="grid-cols-2"
            swatch={(id) => (
              <span className="block relative p-2.5 mt-1.5"
                style={folderCss(id, theme, c.cardRoundness, c.glassBlur) as React.CSSProperties}>
                {id === 'CLASSIC_TAB' && (
                  <span className="absolute -top-[7px] left-3 w-9 h-[8px] rounded-t-md"
                    style={{ background: hexWithAlpha(theme.accent, theme.isDark ? 0.5 : 0.4) }} aria-hidden />
                )}
                <Folder size={19} color={theme.accent} />
                <span className="block text-[11px] font-bold mt-1">Lecture Notes</span>
              </span>
            )} />
        </Section>
      </div>

      <Section cardStyle={cardStyle} muted={theme.muted} title="Launcher icon" hint="The SLATE mark shown in the preview app bar.">
        <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={LAUNCHER_ICONS} value={c.launcherIcon}
          onPick={(id) => set({ launcherIcon: id })} cols="grid-cols-2 lg:grid-cols-4"
          swatch={(id) => (
            <span className="w-12 h-12 flex items-center justify-center text-[19px] font-black"
              style={launcherIconCss(id, c.buttonRoundness) as React.CSSProperties}>S</span>
          )} />
      </Section>

      <Section cardStyle={cardStyle} muted={theme.muted} title="Icon slots"
        hint={`Remap any of the ${ICON_SLOTS.length} interface icons. Pick a slot, then pick its new glyph — the preview updates at once.`}>
        <div className="grid grid-cols-4 sm:grid-cols-5 lg:grid-cols-10 gap-2">
          {ICON_SLOTS.map((slot) => {
            const selected = selectedSlot === slot.id;
            const remapped = Boolean(c.iconSlots[slot.id]);
            return (
              <button key={slot.id} type="button" aria-pressed={selected}
                onClick={() => setSelectedSlot(slot.id)}
                className="relative flex flex-col items-center gap-1 py-2.5 px-1 transition active:scale-95"
                style={{
                  ...cardStyle,
                  ...(selected ? (selectionRingCss(c.selectionRing, theme) as React.CSSProperties) : {}),
                  ...(selected ? { borderColor: theme.accent } : {}),
                }}>
                {remapped && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                    style={{ background: theme.accent }} aria-label="Remapped" />
                )}
                <span className="w-9 h-9 flex items-center justify-center"
                  style={{
                    background: iconPackCss(c.iconPack, theme, selected).frameBackground,
                    ...(iconFrameCss(c.iconFrameShape, c.buttonRoundness) as React.CSSProperties),
                  }}>
                  <SlotIcon c={c} theme={theme} slot={slot.id} size={18} active={selected} />
                </span>
                <span className="text-[10px] font-bold leading-none">{slot.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 mt-4 mb-2">
          <p className="text-[13px] font-bold">
            Glyph for {ICON_SLOTS.find((s) => s.id === selectedSlot)?.label}
          </p>
          {Object.keys(c.iconSlots).length > 0 && (
            <button type="button" onClick={() => set({ iconSlots: {} })}
              className="text-xs font-bold px-2.5 py-1.5 transition active:scale-95"
              style={buttonCss(c.buttonStyle, theme, { ...btnOpts, selected: false }) as React.CSSProperties}>
              Reset all slots
            </button>
          )}
        </div>
        <div className="grid grid-cols-6 sm:grid-cols-9 lg:grid-cols-[repeat(13,minmax(0,1fr))] gap-2">
          {ICON_GLYPHS.map((glyph) => {
            const Icon = GLYPH_ICONS[glyph.id] ?? Sparkles;
            const selected = glyphForSlot(c, selectedSlot) === glyph.id;
            const pack = iconPackCss(c.iconPack, theme, selected);
            return (
              <button key={glyph.id} type="button" title={glyph.label} aria-label={glyph.label}
                aria-pressed={selected}
                onClick={() => {
                  const next = { ...c.iconSlots };
                  const slot = ICON_SLOTS.find((s) => s.id === selectedSlot);
                  if (slot && glyph.id === slot.glyph) delete next[selectedSlot];
                  else next[selectedSlot] = glyph.id;
                  set({ iconSlots: next });
                }}
                className="h-11 flex items-center justify-center transition active:scale-95"
                style={{
                  ...cardStyle,
                  ...(selected ? (selectionRingCss(c.selectionRing, theme) as React.CSSProperties) : {}),
                  ...(selected ? { borderColor: theme.accent } : {}),
                }}>
                <Icon size={20} color={pack.color} fill={pack.fill}
                  strokeWidth={pack.strokeWidth} style={{ filter: pack.filter }} />
              </button>
            );
          })}
        </div>
      </Section>
    </div>
  );

  /* ----------------------------------------------------------- BUTTONS tab */

  const buttonsTab = (
    <div className="space-y-4">
      <Section cardStyle={cardStyle} muted={theme.muted} title="Button style" hint="The store tabs and preview buttons use this style live.">
        <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={BUTTON_STYLES} value={c.buttonStyle}
          onPick={(id) => set({ buttonStyle: id })} cols="grid-cols-2 lg:grid-cols-4"
          swatch={(id) => (
            <span className="flex items-center gap-2">
              <span className="px-3.5 py-2 text-[12px] font-bold"
                style={buttonCss(id, theme, { ...btnOpts, selected: true }) as React.CSSProperties}>
                Button
              </span>
              <span className="px-3 py-2 text-[12px] font-bold"
                style={buttonCss(id, theme, { ...btnOpts, selected: false }) as React.CSSProperties}>
                Idle
              </span>
            </span>
          )} />
      </Section>

      <div className="grid md:grid-cols-2 gap-4">
        <Section cardStyle={cardStyle} muted={theme.muted} title="Button shape">
          <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={BUTTON_SHAPES} value={c.buttonShape}
            onPick={(id) => set({ buttonShape: id })} cols="grid-cols-2"
            swatch={(id) => (
              <span className="inline-block px-4 py-2 text-[12px] font-bold"
                style={{
                  background: theme.accent, color: theme.accentFg,
                  ...(buttonShapeCss(id, c.buttonRoundness) as React.CSSProperties),
                }}>
                Button
              </span>
            )} />
        </Section>

        <Section cardStyle={cardStyle} muted={theme.muted} title="Border style">
          <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={BORDER_STYLES} value={c.borderStyle}
            onPick={(id) => set({ borderStyle: id })} cols="grid-cols-2"
            swatch={(id) => (
              <span className="block h-10"
                style={{
                  background: theme.surface2, borderRadius: Math.min(c.cardRoundness, 14),
                  ...(borderCss(id, theme.accent, c.borderStroke, theme.accent) as React.CSSProperties),
                }} />
            )} />
        </Section>

        <Section cardStyle={cardStyle} muted={theme.muted} title="Selection ring" hint="How the chosen option is highlighted everywhere in this store.">
          <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={SELECTION_RINGS} value={c.selectionRing}
            onPick={(id) => set({ selectionRing: id })} cols="grid-cols-2"
            swatch={(id) => (
              <span className="flex h-10 items-center justify-center"
                style={{
                  ...cardStyle,
                  ...(selectionRingCss(id, theme) as React.CSSProperties),
                  borderColor: theme.accent,
                }}>
                <Check size={17} color={theme.accent} strokeWidth={3} />
              </span>
            )} />
        </Section>

        <Section cardStyle={cardStyle} muted={theme.muted} title="Dock style">
          <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={DOCK_STYLES} value={c.dockStyle}
            onPick={(id) => set({ dockStyle: id })} cols="grid-cols-1"
            swatch={(id) => {
              const sample = dockCss(id, theme, c.toolbarRoundness, c.glassBlur);
              return (
                <span className={sample.widthClass}>
                  <span className="flex items-center justify-around"
                    style={sample.container as React.CSSProperties}>
                    {[Home, Clock, Star, SettingsIcon].map((Icon, i) => (
                      <span key={i} className="w-8 h-8 flex items-center justify-center"
                        style={{
                          background: i === 0 ? theme.dockActiveBg : 'transparent',
                          ...(iconFrameCss(c.iconFrameShape, c.buttonRoundness) as React.CSSProperties),
                        }}>
                        <Icon size={17} color={i === 0 ? theme.accent : theme.muted} />
                      </span>
                    ))}
                  </span>
                </span>
              );
            }} />
        </Section>
      </div>

      <Section cardStyle={cardStyle} muted={theme.muted} title="Sound profile" hint="Tap a profile to hear it. The choice is saved for interface feedback.">
        <OptionGrid theme={theme} c={c} cardStyle={cardStyle} options={SOUND_PROFILES} value={c.soundProfile}
          onPick={(id) => { set({ soundProfile: id }); playSound(id); }}
          swatch={(id) => (
            <span className="w-10 h-10 flex items-center justify-center"
              style={{
                background: hexWithAlpha(theme.accent, theme.isDark ? 0.28 : 0.16),
                ...(iconFrameCss(c.iconFrameShape, c.buttonRoundness) as React.CSSProperties),
              }}>
              {id === 'SILENT'
                ? <VolumeX size={19} color={theme.muted} />
                : <Volume2 size={19} color={theme.accent} />}
            </span>
          )} />
      </Section>

      <Section cardStyle={cardStyle} muted={theme.muted} title="Shape & stroke sliders">
        <div className="grid sm:grid-cols-2 gap-x-6">
          <SliderRow sliderKey="buttonRoundness" c={c} theme={theme} onChange={(k, v) => set({ [k]: v } as Partial<CustomizationState>)} />
          <SliderRow sliderKey="borderStroke" c={c} theme={theme} onChange={(k, v) => set({ [k]: v } as Partial<CustomizationState>)} />
          <SliderRow sliderKey="toolbarRoundness" c={c} theme={theme} onChange={(k, v) => set({ [k]: v } as Partial<CustomizationState>)} />
        </div>
      </Section>
    </div>
  );

  /* ----------------------------------------------------------------- shell */

  const animationLabel = BG_ANIMATIONS.find((a) => a.id === c.bgAnimation)?.label ?? c.bgAnimation;
  const buttonStyleLabel = BUTTON_STYLES.find((b) => b.id === c.buttonStyle)?.label ?? c.buttonStyle;

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto"
      style={{
        background: bg.base, color: theme.text, fontFamily: fontFamilyFor(c.uiFont),
      }}>
      <style>{CUSTOMIZATION_KEYFRAMES_CSS}</style>
      <div className="slate-anim-layer" aria-hidden
        style={{ ...(bg.layer as React.CSSProperties), position: 'fixed' }} />

      <div className="relative max-w-5xl mx-auto">
        {/* sticky header + live preview + tabs */}
        <div className="sticky top-0 z-30 px-3 sm:px-4 pt-3 pb-2.5 space-y-2.5"
          style={{
            background: hexWithAlpha(theme.palette.dockBg, theme.isDark ? 0.72 : 0.78),
            backdropFilter: `blur(${Math.max(c.glassBlur, 8)}px) saturate(150%)`,
            WebkitBackdropFilter: `blur(${Math.max(c.glassBlur, 8)}px) saturate(150%)`,
            borderBottom: `1px solid ${theme.dockBorder}`,
          }}>
          <header className="flex items-center gap-2">
            <button type="button" onClick={onClose} aria-label="Back"
              className="w-10 h-10 shrink-0 flex items-center justify-center transition active:scale-95"
              style={buttonCss(c.buttonStyle, theme, { ...btnOpts, selected: false }) as React.CSSProperties}>
              <ArrowLeft size={20} />
            </button>
            <h1 className="flex-1 min-w-0 text-[17px] sm:text-[20px] font-black tracking-tight truncate flex items-center gap-2">
              <Palette size={20} style={{ color: theme.accent }} className="shrink-0" />
              SLATE Theme Store
            </h1>

            <div className="flex shrink-0 p-1 gap-1"
              style={{
                background: theme.surface2, border: `1px solid ${theme.border}`,
                borderRadius: c.toolbarRoundness,
              }}
              role="group" aria-label="Light or dark mode">
              {([
                { mode: 'LIGHT' as const, label: strings.themeLight, Icon: Sun, active: !theme.isDark },
                { mode: 'DARK' as const, label: strings.themeDark, Icon: Moon, active: theme.isDark },
              ]).map(({ mode, label, Icon, active }) => (
                <button key={mode} type="button" aria-pressed={active}
                  onClick={() => updateSettings({ themeMode: mode })}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold transition active:scale-95"
                  style={active
                    ? { background: theme.accent, color: theme.accentFg, borderRadius: Math.max(c.toolbarRoundness - 4, 8) }
                    : { color: theme.muted, borderRadius: Math.max(c.toolbarRoundness - 4, 8) }}>
                  <Icon size={15} /> <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>

            <button type="button" onClick={handleReset}
              title="Reset all customization to defaults (theme and mode are kept)"
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold transition active:scale-95"
              style={confirmReset
                ? { background: '#DC2626', color: '#FFFFFF', borderRadius: c.buttonRoundness }
                : (buttonCss(c.buttonStyle, theme, { ...btnOpts, selected: false }) as React.CSSProperties)}>
              <RotateCcw size={15} />
              <span className="hidden sm:inline">{confirmReset ? 'Confirm reset?' : 'Reset'}</span>
              <span className="sm:hidden">{confirmReset ? 'Confirm?' : ''}</span>
            </button>
          </header>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-[0.14em]" style={{ color: theme.muted }}>
              Live preview
            </span>
            <span className="hidden md:inline text-[11px] truncate" style={{ color: theme.muted }}>
              {theme.preset.name} • {animationLabel} • {buttonStyleLabel}
              {customCount > 0 ? ` • ${customCount} custom tweak${customCount === 1 ? '' : 's'}` : ''}
            </span>
            <span className="flex-1" />
            <button type="button" onClick={() => setPreviewOpen((v) => !v)}
              aria-expanded={previewOpen} aria-label={previewOpen ? 'Hide preview' : 'Show preview'}
              className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 transition active:scale-95"
              style={{ color: theme.accent }}>
              {previewOpen ? <EyeOff size={14} /> : <Eye size={14} />}
              {previewOpen ? 'Hide' : 'Show'}
            </button>
          </div>
          {previewOpen && preview}

          <nav className="flex gap-1.5" aria-label="Theme store sections">
            {THEME_STORE_TABS.map((t) => {
              const Icon = TAB_ICONS[t.id];
              const selected = tab === t.id;
              return (
                <button key={t.id} type="button" aria-pressed={selected}
                  onClick={() => setTab(t.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-2.5 text-[11px] sm:text-xs font-black tracking-wide transition active:scale-[0.97]"
                  style={buttonCss(c.buttonStyle, theme, { ...btnOpts, selected }) as React.CSSProperties}>
                  <Icon size={16} className="shrink-0" />
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>

        <main className="px-3 sm:px-4 py-4 pb-24">
          {tab === 'THEMES' && themesTab}
          {tab === 'ANIMATIONS' && animationsTab}
          {tab === 'ICONS' && iconsTab}
          {tab === 'BUTTONS' && buttonsTab}
          <p className="flex items-center justify-center gap-1.5 text-[11px] mt-5" style={{ color: theme.muted }}>
            <Layers size={13} />
            Every choice is saved instantly and applied to the preview above.
          </p>
        </main>
      </div>
    </div>
  );
}
