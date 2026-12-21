/**
 * Blueprint customization catalogs (Android ThemeStoreModels port).
 *
 * Pure data + CSS helpers: no React, no settings writes. The Theme Store
 * screen persists these ids through `updateSettings` (the optional fields on
 * AppSettings: uiFont, iconPack, toolIconStyle, surfaceStyle, bgAnimation,
 * buttonStyle, buttonShape, borderStyle, iconFrameShape, folderStyle,
 * dockStyle, soundProfile, launcherIcon, selectionRing, topTabsMode,
 * cardRoundness, buttonRoundness, borderStroke, toolbarRoundness, glassBlur,
 * iconSlots). Any other screen can import the helpers here to render the
 * user's choices consistently.
 */
import type { SlateThemeCategory } from '../types/models';
import { hexWithAlpha, type ResolvedSlateTheme } from '../theme/themes';

/* ------------------------------------------------------------------ types */

export type UiFont =
  | 'SYSTEM_BENGALI' | 'HIND_SILIGURI' | 'PLUS_JAKARTA' | 'JETBRAINS_MONO' | 'EDITORIAL_SERIF';
export type IconPack =
  | 'AUTO_PACK' | 'MODERN_DUOTONE' | 'FILLED_SOLID' | 'NEON_GLOW' | 'SOFT_CLAY' | 'SKETCH_INK';
export type ToolIconStyle =
  | 'REALISTIC_STUDIO' | 'NEON_CYBER' | 'SKETCH_NOTE' | 'FLAT_MINIMAL';
export type SurfaceStyle =
  | 'FROSTED_GLASS' | 'SOLID_CRISP' | 'AMOLED_PURE' | 'BLUR_ACRYLIC';
export type BgAnimation =
  | 'NONE' | 'AURORA_MESH' | 'SOFT_PAPER' | 'CALM_VIGNETTE' | 'BLUEPRINT_GRID'
  | 'FLOATING_BOKEH' | 'SILK_WAVES' | 'STARLIGHT_PARALLAX' | 'ZEN_RIPPLES' | 'PRISM_SWEEP';
export type ButtonStyle =
  | 'FROSTED_GLASS' | 'NEON_BORDER' | 'CRISP_SOLID' | 'TINTED_PILL'
  | 'MINIMAL_LINE' | 'SOFT_CLAY' | 'NEON_CORE' | 'OUTLINE_GHOST';
export type ButtonShape =
  | 'ROUNDED_RECT' | 'FULL_PILL' | 'SQUIRCLE' | 'SHARP_SQUARE' | 'ARCH_TOP' | 'LEAF';
export type BorderStyle =
  | 'SOLID' | 'HAIRLINE' | 'DASHED' | 'DOTTED' | 'DOUBLE' | 'GLOW' | 'NONE';
export type IconFrameShape =
  | 'ROUNDED_SQUARE' | 'CIRCLE' | 'SQUIRCLE' | 'HEXAGON' | 'ARCH';
export type FolderStyle =
  | 'CLASSIC_TAB' | 'GLASS_CARD' | 'MINIMAL_OUTLINE' | 'STACKED_PAPER';
export type DockStyle = 'CLASSIC_BAR' | 'SLIM_RAIL' | 'FLOATING_PILL';
export type SoundProfile = 'SOFT_TAP' | 'GLASS_CHIME' | 'SILENT';
export type LauncherIcon =
  | 'SAGE_EMERALD' | 'MIDNIGHT_INK' | 'AURORA_PRISM' | 'PAPER_CREAM';
export type SelectionRing =
  | 'ACCENT_RING' | 'DOUBLE_RING' | 'GLOW_HALO' | 'CORNER_TICKS';
/** Same ids the Editor Settings screen already writes to settings.topTabsMode. */
export type TopTabsMode = 'AUTO_HIDE_PULL_DOWN' | 'ALWAYS_ON' | 'ALWAYS_OFF';
export type ThemeStoreTab = 'THEMES' | 'ANIMATIONS' | 'ICONS' | 'BUTTONS';

export type SliderKey =
  | 'cardRoundness' | 'buttonRoundness' | 'borderStroke' | 'toolbarRoundness' | 'glassBlur';

export interface CatalogOption<T extends string = string> {
  id: T;
  label: string;
  description: string;
}

export interface CustomizationState {
  uiFont: UiFont;
  iconPack: IconPack;
  toolIconStyle: ToolIconStyle;
  surfaceStyle: SurfaceStyle;
  bgAnimation: BgAnimation;
  buttonStyle: ButtonStyle;
  buttonShape: ButtonShape;
  borderStyle: BorderStyle;
  iconFrameShape: IconFrameShape;
  folderStyle: FolderStyle;
  dockStyle: DockStyle;
  soundProfile: SoundProfile;
  launcherIcon: LauncherIcon;
  selectionRing: SelectionRing;
  topTabsMode: TopTabsMode;
  cardRoundness: number;
  buttonRoundness: number;
  borderStroke: number;
  toolbarRoundness: number;
  glassBlur: number;
  /** slotId -> glyphId overrides; missing slot = its default glyph. */
  iconSlots: Record<string, string>;
}

/* --------------------------------------------------------------- catalogs */

export const THEME_STORE_TABS: Array<CatalogOption<ThemeStoreTab>> = [
  { id: 'THEMES', label: 'Themes & Font', description: 'Palettes, font, surfaces' },
  { id: 'ANIMATIONS', label: 'Animations', description: 'Background motion & blur' },
  { id: 'ICONS', label: 'Icons & Tools', description: 'Packs, frames, slots' },
  { id: 'BUTTONS', label: 'Buttons & Glass', description: 'Buttons, dock, sliders' },
];

export const THEME_CATEGORIES: Array<CatalogOption<SlateThemeCategory>> = [
  { id: 'ALL', label: 'All', description: 'Every preset' },
  { id: 'MINIMAL', label: 'Minimal', description: 'Quiet, focused palettes' },
  { id: 'CYBER', label: 'Cyber', description: 'Neon-leaning palettes' },
  { id: 'AURORA', label: 'Aurora', description: 'Soft glowing gradients' },
  { id: 'NEBULA', label: 'Nebula', description: 'Deep violet space tones' },
  { id: 'SOLAR', label: 'Solar', description: 'Warm sunlit tones' },
  { id: 'PAPER', label: 'Paper', description: 'Notebook-paper warmth' },
  { id: 'AMOLED', label: 'AMOLED', description: 'True-black friendly' },
  { id: 'CUSTOM', label: 'Custom', description: 'Your current mix' },
];

