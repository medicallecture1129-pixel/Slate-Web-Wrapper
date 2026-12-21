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

export const FolderColorPalette = [
  '#3B5BDB',
  '#0D9488',
  '#D97706',
  '#DC2626',
  '#7C3AED',
  '#0284C7',
  '#16A34A',
  '#DB2777',
  '#475569',
];

export const PresetInkPalette: number[] = [
  0xff0f172a | 0,
  0xff2563eb | 0,
  0xffdc2626 | 0,
  0xff16a34a | 0,
  0xff7c3aed | 0,
  0xffea580c | 0,
  0xff0d9488 | 0,
  0xffffffff | 0,
];

export const PresetHighlighterPalette: number[] = [
  0xfffde047 | 0,
  0xff86efac | 0,
  0xff93c5fd | 0,
  0xfff9a8d4 | 0,
  0xfffdba74 | 0,
  0xffc4b5fd | 0,
];

export const PresetShapeFillPalette: (number | null)[] = [
  null,
  0xffdbeafe | 0,
  0xffdcfce7 | 0,
  0xfffef3c7 | 0,
  0xfffee2e2 | 0,
  0xffede9fe | 0,
  0xfff1f5f9 | 0,
];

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

export const PresetSlateThemes: SlateThemePreset[] = [
  {
    id: 'cyber-hud',
    name: 'Cyber Neon HUD',
    badge: 'Sci-Fi Glow',
    category: 'CYBER',
    radii: { cardPx: 11, btnPx: 7, pillPx: 8, fabPx: 10, dockPx: 14 },
    light: {
      bgBase: '#EEF6FF',
      glow1: '#00AEFF', glow1Alpha: 0.24, glow1X: 0.10, glow1Y: 0.08,
      glow2: '#FF2E93', glow2Alpha: 0.20, glow2X: 0.90, glow2Y: 0.85,
      surface: '#FFFFFF', surfaceAlpha: 0.84,
      surface2: '#E0F2FE', surface2Alpha: 0.78,
      border: '#0084FF', borderAlpha: 0.34,
      dockBg: '#F8FCFF', dockBgAlpha: 0.90,
      dockBorder: '#0084FF', dockBorderAlpha: 0.42,
      dockActiveBg: '#0077FF', dockActiveAlpha: 0.14,
      text: '#07132B', muted: '#3B537D',
      accent: '#0077FF', accentFg: '#FFFFFF',
      secondary: '#E6007A', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#060816',
      glow1: '#FF2E93', glow1Alpha: 0.22, glow1X: 0.82, glow1Y: 0.10,
      glow2: '#00F0FF', glow2Alpha: 0.20, glow2X: 0.15, glow2Y: 0.88,
      surface: '#0D1228', surfaceAlpha: 0.88,
      surface2: '#151D3E', surface2Alpha: 0.82,
      border: '#00F0FF', borderAlpha: 0.35,
      dockBg: '#0B1024', dockBgAlpha: 0.92,
      dockBorder: '#00F0FF', dockBorderAlpha: 0.42,
      dockActiveBg: '#00F0FF', dockActiveAlpha: 0.16,
      text: '#E8F8FF', muted: '#7F97C4',
      accent: '#00F0FF', accentFg: '#031521',
      secondary: '#FF2E93', secondaryFg: '#FFFFFF',
    },
  },
  {
    id: 'midnight-aurora',
    name: 'Midnight Aurora',
    badge: 'Northern Lights',
    category: 'AURORA',
    radii: { cardPx: 18, btnPx: 12, pillPx: 999, fabPx: 999, dockPx: 24 },
    light: {
      bgBase: '#ECFDF7',
      glow1: '#10B981', glow1Alpha: 0.25, glow1X: 0.12, glow1Y: 0.10,
      glow2: '#6366F1', glow2Alpha: 0.22, glow2X: 0.88, glow2Y: 0.82,
      surface: '#FFFFFF', surfaceAlpha: 0.84,
      surface2: '#D1FAE5', surface2Alpha: 0.72,
      border: '#059669', borderAlpha: 0.34,
      dockBg: '#F6FFFB', dockBgAlpha: 0.90,
      dockBorder: '#059669', dockBorderAlpha: 0.38,
      dockActiveBg: '#059669', dockActiveAlpha: 0.15,
      text: '#052E22', muted: '#2D6A58',
      accent: '#059669', accentFg: '#FFFFFF',
      secondary: '#4F46E5', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#060C18',
      glow1: '#10B981', glow1Alpha: 0.28, glow1X: 0.18, glow1Y: 0.04,
      glow2: '#818CF8', glow2Alpha: 0.26, glow2X: 0.85, glow2Y: 0.90,
      surface: '#0E182C', surfaceAlpha: 0.86,
      surface2: '#172644', surface2Alpha: 0.82,
      border: '#34D399', borderAlpha: 0.30,
      dockBg: '#0B1424', dockBgAlpha: 0.92,
      dockBorder: '#34D399', dockBorderAlpha: 0.36,
      dockActiveBg: '#34D399', dockActiveAlpha: 0.18,
      text: '#ECFDF5', muted: '#86A6BF',
      accent: '#34D399', accentFg: '#03261B',
      secondary: '#818CF8', secondaryFg: '#FFFFFF',
    },
  },
  {
    id: 'quantum-violet',
    name: 'Quantum Violet',
    badge: 'Plasma Nebula',
    category: 'NEBULA',
    radii: { cardPx: 18, btnPx: 12, pillPx: 999, fabPx: 16, dockPx: 22 },
    light: {
      bgBase: '#F5F1FF',
      glow1: '#7C3AED', glow1Alpha: 0.22, glow1X: 0.12, glow1Y: 0.10,
      glow2: '#EC4899', glow2Alpha: 0.20, glow2X: 0.88, glow2Y: 0.85,
      surface: '#FFFFFF', surfaceAlpha: 0.84,
      surface2: '#EDE9FE', surface2Alpha: 0.76,
      border: '#7C3AED', borderAlpha: 0.34,
      dockBg: '#FCF9FF', dockBgAlpha: 0.90,
      dockBorder: '#7C3AED', dockBorderAlpha: 0.38,
      dockActiveBg: '#7C3AED', dockActiveAlpha: 0.15,
      text: '#1E103C', muted: '#5A4685',
      accent: '#7C3AED', accentFg: '#FFFFFF',
      secondary: '#EC4899', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#0B0718',
      glow1: '#A855F7', glow1Alpha: 0.28, glow1X: 0.15, glow1Y: 0.08,
      glow2: '#F472B6', glow2Alpha: 0.22, glow2X: 0.85, glow2Y: 0.88,
      surface: '#160F2C', surfaceAlpha: 0.86,
      surface2: '#241844', surface2Alpha: 0.82,
      border: '#A855F7', borderAlpha: 0.36,
      dockBg: '#120C24', dockBgAlpha: 0.92,
      dockBorder: '#A855F7', dockBorderAlpha: 0.42,
      dockActiveBg: '#A855F7', dockActiveAlpha: 0.20,
      text: '#F5F0FF', muted: '#A695CC',
      accent: '#A855F7', accentFg: '#FFFFFF',
      secondary: '#F472B6', secondaryFg: '#2B091C',
    },
  },
  {
    id: 'solaris-nova',
    name: 'Solaris Nova',
    badge: 'Radiant Flare',
    category: 'SOLAR',
    radii: { cardPx: 14, btnPx: 9, pillPx: 999, fabPx: 12, dockPx: 16 },
    light: {
      bgBase: '#FFF8ED',
      glow1: '#F59E0B', glow1Alpha: 0.26, glow1X: 0.12, glow1Y: 0.08,
      glow2: '#E11D48', glow2Alpha: 0.18, glow2X: 0.88, glow2Y: 0.86,
      surface: '#FFFDF8', surfaceAlpha: 0.86,
      surface2: '#FEF3C7', surface2Alpha: 0.74,
      border: '#D97706', borderAlpha: 0.36,
      dockBg: '#FFFBF2', dockBgAlpha: 0.92,
      dockBorder: '#D97706', dockBorderAlpha: 0.40,
      dockActiveBg: '#D97706', dockActiveAlpha: 0.15,
      text: '#2A1404', muted: '#7C4A21',
      accent: '#D97706', accentFg: '#FFFFFF',
      secondary: '#E11D48', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#120906',
      glow1: '#FBBF24', glow1Alpha: 0.22, glow1X: 0.82, glow1Y: 0.10,
      glow2: '#FB7185', glow2Alpha: 0.22, glow2X: 0.15, glow2Y: 0.86,
      surface: '#1C100C', surfaceAlpha: 0.88,
      surface2: '#2E1A12', surface2Alpha: 0.82,
      border: '#FBBF24', borderAlpha: 0.34,
      dockBg: '#180E0A', dockBgAlpha: 0.92,
      dockBorder: '#FBBF24', dockBorderAlpha: 0.40,
      dockActiveBg: '#FBBF24', dockActiveAlpha: 0.18,
      text: '#FFF7ED', muted: '#C29C82',
      accent: '#FBBF24', accentFg: '#261202',
      secondary: '#FB7185', secondaryFg: '#2B060E',
    },
  },
  {
    id: 'hyper-cobalt',
    name: 'Hyper Cobalt',
    badge: 'Orbital Deck',
    category: 'CYBER',
    radii: { cardPx: 16, btnPx: 10, pillPx: 999, fabPx: 999, dockPx: 999 },
    light: {
      bgBase: '#EEF4FF',
      glow1: '#2563EB', glow1Alpha: 0.22, glow1X: 0.15, glow1Y: 0.10,
      glow2: '#06B6D4', glow2Alpha: 0.22, glow2X: 0.85, glow2Y: 0.88,
      surface: '#FFFFFF', surfaceAlpha: 0.85,
      surface2: '#DBEAFE', surface2Alpha: 0.76,
      border: '#2563EB', borderAlpha: 0.34,
      dockBg: '#F5F9FF', dockBgAlpha: 0.92,
      dockBorder: '#2563EB', dockBorderAlpha: 0.38,
      dockActiveBg: '#2563EB', dockActiveAlpha: 0.14,
      text: '#0A1938', muted: '#3D5A8A',
      accent: '#2563EB', accentFg: '#FFFFFF',
      secondary: '#0891B2', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#040919',
      glow1: '#3B82F6', glow1Alpha: 0.28, glow1X: 0.20, glow1Y: 0.05,
      glow2: '#22D3EE', glow2Alpha: 0.20, glow2X: 0.85, glow2Y: 0.90,
      surface: '#0B1530', surfaceAlpha: 0.88,
      surface2: '#12224A', surface2Alpha: 0.82,
      border: '#3B82F6', borderAlpha: 0.38,
      dockBg: '#0A122A', dockBgAlpha: 0.92,
      dockBorder: '#3B82F6', dockBorderAlpha: 0.42,
      dockActiveBg: '#3B82F6', dockActiveAlpha: 0.20,
      text: '#EFF6FF', muted: '#84A4D4',
      accent: '#3B82F6', accentFg: '#FFFFFF',
      secondary: '#22D3EE', secondaryFg: '#031E26',
    },
  },
  {
    id: 'crimson-matrix',
    name: 'Crimson Matrix',
    badge: 'Tactical HUD',
    category: 'CYBER',
    radii: { cardPx: 9, btnPx: 6, pillPx: 7, fabPx: 8, dockPx: 12 },
    light: {
      bgBase: '#FFF2F4',
      glow1: '#DC2626', glow1Alpha: 0.20, glow1X: 0.12, glow1Y: 0.10,
      glow2: '#F59E0B', glow2Alpha: 0.20, glow2X: 0.88, glow2Y: 0.85,
      surface: '#FFFFFF', surfaceAlpha: 0.85,
      surface2: '#FEE2E2', surface2Alpha: 0.74,
      border: '#DC2626', borderAlpha: 0.36,
      dockBg: '#FFF8F9', dockBgAlpha: 0.92,
      dockBorder: '#DC2626', dockBorderAlpha: 0.40,
      dockActiveBg: '#DC2626', dockActiveAlpha: 0.14,
      text: '#2A080D', muted: '#7D3F48',
      accent: '#DC2626', accentFg: '#FFFFFF',
      secondary: '#EA580C', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#110509',
      glow1: '#FF2A54', glow1Alpha: 0.24, glow1X: 0.82, glow1Y: 0.08,
      glow2: '#FB923C', glow2Alpha: 0.18, glow2X: 0.15, glow2Y: 0.88,
      surface: '#1C0A10', surfaceAlpha: 0.88,
      surface2: '#2E101A', surface2Alpha: 0.82,
      border: '#FF2A54', borderAlpha: 0.38,
      dockBg: '#18090E', dockBgAlpha: 0.92,
      dockBorder: '#FF2A54', dockBorderAlpha: 0.42,
      dockActiveBg: '#FF2A54', dockActiveAlpha: 0.18,
      text: '#FFF0F3', muted: '#BF8492',
      accent: '#FF2A54', accentFg: '#FFFFFF',
      secondary: '#FB923C', secondaryFg: '#260E02',
    },
  },
  {
    id: 'bio-jade',
    name: 'Bio-Luminescent Jade',
    badge: 'Deep Ocean',
    category: 'AURORA',
    radii: { cardPx: 20, btnPx: 14, pillPx: 999, fabPx: 999, dockPx: 26 },
    light: {
      bgBase: '#EBFCF9',
      glow1: '#0D9488', glow1Alpha: 0.24, glow1X: 0.12, glow1Y: 0.10,
      glow2: '#65A30D', glow2Alpha: 0.20, glow2X: 0.88, glow2Y: 0.85,
      surface: '#FFFFFF', surfaceAlpha: 0.84,
      surface2: '#CCFBF1', surface2Alpha: 0.72,
      border: '#0D9488', borderAlpha: 0.34,
      dockBg: '#F4FFFD', dockBgAlpha: 0.90,
      dockBorder: '#0D9488', dockBorderAlpha: 0.38,
      dockActiveBg: '#0D9488', dockActiveAlpha: 0.15,
      text: '#062A28', muted: '#346964',
      accent: '#0D9488', accentFg: '#FFFFFF',
      secondary: '#65A30D', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#041212',
      glow1: '#2DD4BF', glow1Alpha: 0.24, glow1X: 0.18, glow1Y: 0.08,
      glow2: '#A3E635', glow2Alpha: 0.18, glow2X: 0.85, glow2Y: 0.88,
      surface: '#091E1E', surfaceAlpha: 0.88,
      surface2: '#103030', surface2Alpha: 0.82,
      border: '#2DD4BF', borderAlpha: 0.34,
      dockBg: '#081919', dockBgAlpha: 0.92,
      dockBorder: '#2DD4BF', dockBorderAlpha: 0.40,
      dockActiveBg: '#2DD4BF', dockActiveAlpha: 0.18,
      text: '#E8FFFB', muted: '#7CB3AD',
      accent: '#2DD4BF', accentFg: '#03211D',
      secondary: '#A3E635', secondaryFg: '#142402',
    },
  },
  {
    id: 'synthwave-sunset',
    name: 'Synthwave Sunset',
    badge: 'Vapor Glow',
    category: 'NEBULA',
    radii: { cardPx: 13, btnPx: 9, pillPx: 999, fabPx: 12, dockPx: 16 },
    light: {
      bgBase: '#FFE8D6',
      glow1: '#FFE8D6', glow1Alpha: 1, glow1X: 0, glow1Y: 0,
      glow2: '#EDE9FE', glow2Alpha: 1, glow2X: 1, glow2Y: 1,
      bgType: 'LINEAR', linearAngleDeg: 155, linearMid: '#FCE7F3',
      surface: '#FFFFFF', surfaceAlpha: 0.84,
      surface2: '#FFEDD5', surface2Alpha: 0.74,
      border: '#EA580C', borderAlpha: 0.34,
      dockBg: '#FFF9F6', dockBgAlpha: 0.90,
      dockBorder: '#EA580C', dockBorderAlpha: 0.38,
      dockActiveBg: '#EA580C', dockActiveAlpha: 0.14,
      text: '#290E24', muted: '#78426C',
      accent: '#EA580C', accentFg: '#FFFFFF',
      secondary: '#9333EA', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#12081C',
      glow1: '#FF6B35', glow1Alpha: 0.24, glow1X: 0.80, glow1Y: 0.10,
      glow2: '#E879F9', glow2Alpha: 0.24, glow2X: 0.18, glow2Y: 0.88,
      surface: '#1D0E2C', surfaceAlpha: 0.88,
      surface2: '#2E1644', surface2Alpha: 0.82,
      border: '#FF6B35', borderAlpha: 0.36,
      dockBg: '#180B24', dockBgAlpha: 0.92,
      dockBorder: '#E879F9', dockBorderAlpha: 0.40,
      dockActiveBg: '#FF6B35', dockActiveAlpha: 0.20,
      text: '#FDF2FF', muted: '#BA90CC',
      accent: '#FF6B35', accentFg: '#FFFFFF',
      secondary: '#E879F9', secondaryFg: '#2B0733',
    },
  },
  {
    id: 'arctic-prism',
    name: 'Arctic Prism',
    badge: 'Crystal Glass',
    category: 'AURORA',
    radii: { cardPx: 22, btnPx: 14, pillPx: 999, fabPx: 999, dockPx: 999 },
    light: {
      bgBase: '#DFF6FF',
      glow1: '#DFF6FF', glow1Alpha: 1, glow1X: 0, glow1Y: 0,
      glow2: '#FAE8FF', glow2Alpha: 1, glow2X: 1, glow2Y: 1,
      bgType: 'LINEAR', linearAngleDeg: 145, linearMid: '#EEF2FF',
      surface: '#FFFFFF', surfaceAlpha: 0.78,
      surface2: '#FFFFFF', surface2Alpha: 0.60,
      border: '#0284C7', borderAlpha: 0.32,
      dockBg: '#FFFFFF', dockBgAlpha: 0.84,
      dockBorder: '#0284C7', dockBorderAlpha: 0.36,
      dockActiveBg: '#0284C7', dockActiveAlpha: 0.14,
      text: '#081C36', muted: '#426085',
      accent: '#0284C7', accentFg: '#FFFFFF',
      secondary: '#6366F1', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#07111E',
      glow1: '#38BDF8', glow1Alpha: 0.24, glow1X: 0.15, glow1Y: 0.10,
      glow2: '#818CF8', glow2Alpha: 0.22, glow2X: 0.85, glow2Y: 0.88,
      surface: '#0E1D30', surfaceAlpha: 0.80,
      surface2: '#19304E', surface2Alpha: 0.76,
      border: '#38BDF8', borderAlpha: 0.34,
      dockBg: '#0C182A', dockBgAlpha: 0.88,
      dockBorder: '#38BDF8', dockBorderAlpha: 0.38,
      dockActiveBg: '#38BDF8', dockActiveAlpha: 0.18,
      text: '#F0F9FF', muted: '#8AB0D4',
      accent: '#38BDF8', accentFg: '#041D2E',
      secondary: '#818CF8', secondaryFg: '#FFFFFF',
    },
  },
  {
    id: 'emerald-cybergrid',
    name: 'Emerald Cybergrid',
    badge: 'Terminal HUD',
    category: 'CYBER',
    headingMono: true,
    radii: { cardPx: 8, btnPx: 5, pillPx: 6, fabPx: 8, dockPx: 10 },
    light: {
      bgBase: '#EBFBF2',
      glow1: '#10B981', glow1Alpha: 0.22, glow1X: 0.12, glow1Y: 0.10,
      glow2: '#06B6D4', glow2Alpha: 0.18, glow2X: 0.88, glow2Y: 0.85,
      surface: '#FFFFFF', surfaceAlpha: 0.86,
      surface2: '#D1FAE5', surface2Alpha: 0.74,
      border: '#059669', borderAlpha: 0.38,
      dockBg: '#F4FFF8', dockBgAlpha: 0.92,
      dockBorder: '#059669', dockBorderAlpha: 0.42,
      dockActiveBg: '#059669', dockActiveAlpha: 0.15,
      text: '#042414', muted: '#2D694C',
      accent: '#059669', accentFg: '#FFFFFF',
      secondary: '#0284C7', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#030D08',
      glow1: '#10B981', glow1Alpha: 0.22, glow1X: 0.20, glow1Y: 0.08,
      glow2: '#22D3EE', glow2Alpha: 0.16, glow2X: 0.85, glow2Y: 0.90,
      surface: '#081910', surfaceAlpha: 0.88,
      surface2: '#0E2A1B', surface2Alpha: 0.84,
      border: '#10B981', borderAlpha: 0.38,
      dockBg: '#07150E', dockBgAlpha: 0.94,
      dockBorder: '#10B981', dockBorderAlpha: 0.42,
      dockActiveBg: '#10B981', dockActiveAlpha: 0.18,
      text: '#E6FFEF', muted: '#6EB38C',
      accent: '#10B981', accentFg: '#021F13',
      secondary: '#22D3EE', secondaryFg: '#031E24',
    },
  },
  {
    id: 'sakura-neon',
    name: 'Sakura Neon',
    badge: 'Tokyo Night',
    category: 'NEBULA',
    radii: { cardPx: 20, btnPx: 14, pillPx: 999, fabPx: 999, dockPx: 24 },
    light: {
      bgBase: '#FFF0F7',
      glow1: '#EC4899', glow1Alpha: 0.22, glow1X: 0.15, glow1Y: 0.10,
      glow2: '#38BDF8', glow2Alpha: 0.22, glow2X: 0.85, glow2Y: 0.88,
      surface: '#FFFFFF', surfaceAlpha: 0.84,
      surface2: '#FCE7F3', surface2Alpha: 0.76,
      border: '#DB2777', borderAlpha: 0.34,
      dockBg: '#FFF6FB', dockBgAlpha: 0.90,
      dockBorder: '#DB2777', dockBorderAlpha: 0.38,
      dockActiveBg: '#DB2777', dockActiveAlpha: 0.14,
      text: '#32081F', muted: '#824466',
      accent: '#DB2777', accentFg: '#FFFFFF',
      secondary: '#0284C7', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#120814',
      glow1: '#FF4D94', glow1Alpha: 0.24, glow1X: 0.18, glow1Y: 0.08,
      glow2: '#38BDF8', glow2Alpha: 0.22, glow2X: 0.85, glow2Y: 0.88,
      surface: '#1D0F22', surfaceAlpha: 0.88,
      surface2: '#2E1836', surface2Alpha: 0.82,
      border: '#FF4D94', borderAlpha: 0.36,
      dockBg: '#180C1C', dockBgAlpha: 0.92,
      dockBorder: '#FF4D94', dockBorderAlpha: 0.40,
      dockActiveBg: '#FF4D94', dockActiveAlpha: 0.18,
      text: '#FFF0F7', muted: '#C28EB0',
      accent: '#FF4D94', accentFg: '#FFFFFF',
      secondary: '#38BDF8', secondaryFg: '#031E2C',
    },
  },
  {
    id: 'cosmic-indigo',
    name: 'Cosmic Indigo',
    badge: 'Celestial',
    category: 'AURORA',
    radii: { cardPx: 16, btnPx: 11, pillPx: 999, fabPx: 14, dockPx: 20 },
    light: {
      bgBase: '#F0F2FF',
      glow1: '#4338CA', glow1Alpha: 0.22, glow1X: 0.12, glow1Y: 0.10,
      glow2: '#D97706', glow2Alpha: 0.20, glow2X: 0.88, glow2Y: 0.85,
      surface: '#FFFFFF', surfaceAlpha: 0.84,
      surface2: '#E0E7FF', surface2Alpha: 0.74,
      border: '#4338CA', borderAlpha: 0.34,
      dockBg: '#F6F8FF', dockBgAlpha: 0.90,
      dockBorder: '#4338CA', dockBorderAlpha: 0.38,
      dockActiveBg: '#4338CA', dockActiveAlpha: 0.14,
      text: '#111338', muted: '#484C82',
      accent: '#4338CA', accentFg: '#FFFFFF',
      secondary: '#D97706', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#060718',
      glow1: '#818CF8', glow1Alpha: 0.26, glow1X: 0.18, glow1Y: 0.06,
      glow2: '#FCD34D', glow2Alpha: 0.18, glow2X: 0.86, glow2Y: 0.88,
      surface: '#0F122B', surfaceAlpha: 0.88,
      surface2: '#191E44', surface2Alpha: 0.82,
      border: '#818CF8', borderAlpha: 0.34,
      dockBg: '#0D1026', dockBgAlpha: 0.92,
      dockBorder: '#818CF8', dockBorderAlpha: 0.38,
      dockActiveBg: '#818CF8', dockActiveAlpha: 0.18,
      text: '#EEF2FF', muted: '#9197C9',
      accent: '#818CF8', accentFg: '#0B0E2E',
      secondary: '#FCD34D', secondaryFg: '#261A02',
    },
  },
  {
    id: 'plasma-lime',
    name: 'Plasma Lime',
    badge: 'Volt Cyber',
    category: 'CYBER',
    radii: { cardPx: 14, btnPx: 9, pillPx: 999, fabPx: 12, dockPx: 18 },
    light: {
      bgBase: '#F3FCE9',
      glow1: '#84CC16', glow1Alpha: 0.25, glow1X: 0.12, glow1Y: 0.10,
      glow2: '#7C3AED', glow2Alpha: 0.18, glow2X: 0.88, glow2Y: 0.85,
      surface: '#FFFFFF', surfaceAlpha: 0.85,
      surface2: '#ECFCCB', surface2Alpha: 0.76,
      border: '#4D7C0F', borderAlpha: 0.36,
      dockBg: '#F8FFF0', dockBgAlpha: 0.92,
      dockBorder: '#4D7C0F', dockBorderAlpha: 0.40,
      dockActiveBg: '#65A30D', dockActiveAlpha: 0.15,
      text: '#132404', muted: '#456625',
      accent: '#4D7C0F', accentFg: '#FFFFFF',
      secondary: '#7C3AED', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#080C07',
      glow1: '#A3E635', glow1Alpha: 0.22, glow1X: 0.80, glow1Y: 0.10,
      glow2: '#C084FC', glow2Alpha: 0.22, glow2X: 0.15, glow2Y: 0.88,
      surface: '#10180E', surfaceAlpha: 0.88,
      surface2: '#1B2817', surface2Alpha: 0.82,
      border: '#A3E635', borderAlpha: 0.36,
      dockBg: '#0D140B', dockBgAlpha: 0.92,
      dockBorder: '#A3E635', dockBorderAlpha: 0.40,
      dockActiveBg: '#A3E635', dockActiveAlpha: 0.18,
      text: '#F3FFE5', muted: '#8FB376',
      accent: '#A3E635', accentFg: '#142402',
      secondary: '#C084FC', secondaryFg: '#200738',
    },
  },
  {
    id: 'obsidian-frost',
    name: 'Obsidian Frost',
    badge: 'Stealth Luxe',
    category: 'AURORA',
    radii: { cardPx: 15, btnPx: 10, pillPx: 999, fabPx: 14, dockPx: 18 },
    light: {
      bgBase: '#F1F5F9',
      glow1: '#0EA5E9', glow1Alpha: 0.20, glow1X: 0.20, glow1Y: 0.08,
      glow2: '#64748B', glow2Alpha: 0.18, glow2X: 0.85, glow2Y: 0.90,
      surface: '#FFFFFF', surfaceAlpha: 0.84,
      surface2: '#E2E8F0', surface2Alpha: 0.74,
      border: '#0EA5E9', borderAlpha: 0.30,
      dockBg: '#F8FAFC', dockBgAlpha: 0.90,
      dockBorder: '#0EA5E9', dockBorderAlpha: 0.34,
      dockActiveBg: '#0EA5E9', dockActiveAlpha: 0.14,
      text: '#0F172A', muted: '#475569',
      accent: '#0284C7', accentFg: '#FFFFFF',
      secondary: '#334155', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#07080C',
      glow1: '#94A3B8', glow1Alpha: 0.20, glow1X: 0.50, glow1Y: 0.0,
      glow2: '#38BDF8', glow2Alpha: 0.18, glow2X: 0.85, glow2Y: 0.88,
      surface: '#11131A', surfaceAlpha: 0.88,
      surface2: '#1C202C', surface2Alpha: 0.82,
      border: '#94A3B8', borderAlpha: 0.28,
      dockBg: '#0F1118', dockBgAlpha: 0.92,
      dockBorder: '#38BDF8', dockBorderAlpha: 0.32,
      dockActiveBg: '#38BDF8', dockActiveAlpha: 0.16,
      text: '#F8FAFC', muted: '#94A3B8',
      accent: '#E2E8F0', accentFg: '#090B10',
      secondary: '#38BDF8', secondaryFg: '#041D2E',
    },
  },
  {
    id: 'amber-reactor',
    name: 'Amber Reactor',
    badge: 'Mech HUD',
    category: 'SOLAR',
    radii: { cardPx: 9, btnPx: 6, pillPx: 7, fabPx: 9, dockPx: 12 },
    light: {
      bgBase: '#FFF5ED',
      glow1: '#EA580C', glow1Alpha: 0.22, glow1X: 0.12, glow1Y: 0.08,
      glow2: '#0891B2', glow2Alpha: 0.18, glow2X: 0.88, glow2Y: 0.86,
      surface: '#FFFFFF', surfaceAlpha: 0.85,
      surface2: '#FFEDD5', surface2Alpha: 0.74,
      border: '#EA580C', borderAlpha: 0.36,
      dockBg: '#FFF8F2', dockBgAlpha: 0.92,
      dockBorder: '#EA580C', dockBorderAlpha: 0.40,
      dockActiveBg: '#EA580C', dockActiveAlpha: 0.15,
      text: '#291103', muted: '#7C492C',
      accent: '#EA580C', accentFg: '#FFFFFF',
      secondary: '#0891B2', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#100B07',
      glow1: '#FF7B00', glow1Alpha: 0.24, glow1X: 0.18, glow1Y: 0.08,
      glow2: '#00E5FF', glow2Alpha: 0.18, glow2X: 0.86, glow2Y: 0.88,
      surface: '#1B130C', surfaceAlpha: 0.88,
      surface2: '#2C1E12', surface2Alpha: 0.84,
      border: '#FF7B00', borderAlpha: 0.38,
      dockBg: '#160F0A', dockBgAlpha: 0.94,
      dockBorder: '#FF7B00', dockBorderAlpha: 0.42,
      dockActiveBg: '#FF7B00', dockActiveAlpha: 0.18,
      text: '#FFF5EB', muted: '#BD9677',
      accent: '#FF7B00', accentFg: '#1F0D00',
      secondary: '#00E5FF', secondaryFg: '#032126',
    },
  },
  {
    id: 'aether-rose',
    name: 'Aether Rose',
    badge: 'Dreamy Glow',
    category: 'NEBULA',
    radii: { cardPx: 22, btnPx: 14, pillPx: 999, fabPx: 999, dockPx: 26 },
    light: {
      bgBase: '#FFF1F5',
      glow1: '#E11D48', glow1Alpha: 0.20, glow1X: 0.15, glow1Y: 0.10,
      glow2: '#0D9488', glow2Alpha: 0.20, glow2X: 0.85, glow2Y: 0.88,
      surface: '#FFFFFF', surfaceAlpha: 0.84,
      surface2: '#FFE4EC', surface2Alpha: 0.74,
      border: '#E11D48', borderAlpha: 0.32,
      dockBg: '#FFF7FA', dockBgAlpha: 0.90,
      dockBorder: '#E11D48', dockBorderAlpha: 0.36,
      dockActiveBg: '#E11D48', dockActiveAlpha: 0.14,
      text: '#300A17', muted: '#7D4557',
      accent: '#E11D48', accentFg: '#FFFFFF',
      secondary: '#0D9488', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#140912',
      glow1: '#FB7185', glow1Alpha: 0.24, glow1X: 0.18, glow1Y: 0.08,
      glow2: '#2DD4BF', glow2Alpha: 0.20, glow2X: 0.85, glow2Y: 0.88,
      surface: '#210F1E', surfaceAlpha: 0.88,
      surface2: '#34182F', surface2Alpha: 0.82,
      border: '#FB7185', borderAlpha: 0.34,
      dockBg: '#1C0C19', dockBgAlpha: 0.92,
      dockBorder: '#FB7185', dockBorderAlpha: 0.38,
      dockActiveBg: '#FB7185', dockActiveAlpha: 0.18,
      text: '#FFF1F5', muted: '#C28DA3',
      accent: '#FB7185', accentFg: '#2B0611',
      secondary: '#2DD4BF', secondaryFg: '#03211D',
    },
  },
  {
    id: 'electric-orchid',
    name: 'Electric Orchid',
    badge: 'Holo Prism',
    category: 'NEBULA',
    radii: { cardPx: 18, btnPx: 12, pillPx: 999, fabPx: 16, dockPx: 22 },
    light: {
      bgBase: '#FAE8FF',
      glow1: '#FAE8FF', glow1Alpha: 1, glow1X: 0, glow1Y: 0,
      glow2: '#DBEAFE', glow2Alpha: 1, glow2X: 1, glow2Y: 1,
      bgType: 'LINEAR', linearAngleDeg: 150, linearMid: '#EDE9FE',
      surface: '#FFFFFF', surfaceAlpha: 0.82,
      surface2: '#FAE8FF', surface2Alpha: 0.74,
      border: '#C026D3', borderAlpha: 0.34,
      dockBg: '#FEF7FF', dockBgAlpha: 0.90,
      dockBorder: '#C026D3', dockBorderAlpha: 0.38,
      dockActiveBg: '#C026D3', dockActiveAlpha: 0.14,
      text: '#280933', muted: '#6F4685',
      accent: '#C026D3', accentFg: '#FFFFFF',
      secondary: '#2563EB', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#0F071A',
      glow1: '#E879F9', glow1Alpha: 0.24, glow1X: 0.18, glow1Y: 0.08,
      glow2: '#60A5FA', glow2Alpha: 0.22, glow2X: 0.85, glow2Y: 0.88,
      surface: '#1A0E2C', surfaceAlpha: 0.88,
      surface2: '#2A1648', surface2Alpha: 0.82,
      border: '#E879F9', borderAlpha: 0.36,
      dockBg: '#150B24', dockBgAlpha: 0.92,
      dockBorder: '#E879F9', dockBorderAlpha: 0.42,
      dockActiveBg: '#E879F9', dockActiveAlpha: 0.18,
      text: '#FDF4FF', muted: '#B892CC',
      accent: '#E879F9', accentFg: '#2B0633',
      secondary: '#60A5FA', secondaryFg: '#051833',
    },
  },
  {
    id: 'deep-horizon',
    name: 'Deep Horizon',
    badge: 'Dual Aurora',
    category: 'SOLAR',
    radii: { cardPx: 16, btnPx: 11, pillPx: 999, fabPx: 999, dockPx: 20 },
    light: {
      bgBase: '#ECFBFF',
      glow1: '#0891B2', glow1Alpha: 0.24, glow1X: 0.12, glow1Y: 0.10,
      glow2: '#F43F5E', glow2Alpha: 0.18, glow2X: 0.88, glow2Y: 0.85,
      surface: '#FFFFFF', surfaceAlpha: 0.84,
      surface2: '#CFFAFE', surface2Alpha: 0.74,
      border: '#0891B2', borderAlpha: 0.34,
      dockBg: '#F4FDFF', dockBgAlpha: 0.90,
      dockBorder: '#0891B2', dockBorderAlpha: 0.38,
      dockActiveBg: '#0891B2', dockActiveAlpha: 0.15,
      text: '#062530', muted: '#386878',
      accent: '#0891B2', accentFg: '#FFFFFF',
      secondary: '#E11D48', secondaryFg: '#FFFFFF',
    },
    dark: {
      bgBase: '#051017',
      glow1: '#22D3EE', glow1Alpha: 0.24, glow1X: 0.18, glow1Y: 0.08,
      glow2: '#FB7185', glow2Alpha: 0.20, glow2X: 0.86, glow2Y: 0.88,
      surface: '#0B1C26', surfaceAlpha: 0.88,
      surface2: '#122C3B', surface2Alpha: 0.82,
      border: '#22D3EE', borderAlpha: 0.34,
      dockBg: '#091720', dockBgAlpha: 0.92,
      dockBorder: '#22D3EE', dockBorderAlpha: 0.40,
      dockActiveBg: '#22D3EE', dockActiveAlpha: 0.18,
      text: '#ECFEFF', muted: '#80AFC2',
      accent: '#22D3EE', accentFg: '#032129',
      secondary: '#FB7185', secondaryFg: '#2B0611',
    },
  },
];

export function resolveSlateTheme(
  paletteId: string,
  themeMode: ThemeMode,
  highContrast: boolean,
): ResolvedSlateTheme {
  const preset = PresetSlateThemes.find((p) => p.id === paletteId) ?? PresetSlateThemes[0];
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
    if (p.bgType === 'LINEAR') {
      const stops = p.linearMid ? `${p.glow1}, ${p.linearMid}, ${p.glow2}` : `${p.glow1}, ${p.glow2}`;
      backgroundCss = `linear-gradient(${p.linearAngleDeg ?? 145}deg, ${stops})`;
    } else {
      const g1 = `radial-gradient(circle at ${Math.round(p.glow1X * 100)}% ${Math.round(p.glow1Y * 100)}%, ${hexWithAlpha(p.glow1, p.glow1Alpha)}, transparent 60%)`;
      const g2 = `radial-gradient(circle at ${Math.round(p.glow2X * 100)}% ${Math.round(p.glow2Y * 100)}%, ${hexWithAlpha(p.glow2, p.glow2Alpha)}, transparent 60%)`;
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
