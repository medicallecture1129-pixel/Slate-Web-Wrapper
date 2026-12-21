import { AppLanguage } from '../types/models';

const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBanglaDigits(n: number | string): string {
  return String(n)
    .split('')
    .map((ch) => (ch >= '0' && ch <= '9' ? BANGLA_DIGITS[Number(ch)] : ch))
    .join('');
}

export interface AppStrings {
  appName: string;
  tagline: string;
  navHome: string;
  navRecent: string;
  navFavorites: string;
  navSettings: string;
  homeTitle: string;
  searchPlaceholder: string;
  smartFolders: string;
  smartThisWeek: string;
  filterAll: string;
  filterSynced: string;
  filterExternal: string;
  smartFavorites: string;
  smartLargeFiles: string;
  smartByTag: string;
  recycleBin: string;
  folders: string;
  files: string;
  emptyFolderTitle: string;
  emptyFolderHint: string;
  newFolder: string;
  importPdf: string;
  newBlankPdf: string;
  pdfFromImages: string;
  scanDocument: string;
  sortName: string;
  sortDate: string;
  sortSize: string;
  ascending: string;
  descending: string;
  gridView: string;
  listView: string;
  selectedCount: (count: number) => string;
  pagesCount: (count: number) => string;
  rename: string;
  move: string;
  copy: string;
  delete: string;
  duplicate: string;
  favorite: string;
  unfavorite: string;
  share: string;
  mergePdfs: string;
  splitPdf: string;
  compressPdf: string;
  protectPdf: string;
  unlockPdf: string;
  exportImages: string;
  printPdf: string;
  versionHistory: string;
  pinFolder: string;
  unpinFolder: string;
  lockFolder: string;
  unlockFolder: string;
  changeColor: string;
  tagsAndNotes: string;
  setReminder: string;
  duplicateCheck: string;
  restore: string;
  deleteForever: string;
  emptyRecycleBin: string;
  cancel: string;
  confirm: string;
  save: string;
  create: string;
  close: string;
  undo: string;
  redo: string;
  ok: string;
  saveSuccessInternal: string;
  saveAsCopy: string;
  readOnlyMode: string;
  nightMode: string;
  presentationMode: string;
  splitScreenMode: string;
  addPdfMerge: string;
  goToPage: string;
  bookmarksAndToc: string;
  searchInPdf: string;
  studySummary: string;
  flashcards: string;
  aiAssistant: string;
  ocrPage: string;
  audioNotes: string;
  voiceTyping: string;
  ruler: string;
  protractor: string;
  gridSnap: string;
  shapeRecognition: string;
  palmRejection: string;
  stylusOnly: string;
  pageProperties: string;
  clearPage: string;
  clearDocument: string;
  crashRecoveryTitle: string;
  crashRecoveryMessage: string;
  recoverDraft: string;
  discardDraft: string;
  thumbnailSidebar: string;
  addPageBefore: string;
  addPageAfter: string;
  addPageEnd: string;
  importPdfHere: string;
  duplicatePage: string;
  rotate90: string;
  rotate180: string;
  rotate270: string;
  exportPage: string;
  addBookmark: string;
  copyPage: string;
  cutPage: string;
  pastePage: string;
  deletePagesConfirm: (count: number) => string;
  cannotDeleteLastPage: string;
  selectAll: string;
  deselectAll: string;
  invertSelection: string;
  extractPdf: string;
  aiConsentTitle: string;
  aiConsentDesc: string;
  aiAllowAndSend: string;
  aiSummarize: string;
  aiTranslateBnEn: string;
  aiExplainSimple: string;
  aiGenerateMcq: string;
  aiOfflineNotice: string;
  settingsTitle: string;
  themeSection: string;
  themeLight: string;
  themeDark: string;
  themeSystem: string;
  highContrast: string;
  languageLabel: string;
  editorDefaults: string;
  saveModeLabel: string;
  saveModeEditable: string;
  saveModeFlatten: string;
  autoSaveLabel: string;
  keepBackupOnReplace: string;
  stylusSection: string;
  handwritingSmoothing: string;
  scribbleToErase: string;
  oneHandedAndAccess: string;
  oneHandedMode: string;
  leftHandedMode: string;
  largeButtonsMode: string;
  storageAndBackup: string;
  clearCache: string;
  recycleRetention: string;
  backupZipExport: string;
  restoreZipImport: string;
  appLockSection: string;
  enableAppLock: string;
  blockScreenshots: string;
  recentFiles: string;
  studyProgress: string;
  pomodoroTimer: string;
  startTimer: string;
  pauseTimer: string;
  resetTimer: string;
  knowIt: string;
  dontKnow: string;
  flipCard: string;
  lockPromptTitle: string;
  enterPin: string;
  wrongPin: string;
  moreOptions: string;
  newWhiteboard: string;
  backgroundPanelTitle: string;
  treasureBoxTitle: string;
  whiteboardMode: string;
  colorBoardTitle: string;
  unsavedExitTitle: string;
  unsavedExitMessage: string;
  importingFileWait: string;
  readAloudTts: string;
  saveStatusSaved: string;
  saveStatusSaving: string;
  saveStatusUnsaved: string;
  saveStatusFailed: string;
  sendToDevice: string;
  fullscreenModeLabel: string;
  fillOpacityLabel: string;
  borderWidthLabel: string;
  textHighlightLabel: string;
  boxBackgroundLabel: string;
  boxBorderLabel: string;
  centerPointLabel: string;
  incircleLabel: string;
  circumcircleLabel: string;
  cropImageLabel: string;
  applyCropLabel: string;
  pointOnlyLabel: string;
  fadeDurationLabel: string;
  eraserFilterPen: string;
  eraserFilterHighlighter: string;
  eraserFilterShape: string;
  eraserFilterText: string;
  laserPointerLabel: string;
  pageLayoutTitle: string;
  pageColorLabel: string;
  pageSizeLabel: string;
  pageOrientationLabel: string;
  pageTemplateLabel: string;
  bringForward: string;
  sendBackward: string;
  flipHorizontal: string;
  flipVertical: string;
  eraserFilterImage: string;
  eraserFilterSticker: string;
  eraserFilterStickyNote: string;
  eraserFilterLink: string;
  eraserFilterStamp: string;
  eraserFilterSignature: string;
  doneLabel: string;
  overallOpacityLabel: string;
  searchMatchCounter: (cur: number, total: number) => string;
  exportLabel: string;
  fitPageToScreen: string;
  voiceNoteLabel: string;
  blinkLabel: string;
  withNotesLabel: string;
  originalOnlyLabel: string;
  classRecordingLabel: string;
  waveHeightLabel: string;
  customSizeLabel: string;
  designThemeLabel: string;
  themeCatAll: string;
  themeCatCyber: string;
  themeCatAurora: string;
  themeCatNebula: string;
  themeCatSolar: string;
  themeCatMinimal: string;
  themeCatPaper: string;
  themeCatAmoled: string;
  activeThemeBadge: string;
}