export const UI_FONTS: Array<CatalogOption<UiFont> & { fontFamily: string; sample: string }> = [
  {
    id: 'SYSTEM_BENGALI', label: 'Noto Sans', description: 'SLATE নোট • Abc 123',
    fontFamily: '"Noto Sans Bengali", "Hind Siliguri", system-ui, sans-serif', sample: 'SLATE নোট • Abc 123',
  },
  {
    id: 'HIND_SILIGURI', label: 'Hind Siliguri', description: 'Rounded, friendly Bangla + Latin',
    fontFamily: '"Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif', sample: 'Aa বাংলা Slate',
  },
  {
    id: 'PLUS_JAKARTA', label: 'Plus Jakarta', description: 'Modern geometric Latin, Bengali fallback',
    fontFamily: '"Plus Jakarta Sans", "Noto Sans Bengali", system-ui, sans-serif', sample: 'Aa বাংলা Slate',
  },
  {
    id: 'JETBRAINS_MONO', label: 'JetBrains Mono', description: 'Monospace, terminal character',
    fontFamily: '"JetBrains Mono", "Noto Sans Bengali", ui-monospace, monospace', sample: 'Aa বাংলা Slate',
  },
  {
    id: 'EDITORIAL_SERIF', label: 'Editorial Serif', description: 'Book-like serif headlines',
    fontFamily: 'Georgia, "Noto Serif Bengali", "Times New Roman", serif', sample: 'Aa বাংলা Slate',
  },
];

export const ICON_PACKS: Array<CatalogOption<IconPack>> = [
  { id: 'AUTO_PACK', label: 'Auto Pack', description: 'Follows the active theme accent' },
  { id: 'MODERN_DUOTONE', label: 'Modern Duotone', description: 'Accent stroke, secondary fill' },
  { id: 'FILLED_SOLID', label: 'Filled Solid', description: 'Bold filled glyphs' },
  { id: 'NEON_GLOW', label: 'Neon Glow', description: 'Accent glyph with a soft halo' },
  { id: 'SOFT_CLAY', label: 'Soft Clay', description: 'Thick muted strokes, clay shadow' },
  { id: 'SKETCH_INK', label: 'Sketch Ink', description: 'Thin hand-inked outlines' },
];

export const TOOL_ICON_STYLES: Array<CatalogOption<ToolIconStyle>> = [
  { id: 'REALISTIC_STUDIO', label: 'Realistic Studio', description: 'Gradient tile, studio shadow' },
  { id: 'NEON_CYBER', label: 'Neon Cyber', description: 'Dark tile, neon rim light' },
  { id: 'SKETCH_NOTE', label: 'Sketch Note', description: 'Paper tile, dashed ink border' },
  { id: 'FLAT_MINIMAL', label: 'Flat Minimal', description: 'No tile, glyph only' },
];

export const SURFACE_STYLES: Array<CatalogOption<SurfaceStyle>> = [
  { id: 'FROSTED_GLASS', label: 'Frosted Glass', description: 'Translucent layered glass' },
  { id: 'SOLID_CRISP', label: 'Solid Crisp', description: 'High-clarity opaque cards' },
  { id: 'AMOLED_PURE', label: 'Pure AMOLED', description: 'True #000000 battery-saving dark' },
  { id: 'BLUR_ACRYLIC', label: 'Neon Rim', description: 'Luminous accent edge glow' },
];

export const BG_ANIMATIONS: Array<CatalogOption<BgAnimation> & { dynamic: boolean }> = [
  { id: 'NONE', label: 'Pure Static Tint', description: 'Zero-distraction serene static backdrop', dynamic: false },
  { id: 'AURORA_MESH', label: 'Aurora Soft Breathe', description: 'Slow dual-corner atmospheric breath', dynamic: false },
  { id: 'SOFT_PAPER', label: 'Paper Micro-Grain', description: 'Fine study notebook paper texture', dynamic: false },
  { id: 'CALM_VIGNETTE', label: 'Calm Corner Vignette', description: 'Soft top & bottom ambient halo', dynamic: false },
  { id: 'BLUEPRINT_GRID', label: 'Blueprint Tech Grid', description: 'Fine architectural drafting grid', dynamic: false },
  { id: 'FLOATING_BOKEH', label: 'Floating Bokeh Orbs', description: 'Soft translucent drifting light orbs', dynamic: true },
  { id: 'SILK_WAVES', label: 'Drifting Silk Waves', description: 'Smooth undulating silk light ribbons', dynamic: true },
  { id: 'STARLIGHT_PARALLAX', label: 'Starlight Parallax', description: 'Gentle twinkling night & dusk particles', dynamic: true },
  { id: 'ZEN_RIPPLES', label: 'Zen Ink Ripples', description: 'Calm expanding concentric ink rings', dynamic: true },
  { id: 'PRISM_SWEEP', label: 'Prism Light Sweep', description: 'Diagonal architectural light beam', dynamic: true },
];

export const BUTTON_STYLES: Array<CatalogOption<ButtonStyle>> = [
  { id: 'FROSTED_GLASS', label: 'Frosted Glass', description: 'Blurred translucent button' },
  { id: 'NEON_BORDER', label: 'Luminous Rim', description: 'Glowing accent edge sheen' },
  { id: 'CRISP_SOLID', label: 'Solid Crisp', description: 'High-clarity opaque studio card' },
  { id: 'TINTED_PILL', label: 'Tinted Pill', description: 'Borderless soft accent-tinted fill' },
  { id: 'MINIMAL_LINE', label: 'Double Ring', description: 'Dual inner/outer ring frame' },
  { id: 'SOFT_CLAY', label: 'Soft 3D Clay', description: 'Plush elevated pillow 3D shadow' },
  { id: 'NEON_CORE', label: 'Accent Spine', description: 'Colored left accent highlight strip' },
  { id: 'OUTLINE_GHOST', label: 'Dashed Sketch', description: 'Hand-drawn notebook dash outline' },
];

export const BUTTON_SHAPES: Array<CatalogOption<ButtonShape>> = [
  { id: 'ROUNDED_RECT', label: 'Smooth Rounded', description: 'Follows slider corner radius' },
  { id: 'FULL_PILL', label: 'Capsule Pill', description: 'Full capsule pill endpoints' },
  { id: 'SQUIRCLE', label: 'Squircle Pro', description: 'Super-ellipse soft square corners' },
  { id: 'SHARP_SQUARE', label: 'Chamfer Tech', description: '45° cut modern tech corners' },
  { id: 'ARCH_TOP', label: 'Diagonal Leaf', description: 'Asymmetric curved & crisp corners' },
  { id: 'LEAF', label: 'Side Brackets', description: 'Open dual side accent brackets' },
];

