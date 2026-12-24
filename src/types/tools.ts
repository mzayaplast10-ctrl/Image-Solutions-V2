export type SectionId = 'image' | 'pdf' | 'file' | 'text' | 'excel' | 'color-design';

export type ToolStatus = 'available' | 'beta' | 'upcoming';

export type EngineLocation = 'browser' | 'server' | 'upcoming';

export type Language =
  | 'ar'
  | 'en'
  | 'es'
  | 'fr'
  | 'de'
  | 'it'
  | 'pt'
  | 'ru'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'hi'
  | 'bn'
  | 'tr'
  | 'id';

export type ThemeMode = 'dark' | 'light';

export interface ToolFaqItem {
  questionAr: string;
  questionEn: string;
  answerAr: string;
  answerEn: string;
}

export interface ToolDefinition {
  id: string;
  slug: string;
  section: SectionId;
  categoryAr: string;
  categoryEn: string;
  nameAr: string;
  nameEn: string;
  altNamesAr: string[];
  altNamesEn: string[];
  shortDescAr: string;
  shortDescEn: string;
  longDescAr: string;
  longDescEn: string;
  keywords: string[];
  synonyms: string[];
  searchPhrases: string[];
  iconName: string;
  supportedInputFormats: string[];
  supportedOutputFormats: string[];
  maxFileSizeMB: number;
  engineLocation: EngineLocation;
  status: ToolStatus;
  isNew?: boolean;
  workbenchMode?:
    | 'resize'
    | 'crop'
    | 'rotate'
    | 'adjust'
    | 'filters'
    | 'draw'
    | 'select'
    | 'text'
    | 'watermark'
    | 'frame'
    | 'compress'
    | 'convert'
    | 'design'
    | 'collage'
    | 'batch'
    | 'ai-generate'
    | 'exif-remove'
    | 'color-extract'
    | 'favicon-gen'
    | 'solid-bg-remove'
    | 'shadow-mockup'
    | 'grid-splitter'
    | 'sketch-pixel'
    | 'qr-logo'
    | 'image-compare'
    | 'image-base64'
    | 'site-image-audit'
    | 'image-to-link'
    | 'pdf-merge'
    | 'pdf-split'
    | 'pdf-organize'
    | 'images-to-pdf'
    | 'pdf-to-images'
    | 'pdf-compress'
    | 'pdf-stamp-crop'
    | 'pdf-editor'
    | 'pdf-sign'
    | 'pdf-extract-search'
    | 'pdf-extract-tables'
    | 'pdf-protect-unlock'
    | 'pdf-redact-clean'
    | 'pdf-compare'
    | 'pdf-office-word'
    | 'pdf-office-excel'
    | 'pdf-office-ppt-html'
    | 'file-csv-json'
    | 'file-txt-markdown'
    | 'file-metadata'
    | 'file-office-pdf'
    | 'file-opendocument'
    | 'file-csv-xlsx'
    | 'file-archive-manager'
    | 'file-epub-converter'
    | 'file-data-formats'
    | 'file-sql-converter'
    | 'file-subtitle-converter'
    | 'file-hash-compare'
    | 'text-word-counter'
    | 'text-cleaner'
    | 'text-diff'
    | 'text-case'
    | 'text-ocr'
    | 'text-lorem'
    | 'text-codec'
    | 'text-extractor'
    | 'pdf-flatten'
    | 'json-formatter'
    | 'file-password-generator'
    | 'qr-barcode-reader'
    | 'text-regex-tester'
    | 'file-unix-timestamp'
    | 'file-fake-data'
    | 'pdf-invoice-quote'
    | 'pdf-cv-builder'
    | 'file-csv-list-cleaner'
    | 'text-live-markdown'
    | 'file-video-to-audio'
    | 'text-url-jwt-inspector'
    | 'image-whatsapp-sticker'
    | 'image-photo-colorizer'
    | 'image-passport-photo'
    | 'image-gif-maker'
    | 'image-signature-maker'
    | 'file-audio-trimmer'
    | 'image-tear-off-flyer'
    | 'excel-table-studio'
    | 'color-contrast-checker'
    | 'image-color-picker'
    | 'color-palette-generator'
    | 'css-gradient-generator'
    | 'color-wheel-meanings'
    | 'color-converter-shades'
    | 'mesh-gradient-glass'
    | 'color-mixer-matcher'
    | 'ui-theme-generator'
    | 'color-replacer-duotone'
    | 'box-shadow-neumorphism'
    | 'svg-background-pattern'
    | 'carousel-splitter'
    | 'ken-burns-motion'
    | 'name-id-sorter'
    | 'excel-duplicate-comparator'
    | 'arabic-name-splitter'
    | 'excel-sheet-splitter-merger'
    | 'smart-text-diff-similarity'
    | 'slug-hashtag-seo-optimizer'
    | 'bulk-text-list-transformer'
    | 'pro-qr-generator-scanner'
    | 'barcode-generator-scanner'
    | 'ai-background-remover'
    | 'screen-audio-webcam-recorder'
    | 'video-trimmer-aspect-resizer';
  stepsAr: string[];
  stepsEn: string[];
  featuresAr: string[];
  featuresEn: string[];
  limitationsAr: string[];
  limitationsEn: string[];
  relatedToolIds: string[];
  faqs: ToolFaqItem[];
  seo: {
    titleAr: string;
    titleEn: string;
    descriptionAr: string;
    descriptionEn: string;
  };
  lastVerified: string;
}

export interface SectionDefinition {
  id: SectionId;
  slug: string;
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  descriptionAr: string;
  descriptionEn: string;
  iconName: string;
  stageLabelAr: string;
  stageLabelEn: string;
}
