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