export const BORDER_STYLES: Array<CatalogOption<BorderStyle>> = [
  { id: 'SOLID', label: 'Hairline', description: 'Crisp subtle studio outline' },
  { id: 'HAIRLINE', label: 'Bold Frame', description: 'Strong structured frame border' },
  { id: 'DASHED', label: 'Dashed Sketch', description: 'Hand-drawn notebook dash stroke' },
  { id: 'DOTTED', label: 'Double Ring', description: 'Editorial dual-border frame' },
  { id: 'DOUBLE', label: 'Accent Spine', description: 'Signature colored left highlight bar' },
  { id: 'GLOW', label: 'Luminous Rim', description: 'Glowing outer accent halo rim' },
  { id: 'NONE', label: 'Borderless Float', description: 'Clean borderless soft float' },
];

export const ICON_FRAME_SHAPES: Array<CatalogOption<IconFrameShape>> = [
  { id: 'ROUNDED_SQUARE', label: 'Rounded Square', description: 'Classic app-icon frame' },
  { id: 'CIRCLE', label: 'Circle', description: 'Round frame' },
  { id: 'SQUIRCLE', label: 'Squircle', description: 'Superellipse frame' },
  { id: 'HEXAGON', label: 'Hexagon', description: 'Six-sided frame' },
  { id: 'ARCH', label: 'Arch', description: 'Domed-top frame' },
];

export const FOLDER_STYLES: Array<CatalogOption<FolderStyle>> = [
  { id: 'CLASSIC_TAB', label: 'Classic Tab', description: 'Signature raised folder tab look' },
  { id: 'GLASS_CARD', label: 'Glass Binder', description: 'Translucent glass sleeve & accent bar' },
  { id: 'MINIMAL_OUTLINE', label: 'Minimal Tile', description: 'Clean modern card with soft badge' },
  { id: 'STACKED_PAPER', label: 'Cyber HUD', description: 'Glowing tech bracket folder frame' },
];

export const DOCK_STYLES: Array<CatalogOption<DockStyle>> = [
  { id: 'FLOATING_PILL', label: 'Floating Pill', description: 'Rounded floating studio bar' },
  { id: 'SLIM_RAIL', label: 'Slim Edge', description: 'Compact sleek rail look' },
  { id: 'CLASSIC_BAR', label: 'Classic Pro', description: 'Structured studio toolbar' },
];

export const SOUND_PROFILES: Array<CatalogOption<SoundProfile>> = [
  { id: 'SOFT_TAP', label: 'Crisp Tap', description: 'Mechanical click + snappy haptic' },
  { id: 'GLASS_CHIME', label: 'Soft Paper', description: 'Gentle tactile rustle feel' },
  { id: 'SILENT', label: 'Silent', description: 'Visual feedback only' },
];

export const LAUNCHER_ICONS: Array<CatalogOption<LauncherIcon> & { gradient: string; fg: string }> = [
  {
    id: 'SAGE_EMERALD', label: 'SLATE Classic', description: 'Signature blue studio icon',
    gradient: 'linear-gradient(145deg, #38B58A, #1B8A65 55%, #0F5C44)', fg: '#FFFFFF',
  },
  {
    id: 'MIDNIGHT_INK', label: 'Dark Obsidian', description: 'Matte black & champagne gold',
    gradient: 'linear-gradient(145deg, #2A2A30, #101014 60%, #000000)', fg: '#F4F4F5',
  },
  {
    id: 'AURORA_PRISM', label: 'Neon Pulse', description: 'Midnight cyber cyan & magenta',
    gradient: 'linear-gradient(145deg, #A689E1, #6C8CE6 55%, #38B58A)', fg: '#FFFFFF',
  },
  {
    id: 'PAPER_CREAM', label: 'Minimal Paper', description: 'Clean ivory & ink nib',
    gradient: 'linear-gradient(145deg, #FFF9EC, #F3E7C8 60%, #E4D3A8)', fg: '#5B4A1F',
  },
];

export const SELECTION_RINGS: Array<CatalogOption<SelectionRing>> = [
  { id: 'ACCENT_RING', label: 'Accent Ring', description: 'Single accent outline' },
  { id: 'DOUBLE_RING', label: 'Double Ring', description: 'Accent ring plus offset halo' },
  { id: 'GLOW_HALO', label: 'Glow Halo', description: 'Soft glowing selection' },
  { id: 'CORNER_TICKS', label: 'Corner Ticks', description: 'Dashed ring, corner emphasis' },
];

export const TOP_TABS_MODES: Array<CatalogOption<TopTabsMode>> = [
  { id: 'AUTO_HIDE_PULL_DOWN', label: 'Auto-hide', description: 'Pull down to reveal editor tabs' },
  { id: 'ALWAYS_ON', label: 'Always On', description: 'Editor top tabs stay visible' },
  { id: 'ALWAYS_OFF', label: 'Always Off', description: 'Editor top tabs hidden' },
];

/** The 20 remappable icon slots. `glyph` is the default glyph id. */
export const ICON_SLOTS: Array<{ id: string; label: string; glyph: string }> = [
  { id: 'HOME', label: 'Home', glyph: 'HOME' },
  { id: 'RECENT', label: 'Recent', glyph: 'CLOCK' },
  { id: 'FAVORITES', label: 'Favorites', glyph: 'STAR' },
  { id: 'SETTINGS', label: 'Settings', glyph: 'SETTINGS' },
  { id: 'SEARCH', label: 'Search', glyph: 'SEARCH' },
  { id: 'FOLDER', label: 'Folder', glyph: 'FOLDER' },
  { id: 'DOCUMENT', label: 'Document', glyph: 'FILE' },
  { id: 'NOTEBOOK', label: 'Notebook', glyph: 'BOOK' },
  { id: 'PEN', label: 'Pen', glyph: 'PEN' },
  { id: 'HIGHLIGHTER', label: 'Highlighter', glyph: 'HIGHLIGHTER' },
  { id: 'ERASER', label: 'Eraser', glyph: 'ERASER' },
  { id: 'SHAPES', label: 'Shapes', glyph: 'SHAPES' },
  { id: 'TEXT', label: 'Text', glyph: 'TYPE' },
  { id: 'IMAGE', label: 'Image', glyph: 'IMAGE' },
  { id: 'SCAN', label: 'Scan', glyph: 'CAMERA' },
  { id: 'STAR', label: 'Star', glyph: 'STAR' },
  { id: 'TRASH', label: 'Trash', glyph: 'TRASH' },
  { id: 'PALETTE', label: 'Theme', glyph: 'PALETTE' },
  { id: 'LOCK', label: 'Lock', glyph: 'LOCK' },
  { id: 'PLUS', label: 'New', glyph: 'PLUS' },
];

