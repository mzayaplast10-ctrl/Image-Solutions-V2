export type ExcelTemplateCategoryId =
  | 'schools'
  | 'accounting'
  | 'sales'
  | 'inventory'
  | 'hr'
  | 'projects'
  | 'realestate'
  | 'clinics'
  | 'daily'
  | 'logistics';

export interface ExcelTemplateCategoryMeta {
  id: ExcelTemplateCategoryId;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  bannerBg: string;
  headerBg: string;
  totalBg: string;
  zebraBg: string;
  accentText: string;
}

export interface TemplateGroupHeader {
  labelAr: string;
  labelEn: string;
  colSpan: number;
  bgColor?: string;
}

export interface ExcelTemplateBlueprint {
  id: string;
  categoryId: ExcelTemplateCategoryId;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  headersAr: string[];
  headersEn: string[];
  rowsAr: string[][];
  rowsEn: string[][];
  widths?: number[];
  headerTextAr?: string;
  headerTextEn?: string;
  footerTextAr?: string;
  footerTextEn?: string;
  totalLabelAr?: string;
  totalLabelEn?: string;
  /** 0-based column indices to place =SUM(...) or custom formula factory in the total row */
  totalSumCols?: number[];
  /** Optional grouped super-header row positioned above the main column headers */
  groupHeaders?: TemplateGroupHeader[];
}