export const BanglaStrings: AppStrings = {
  appName: 'SLATE',
  tagline: 'WRITE EVERYTHING • অফলাইন বাংলা + English স্টুডিও',
  navHome: 'হোম',
  navRecent: 'সাম্প্রতিক',
  navFavorites: 'ফেভারিট',
  navSettings: 'সেটিংস',
  homeTitle: 'ফাইলসমূহ',
  searchPlaceholder: 'ফাইল, PDF টেক্সট, ট্যাগ বা নোট খুঁজুন...',
  smartFolders: 'স্মার্ট ফোল্ডার',
  smartThisWeek: 'এই সপ্তাহে খোলা',
  filterAll: 'All',
  filterSynced: 'Synced',
  filterExternal: 'External',
  smartFavorites: 'ফেভারিট',
  smartLargeFiles: 'বড় ফাইল',
  smartByTag: 'ট্যাগ অনুযায়ী',
  recycleBin: 'রিসাইকেল বিন',
  folders: 'ফোল্ডারসমূহ',
  files: 'PDF ফাইলসমূহ',
  emptyFolderTitle: 'এখানে কোনো ফাইল বা ফোল্ডার নেই',
  emptyFolderHint: 'নতুন নোটবুক, হোয়াইটবোর্ড, স্ক্যান বা PDF/ছবি/Word/PPT খুলতে + বাটনে ক্লিক করুন',
  newFolder: 'নতুন ফোল্ডার',
  importPdf: 'ফাইল খুলুন (PDF / ছবি / Word / PPT / .slate)',
  newBlankPdf: 'নতুন ফাঁকা PDF / নোটবুক',
  pdfFromImages: 'ছবি থেকে নতুন PDF',
  scanDocument: 'স্ক্যান থেকে PDF',
  sortName: 'নাম',
  sortDate: 'তারিখ',
  sortSize: 'সাইজ',
  ascending: 'ঊর্ধ্বক্রম',
  descending: 'নিম্নক্রম',
  gridView: 'গ্রিড ভিউ',
  listView: 'লিস্ট ভিউ',
  selectedCount: (count) => `${toBanglaDigits(count)}টি নির্বাচিত`,
  pagesCount: (count) => `${toBanglaDigits(count)} পৃষ্ঠা`,
  rename: 'রিনেম',
  move: 'মুভ',
  copy: 'কপি',
  delete: 'ডিলিট',
  duplicate: 'ডুপ্লিকেট',
  favorite: 'ফেভারিট করুন',
  unfavorite: 'ফেভারিট সরান',
  share: 'শেয়ার / ডাউনলোড',
  mergePdfs: 'মার্জ করুন',
  splitPdf: 'ভাগ করুন (Split)',
  compressPdf: 'কম্প্রেস',
  protectPdf: 'পাসওয়ার্ড প্রোটেক্ট',
  unlockPdf: 'পাসওয়ার্ড আনলক',
  exportImages: 'ছবি এক্সপোর্ট (PNG/JPG)',
  printPdf: 'প্রিন্ট',
  versionHistory: 'সংস্করণ ইতিহাস',
  pinFolder: 'পিন করুন',
  unpinFolder: 'আনপিন করুন',
  lockFolder: 'ফোল্ডার লক',
  unlockFolder: 'লক সরান',
  changeColor: 'রঙ পরিবর্তন',
  tagsAndNotes: 'ট্যাগ ও নোট',
  setReminder: 'রিমাইন্ডার',
  duplicateCheck: 'ডুপ্লিকেট চেক',
  restore: 'রিস্টোর',
  deleteForever: 'স্থায়ীভাবে ডিলিট',
  emptyRecycleBin: 'বিন খালি করুন',
  cancel: 'বাতিল',
  confirm: 'নিশ্চিত করুন',
  save: 'সেভ',
  create: 'তৈরি করুন',
  close: 'বন্ধ',
  undo: 'আনডু',
  redo: 'রিডু',
  ok: 'ঠিক আছে',
  saveSuccessInternal: 'অ্যাপে সেভ হয়েছে',
  saveAsCopy: 'কপি ডাউনলোড',
  readOnlyMode: 'Read-Only লক',
  nightMode: 'নাইট মোড',
  presentationMode: 'প্রেজেন্টেশন মোড',
  splitScreenMode: 'স্প্লিট স্ক্রিন',
  addPdfMerge: 'PDF যোগ / মার্জ',
  goToPage: 'পেজে যান',
  bookmarksAndToc: 'বুকমার্ক ও সূচিপত্র',
  searchInPdf: 'PDF-এ খুঁজুন',
  studySummary: 'স্টাডি সামারি',
  flashcards: 'ফ্ল্যাশকার্ড',
  aiAssistant: 'AI / স্টাডি সহায়তা',
  ocrPage: 'OCR টেক্সট রূপান্তর',
  audioNotes: 'অডিও নোট',
  voiceTyping: 'বাংলা ভয়েস টাইপিং',
  ruler: 'রুলার',
  protractor: 'প্রটেক্টর',
  gridSnap: 'গ্রিড ও স্ন্যাপ',
  shapeRecognition: 'অটো শেপ রিকগনিশন',
  palmRejection: 'পাম রিজেকশন',
  stylusOnly: 'শুধু স্টাইলাস মোড',
  pageProperties: 'পেজ প্রপার্টি',
  clearPage: 'এই পেজ মুছুন',
  clearDocument: 'পুরো ডকুমেন্টের অ্যানোটেশন মুছুন',
  crashRecoveryTitle: 'অসেভড কাজ পাওয়া গেছে',
  crashRecoveryMessage: 'আগের সেশনে কিছু অসেভড অ্যানোটেশন ছিল। সেগুলো কি পুনরুদ্ধার করতে চান?',
  recoverDraft: 'পুনরুদ্ধার করুন',
  discardDraft: 'বাদ দিন',
  thumbnailSidebar: 'থাম্বনেইল সাইডবার',
  addPageBefore: 'আগে ফাঁকা পেজ যোগ',
  addPageAfter: 'পরে ফাঁকা পেজ যোগ',
  addPageEnd: 'শেষে ফাঁকা পেজ যোগ',
  importPdfHere: 'এখানে অন্য PDF যোগ',
  duplicatePage: 'পেজ ডুপ্লিকেট',
  rotate90: '৯০° ঘোরান',
  rotate180: '১৮০° ঘোরান',
  rotate270: '২৭০° ঘোরান',
  exportPage: 'এই পেজ এক্সপোর্ট',
  addBookmark: 'বুকমার্ক যোগ',
  copyPage: 'পেজ কপি',
  cutPage: 'পেজ কাট',
  pastePage: 'পেজ পেস্ট',
  deletePagesConfirm: (count) => `${toBanglaDigits(count)}টি পেজ ডিলিট হবে। আপনি কি নিশ্চিত?`,
  cannotDeleteLastPage: 'শেষ একটি পেজ ডিলিট করা যাবে না।',
  selectAll: 'সব নির্বাচন',
  deselectAll: 'নির্বাচন বাতিল',
  invertSelection: 'উল্টো নির্বাচন',
  extractPdf: 'নতুন PDF এক্সট্র্যাক্ট',
  aiConsentTitle: 'অফলাইন স্টাডি সহায়তা ও গোপনীয়তা',
  aiConsentDesc: 'সব তথ্য আপনার ব্রাউজারেই অফলাইনে প্রক্রিয়াজাত হয়।',
  aiAllowAndSend: 'চালু করুন',
  aiSummarize: 'সারসংক্ষেপ',
  aiTranslateBnEn: 'বাংলা ↔ ইংরেজি অনুবাদ',
  aiExplainSimple: 'সহজ ব্যাখ্যা',
  aiGenerateMcq: 'MCQ প্রশ্ন তৈরি',
  aiOfflineNotice: 'সব স্টাডি সহায়তা অফলাইনেই কাজ করে।',
  settingsTitle: 'সেটিংস',
  themeSection: 'থিম ও ভাষা',
  themeLight: 'লাইট',
  themeDark: 'ডার্ক',
  themeSystem: 'সিস্টেম',
  highContrast: 'হাই-কন্ট্রাস্ট থিম',
  languageLabel: 'অ্যাপের ভাষা',
  editorDefaults: 'এডিটর ও সেভ সেটিংস',
  saveModeLabel: 'অ্যানোটেশন সেভ মোড',
  saveModeEditable: 'Editable (স্ট্যান্ডার্ড অবজেক্ট)',
  saveModeFlatten: 'Flatten (পেজের সাথে মিশিয়ে ফেলা)',
  autoSaveLabel: 'অটো-সেভ',
  keepBackupOnReplace: 'মূল ফাইল রিপ্লেসের আগে ব্যাকআপ রাখুন',
  stylusSection: 'স্টাইলাস ও লেখা',
  handwritingSmoothing: 'হাতের লেখা স্মুথিং',
  scribbleToErase: 'আঁচড় কেটে মোছা (Scribble to Erase)',
  oneHandedAndAccess: 'একহাতে ব্যবহার ও অ্যাক্সেসিবিলিটি',
  oneHandedMode: 'একহাতে ব্যবহার মোড (নিচে টুলবার)',
  leftHandedMode: 'বাম-হাতি লেআউট',
  largeButtonsMode: 'বড় বাটন মোড',
  storageAndBackup: 'স্টোরেজ, ক্যাশ ও ব্যাকআপ',
  clearCache: 'ক্যাশ পরিষ্কার করুন',
  recycleRetention: 'রিসাইকেল বিন সময়সীমা',
  backupZipExport: 'সম্পূর্ণ ZIP ব্যাকআপ এক্সপোর্ট',
  restoreZipImport: 'ZIP ব্যাকআপ থেকে রিস্টোর',
  appLockSection: 'নিরাপত্তা ও অ্যাপ লক',
  enableAppLock: 'অ্যাপ লক (৪-সংখ্যার পিন)',
  blockScreenshots: 'স্ক্রিনশট প্রিভিউ সুরক্ষা',
  recentFiles: 'সাম্প্রতিক ফাইল',
  studyProgress: 'পড়ার অগ্রগতি ও সাপ্তাহিক রিপোর্ট',
  pomodoroTimer: 'পোমোডোরো স্টাডি টাইমার',
  startTimer: 'শুরু',
  pauseTimer: 'বিরতি',
  resetTimer: 'রিসেট',
  knowIt: 'জানি',
  dontKnow: 'জানি না',
  flipCard: 'কার্ড ঘোরান',
  lockPromptTitle: 'SLATE লক করা আছে',
  enterPin: 'পিন দিন',
  wrongPin: 'ভুল পিন, আবার চেষ্টা করুন',
  moreOptions: 'আরও অপশন',
  newWhiteboard: 'নতুন হোয়াইটবোর্ড (MozaBook 16:9)',
  backgroundPanelTitle: 'ব্যাকগ্রাউন্ড',
  treasureBoxTitle: 'ট্রেজার বক্স',
  whiteboardMode: 'হোয়াইটবোর্ড মোড',
  colorBoardTitle: 'কালার বোর্ড',
  unsavedExitTitle: 'বর্তমান ফাইল সেভ করা হয়নি',
  unsavedExitMessage: 'বর্তমান ফাইলের পরিবর্তন সেভ করা হয়নি, সেভ করবেন?',
  importingFileWait: 'ফাইল ইমপোর্ট হচ্ছে...',
  readAloudTts: 'পড়ে শোনান (TTS)',
  saveStatusSaved: 'সেভ হয়েছে',
  saveStatusSaving: 'সেভ হচ্ছে...',
  saveStatusUnsaved: 'অসংরক্ষিত পরিবর্তন',
  saveStatusFailed: 'সেভ ব্যর্থ',
  sendToDevice: 'এডিটেবল নোটবুক (.slate) এক্সপোর্ট',
  fullscreenModeLabel: 'ফুলস্ক্রিন মোড',
  fillOpacityLabel: 'ভরাট স্বচ্ছতা',
  borderWidthLabel: 'বর্ডার প্রস্থ',
  textHighlightLabel: 'টেক্সট হাইলাইট',
  boxBackgroundLabel: 'বক্স ব্যাকগ্রাউন্ড',
  boxBorderLabel: 'বক্স বর্ডার',
  centerPointLabel: 'কেন্দ্রবিন্দু',
  incircleLabel: 'অন্তরবৃত্ত',
  circumcircleLabel: 'পরিবৃত্ত',
  cropImageLabel: 'ছবি ক্রপ করুন',
  applyCropLabel: 'ক্রপ প্রয়োগ করুন',
  pointOnlyLabel: 'লেজার ট্রেইল',
  fadeDurationLabel: 'মিলিয়ে যাওয়ার সময়',
  eraserFilterPen: 'কলম',
  eraserFilterHighlighter: 'হাইলাইটার',
  eraserFilterShape: 'আকৃতি',
  eraserFilterText: 'টেক্সট',
  laserPointerLabel: 'লেজার পয়েন্টার',
  pageLayoutTitle: 'পেজ লেআউট',
  pageColorLabel: 'পেজের রঙ',
  pageSizeLabel: 'পেজের সাইজ',
  pageOrientationLabel: 'ওরিয়েন্টেশন',
  pageTemplateLabel: 'পেজের টেম্পলেট',
  bringForward: 'এক ধাপ সামনে',
  sendBackward: 'এক ধাপ পেছনে',
  flipHorizontal: 'আনুভূমিক ফ্লিপ (H)',
  flipVertical: 'উল্লম্ব ফ্লিপ (V)',
  eraserFilterImage: 'ছবি',
  eraserFilterSticker: 'স্টিকার',
  eraserFilterStickyNote: 'স্টিকি নোট',
  eraserFilterLink: 'লিংক',
  eraserFilterStamp: 'স্ট্যাম্প',
  eraserFilterSignature: 'স্বাক্ষর',
  doneLabel: 'সম্পন্ন',
  overallOpacityLabel: 'স্বচ্ছতা (Opacity)',
  searchMatchCounter: (cur, total) => `${toBanglaDigits(cur)} / ${toBanglaDigits(total)}`,
  exportLabel: 'এক্সপোর্ট / ডাউনলোড',
  fitPageToScreen: 'স্ক্রিনে ফিট করুন',
  voiceNoteLabel: 'ভয়েস নোট',
  blinkLabel: 'ব্লিঙ্ক (Blink)',
  withNotesLabel: 'নোটসহ (With Notes)',
  originalOnlyLabel: 'নোট ছাড়া (Original)',
  classRecordingLabel: 'ক্লাস রেকর্ডিং',
  waveHeightLabel: 'ঢেউয়ের উচ্চতা',
  customSizeLabel: 'কাস্টম সাইজ',
  designThemeLabel: 'অ্যাপ থিম ও অরোরা স্টাইল (১৮টি)',
  themeCatAll: 'সব (৮)',
  themeCatCyber: 'সাইবার',
  themeCatAurora: 'অরোরা',
  themeCatNebula: 'নেবুলা',
  themeCatSolar: 'সোলার',
  themeCatMinimal: 'মিনিমাল',
  themeCatPaper: 'পেপার',
  themeCatAmoled: 'অ্যামোলেড',
  activeThemeBadge: 'সক্রিয়',
};