/** Glyphs a slot can be remapped to (screen maps ids to Lucide components). */
export const ICON_GLYPHS: Array<{ id: string; label: string }> = [
  { id: 'HOME', label: 'Home' }, { id: 'CLOCK', label: 'Clock' },
  { id: 'STAR', label: 'Star' }, { id: 'HEART', label: 'Heart' },
  { id: 'BOOKMARK', label: 'Bookmark' }, { id: 'BELL', label: 'Bell' },
  { id: 'CALENDAR', label: 'Calendar' }, { id: 'MUSIC', label: 'Music' },
  { id: 'ZAP', label: 'Zap' }, { id: 'SPARKLES', label: 'Sparkles' },
  { id: 'BOOK', label: 'Book' }, { id: 'FOLDER', label: 'Folder' },
  { id: 'FILE', label: 'File' }, { id: 'PEN', label: 'Pen' },
  { id: 'HIGHLIGHTER', label: 'Highlighter' }, { id: 'ERASER', label: 'Eraser' },
  { id: 'SHAPES', label: 'Shapes' }, { id: 'TYPE', label: 'Text' },
  { id: 'IMAGE', label: 'Image' }, { id: 'CAMERA', label: 'Camera' },
  { id: 'SEARCH', label: 'Search' }, { id: 'SETTINGS', label: 'Settings' },
  { id: 'PALETTE', label: 'Palette' }, { id: 'LOCK', label: 'Lock' },
  { id: 'TRASH', label: 'Trash' }, { id: 'PLUS', label: 'Plus' },
];

export interface SliderDef {
  key: SliderKey;
  label: string;
  description: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit: string;
}

export const CUSTOMIZATION_SLIDERS: SliderDef[] = [
  { key: 'cardRoundness', label: 'Card roundness', description: 'Corner radius of cards', min: 2, max: 28, step: 1, defaultValue: 7, unit: 'dp' },
  { key: 'buttonRoundness', label: 'Button / icon roundness', description: 'Corner radius of buttons and icon frames', min: 2, max: 24, step: 1, defaultValue: 7, unit: 'dp' },
  { key: 'borderStroke', label: 'Border stroke', description: 'Border thickness', min: 0, max: 3.5, step: 0.1, defaultValue: 1.0, unit: 'dp' },
  { key: 'toolbarRoundness', label: 'Toolbar / dock roundness', description: 'Corner radius of toolbars and the dock', min: 6, max: 32, step: 1, defaultValue: 7, unit: 'dp' },
  { key: 'glassBlur', label: 'Glass blur', description: 'Backdrop blur for glass surfaces', min: 0, max: 24, step: 1, defaultValue: 24, unit: 'dp' },
];

export const DEFAULT_CUSTOMIZATION: CustomizationState = {
  uiFont: 'SYSTEM_BENGALI',
  iconPack: 'AUTO_PACK',
  toolIconStyle: 'REALISTIC_STUDIO',
  surfaceStyle: 'AMOLED_PURE',
  bgAnimation: 'CALM_VIGNETTE',
  buttonStyle: 'NEON_BORDER',
  buttonShape: 'ROUNDED_RECT',
  borderStyle: 'GLOW',
  iconFrameShape: 'ROUNDED_SQUARE',
  folderStyle: 'MINIMAL_OUTLINE',
  dockStyle: 'SLIM_RAIL',
  soundProfile: 'SILENT',
  launcherIcon: 'SAGE_EMERALD',
  selectionRing: 'ACCENT_RING',
  topTabsMode: 'ALWAYS_OFF',
  cardRoundness: 7,
  buttonRoundness: 7,
  borderStroke: 1.0,
  toolbarRoundness: 7,
  glassBlur: 24,
  iconSlots: {},
};

/* ------------------------------------------------------------ resolve/read */

function pick<T extends string>(catalog: Array<CatalogOption<T>>, raw: unknown, fallback: T): T {
  return catalog.some((o) => o.id === raw) ? (raw as T) : fallback;
}

export function clampSlider(key: SliderKey, value: unknown): number {
  const def = CUSTOMIZATION_SLIDERS.find((s) => s.key === key)!;
  const n = typeof value === 'number' && Number.isFinite(value) ? value : def.defaultValue;
  const clamped = Math.min(def.max, Math.max(def.min, n));
  return Math.round(clamped / def.step) * def.step;
}

/** Read a validated customization state out of (partial/legacy) settings. */
export function resolveCustomization(settings: Record<string, unknown> | null | undefined): CustomizationState {
  const s = settings ?? {};
  const d = DEFAULT_CUSTOMIZATION;
  const rawSlots = (s.iconSlots && typeof s.iconSlots === 'object' ? s.iconSlots : {}) as Record<string, unknown>;
  const iconSlots: Record<string, string> = {};
  for (const slot of ICON_SLOTS) {
    const glyph = rawSlots[slot.id];
    if (typeof glyph === 'string' && ICON_GLYPHS.some((g) => g.id === glyph) && glyph !== slot.glyph) {
      iconSlots[slot.id] = glyph;
    }
  }
  return {
    uiFont: pick(UI_FONTS, s.uiFont, d.uiFont),
    iconPack: pick(ICON_PACKS, s.iconPack, d.iconPack),
    toolIconStyle: pick(TOOL_ICON_STYLES, s.toolIconStyle, d.toolIconStyle),
    surfaceStyle: pick(SURFACE_STYLES, s.surfaceStyle, d.surfaceStyle),
    bgAnimation: pick(BG_ANIMATIONS, s.bgAnimation, d.bgAnimation),
    buttonStyle: pick(BUTTON_STYLES, s.buttonStyle, d.buttonStyle),
    buttonShape: pick(BUTTON_SHAPES, s.buttonShape, d.buttonShape),
    borderStyle: pick(BORDER_STYLES, s.borderStyle, d.borderStyle),
    iconFrameShape: pick(ICON_FRAME_SHAPES, s.iconFrameShape, d.iconFrameShape),
    folderStyle: pick(FOLDER_STYLES, s.folderStyle, d.folderStyle),
    dockStyle: pick(DOCK_STYLES, s.dockStyle, d.dockStyle),
    soundProfile: pick(SOUND_PROFILES, s.soundProfile, d.soundProfile),
    launcherIcon: pick(LAUNCHER_ICONS, s.launcherIcon, d.launcherIcon),
    selectionRing: pick(SELECTION_RINGS, s.selectionRing, d.selectionRing),
    topTabsMode: pick(TOP_TABS_MODES, s.topTabsMode, d.topTabsMode),
    cardRoundness: clampSlider('cardRoundness', s.cardRoundness),
    buttonRoundness: clampSlider('buttonRoundness', s.buttonRoundness),
    borderStroke: clampSlider('borderStroke', s.borderStroke),
    toolbarRoundness: clampSlider('toolbarRoundness', s.toolbarRoundness),
    glassBlur: clampSlider('glassBlur', s.glassBlur),
    iconSlots,
  };
}

