export type AppLanguage = 'BANGLA' | 'ENGLISH';

export type ThemeMode = 'LIGHT' | 'DARK' | 'SYSTEM';

export type SlateThemeCategory =
  | 'ALL' | 'MINIMAL' | 'CYBER' | 'AURORA' | 'NEBULA' | 'SOLAR' | 'PAPER' | 'AMOLED' | 'CUSTOM';

export type SaveMode = 'EDITABLE' | 'FLATTEN';

export type StylusButtonAction = 'ERASER' | 'LASSO' | 'NEXT_TOOL';

export type AppLockType = 'NONE' | 'PIN';

export type PenStyle =
  | 'BALLPOINT'
  | 'HARD_TIPPED'
  | 'FOUNTAIN'
  | 'PENCIL'
  | 'MARKER'
  | 'BRUSH'
  | 'CALLIGRAPHY';

export type HighlighterMode =
  | 'FREEHAND'
  | 'STRAIGHT'
  | 'TEXT_HIGHLIGHT'
  | 'UNDERLINE'
  | 'STRIKEOUT'
  | 'SQUIGGLY'
  | 'WAVE_UNDERLINE';

export type ShapeKind =
  | 'LINE'
  | 'ARROW'
  | 'DOUBLE_ARROW'
  | 'RECTANGLE'
  | 'ROUNDED_RECT'
  | 'SQUARE'
  | 'ROUNDED_SQUARE'
  | 'CIRCLE'
  | 'OVAL'
  | 'TRIANGLE'
  | 'RIGHT_TRIANGLE'
  | 'PENTAGON'
  | 'HEXAGON'
  | 'OCTAGON'
  | 'STAR'
  | 'HEART'
  | 'DIAMOND'
  | 'RHOMBUS'
  | 'TRAPEZOID'
  | 'PARALLELOGRAM'
  | 'CALLOUT'
  | 'CURVED_LINE'
  | 'BRACKET'
  | 'CHECKMARK'
  | 'CROSS';

export type StrokeDashStyle = 'SOLID' | 'DASHED' | 'DOTTED';

export type TextFontChoice =
  | 'ARIAL_SANS'
  | 'NOTO_SANS_BENGALI'
  | 'HIND_SILIGURI'
  | 'SOLAIMAN_STYLE'
  | 'PLUS_JAKARTA_SANS'
  | 'JETBRAINS_MONO';

export type TextAlignChoice = 'LEFT' | 'CENTER' | 'RIGHT';

export type TextVerticalAlign = 'TOP' | 'MIDDLE' | 'BOTTOM';

export type StampKind = 'APPROVED' | 'DRAFT' | 'CONFIDENTIAL' | 'IMPORTANT' | 'DATE';

export type PageSizeOption =
  | 'A2'
  | 'A3'
  | 'A4'
  | 'A5'
  | 'B5'
  | 'LETTER'
  | 'LEGAL'
  | 'TABLOID'
  | 'EXECUTIVE'
  | 'WIDESCREEN_16_9'
  | 'STANDARD_4_3';

export type PageOrientation = 'PORTRAIT' | 'LANDSCAPE';

export type PageTemplate =
  | 'BLANK'
  | 'RULED'
  | 'FOUR_LINE'
  | 'GRID'
  | 'GRAPH_FINE'
  | 'DOTTED'
  | 'ISOMETRIC'
  | 'CORNELL'
  | 'MUSIC_STAFF'
  | 'PLANNER_WEEKLY';

export type NotebookCoverStyle =
  | 'NONE'
  | 'CLASSIC_BLUE'
  | 'EMERALD_GRID'
  | 'AMBER_KRAFT'
  | 'MIDNIGHT_GOLD'
  | 'MINIMAL_IVORY';

export type PageBackgroundKind =
  | 'NONE'
  | 'SOLID_COLOR'
  | 'LINED'
  | 'GRID'
  | 'DOTTED'
  | 'CORNELL'
  | 'CHALKBOARD_GREEN'
  | 'CHALKBOARD_DARK'
  | 'MUSIC_STAFF'
  | 'CHEM_HEX'
  | 'PHYSICS_GRID'
  | 'MATH_COORDINATES'
  | 'ENGLISH_FOUR_LINE'
  | 'CUSTOM_IMAGE';

