import { SlateThemeCategory, ThemeMode } from '../types/models';

export interface SlateThemePaletteColors {
  bgBase: string;
  glow1: string;
  glow1Alpha: number;
  glow1X: number;
  glow1Y: number;
  glow2: string;
  glow2Alpha: number;
  glow2X: number;
  glow2Y: number;
  bgType?: 'RADIAL_DUAL' | 'LINEAR';
  linearAngleDeg?: number;
  linearMid?: string;
  linearTop?: string;
  linearBot?: string;
  surface: string;
  surfaceAlpha: number;
  surface2: string;
  surface2Alpha: number;
  border: string;
  borderAlpha: number;
  dockBg: string;
  dockBgAlpha: number;
  dockBorder: string;
  dockBorderAlpha: number;
  dockActiveBg: string;
  dockActiveAlpha: number;
  text: string;
  muted: string;
  accent: string;
  accentFg: string;
  secondary: string;
  secondaryFg: string;
}

export interface SlateThemeRadii {
  cardPx: number;
  btnPx: number;
  pillPx: number;
  fabPx: number;
  dockPx: number;
}

export interface SlateThemePreset {
  id: string;
  name: string;
  badge: string;
  category: Exclude<SlateThemeCategory, 'ALL'>;
  headingMono?: boolean;
  radii: SlateThemeRadii;
  light: SlateThemePaletteColors;
  dark: SlateThemePaletteColors;
}

export interface ResolvedSlateTheme {
  preset: SlateThemePreset;
  isDark: boolean;
  palette: SlateThemePaletteColors;
  bgBase: string;
  surface: string;
  solidSurface: string;
  surface2: string;
  solidSurface2: string;
  dockBg: string;
  solidDockBg: string;
  solidPopupBg: string;
  border: string;
  dockBorder: string;
  dockActiveBg: string;
  text: string;
  muted: string;
  accent: string;
  accentFg: string;
  secondary: string;
  secondaryFg: string;
  backgroundCss: string;
}

export function hexWithAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