/** How many choices differ from defaults (drives the CUSTOM category). */
export function countCustomizations(c: CustomizationState): number {
  const d = DEFAULT_CUSTOMIZATION;
  let n = Object.keys(c.iconSlots).length;
  (Object.keys(d) as Array<keyof CustomizationState>).forEach((k) => {
    if (k !== 'iconSlots' && c[k] !== d[k]) n += 1;
  });
  return n;
}

export function glyphForSlot(c: CustomizationState, slotId: string): string {
  return c.iconSlots[slotId] ?? ICON_SLOTS.find((s) => s.id === slotId)?.glyph ?? 'SPARKLES';
}

export function fontFamilyFor(font: UiFont): string {
  return UI_FONTS.find((f) => f.id === font)?.fontFamily ?? UI_FONTS[0].fontFamily;
}

/* ------------------------------------------------------------ CSS helpers */

export type CssVars = Record<string, string | number>;

/** Shape of a button for a given buttonRoundness slider value. */
export function buttonShapeCss(shape: ButtonShape, roundness: number): CssVars {
  switch (shape) {
    case 'FULL_PILL': return { borderRadius: 999 };
    case 'SQUIRCLE': return { borderRadius: `${Math.max(roundness, 14)}px / ${Math.max(roundness, 14)}px`, borderTopLeftRadius: '38%', borderTopRightRadius: '38%', borderBottomLeftRadius: '38%', borderBottomRightRadius: '38%' };
    case 'SHARP_SQUARE': return { borderRadius: 3 };
    case 'ARCH_TOP': return { borderRadius: `${roundness + 14}px ${roundness + 14}px ${Math.min(roundness, 8)}px ${Math.min(roundness, 8)}px` };
    case 'LEAF': return { borderRadius: `3px ${roundness + 8}px 3px ${roundness + 8}px` };
    case 'ROUNDED_RECT':
    default: return { borderRadius: roundness };
  }
}

export function iconFrameCss(shape: IconFrameShape, roundness: number): CssVars {
  switch (shape) {
    case 'CIRCLE': return { borderRadius: '50%' };
    case 'SQUIRCLE': return { borderRadius: '38%' };
    case 'HEXAGON': return { borderRadius: 4, clipPath: 'polygon(25% 2%, 75% 2%, 98% 50%, 75% 98%, 25% 98%, 2% 50%)' };
    case 'ARCH': return { borderRadius: `${roundness + 12}px ${roundness + 12}px ${Math.min(roundness, 8)}px ${Math.min(roundness, 8)}px` };
    case 'ROUNDED_SQUARE':
    default: return { borderRadius: roundness };
  }
}

/** Border declarations for a border style at the slider stroke width. */
export function borderCss(
  style: BorderStyle,
  color: string,
  stroke: number,
  accent?: string,
): CssVars {
  switch (style) {
    case 'NONE': return { borderWidth: 0, borderStyle: 'none', borderColor: 'transparent' };
    case 'HAIRLINE': return { borderWidth: Math.min(Math.max(stroke, 0.5), 1), borderStyle: 'solid', borderColor: color };
    case 'DASHED': return { borderWidth: Math.max(stroke, 1), borderStyle: 'dashed', borderColor: color };
    case 'DOTTED': return { borderWidth: Math.max(stroke, 1.2), borderStyle: 'dotted', borderColor: color };
    case 'DOUBLE': return { borderWidth: Math.max(stroke, 3), borderStyle: 'double', borderColor: color };
    case 'GLOW':
      return {
        borderWidth: Math.max(stroke, 1), borderStyle: 'solid',
        borderColor: accent ?? color,
        boxShadow: `0 0 0 1px ${hexWithAlpha(accent ?? '#38B58A', 0.35)}, 0 0 14px ${hexWithAlpha(accent ?? '#38B58A', 0.45)}`,
      };
    case 'SOLID':
    default: return { borderWidth: stroke, borderStyle: 'solid', borderColor: color };
  }
}

/** Card/surface fill for a surface style (pair with borderCss + radius). */
export function surfaceCss(
  style: SurfaceStyle,
  theme: ResolvedSlateTheme,
  glassBlur: number,
): CssVars {
  switch (style) {
    case 'SOLID_CRISP':
      return { background: theme.solidSurface, backdropFilter: 'none', WebkitBackdropFilter: 'none' };
    case 'AMOLED_PURE':
      return {
        background: theme.isDark ? '#000000' : '#FFFFFF',
        backdropFilter: 'none', WebkitBackdropFilter: 'none',
      };
    case 'BLUR_ACRYLIC':
      return {
        background: hexWithAlpha(theme.palette.surface, theme.isDark ? 0.55 : 0.62),
        backdropFilter: `blur(${Math.min(glassBlur + 8, 32)}px) saturate(160%)`,
        WebkitBackdropFilter: `blur(${Math.min(glassBlur + 8, 32)}px) saturate(160%)`,
      };
    case 'FROSTED_GLASS':
    default:
      return {
        background: theme.surface,
        backdropFilter: `blur(${glassBlur}px) saturate(140%)`,
        WebkitBackdropFilter: `blur(${glassBlur}px) saturate(140%)`,
      };
  }
}

export interface ButtonCssOptions {
  selected?: boolean;
  shape?: ButtonShape;
  roundness?: number;
  borderStyle?: BorderStyle;
  borderStroke?: number;
  glassBlur?: number;
}