export interface PageBackgroundSpec {
  kind: PageBackgroundKind;
  colorArgb: number;
  imageDataUrl?: string | null;
}

export interface StrokePoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  pressure?: number;
  tilt?: number;
}

export type AnnotationType =
  | 'INK_STROKE'
  | 'HIGHLIGHTER'
  | 'TEXT_BOX'
  | 'STICKY_NOTE'
  | 'SHAPE'
  | 'IMAGE'
  | 'SIGNATURE'
  | 'STAMP'
  | 'STICKER'
  | 'INTERNAL_LINK'
  | 'VOICE_NOTE'
  | 'RESOURCE_OBJECT';

export interface PageAnnotation {
  id: string;
  pageIndex: number;
  type: AnnotationType;
  colorArgb: number;
  fillColorArgb?: number | null;
  strokeWidth: number;
  opacity: number;
  layerOrder: number;
  isLocked?: boolean;
  groupId?: string | null;
  createdAt: number;
  highlighterWaveAmplitude?: number;
  penStyle?: PenStyle;
  highlighterMode?: HighlighterMode;
  isSmooth?: boolean;
  points: StrokePoint[];
  // Bounding box normalized 0..1
  left: number;
  top: number;
  right: number;
  bottom: number;
  rotationDeg?: number;
  flipX?: boolean;
  flipY?: boolean;
  // Shape
  shapeKind?: ShapeKind;
  dashStyle?: StrokeDashStyle;
  fillOpacity?: number;
  showCenterPoint?: boolean;
  showIncircle?: boolean;
  showCircumcircle?: boolean;
  geometryDashStyle?: StrokeDashStyle;
  geometryColorArgb?: number | null;
  geometryStrokeWidth?: number | null;
  // Text / StickyNote / Stamp / Sticker / Link
  text: string;
  fontChoice?: TextFontChoice;
  fontSizeSp?: number;
  isBold?: boolean;
  isItalic?: boolean;
  isUnderline?: boolean;
  textAlign?: TextAlignChoice;
  textVerticalAlign?: TextVerticalAlign;
  textHighlightColorArgb?: number | null;
  boxBgColorArgb?: number | null;
  boxBgOpacity?: number;
  boxBorderColorArgb?: number | null;
  boxBorderWidth?: number;
  // Image / Signature / VoiceNote
  mediaDataUrl?: string | null;
  audioNoteId?: string | null;
  audioDurationMs?: number;
  cropLeft?: number;
  cropTop?: number;
  cropRight?: number;
  cropBottom?: number;
  imageBrightness?: number;
  imageContrast?: number;
  imageSaturation?: number;
  imageFilterName?: string;
  imageCornerRadiusDp?: number;
  imageBorderWidthDp?: number;
  imageBorderColorArgb?: number;
  // Stamp / Sticker
  stampKind?: StampKind | null;
  stickerIconName?: string | null;
  // Link
  targetDocumentId?: string | null;
  targetPageIndex?: number | null;
  targetUrl?: string | null;
  // Resource Object
  resourceId?: string | null;
}

export interface CustomPageSizeSpec {
  id: string;
  name: string;
  width: number;
  height: number;
  unit: 'mm' | 'px' | 'ratio';
}

export interface PageLayoutConfig {
  pageSize: PageSizeOption;
  orientation: PageOrientation;
  template: PageTemplate;
  pageColorArgb: number;
  customSizeWidthPt?: number | null;
  customSizeHeightPt?: number | null;
  customSizeLabel?: string | null;
}

export interface NormalizedSearchRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface PdfSearchHit {
  pageIndex: number;
  occurrenceInDoc: number;
  snippet: string;
  rects: NormalizedSearchRect[];
}

export interface PdfTocEntry {
  title: string;
  pageIndex: number;
  level: number;
}

export interface FolderEntity {
  id: string;
  name: string;
  parentId: string | null;
  colorHex: string;
  iconName: string;
  iconColorHex: string;
  isPinned: boolean;
  isLocked: boolean;
  createdAt: number;
  updatedAt: number;
}

export type DocumentOrigin = 'WORKSPACE' | 'OPEN_WITH' | 'IMPORTED';