export function argbToHex(argb: number): string {
  const r = (argb >> 16) & 0xff;
  const g = (argb >> 8) & 0xff;
  const b = argb & 0xff;
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function argbToCss(argb: number, opacityOverride?: number): string {
  const a = opacityOverride !== undefined ? opacityOverride : ((argb >>> 24) & 0xff) / 255;
  const r = (argb >> 16) & 0xff;
  const g = (argb >> 8) & 0xff;
  const b = argb & 0xff;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

export function hexToArgb(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length === 6) {
    return (0xff000000 | parseInt(clean, 16)) >> 0;
  }
  return parseInt(clean, 16) >> 0;
}

export function isLightArgb(argb: number): boolean {
  const r = (argb >> 16) & 0xff;
  const g = (argb >> 8) & 0xff;
  const b = argb & 0xff;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55;
}

// Android Color.kt FolderColorPalette
export const FolderColorPalette = [
  '#2563EB', '#0D9488', '#D97706', '#DC2626',
  '#7C3AED', '#DB2777', '#059669', '#0284C7',
  '#EA580C', '#4B5563',
];

// Android Color.kt PresetInkPalette (24)
export const PresetInkPalette: number[] = [
  0xff0f172a, 0xff2563eb, 0xffdc2626, 0xff059669, 0xffd97706, 0xff7c3aed,
  0xff0d9488, 0xffdb2777, 0xff3b82f6, 0xffea580c, 0xff4b5563, 0xff65a30d,
  0xff0891b2, 0xff9333ea, 0xff9f1239, 0xff78350f, 0xff1e3a8a, 0xff14532d,
  0xff0284c7, 0xffe11d48, 0xffca8a04, 0xff6366f1, 0xff9ca3af, 0xffffffff,
].map((n) => n | 0);

// Android Color.kt PresetHighlighterPalette (10)
export const PresetHighlighterPalette: number[] = [
  0xfffde047, 0xff86efac, 0xff93c5fd, 0xfff9a8d4, 0xfffdba74,
  0xffc4b5fd, 0xff67e8f9, 0xfffca5a5, 0xffbef264, 0xffe5e7eb,
].map((n) => n | 0);

// Android Color.kt PresetShapeFillPalette
export const PresetShapeFillPalette: (number | null)[] = [
  null,
  0x332563eb, 0x3310b981, 0x33f59e0b, 0x33ef4444, 0x338b5cf6, 0x3306b6d4,
  0xffdbeafe, 0xffd1fae5, 0xfffef3c7, 0xfffee2e2, 0xffede9fe, 0xffffffff, 0xff1e293b,
].map((n) => (n === null ? null : n | 0));

export const MozaBoardSwatches: number[] = [
  0xff1e90e6 | 0,
  0xff1b4332 | 0,
  0xff16a34a | 0,
  0xff84cc16 | 0,
  0xff0f172a | 0,
  0xffffffff | 0,
  0xfffaf8f5 | 0,
  0xfffef3c7 | 0,
  0xffdbeafe | 0,
  0xffd1fae5 | 0,
  0xffede9fe | 0,
  0xfffee2e2 | 0,
  0xff2563eb | 0,
  0xff0d9488 | 0,
  0xffd97706 | 0,
  0xffdc2626 | 0,
  0xff7c3aed | 0,
  0xff334155 | 0,
  0xff475569 | 0,
  0xff0284c7 | 0,
  0xff000000 | 0,
];

// Ported 1:1 from Android PresetSlateThemes (SettingsRepository.kt) — same 8 presets, same values.
export const PresetSlateThemes: SlateThemePreset[] = [
  {
    id: 'sage', name: 'Sage Emerald', badge: 'Green • Signature', category: 'AURORA',
    radii: { cardPx: 16, btnPx: 12, pillPx: 999, fabPx: 18, dockPx: 22 },
    light: {
      bgBase: '#F4FAF8',
      glow1: '#38B58A',
      glow1Alpha: 0.14,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#58B8D6',
      glow2Alpha: 0.1,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#E7F5F0',
      linearTop: '#E7F5F0',
      linearBot: '#F2F7FA',
      surface: '#FFFFFF',
      surfaceAlpha: 0.86,
      surface2: '#EEFAF5',
      surface2Alpha: 0.92,
      border: '#1B8A65',
      borderAlpha: 0.24,
      dockBg: '#FFFFFF',
      dockBgAlpha: 0.95,
      dockBorder: '#1B8A65',
      dockBorderAlpha: 0.28,
      dockActiveBg: '#1B8A65',
      dockActiveAlpha: 0.11,
      text: '#0F2620',
      muted: '#4C6962',
      accent: '#1B8A65',
      accentFg: '#FFFFFF',
      secondary: '#217FA0',
      secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#0D161D',
      glow1: '#38B58A',
      glow1Alpha: 0.16,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#58B8D6',
      glow2Alpha: 0.11,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#0C1D1B',
      linearTop: '#0C1D1B',
      linearBot: '#0C121A',
      surface: '#14222A',
      surfaceAlpha: 0.78,
      surface2: '#1A2C36',
      surface2Alpha: 0.86,
      border: '#66CCAA',
      borderAlpha: 0.28,
      dockBg: '#0D171E',
      dockBgAlpha: 0.92,
      dockBorder: '#66CCAA',
      dockBorderAlpha: 0.32,
      dockActiveBg: '#38B58A',
      dockActiveAlpha: 0.16,
      text: '#EDF4F2',
      muted: '#98AEA9',
      accent: '#38B58A',
      accentFg: '#072219',
      secondary: '#58B8D6',
      secondaryFg: '#061B26',
    },
  },
  {
    id: 'rose', name: 'Soft Rose', badge: 'Red • Minimal', category: 'MINIMAL',
    radii: { cardPx: 16, btnPx: 12, pillPx: 999, fabPx: 18, dockPx: 22 },
    light: {
      bgBase: '#FCF6F7',
      glow1: '#D96B78',
      glow1Alpha: 0.13,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#E29688',
      glow2Alpha: 0.09,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#F9EEF0',
      linearTop: '#F9EEF0',
      linearBot: '#FAF3F4',
      surface: '#FFFFFF',
      surfaceAlpha: 0.85,
      surface2: '#FDF2F4',
      surface2Alpha: 0.92,
      border: '#B84A58',
      borderAlpha: 0.24,
      dockBg: '#FFFCFD',
      dockBgAlpha: 0.95,
      dockBorder: '#B84A58',
      dockBorderAlpha: 0.28,
      dockActiveBg: '#B84A58',
      dockActiveAlpha: 0.11,
      text: '#2B171B',
      muted: '#74565C',
      accent: '#B84A58',
      accentFg: '#FFFFFF',
      secondary: '#C96F62',
      secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#141013',
      glow1: '#D96B78',
      glow1Alpha: 0.15,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#E29688',
      glow2Alpha: 0.1,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#1A1114',
      linearTop: '#1A1114',
      linearBot: '#110E10',
      surface: '#22171B',
      surfaceAlpha: 0.78,
      surface2: '#2D1E23',
      surface2Alpha: 0.86,
      border: '#D96B78',
      borderAlpha: 0.28,
      dockBg: '#181013',
      dockBgAlpha: 0.92,
      dockBorder: '#D96B78',
      dockBorderAlpha: 0.32,
      dockActiveBg: '#D96B78',
      dockActiveAlpha: 0.16,
      text: '#F4ECEE',
      muted: '#B099A0',
      accent: '#D96B78',
      accentFg: '#230C10',
      secondary: '#E29688',
      secondaryFg: '#230C10',
    },
  },
  {
    id: 'apricot', name: 'Muted Apricot', badge: 'Orange • Calm', category: 'SOLAR',
    radii: { cardPx: 16, btnPx: 12, pillPx: 999, fabPx: 18, dockPx: 22 },
    light: {
      bgBase: '#FCF7F2',
      glow1: '#DF925A',
      glow1Alpha: 0.13,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#D4B06A',
      glow2Alpha: 0.09,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#FAF0E6',
      linearTop: '#FAF0E6',
      linearBot: '#FAF5EE',
      surface: '#FFFFFF',
      surfaceAlpha: 0.86,
      surface2: '#FEF6EE',
      surface2Alpha: 0.92,
      border: '#B86B32',
      borderAlpha: 0.24,
      dockBg: '#FFFDFA',
      dockBgAlpha: 0.95,
      dockBorder: '#B86B32',
      dockBorderAlpha: 0.28,
      dockActiveBg: '#B86B32',
      dockActiveAlpha: 0.11,
      text: '#2B1D12',
      muted: '#735C4B',
      accent: '#B86B32',
      accentFg: '#FFFFFF',
      secondary: '#A6833C',
      secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#15110E',
      glow1: '#DF925A',
      glow1Alpha: 0.15,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#D4B06A',
      glow2Alpha: 0.1,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#1B140F',
      linearTop: '#1B140F',
      linearBot: '#110E0C',
      surface: '#231B15',
      surfaceAlpha: 0.78,
      surface2: '#2E231B',
      surface2Alpha: 0.86,
      border: '#DF925A',
      borderAlpha: 0.28,
      dockBg: '#19130F',
      dockBgAlpha: 0.92,
      dockBorder: '#DF925A',
      dockBorderAlpha: 0.32,
      dockActiveBg: '#DF925A',
      dockActiveAlpha: 0.16,
      text: '#F5EFE9',
      muted: '#B4A193',
      accent: '#DF925A',
      accentFg: '#261406',
      secondary: '#D4B06A',
      secondaryFg: '#211A06',
    },
  },
  {
    id: 'ochre', name: 'Champagne Ochre', badge: 'Yellow • Warm', category: 'PAPER',
    radii: { cardPx: 16, btnPx: 12, pillPx: 999, fabPx: 18, dockPx: 22 },
    light: {
      bgBase: '#FCFAF2',
      glow1: '#D4B059',
      glow1Alpha: 0.13,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#8EBF74',
      glow2Alpha: 0.09,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#F8F4E4',
      linearTop: '#F8F4E4',
      linearBot: '#F7F6EE',
      surface: '#FFFFFF',
      surfaceAlpha: 0.86,
      surface2: '#FCF9ED',
      surface2Alpha: 0.92,
      border: '#9B7824',
      borderAlpha: 0.24,
      dockBg: '#FFFEF9',
      dockBgAlpha: 0.95,
      dockBorder: '#9B7824',
      dockBorderAlpha: 0.28,
      dockActiveBg: '#9B7824',
      dockActiveAlpha: 0.11,
      text: '#252212',
      muted: '#6B664B',
      accent: '#9B7824',
      accentFg: '#FFFFFF',
      secondary: '#5B8A42',
      secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#14130F',
      glow1: '#D4B059',
      glow1Alpha: 0.14,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#8EBF74',
      glow2Alpha: 0.09,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#191710',
      linearTop: '#191710',
      linearBot: '#10100D',
      surface: '#201E15',
      surfaceAlpha: 0.78,
      surface2: '#2A271C',
      surface2Alpha: 0.86,
      border: '#D4B059',
      borderAlpha: 0.28,
      dockBg: '#16150F',
      dockBgAlpha: 0.92,
      dockBorder: '#D4B059',
      dockBorderAlpha: 0.32,
      dockActiveBg: '#D4B059',
      dockActiveAlpha: 0.16,
      text: '#F4F2E8',
      muted: '#ADA994',
      accent: '#D4B059',
      accentFg: '#211A06',
      secondary: '#8EBF74',
      secondaryFg: '#0E1D07',
    },
  },
  {
    id: 'sky', name: 'Glacial Sky', badge: 'Sky • Crisp', category: 'AURORA',
    radii: { cardPx: 16, btnPx: 12, pillPx: 999, fabPx: 18, dockPx: 22 },
    light: {
      bgBase: '#F4F9FD',
      glow1: '#4AAAD8',
      glow1Alpha: 0.14,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#6C8CE6',
      glow2Alpha: 0.09,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#E8F3FB',
      linearTop: '#E8F3FB',
      linearBot: '#F2F5FC',
      surface: '#FFFFFF',
      surfaceAlpha: 0.86,
      surface2: '#F0F8FF',
      surface2Alpha: 0.92,
      border: '#1B78A6',
      borderAlpha: 0.24,
      dockBg: '#FFFFFF',
      dockBgAlpha: 0.95,
      dockBorder: '#1B78A6',
      dockBorderAlpha: 0.28,
      dockActiveBg: '#1B78A6',
      dockActiveAlpha: 0.11,
      text: '#102333',
      muted: '#4F677B',
      accent: '#1B78A6',
      accentFg: '#FFFFFF',
      secondary: '#3D5BB8',
      secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#0E151E',
      glow1: '#4AAAD8',
      glow1Alpha: 0.16,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#6C8CE6',
      glow2Alpha: 0.1,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#0D1A24',
      linearTop: '#0D1A24',
      linearBot: '#0C1119',
      surface: '#131F2C',
      surfaceAlpha: 0.78,
      surface2: '#1A2A3A',
      surface2Alpha: 0.86,
      border: '#4AAAD8',
      borderAlpha: 0.28,
      dockBg: '#0C141D',
      dockBgAlpha: 0.92,
      dockBorder: '#4AAAD8',
      dockBorderAlpha: 0.32,
      dockActiveBg: '#4AAAD8',
      dockActiveAlpha: 0.16,
      text: '#EDF4FA',
      muted: '#96ACC0',
      accent: '#4AAAD8',
      accentFg: '#061B26',
      secondary: '#6C8CE6',
      secondaryFg: '#09112B',
    },
  },
  {
    id: 'indigo', name: 'Nordic Indigo', badge: 'Blue • Focus', category: 'MINIMAL',
    radii: { cardPx: 16, btnPx: 12, pillPx: 999, fabPx: 18, dockPx: 22 },
    light: {
      bgBase: '#F5F7FC',
      glow1: '#6E8EE6',
      glow1Alpha: 0.13,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#9C85DE',
      glow2Alpha: 0.09,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#EBEFFB',
      linearTop: '#EBEFFB',
      linearBot: '#F5F3FC',
      surface: '#FFFFFF',
      surfaceAlpha: 0.86,
      surface2: '#F2F5FF',
      surface2Alpha: 0.92,
      border: '#3D5BB8',
      borderAlpha: 0.24,
      dockBg: '#FFFFFF',
      dockBgAlpha: 0.95,
      dockBorder: '#3D5BB8',
      dockBorderAlpha: 0.28,
      dockActiveBg: '#3D5BB8',
      dockActiveAlpha: 0.11,
      text: '#151C33',
      muted: '#545D7B',
      accent: '#3D5BB8',
      accentFg: '#FFFFFF',
      secondary: '#6B4EC2',
      secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#0F131D',
      glow1: '#6E8EE6',
      glow1Alpha: 0.16,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#9C85DE',
      glow2Alpha: 0.1,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#101524',
      linearTop: '#101524',
      linearBot: '#0C0F18',
      surface: '#161B2C',
      surfaceAlpha: 0.78,
      surface2: '#1E253A',
      surface2Alpha: 0.86,
      border: '#6E8EE6',
      borderAlpha: 0.28,
      dockBg: '#0E121E',
      dockBgAlpha: 0.92,
      dockBorder: '#6E8EE6',
      dockBorderAlpha: 0.32,
      dockActiveBg: '#6E8EE6',
      dockActiveAlpha: 0.16,
      text: '#EEF1FA',
      muted: '#9BA4C2',
      accent: '#6E8EE6',
      accentFg: '#09112B',
      secondary: '#9C85DE',
      secondaryFg: '#1A0F33',
    },
  },
  {
    id: 'lavender', name: 'Dusty Lavender', badge: 'Violet • Soft', category: 'NEBULA',
    radii: { cardPx: 16, btnPx: 12, pillPx: 999, fabPx: 18, dockPx: 22 },
    light: {
      bgBase: '#F8F6FC',
      glow1: '#A689E1',
      glow1Alpha: 0.13,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#D285B9',
      glow2Alpha: 0.09,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#F2EEFB',
      linearTop: '#F2EEFB',
      linearBot: '#FBF5F9',
      surface: '#FFFFFF',
      surfaceAlpha: 0.86,
      surface2: '#F7F3FF',
      surface2Alpha: 0.92,
      border: '#6D4EC2',
      borderAlpha: 0.24,
      dockBg: '#FFFDFF',
      dockBgAlpha: 0.95,
      dockBorder: '#6D4EC2',
      dockBorderAlpha: 0.28,
      dockActiveBg: '#6D4EC2',
      dockActiveAlpha: 0.11,
      text: '#211736',
      muted: '#635580',
      accent: '#6D4EC2',
      accentFg: '#FFFFFF',
      secondary: '#A64B8A',
      secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#13101B',
      glow1: '#A689E1',
      glow1Alpha: 0.15,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#D285B9',
      glow2Alpha: 0.1,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#171222',
      linearTop: '#171222',
      linearBot: '#100D17',
      surface: '#1E182B',
      surfaceAlpha: 0.78,
      surface2: '#282039',
      surface2Alpha: 0.86,
      border: '#A689E1',
      borderAlpha: 0.28,
      dockBg: '#14101D',
      dockBgAlpha: 0.92,
      dockBorder: '#A689E1',
      dockBorderAlpha: 0.32,
      dockActiveBg: '#A689E1',
      dockActiveAlpha: 0.16,
      text: '#F2EEF9',
      muted: '#AA9EC2',
      accent: '#A689E1',
      accentFg: '#1A0F33',
      secondary: '#D285B9',
      secondaryFg: '#29091F',
    },
  },
  {
    id: 'mono', name: 'Monochrome Ink', badge: 'Neutral • E-Ink', category: 'AMOLED',
    radii: { cardPx: 14, btnPx: 10, pillPx: 999, fabPx: 16, dockPx: 20 },
    light: {
      bgBase: '#FFFFFF',
      glow1: '#18181B',
      glow1Alpha: 0.05,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#71717A',
      glow2Alpha: 0.04,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#F4F4F5',
      linearTop: '#F4F4F5',
      linearBot: '#FAFAFA',
      surface: '#FFFFFF',
      surfaceAlpha: 0.92,
      surface2: '#F4F4F5',
      surface2Alpha: 0.96,
      border: '#18181B',
      borderAlpha: 0.22,
      dockBg: '#FFFFFF',
      dockBgAlpha: 0.98,
      dockBorder: '#18181B',
      dockBorderAlpha: 0.28,
      dockActiveBg: '#18181B',
      dockActiveAlpha: 0.09,
      text: '#09090B',
      muted: '#52525B',
      accent: '#18181B',
      accentFg: '#FFFFFF',
      secondary: '#52525B',
      secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#08080A',
      glow1: '#FFFFFF',
      glow1Alpha: 0.06,
      glow1X: 0.2,
      glow1Y: 0.15,
      glow2: '#A1A1AA',
      glow2Alpha: 0.05,
      glow2X: 0.8,
      glow2Y: 0.78,
      bgType: 'LINEAR',
      linearAngleDeg: 180.0,
      linearMid: '#0B0B0D',
      linearTop: '#0B0B0D',
      linearBot: '#050507',
      surface: '#16161A',
      surfaceAlpha: 0.88,
      surface2: '#202025',
      surface2Alpha: 0.92,
      border: '#FFFFFF',
      borderAlpha: 0.2,
      dockBg: '#0C0C0E',
      dockBgAlpha: 0.95,
      dockBorder: '#FFFFFF',
      dockBorderAlpha: 0.25,
      dockActiveBg: '#FFFFFF',
      dockActiveAlpha: 0.12,
      text: '#F4F4F5',
      muted: '#A1A1AA',
      accent: '#E4E4E7',
      accentFg: '#09090B',
      secondary: '#A1A1AA',
      secondaryFg: '#09090B',
    },
  },
];

// Same mapping as Android SettingsRepository.migrateThemeId: old web/Android
// theme ids fold into the current 8 presets; unknown ids fall back to sage.
export function migrateThemeId(rawId: string | null | undefined): string {
  const id = (rawId ?? '').trim();
  if (PresetSlateThemes.some((t) => t.id === id)) return id;
  switch (id) {
    case 'cobalt_slate': case 'COBALT_SLATE': case 'hyper-cobalt': case 'cosmic-indigo':
    case 'royal_indigo': case 'periwinkle':
      return 'indigo';
    case 'emerald_noir': case 'EMERALD_NOIR': case 'cyber_mint': case 'midnight-aurora':
    case 'emerald-cybergrid': case 'forest_sage': case 'plasma-lime': case 'teal':
    case 'oceanic_teal': case 'bio-jade':
      return 'sage';
    case 'plum_twilight': case 'PLUM_TWILIGHT': case 'aurora_violet': case 'quantum-violet':
    case 'electric-orchid':
      return 'lavender';
    case 'amber_sand': case 'AMBER_SAND': case 'solaris-nova': case 'amber-reactor':
      return 'apricot';
    case 'olive': case 'sand':
      return 'ochre';
    case 'crimson_steel': case 'crimson-matrix': case 'sakura-neon': case 'aether-rose':
    case 'midnight_rose': case 'coral': case 'blossom': case 'sunset_coral': case 'synthwave-sunset':
      return 'rose';
    case 'cyber-hud': case 'arctic-prism': case 'deep-horizon':
      return 'sky';
    case 'obsidian-frost':
      return 'mono';
    default:
      return PresetSlateThemes[0].id;
  }
}

export function resolveSlateTheme(
  paletteId: string,
  themeMode: ThemeMode,
  highContrast: boolean,
): ResolvedSlateTheme {
  const preset = PresetSlateThemes.find((p) => p.id === migrateThemeId(paletteId)) ?? PresetSlateThemes[0];
  const prefersDark =
    typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = themeMode === 'DARK' || (themeMode === 'SYSTEM' && prefersDark);
  const p = isDark ? preset.dark : preset.light;

  const bgBase = highContrast ? (isDark ? '#000000' : '#FFFFFF') : p.bgBase;
  const text = highContrast ? (isDark ? '#FFFFFF' : '#000000') : p.text;
  const border = highContrast
    ? isDark
      ? '#FFFFFF'
      : '#000000'
    : hexWithAlpha(p.border, p.borderAlpha);

  let backgroundCss = bgBase;
  if (!highContrast) {
    // Android Theme.kt slateThemeBackground: vertical gradient
    // linearTop 0% -> bgBase 46% -> linearBot 100%, then AURORA_MESH
    // radial glows (glow1 at 22%/18%, glow2 at 80%/78%, light alpha x0.9).
    const alphaBoost = isDark ? 1.0 : 0.9;
    const g1 = `radial-gradient(circle at 22% 18%, ${hexWithAlpha(p.glow1, p.glow1Alpha * alphaBoost)} 0%, ${hexWithAlpha(p.glow1, p.glow1Alpha * 0.25 * alphaBoost)} 56%, transparent 100%)`;
    const g2 = `radial-gradient(circle at 80% 78%, ${hexWithAlpha(p.glow2, p.glow2Alpha * alphaBoost)} 0%, ${hexWithAlpha(p.glow2, p.glow2Alpha * 0.22 * alphaBoost)} 56%, transparent 100%)`;
    if (p.bgType === 'LINEAR') {
      const top = p.linearTop ?? p.linearMid ?? p.bgBase;
      const bot = p.linearBot ?? p.bgBase;
      backgroundCss = `${g1}, ${g2}, linear-gradient(180deg, ${top} 0%, ${p.bgBase} 46%, ${bot} 100%)`;
    } else {
      backgroundCss = `${g1}, ${g2}, ${bgBase}`;
    }
  }

  return {
    preset,
    isDark,
    palette: p,
    bgBase,
    surface: highContrast ? (isDark ? '#0A0A0A' : '#FFFFFF') : hexWithAlpha(p.surface, p.surfaceAlpha),
    solidSurface: highContrast ? (isDark ? '#0A0A0A' : '#FFFFFF') : p.surface,
    surface2: highContrast ? (isDark ? '#141414' : '#F1F5F9') : hexWithAlpha(p.surface2, p.surface2Alpha),
    solidSurface2: highContrast ? (isDark ? '#141414' : '#F1F5F9') : p.surface2,
    dockBg: highContrast ? (isDark ? '#0A0A0A' : '#FFFFFF') : hexWithAlpha(p.dockBg, p.dockBgAlpha),
    solidDockBg: highContrast ? (isDark ? '#0A0A0A' : '#FFFFFF') : p.dockBg,
    solidPopupBg: highContrast ? (isDark ? '#0A0A0A' : '#FFFFFF') : p.dockBg,
    border,
    dockBorder: highContrast ? (isDark ? '#FFFFFF' : '#000000') : hexWithAlpha(p.dockBorder, p.dockBorderAlpha),
    dockActiveBg: hexWithAlpha(p.dockActiveBg, p.dockActiveAlpha),
    text,
    muted: highContrast ? (isDark ? '#E2E8F0' : '#334155') : p.muted,
    accent: p.accent,
    accentFg: p.accentFg,
    secondary: p.secondary,
    secondaryFg: p.secondaryFg,
    backgroundCss,
  };
}