/** Full button look: style + shape + border, selected = accent-filled. */
export function buttonCss(
  style: ButtonStyle,
  theme: ResolvedSlateTheme,
  opts: ButtonCssOptions = {},
): CssVars {
  const { selected = false, shape = 'ROUNDED_RECT', roundness = 12, borderStroke = 1.2, glassBlur = 14 } = opts;
  const shapeCss = buttonShapeCss(shape, roundness);
  const border = borderCss(opts.borderStyle ?? 'SOLID', theme.border, borderStroke, theme.accent);
  const accent = theme.accent;
  const base: CssVars = { ...shapeCss, ...border, color: theme.text, transition: 'all .18s ease' };
  switch (style) {
    case 'NEON_BORDER':
      return {
        ...base,
        background: theme.isDark ? 'rgba(5,10,14,0.82)' : hexWithAlpha(theme.palette.surface, 0.9),
        borderColor: accent, borderWidth: Math.max(borderStroke, 1.4), borderStyle: 'solid',
        color: selected ? theme.accentFg : accent,
        ...(selected ? { background: accent } : {}),
        boxShadow: `0 0 10px ${hexWithAlpha(accent, 0.55)}, inset 0 0 8px ${hexWithAlpha(accent, 0.25)}`,
      };
    case 'CRISP_SOLID':
      return {
        ...base, borderWidth: 0,
        background: selected ? accent : theme.surface2,
        color: selected ? theme.accentFg : theme.text,
        boxShadow: selected ? `0 6px 16px ${hexWithAlpha(accent, 0.4)}` : 'none',
      };
    case 'TINTED_PILL':
      return {
        ...base, borderWidth: 0, borderRadius: 999,
        background: selected ? accent : hexWithAlpha(accent, theme.isDark ? 0.22 : 0.14),
        color: selected ? theme.accentFg : accent,
      };
    case 'MINIMAL_LINE':
      return {
        ...base, background: 'transparent',
        borderWidth: Math.min(Math.max(borderStroke, 0.8), 1.2), borderStyle: 'solid',
        borderColor: selected ? accent : theme.border,
        color: selected ? accent : theme.muted,
      };
    case 'SOFT_CLAY':
      return {
        ...base, borderWidth: 0,
        background: selected ? accent : theme.solidSurface2,
        color: selected ? theme.accentFg : theme.text,
        boxShadow: selected
          ? `inset 0 2px 3px rgba(255,255,255,0.45), inset 0 -3px 6px rgba(0,0,0,0.25), 0 8px 18px ${hexWithAlpha(accent, 0.45)}`
          : `inset 0 2px 3px rgba(255,255,255,${theme.isDark ? 0.14 : 0.9}), inset 0 -3px 6px rgba(0,0,0,${theme.isDark ? 0.45 : 0.12}), 0 6px 14px rgba(0,0,0,${theme.isDark ? 0.4 : 0.1})`,
      };
    case 'NEON_CORE':
      return {
        ...base, borderWidth: 0,
        background: selected
          ? `linear-gradient(135deg, ${theme.secondary}, ${accent})`
          : hexWithAlpha(accent, theme.isDark ? 0.3 : 0.2),
        color: selected ? theme.accentFg : accent,
        boxShadow: `0 0 ${selected ? 22 : 12}px ${hexWithAlpha(accent, selected ? 0.75 : 0.45)}`,
      };
    case 'OUTLINE_GHOST':
      return {
        ...base,
        background: selected ? hexWithAlpha(accent, 0.16) : 'transparent',
        borderStyle: 'dashed', borderWidth: Math.max(borderStroke, 1.2),
        borderColor: selected ? accent : theme.border,
        color: selected ? accent : theme.muted,
      };
    case 'FROSTED_GLASS':
    default:
      return {
        ...base,
        background: selected ? accent : theme.surface,
        color: selected ? theme.accentFg : theme.text,
        backdropFilter: `blur(${glassBlur}px) saturate(140%)`,
        WebkitBackdropFilter: `blur(${glassBlur}px) saturate(140%)`,
        boxShadow: selected ? `0 6px 16px ${hexWithAlpha(accent, 0.4)}` : 'none',
      };
  }
}

/** Ring drawn around the currently-selected option card. */
export function selectionRingCss(ring: SelectionRing, theme: ResolvedSlateTheme): CssVars {
  const accent = theme.accent;
  switch (ring) {
    case 'DOUBLE_RING':
      return { boxShadow: `0 0 0 2px ${accent}, 0 0 0 5px ${hexWithAlpha(accent, 0.3)}` };
    case 'GLOW_HALO':
      return { boxShadow: `0 0 0 1.5px ${accent}, 0 0 18px ${hexWithAlpha(accent, 0.65)}` };
    case 'CORNER_TICKS':
      return { outline: `2px dashed ${accent}`, outlineOffset: 3 };
    case 'ACCENT_RING':
    default:
      return { boxShadow: `0 0 0 2px ${accent}` };
  }
}

export interface IconPackCss {
  color: string;
  fill: string;
  strokeWidth: number;
  filter: string;
  frameBackground: string;
}

/** How a Lucide glyph should be drawn under an icon pack. */
export function iconPackCss(pack: IconPack, theme: ResolvedSlateTheme, active = false): IconPackCss {
  const accent = theme.accent;
  const frame = active ? hexWithAlpha(accent, theme.isDark ? 0.28 : 0.18) : theme.surface2;
  switch (pack) {
    case 'MODERN_DUOTONE':
      return { color: accent, fill: hexWithAlpha(theme.secondary, 0.4), strokeWidth: 1.9, filter: 'none', frameBackground: frame };
    case 'FILLED_SOLID':
      return { color: accent, fill: accent, strokeWidth: 1.4, filter: 'none', frameBackground: frame };
    case 'NEON_GLOW':
      return {
        color: accent, fill: 'none', strokeWidth: 2.1,
        filter: `drop-shadow(0 0 5px ${hexWithAlpha(accent, 0.9)}) drop-shadow(0 0 11px ${hexWithAlpha(accent, 0.5)})`,
        frameBackground: theme.isDark ? 'rgba(4,10,14,0.75)' : frame,
      };
    case 'SOFT_CLAY':
      return {
        color: theme.muted, fill: hexWithAlpha(accent, 0.16), strokeWidth: 2.6,
        filter: `drop-shadow(0 2px 2px rgba(0,0,0,${theme.isDark ? 0.5 : 0.18}))`,
        frameBackground: theme.solidSurface2,
      };
    case 'SKETCH_INK':
      return { color: theme.text, fill: 'none', strokeWidth: 1.5, filter: 'contrast(1.15)', frameBackground: 'transparent' };
    case 'AUTO_PACK':
    default:
      return {
        color: active ? accent : theme.muted, fill: 'none', strokeWidth: 2,
        filter: 'none', frameBackground: frame,
      };
  }
}