export const EnglishStrings: AppStrings = {
  appName: 'SLATE',
  tagline: 'WRITE EVERYTHING • Offline Bangla + English Studio',
  navHome: 'Home',
  navRecent: 'Recent',
  navFavorites: 'Favorites',
  navSettings: 'Settings',
  homeTitle: 'Files',
  searchPlaceholder: 'Search files, PDF text, tags, notes...',
  smartFolders: 'Smart Folders',
  smartThisWeek: 'Opened This Week',
  filterAll: 'All',
  filterSynced: 'Synced',
  filterExternal: 'External',
  smartFavorites: 'Favorites',
  smartLargeFiles: 'Large Files',
  smartByTag: 'By Tag',
  recycleBin: 'Recycle Bin',
  folders: 'Folders',
  files: 'PDF Documents',
  emptyFolderTitle: 'Nothing here yet',
  emptyFolderHint: 'Tap + to create a notebook, whiteboard, scan, or open a PDF, Image, Word, PPT, or .slate file',
  newFolder: 'New Folder',
  importPdf: 'Open File (PDF / Image / Word / PPT / .slate)',
  newBlankPdf: 'New Blank PDF / Notebook',
  pdfFromImages: 'PDF from Images',
  scanDocument: 'Scan Document to PDF',
  sortName: 'Name',
  sortDate: 'Date',
  sortSize: 'Size',
  ascending: 'Ascending',
  descending: 'Descending',
  gridView: 'Grid View',
  listView: 'List View',
  selectedCount: (count) => `${count} selected`,
  pagesCount: (count) => `${count} pages`,
  rename: 'Rename',
  move: 'Move',
  copy: 'Copy',
  delete: 'Delete',
  duplicate: 'Duplicate',
  favorite: 'Add to Favorites',
  unfavorite: 'Remove Favorite',
  share: 'Download / Export',
  mergePdfs: 'Merge PDFs',
  splitPdf: 'Split PDF',
  compressPdf: 'Compress',
  protectPdf: 'Metadata Lock',
  unlockPdf: 'Unlock',
  exportImages: 'Export Images (PNG/JPG)',
  printPdf: 'Print',
  versionHistory: 'Version History',
  pinFolder: 'Pin to Top',
  unpinFolder: 'Unpin',
  lockFolder: 'Lock Folder',
  unlockFolder: 'Unlock Folder',
  changeColor: 'Change Color',
  tagsAndNotes: 'Tags & Notes',
  setReminder: 'Set Reminder',
  duplicateCheck: 'Duplicate Check',
  restore: 'Restore',
  deleteForever: 'Delete Permanently',
  emptyRecycleBin: 'Empty Bin',
  cancel: 'Cancel',
  confirm: 'Confirm',
  save: 'Save',
  create: 'Create',
  close: 'Close',
  undo: 'Undo',
  redo: 'Redo',
  ok: 'OK',
  saveSuccessInternal: 'Saved in studio library',
  saveAsCopy: 'Download Copy',
  readOnlyMode: 'Read-Only Lock',
  nightMode: 'Night Mode',
  presentationMode: 'Presentation Mode',
  splitScreenMode: 'Split Screen',
  addPdfMerge: 'Add / Merge PDF',
  goToPage: 'Go to Page',
  bookmarksAndToc: 'Bookmarks & TOC',
  searchInPdf: 'Search in PDF',
  studySummary: 'Study Summary',
  flashcards: 'Flashcards',
  aiAssistant: 'Study Assistant',
  ocrPage: 'OCR Text Recognition',
  audioNotes: 'Audio Notes',
  voiceTyping: 'Bangla Voice Typing',
  ruler: 'Ruler',
  protractor: 'Protractor',
  gridSnap: 'Grid & Snap',
  shapeRecognition: 'Auto Shape Recognition',
  palmRejection: 'Palm Rejection',
  stylusOnly: 'Stylus-Only Mode',
  pageProperties: 'Page Properties',
  clearPage: 'Clear Current Page',
  clearDocument: 'Clear All Annotations',
  crashRecoveryTitle: 'Unsaved Work Found',
  crashRecoveryMessage: 'Unsaved annotations were recovered from your last session. Would you like to restore them?',
  recoverDraft: 'Recover',
  discardDraft: 'Discard',
  thumbnailSidebar: 'Thumbnail Sidebar',
  addPageBefore: 'Add Blank Page Before',
  addPageAfter: 'Add Blank Page After',
  addPageEnd: 'Add Blank Page at End',
  importPdfHere: 'Insert PDF Here',
  duplicatePage: 'Duplicate Page',
  rotate90: 'Rotate 90°',
  rotate180: 'Rotate 180°',
  rotate270: 'Rotate 270°',
  exportPage: 'Export Page',
  addBookmark: 'Add Bookmark',
  copyPage: 'Copy Page',
  cutPage: 'Cut Page',
  pastePage: 'Paste Page',
  deletePagesConfirm: (count) => `Delete ${count} page(s)? You can undo right after.`,
  cannotDeleteLastPage: 'Cannot delete the last remaining page (a PDF cannot be empty).',
  selectAll: 'Select All',
  deselectAll: 'Deselect All',
  invertSelection: 'Invert Selection',
  extractPdf: 'Extract New PDF',
  aiConsentTitle: 'Offline Study Assistant Privacy',
  aiConsentDesc: 'Processed 100% locally in your browser.',
  aiAllowAndSend: 'Enable Tools',
  aiSummarize: 'Summarize',
  aiTranslateBnEn: 'Translate BN ↔ EN',
  aiExplainSimple: 'Explain Simply',
  aiGenerateMcq: 'Generate MCQs',
  aiOfflineNotice: 'Offline study tools are ready to use.',
  settingsTitle: 'Settings',
  themeSection: 'Appearance & Language',
  themeLight: 'Light',
  themeDark: 'Dark',
  themeSystem: 'System',
  highContrast: 'High-Contrast Theme',
  languageLabel: 'App Language',
  editorDefaults: 'Editor & Save Behavior',
  saveModeLabel: 'Annotation Save Mode',
  saveModeEditable: 'Editable (Standard PDF Objects)',
  saveModeFlatten: 'Flatten (Burned into Pages)',
  autoSaveLabel: 'Auto-Save',
  keepBackupOnReplace: 'Keep version snapshot before replacing',
  stylusSection: 'Stylus & Handwriting',
  handwritingSmoothing: 'Handwriting Smoothing',
  scribbleToErase: 'Scribble to Erase',
  oneHandedAndAccess: 'One-Handed & Accessibility',
  oneHandedMode: 'One-Handed Mode (Bottom Bar)',
  leftHandedMode: 'Left-Handed Layout',
  largeButtonsMode: 'Large Buttons Mode',
  storageAndBackup: 'Storage, Cache & Backup',
  clearCache: 'Clear Render Cache',
  recycleRetention: 'Recycle Bin Retention',
  backupZipExport: 'Export Full ZIP Backup',
  restoreZipImport: 'Restore from ZIP Backup',
  appLockSection: 'Security & App Lock',
  enableAppLock: 'App Lock (4-Digit PIN)',
  blockScreenshots: 'Privacy Screen Guard',
  recentFiles: 'Recent Files',
  studyProgress: 'Study Progress & Weekly Report',
  pomodoroTimer: 'Pomodoro Study Timer',
  startTimer: 'Start',
  pauseTimer: 'Pause',
  resetTimer: 'Reset',
  knowIt: 'Know It',
  dontKnow: "Don't Know",
  flipCard: 'Flip Card',
  lockPromptTitle: 'SLATE is Locked',
  enterPin: 'Enter 4-Digit PIN',
  wrongPin: 'Incorrect PIN, try again',
  moreOptions: 'More Options',
  newWhiteboard: 'New Whiteboard (MozaBook 16:9)',
  backgroundPanelTitle: 'Background',
  treasureBoxTitle: 'Treasure Box',
  whiteboardMode: 'Whiteboard Mode',
  colorBoardTitle: 'Color Board',
  unsavedExitTitle: 'Unsaved Changes',
  unsavedExitMessage: 'Current document has unsaved changes. Save before closing?',
  importingFileWait: 'Importing file...',
  readAloudTts: 'Read Aloud (TTS)',
  saveStatusSaved: 'Saved',
  saveStatusSaving: 'Saving...',
  saveStatusUnsaved: 'Unsaved changes',
  saveStatusFailed: 'Save failed',
  sendToDevice: 'Export Editable Notebook (.slate)',
  fullscreenModeLabel: 'Fullscreen Mode',
  fillOpacityLabel: 'Fill Opacity',
  borderWidthLabel: 'Border Width',
  textHighlightLabel: 'Text Highlight',
  boxBackgroundLabel: 'Box Background',
  boxBorderLabel: 'Box Border',
  centerPointLabel: 'Center Point',
  incircleLabel: 'Incircle',
  circumcircleLabel: 'Circumcircle',
  cropImageLabel: 'Crop Image',
  applyCropLabel: 'Apply Crop',
  pointOnlyLabel: 'Laser Trail',
  fadeDurationLabel: 'Fade Duration',
  eraserFilterPen: 'Pen',
  eraserFilterHighlighter: 'Highlighter',
  eraserFilterShape: 'Shape',
  eraserFilterText: 'Text',
  laserPointerLabel: 'Laser Pointer',
  pageLayoutTitle: 'Page Layout',
  pageColorLabel: 'Page Color',
  pageSizeLabel: 'Page Size',
  pageOrientationLabel: 'Orientation',
  pageTemplateLabel: 'Page Template',
  bringForward: 'Bring Forward',
  sendBackward: 'Send Backward',
  flipHorizontal: 'Flip Horizontal (H)',
  flipVertical: 'Flip Vertical (V)',
  eraserFilterImage: 'Image',
  eraserFilterSticker: 'Sticker',
  eraserFilterStickyNote: 'Sticky Note',
  eraserFilterLink: 'Link',
  eraserFilterStamp: 'Stamp',
  eraserFilterSignature: 'Signature',
  doneLabel: 'Done',
  overallOpacityLabel: 'Opacity',
  searchMatchCounter: (cur, total) => `${cur} / ${total}`,
  exportLabel: 'Export / Download',
  fitPageToScreen: 'Fit Page to Screen',
  voiceNoteLabel: 'Voice Note',
  blinkLabel: 'Blink',
  withNotesLabel: 'With Notes',
  originalOnlyLabel: 'Original Only',
  classRecordingLabel: 'Class Recording',
  waveHeightLabel: 'Wave Height',
  customSizeLabel: 'Custom Size',
  designThemeLabel: 'App Theme & Aurora Styles (18)',
  themeCatAll: 'All (8)',
  themeCatCyber: 'Cyber',
  themeCatAurora: 'Aurora',
  themeCatNebula: 'Nebula',
  themeCatSolar: 'Solar',
  themeCatMinimal: 'Minimal',
  themeCatPaper: 'Paper',
  themeCatAmoled: 'AMOLED',
  activeThemeBadge: 'Active',
};

export function getStrings(lang: AppLanguage): AppStrings {
  return lang === 'BANGLA' ? BanglaStrings : EnglishStrings;
}