export interface DocumentEntity {
  id: string;
  name: string;
  folderId: string | null;
  thumbDataUrl?: string | null;
  pageCount: number;
  sizeBytes: number;
  isFavorite: boolean;
  isReadOnly: boolean;
  lastOpenedPage: number;
  lastOpenedAt: number;
  notes: string;
  reminderAt: number | null;
  deletedAt: number | null;
  originType: DocumentOrigin;
  mimeType: string;
  canWriteBack: boolean;
  lastSavedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface BookmarkEntity {
  id: string;
  documentId: string;
  pageIndex: number;
  title: string;
  createdAt: number;
}

export interface TagEntity {
  id: string;
  name: string;
  colorHex: string;
}

export interface DocumentTagCrossRef {
  documentId: string;
  tagId: string;
}

export interface PenPresetEntity {
  id: string;
  name: string;
  tool: string;
  colorArgb: number;
  width: number;
  opacity: number;
  sortOrder: number;
}

export interface SavedSignatureEntity {
  id: string;
  name: string;
  imageDataUrl: string;
  createdAt: number;
}

export interface AudioNoteEntity {
  id: string;
  documentId: string;
  pageIndex: number;
  audioDataUrl: string;
  title: string;
  durationMs: number;
  createdAt: number;
}

export interface FlashcardEntity {
  id: string;
  documentId: string;
  pageIndex: number;
  question: string;
  answer: string;
  status: 'NEW' | 'KNOWN' | 'UNKNOWN';
  nextReviewAt: number;
  createdAt: number;
}

export interface VersionSnapshotEntity {
  id: string;
  documentId: string;
  annotationsJson: string;
  pageBackgroundsJson: string;
  pageCount: number;
  sizeBytes: number;
  label: string;
  createdAt: number;
}

export interface StudySessionEntity {
  id: string;
  documentId: string;
  dateKey: string; // yyyy-MM-dd
  pagesRead: number;
  durationSeconds: number;
  createdAt: number;
}

export interface PageOcrEntity {
  id: string; // `${documentId}:${pageIndex}`
  documentId: string;
  pageIndex: number;
  extractedText: string;
  updatedAt: number;
}

export interface GlobalSearchHit {
  document: DocumentEntity;
  pageIndex: number | null;
  matchSnippet: string;
  matchSource: 'TITLE' | 'OCR' | 'COMMENT' | 'TAG' | 'NOTE';
}

export type SortField = 'NAME' | 'DATE' | 'SIZE';
export type SortOrder = 'ASC' | 'DESC';
export type SmartFilter = 'NONE' | 'SYNCED' | 'EXTERNAL' | 'THIS_WEEK' | 'FAVORITES' | 'LARGE_FILES' | 'BY_TAG';

export type EditorTool =
  | 'SELECT'
  | 'PAN_READ'
  | 'PEN'
  | 'HIGHLIGHTER'
  | 'ERASER'
  | 'ERASER_STROKE'
  | 'ERASER_PIXEL'
  | 'TEXT_BOX'
  | 'STICKY_NOTE'
  | 'SHAPE'
  | 'LASSO_SELECT'
  | 'RECT_SELECT'
  | 'EYEDROPPER'
  | 'IMAGE'
  | 'SIGNATURE'
  | 'STAMP'
  | 'STICKER'
  | 'INTERNAL_LINK'
  | 'VOICE_NOTE'
  | 'LASER_POINTER';

export type PaletteTarget =
  | 'PEN'
  | 'HIGHLIGHTER'
  | 'LASER'
  | 'TEXT_COLOR'
  | 'TEXT_HIGHLIGHT'
  | 'TEXT_BG'
  | 'TEXT_BORDER'
  | 'SHAPE_STROKE'
  | 'SHAPE_FILL'
  | 'INSERT_ICON'
  | 'PAGE_COLOR';

export interface AppSettings {
  themeMode: ThemeMode;
  selectedPaletteId: string;
  __androidDesignV1?: boolean;
  __screenshotInterfaceV2?: boolean;
  highContrast: boolean;
  language: AppLanguage;
  defaultPenStyle: PenStyle;
  defaultPenColor: number;
  defaultPenWidth: number;
  defaultPenOpacity: number;
  saveMode: SaveMode;
  autoSaveEnabled: boolean;
  autoSaveIntervalSec: number;
  keepBackupBeforeReplace: boolean;
  palmRejection: boolean;
  stylusOnlyMode: boolean;
  stylusButtonAction: StylusButtonAction;
  handwritingSmoothing: boolean;
  scribbleToErase: boolean;
  shapeRecognition: boolean;
  oneHandedMode: boolean;
  leftHandedMode: boolean;
  largeButtonsMode: boolean;
  fontScale: number;
  uiScale: number;
  recycleBinDays: number;
  maxVersionHistory: number;
  appLockEnabled: boolean;
  pinHash: string;
  blockScreenshots: boolean;
  recentColors: number[];
  favoriteColors: number[];
  fitMergedPagesSameSize: boolean;
  pageBgColorArgb: number;
  canvasBgColorArgb: number | null;
  homeBgColorArgb: number | null;
  defaultPagePattern: PageTemplate;
  defaultPageSize: PageSizeOption;
  defaultPageOrientation: PageOrientation;
  customPageSizes: CustomPageSizeSpec[];
  editorFullscreen: boolean;
  verticalScrollMode: boolean;
  // Tool states
  hlMode: HighlighterMode;
  hlColorArgb: number;
  hlWidth: number;
  hlOpacity: number;
  hlWaveAmplitude: number;
  eraserIsPixel: boolean;
  eraserSize: number;
  erasePen: boolean;
  eraseHighlighter: boolean;
  eraseShape: boolean;
  eraseText: boolean;
  eraseImage: boolean;
  eraseSticker: boolean;
  eraseStickyNote: boolean;
  eraseLink: boolean;
  eraseStamp: boolean;
  eraseSignature: boolean;
  laserColorArgb: number;
  laserWidth: number;
  laserFadeSec: number;
  laserPointOnly: boolean;
  laserBlink: boolean;
  shapeKind: ShapeKind;
  shapeColorArgb: number;
  shapeFillArgb: number | null;
  shapeFillOpacity: number;
  shapeWidth: number;
  shapeDash: StrokeDashStyle;
  textFont: TextFontChoice;
  textSizeSp: number;
  textColorArgb: number;
  textBold: boolean;
  textItalic: boolean;
  textUnderline: boolean;
  textAlign: TextAlignChoice;
  textVerticalAlign: TextVerticalAlign;
  textHighlightColorArgb: number | null;
  textBoxBgArgb: number | null;
  textBoxBgOpacity: number;
  textBoxBorderColorArgb: number | null;
  textBoxBorderWidth: number;
  selectIsLasso: boolean;
  pageProportion: '16:9' | '4:3' | 'A4' | 'Letter';
  defaultBackgroundColorArgb: number;
  penPalette: number[];
  highlighterPalette: number[];
  laserPalette: number[];
  pageColorPalette: number[];
  // Blueprint customization (ThemeStoreModels)
  uiFont?: string; iconPack?: string; toolIconStyle?: string; surfaceStyle?: string;
  bgAnimation?: string; buttonStyle?: string; buttonShape?: string; borderStyle?: string;
  iconFrameShape?: string; folderStyle?: string; dockStyle?: string; soundProfile?: string;
  launcherIcon?: string; selectionRing?: string; topTabsMode?: string;
  cardRoundness?: number; buttonRoundness?: number; borderStroke?: number;
  toolbarRoundness?: number; glassBlur?: number; iconSlots?: Record<string,string>;
  limitedMode?: boolean; driveClientId?: string; recoveryKeyHash?: string;
}

export const ShapeGeometryRules = {
  isFixedAspectRatio(kind: ShapeKind): boolean {
    return [
      'CIRCLE',
      'SQUARE',
      'ROUNDED_SQUARE',
      'TRIANGLE',
      'PENTAGON',
      'HEXAGON',
      'OCTAGON',
      'STAR',
      'HEART',
      'DIAMOND',
      'RHOMBUS',
      'CHECKMARK',
    ].includes(kind);
  },
  supportsCenterPoint(kind: ShapeKind): boolean {
    return [
      'CIRCLE',
      'OVAL',
      'TRIANGLE',
      'RIGHT_TRIANGLE',
      'RECTANGLE',
      'ROUNDED_RECT',
      'SQUARE',
      'ROUNDED_SQUARE',
      'PENTAGON',
      'HEXAGON',
      'OCTAGON',
      'STAR',
      'HEART',
      'DIAMOND',
      'RHOMBUS',
    ].includes(kind);
  },
  supportsIncircle(kind: ShapeKind, normWidth = 1, normHeight = 1, pageAspect = 0.707): boolean {
    if (
      ['TRIANGLE', 'RIGHT_TRIANGLE', 'DIAMOND', 'RHOMBUS', 'SQUARE', 'ROUNDED_SQUARE', 'PENTAGON', 'HEXAGON', 'OCTAGON'].includes(
        kind,
      )
    ) {
      return true;
    }
    if (kind === 'RECTANGLE' || kind === 'ROUNDED_RECT') {
      const w = Math.abs(normWidth) * pageAspect;
      const h = Math.abs(normHeight);
      const mn = Math.min(w, h);
      const mx = Math.max(w, h);
      return mn > 1e-4 && mx <= mn * 1.15;
    }
    return false;
  },
  supportsCircumcircle(kind: ShapeKind): boolean {
    return [
      'TRIANGLE',
      'RIGHT_TRIANGLE',
      'RECTANGLE',
      'ROUNDED_RECT',
      'SQUARE',
      'ROUNDED_SQUARE',
      'PENTAGON',
      'HEXAGON',
      'OCTAGON',
    ].includes(kind);
  },
};

/* ==== Editor-adjacent port (Kotlin snapshot parity, additive) ==== */

/** Kotlin NoteCommentEntity (note_comments). pageIndex -1 = whole document. */
export interface NoteCommentEntity {
  id: string;
  documentId: string;
  pageIndex: number;
  authorName: string;
  body: string;
  mentions: string[];
  resolved?: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Kotlin DocumentLinkEntity. */
export interface DocumentLinkEntity {
  id: string;
  sourceDocumentId: string;
  targetDocumentId: string;
  pageIndex: number;
  label: string;
  createdAt: number;
}

/** Kotlin SmartFolderEntity. */
export interface SmartFolderEntity {
  id: string;
  name: string;
  tagId?: string | null;
  nameContains: string;
  favoritesOnly: boolean;
  sourceFormat?: string | null;
  createdAfter: number;
  createdAt: number;
}

export interface PenPresetEntity { penStyle?: PenStyle; }
export interface BookmarkEntity { colorHex?: string; note?: string; }
export interface SavedSignatureEntity { strokesJson?: string; }
export interface VersionSnapshotEntity { thumbnailDataUrl?: string | null; }

/** Kotlin TemplatePackManager.TemplateDefinition / TemplatePack. */
export interface NotebookTemplateDef {
  id: string;
  name: string;
  pageSize: PageSizeOption;
  orientation: PageOrientation;
  template: PageTemplate;
  coverStyle: NotebookCoverStyle;
  pageColorArgb: number;
  pageCount: number;
}
export interface TemplatePack {
  format: 'slate-template-pack-v1';
  name: string;
  templates: NotebookTemplateDef[];
  exportedAt: number;
}

export const PAGE_SIZE_CATALOG: Array<{ id: PageSizeOption; label: string; mm: [number, number] }> = [
  { id: 'A2', label: 'A2', mm: [420, 594] }, { id: 'A3', label: 'A3', mm: [297, 420] },
  { id: 'A4', label: 'A4', mm: [210, 297] }, { id: 'A5', label: 'A5', mm: [148, 210] },
  { id: 'B5', label: 'B5', mm: [176, 250] }, { id: 'LETTER', label: 'Letter', mm: [216, 279] },
  { id: 'LEGAL', label: 'Legal', mm: [216, 356] }, { id: 'TABLOID', label: 'Tabloid', mm: [279, 432] },
  { id: 'EXECUTIVE', label: 'Executive', mm: [184, 267] },
  { id: 'WIDESCREEN_16_9', label: 'Widescreen 16:9', mm: [190, 338] },
  { id: 'STANDARD_4_3', label: 'Standard 4:3', mm: [254, 338] },
];
export const COVER_CATALOG: Array<{ id: NotebookCoverStyle; label: string; hex: string }> = [
  { id: 'NONE', label: 'No cover', hex: '#ffffff' },
  { id: 'CLASSIC_BLUE', label: 'Classic Blue', hex: '#1c3d8f' },
  { id: 'EMERALD_GRID', label: 'Emerald Grid', hex: '#0d5947' },
  { id: 'AMBER_KRAFT', label: 'Amber Kraft', hex: '#ad7038' },
  { id: 'MIDNIGHT_GOLD', label: 'Midnight Gold', hex: '#141a2e' },
  { id: 'MINIMAL_IVORY', label: 'Minimal Ivory', hex: '#f7f2e6' },
];
export const PAGE_TEMPLATE_CATALOG: Array<{ id: PageTemplate; label: string }> = [
  'BLANK', 'RULED', 'FOUR_LINE', 'GRID', 'GRAPH_FINE', 'DOTTED',
  'ISOMETRIC', 'CORNELL', 'MUSIC_STAFF', 'PLANNER_WEEKLY',
].map((id) => ({ id: id as PageTemplate, label: id.replace(/_/g, ' ') }));

const argb = (hex: number) => (0xff000000 | hex) | 0;
export const BUILTIN_NOTEBOOK_TEMPLATES: NotebookTemplateDef[] = [
  { id: 'class-notes', name: 'Class Notes (Ruled A4)', pageSize: 'A4', orientation: 'PORTRAIT', template: 'RULED', coverStyle: 'CLASSIC_BLUE', pageColorArgb: argb(0xffffff), pageCount: 20 },
  { id: 'math-grid', name: 'Math Grid', pageSize: 'A4', orientation: 'PORTRAIT', template: 'GRAPH_FINE', coverStyle: 'EMERALD_GRID', pageColorArgb: argb(0xffffff), pageCount: 20 },
  { id: 'cornell-study', name: 'Cornell Study', pageSize: 'A4', orientation: 'PORTRAIT', template: 'CORNELL', coverStyle: 'MINIMAL_IVORY', pageColorArgb: argb(0xfaf8f5), pageCount: 20 },
  { id: 'bangla-four-line', name: 'Bangla / English Four Line', pageSize: 'A4', orientation: 'PORTRAIT', template: 'FOUR_LINE', coverStyle: 'AMBER_KRAFT', pageColorArgb: argb(0xffffff), pageCount: 20 },
  { id: 'weekly-planner', name: 'Weekly Planner', pageSize: 'A4', orientation: 'LANDSCAPE', template: 'PLANNER_WEEKLY', coverStyle: 'MIDNIGHT_GOLD', pageColorArgb: argb(0xffffff), pageCount: 12 },
  { id: 'music-staff', name: 'Music Staff', pageSize: 'A4', orientation: 'PORTRAIT', template: 'MUSIC_STAFF', coverStyle: 'NONE', pageColorArgb: argb(0xffffff), pageCount: 12 },
  { id: 'dot-journal', name: 'Dot Journal (B5)', pageSize: 'B5', orientation: 'PORTRAIT', template: 'DOTTED', coverStyle: 'EMERALD_GRID', pageColorArgb: argb(0xfef3c7), pageCount: 30 },
  { id: 'whiteboard-169', name: 'Whiteboard 16:9', pageSize: 'WIDESCREEN_16_9', orientation: 'LANDSCAPE', template: 'BLANK', coverStyle: 'NONE', pageColorArgb: argb(0xffffff), pageCount: 10 },
  { id: 'chem-hex', name: 'Chemistry Hex / Isometric', pageSize: 'A4', orientation: 'PORTRAIT', template: 'ISOMETRIC', coverStyle: 'CLASSIC_BLUE', pageColorArgb: argb(0xffffff), pageCount: 20 },
  { id: 'pocket-a5', name: 'Pocket Notebook (A5)', pageSize: 'A5', orientation: 'PORTRAIT', template: 'RULED', coverStyle: 'AMBER_KRAFT', pageColorArgb: argb(0xfaf8f5), pageCount: 40 },
];

/** Kotlin CamScannerFilter + ScanFilter merged. */
export type ScanFilterKind =
  | 'ORIGINAL' | 'MAGIC_PRO' | 'ENHANCE' | 'LIGHTEN' | 'NO_SHADOW'
  | 'BW' | 'ECO' | 'GRAYSCALE' | 'CONTRAST' | 'SHARPEN';
export const SCAN_FILTERS: Array<{ id: ScanFilterKind; label: string; css: string }> = [
  { id: 'ORIGINAL', label: 'Original', css: 'none' },
  { id: 'MAGIC_PRO', label: 'Magic Pro', css: 'contrast(135%) saturate(130%) brightness(106%)' },
  { id: 'ENHANCE', label: 'Enhance', css: 'contrast(120%) brightness(104%)' },
  { id: 'LIGHTEN', label: 'Lighten', css: 'brightness(118%) contrast(102%)' },
  { id: 'NO_SHADOW', label: 'No Shadow', css: 'brightness(112%) contrast(128%) saturate(70%)' },
  { id: 'BW', label: 'B&W', css: 'grayscale(100%) contrast(170%) brightness(108%)' },
  { id: 'ECO', label: 'Eco', css: 'grayscale(60%) contrast(125%) brightness(110%)' },
  { id: 'GRAYSCALE', label: 'Grayscale', css: 'grayscale(100%)' },
  { id: 'CONTRAST', label: 'Contrast', css: 'contrast(145%)' },
  { id: 'SHARPEN', label: 'Sharpen', css: 'contrast(118%) saturate(112%)' },
];
export type ScanAspectGuide = 'AUTO' | 'A4' | 'RATIO_4_3' | 'RATIO_16_9' | 'SQUARE';
export type ScanQualityPreset = 'HD' | 'FULL_HD' | 'MAX';
export const SCAN_QUALITY_MAX_DIM: Record<ScanQualityPreset, number> = { HD: 1440, FULL_HD: 2000, MAX: 2400 };

/** Kotlin VaultCryptoManager — web equivalent stores AES-GCM ciphertext only. */
export interface VaultItemEntity {
  id: string;
  name: string;
  kind: 'document' | 'text' | 'file';
  documentId?: string | null;
  mimeType: string;
  /** base64 AES-GCM ciphertext (iv prepended in cipherBlobB64 via vault helpers) */
  cipherB64: string;
  ivB64: string;
  saltB64: string;
  sizeBytes: number;
  createdAt: number;
  updatedAt: number;
}
export interface RecordingEntity {
  id: string;
  documentId?: string | null;
  title: string;
  kind: 'canvas-video' | 'audio';
  mimeType: string;
  dataUrl: string;
  durationMs: number;
  chapters: Array<{ label: string; atMs: number }>;
  createdAt: number;
}
export type RecordingQualityPreset = 'SD_480' | 'HD_720' | 'FHD_1080';
export interface WorkspaceFolderInfo { name: string; connected: boolean; via: 'native' | 'file-system-access' | 'none'; }
export interface ScheduledReminder { id: string; title: string; body: string; atMs: number; documentId?: string | null; }

/** Additive settings (Kotlin SettingsRepository fields not yet in web). All optional for back-compat. */
export interface AppSettings {
  appLockType?: AppLockType;
  pinSalt?: string;
  biometricEnabled?: boolean;
  vaultEnabled?: boolean;
  vaultSalt?: string;
  vaultVerifier?: string; // AES-GCM of known plaintext, proves password without storing it
  secureLockTimeoutSec?: number;
  autoBackupEnabled?: boolean;
  wifiOnlyCloudSync?: boolean;
  workspaceFolderName?: string;
  workspacePromptDismissed?: boolean;
  onboardingCompleted?: boolean;
  overlayEnabled?: boolean;
  overlayPenColorArgb?: number;
  overlayPenWidth?: number;
  notificationsEnabled?: boolean;
  calendarRemindersEnabled?: boolean;
  recordingQuality?: RecordingQualityPreset;
  recordingMicEnabled?: boolean;
  scannerDefaultFilter?: ScanFilterKind;
  scannerQuality?: ScanQualityPreset;
  scannerAspectGuide?: ScanAspectGuide;
  defaultCoverStyle?: NotebookCoverStyle;
  incrementalAutoSaveEnabled?: boolean;
  touchDebugOverlay?: boolean;
  lastToolName?: string;
}