/** Tile behind an editor tool glyph. */
export function toolIconFrameCss(
  style: ToolIconStyle,
  theme: ResolvedSlateTheme,
  roundness: number,
  active = false,
): CssVars {
  const radius = Math.min(roundness, 16);
  switch (style) {
    case 'NEON_CYBER':
      return {
        borderRadius: radius, background: theme.isDark ? 'rgba(3,8,12,0.9)' : '#101820',
        border: `1.4px solid ${theme.accent}`,
        boxShadow: `0 0 12px ${hexWithAlpha(theme.accent, 0.6)}, inset 0 0 10px ${hexWithAlpha(theme.accent, 0.3)}`,
      };
    case 'SKETCH_NOTE':
      return {
        borderRadius: radius, background: theme.isDark ? '#22201A' : '#FFFDF4',
        border: `1.4px dashed ${theme.muted}`, transform: 'rotate(-2deg)',
        boxShadow: '0 3px 8px rgba(0,0,0,0.14)',
      };
    case 'FLAT_MINIMAL':
      return {
        borderRadius: radius, background: active ? hexWithAlpha(theme.accent, 0.16) : 'transparent',
        border: '1px solid transparent',
      };
    case 'REALISTIC_STUDIO':
    default:
      return {
        borderRadius: radius,
        background: `linear-gradient(150deg, ${theme.solidSurface}, ${theme.solidSurface2})`,
        border: `1px solid ${theme.border}`,
        boxShadow: `0 6px 14px rgba(0,0,0,${theme.isDark ? 0.45 : 0.14}), inset 0 1px 0 rgba(255,255,255,${theme.isDark ? 0.12 : 0.85})`,
      };
  }
}

/** Folder card look (tab strip itself is drawn by the screen). */
export function folderCss(
  style: FolderStyle,
  theme: ResolvedSlateTheme,
  cardRoundness: number,
  glassBlur: number,
): CssVars {
  switch (style) {
    case 'GLASS_CARD':
      return {
        ...surfaceCss('FROSTED_GLASS', theme, glassBlur),
        borderRadius: cardRoundness, border: `1px solid ${theme.border}`,
      };
    case 'MINIMAL_OUTLINE':
      return {
        background: 'transparent', borderRadius: cardRoundness,
        border: `1.4px solid ${theme.border}`,
      };
    case 'STACKED_PAPER':
      return {
        background: theme.solidSurface, borderRadius: Math.min(cardRoundness, 10),
        border: `1px solid ${theme.border}`,
        boxShadow: `3px 3px 0 ${theme.solidSurface2}, 6px 6px 0 ${hexWithAlpha(theme.palette.border, 0.18)}`,
      };
    case 'CLASSIC_TAB':
    default:
      return {
        background: `linear-gradient(160deg, ${hexWithAlpha(theme.accent, theme.isDark ? 0.26 : 0.16)}, ${theme.surface2})`,
        borderRadius: cardRoundness, border: `1px solid ${theme.border}`,
      };
  }
}

/** Dock container look + how much horizontal room it claims. */
export function dockCss(
  style: DockStyle,
  theme: ResolvedSlateTheme,
  toolbarRoundness: number,
  glassBlur: number,
): { container: CssVars; widthClass: string } {
  const glass: CssVars = {
    background: theme.dockBg, border: `1px solid ${theme.dockBorder}`,
    backdropFilter: `blur(${glassBlur}px) saturate(150%)`,
    WebkitBackdropFilter: `blur(${glassBlur}px) saturate(150%)`,
    boxShadow: `0 14px 34px rgba(0,0,0,${theme.isDark ? 0.5 : 0.18})`,
  };
  switch (style) {
    case 'SLIM_RAIL':
      return { container: { ...glass, borderRadius: toolbarRoundness, padding: '4px 10px' }, widthClass: 'w-[72%] mx-auto' };
    case 'FLOATING_PILL':
      return { container: { ...glass, borderRadius: 999, padding: '5px 12px' }, widthClass: 'w-[86%] mx-auto' };
    case 'CLASSIC_BAR':
    default:
      return { container: { ...glass, borderRadius: toolbarRoundness, padding: '5px 8px' }, widthClass: 'w-full' };
  }
}

export function launcherIconCss(icon: LauncherIcon, roundness: number): CssVars {
  const def = LAUNCHER_ICONS.find((l) => l.id === icon) ?? LAUNCHER_ICONS[0];
  return {
    background: def.gradient, color: def.fg,
    ...iconFrameCss('SQUIRCLE', roundness),
    boxShadow: '0 8px 20px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.35)',
  };
}

/** Tone the screen plays when a sound profile is picked (null = silent). */
export function soundProfileTone(
  profile: SoundProfile,
): { frequency: number; durationMs: number; type: OscillatorType; gain: number } | null {
  switch (profile) {
    case 'GLASS_CHIME': return { frequency: 1568, durationMs: 260, type: 'sine', gain: 0.08 };
    case 'SOFT_TAP': return { frequency: 520, durationMs: 70, type: 'triangle', gain: 0.06 };
    case 'SILENT':
    default: return null;
  }
}

/** CSS variables other screens can consume for the whole customization. */
export function customizationCssVars(c: CustomizationState, theme: ResolvedSlateTheme): CssVars {
  return {
    '--slate-ui-font': fontFamilyFor(c.uiFont),
    '--slate-card-radius': `${c.cardRoundness}px`,
    '--slate-button-radius': `${c.buttonRoundness}px`,
    '--slate-border-stroke': `${c.borderStroke}px`,
    '--slate-toolbar-radius': `${c.toolbarRoundness}px`,
    '--slate-glass-blur': `${c.glassBlur}px`,
    '--slate-accent': theme.accent,
    '--slate-secondary': theme.secondary,
  };
}

/* ----------------------------------------------------- animated background */

/**
 * Keyframes for the dynamic backgrounds. Inject once per screen that uses
 * `backgroundCssFor` (e.g. `<style>{CUSTOMIZATION_KEYFRAMES_CSS}</style>`)
 * and put class `slate-anim-layer` on the layer element so the
 * reduced-motion rule below can still it.
 */
export const CUSTOMIZATION_KEYFRAMES_CSS = `
@keyframes slate-bokeh-drift {
  0% { transform: translate3d(-2%, -1%, 0) scale(1); }
  50% { transform: translate3d(2%, 2%, 0) scale(1.08); }
  100% { transform: translate3d(-1%, 3%, 0) scale(1.04); }
}
@keyframes slate-silk-flow {
  0% { background-position: 0% 50%; }
  50% { background-position: 100% 50%; }
  100% { background-position: 0% 50%; }
}
@keyframes slate-star-drift {
  0% { transform: translate3d(0, 0, 0); opacity: .85; }
  50% { opacity: 1; }
  100% { transform: translate3d(-26px, 14px, 0); opacity: .85; }
}
@keyframes slate-zen-breathe {
  0% { transform: scale(1); opacity: .75; }
  50% { transform: scale(1.07); opacity: 1; }
  100% { transform: scale(1); opacity: .75; }
}
@keyframes slate-prism-sweep {
  0% { transform: translate3d(-38%, 0, 0) rotate(0.001deg); }
  50% { transform: translate3d(38%, 0, 0) rotate(0.001deg); }
  100% { transform: translate3d(-38%, 0, 0) rotate(0.001deg); }
}
@media (prefers-reduced-motion: reduce) {
  .slate-anim-layer { animation: none !important; }
}
`;

export interface BackgroundCss {
  /** Paint on the container itself. */
  base: string;
  /** Paint on an absolutely-positioned, pointer-events-none layer above base. */
  layer: CssVars;
  dynamic: boolean;
}

/**
 * Background for a bgAnimation choice, tinted by the resolved theme.
 * Static styles are patterns over the theme base; dynamic styles add an
 * animated layer (oversized via inset so transforms never expose edges).
 */
export function backgroundCssFor(animation: BgAnimation, theme: ResolvedSlateTheme): BackgroundCss {
  const p = theme.palette;
  const accent = theme.accent;
  const secondary = theme.secondary;
  const layerBase: CssVars = {
    position: 'absolute', inset: '-12%', pointerEvents: 'none',
  };
  switch (animation) {
    case 'NONE':
      return { base: theme.bgBase, layer: { ...layerBase, background: 'transparent' }, dynamic: false };
    case 'SOFT_PAPER': {
      const line = hexWithAlpha(accent, theme.isDark ? 0.14 : 0.16);
      return {
        base: theme.bgBase,
        layer: {
          ...layerBase, inset: 0,
          backgroundImage: `repeating-linear-gradient(180deg, transparent 0 27px, ${line} 27px 28px), radial-gradient(circle at 22% 14%, ${hexWithAlpha(p.glow1, 0.12)} 0%, transparent 55%)`,
        },
        dynamic: false,
      };
    }
    case 'CALM_VIGNETTE':
      return {
        base: theme.backgroundCss,
        layer: {
          ...layerBase, inset: 0,
          backgroundImage: `radial-gradient(ellipse at center, transparent 52%, rgba(0,0,0,${theme.isDark ? 0.5 : 0.16}) 100%)`,
        },
        dynamic: false,
      };
    case 'BLUEPRINT_GRID': {
      const minor = hexWithAlpha(accent, theme.isDark ? 0.16 : 0.2);
      const major = hexWithAlpha(accent, theme.isDark ? 0.3 : 0.34);
      return {
        base: theme.bgBase,
        layer: {
          ...layerBase, inset: 0,
          backgroundImage: [
            `linear-gradient(${minor} 1px, transparent 1px)`,
            `linear-gradient(90deg, ${minor} 1px, transparent 1px)`,
            `linear-gradient(${major} 1px, transparent 1px)`,
            `linear-gradient(90deg, ${major} 1px, transparent 1px)`,
          ].join(', '),
          backgroundSize: '24px 24px, 24px 24px, 120px 120px, 120px 120px',
        },
        dynamic: false,
      };
    }
    case 'FLOATING_BOKEH':
      return {
        base: theme.backgroundCss,
        layer: {
          ...layerBase,
          backgroundImage: [
            `radial-gradient(circle at 18% 26%, ${hexWithAlpha(p.glow1, 0.5)} 0 34px, transparent 70px)`,
            `radial-gradient(circle at 78% 18%, ${hexWithAlpha(p.glow2, 0.45)} 0 26px, transparent 58px)`,
            `radial-gradient(circle at 62% 72%, ${hexWithAlpha(accent, 0.38)} 0 44px, transparent 88px)`,
            `radial-gradient(circle at 30% 84%, ${hexWithAlpha(secondary, 0.34)} 0 22px, transparent 50px)`,
            `radial-gradient(circle at 90% 58%, ${hexWithAlpha(p.glow1, 0.3)} 0 18px, transparent 42px)`,
          ].join(', '),
          animation: 'slate-bokeh-drift 16s ease-in-out infinite alternate',
          willChange: 'transform',
        },
        dynamic: true,
      };
    case 'SILK_WAVES':
      return {
        base: theme.bgBase,
        layer: {
          ...layerBase, inset: 0,
          backgroundImage: `linear-gradient(115deg, ${hexWithAlpha(p.glow1, 0.34)} 0%, transparent 32%, ${hexWithAlpha(p.glow2, 0.3)} 52%, transparent 74%, ${hexWithAlpha(accent, 0.26)} 100%)`,
          backgroundSize: '220% 220%',
          animation: 'slate-silk-flow 18s ease-in-out infinite',
          willChange: 'background-position',
        },
        dynamic: true,
      };
    case 'STARLIGHT_PARALLAX': {
      const star = theme.isDark ? 'rgba(255,255,255,0.85)' : hexWithAlpha(accent, 0.55);
      const faint = theme.isDark ? 'rgba(255,255,255,0.4)' : hexWithAlpha(secondary, 0.4);
      return {
        base: theme.backgroundCss,
        layer: {
          ...layerBase,
          backgroundImage: [
            `radial-gradient(circle, ${star} 1.4px, transparent 1.8px)`,
            `radial-gradient(circle, ${faint} 1px, transparent 1.5px)`,
            `radial-gradient(circle, ${hexWithAlpha(p.glow1, 0.8)} 2px, transparent 2.6px)`,
          ].join(', '),
          backgroundSize: '130px 130px, 86px 86px, 210px 210px',
          backgroundPosition: '0 0, 38px 54px, 90px 22px',
          animation: 'slate-star-drift 26s linear infinite alternate',
          willChange: 'transform, opacity',
        },
        dynamic: true,
      };
    }
    case 'ZEN_RIPPLES':
      return {
        base: theme.backgroundCss,
        layer: {
          ...layerBase,
          backgroundImage: `repeating-radial-gradient(circle at 50% 42%, transparent 0 34px, ${hexWithAlpha(accent, theme.isDark ? 0.22 : 0.18)} 34px 35.5px, transparent 35.5px 68px)`,
          animation: 'slate-zen-breathe 9s ease-in-out infinite',
          willChange: 'transform, opacity',
        },
        dynamic: true,
      };
    case 'PRISM_SWEEP':
      return {
        base: theme.backgroundCss,
        layer: {
          ...layerBase, inset: '-20% -45%',
          backgroundImage: `linear-gradient(100deg, transparent 18%, ${hexWithAlpha(p.glow1, 0.32)} 38%, ${hexWithAlpha(p.glow2, 0.3)} 50%, ${hexWithAlpha(accent, 0.26)} 62%, transparent 82%)`,
          animation: 'slate-prism-sweep 14s ease-in-out infinite',
          willChange: 'transform',
        },
        dynamic: true,
      };
    case 'AURORA_MESH':
    default:
      return { base: theme.backgroundCss, layer: { ...layerBase, background: 'transparent' }, dynamic: false };
  }
}
