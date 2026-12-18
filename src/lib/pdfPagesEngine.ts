import { PDFDocument, degrees } from 'pdf-lib';
import { buildZipArchive, type ZipEntryInput } from './zipArchive.ts';

export type RotationStep = 0 | 90 | 180 | 270;

export interface PdfSourceDoc {
  sourceId: string;
  fileName: string;
  bytes: Uint8Array;
  pageCount: number;
}

export interface PdfPagePlanItem {
  id: string;
  kind: 'source-page' | 'blank-page';
  sourceId?: string;
  sourcePageIndex?: number;
  sourceFileName?: string;
  widthPt: number;
  heightPt: number;
  baseRotationDeg: number;
  addedRotationDeg: RotationStep;
}

export interface SplitPdfOutputFile {
  name: string;
  bytes: Uint8Array;
  pageCount: number;
}

let seqCounter = 1;
export function nextPdfItemId(prefix = 'pg'): string {
  seqCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${seqCounter}`;
}

export async function inspectPdfDocument(
  bytes: Uint8Array,
  fileName: string,
  sourceId: string
): Promise<{ source: PdfSourceDoc; pages: PdfPagePlanItem[] }> {
  if (!bytes || bytes.byteLength < 8) {
    throw new Error(`الملف «${fileName}» فارغ أو تالف / File "${fileName}" is empty or invalid.`);
  }

  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('encrypt')) {
      throw new Error(
        `الملف «${fileName}» محمي بكلمة مرور أو مشفر؛ إدارة فك التشفير المصرح به مجدولة في المرحلة P-6 / File "${fileName}" is encrypted.`
      );
    }
    throw new Error(`تعذّر قراءة بنية ملف PDF «${fileName}» / Could not parse PDF "${fileName}".`);
  }

  const pageCount = doc.getPageCount();
  if (pageCount === 0) {
    throw new Error(`لا يحتوي ملف PDF «${fileName}» على أي صفحات / PDF "${fileName}" has zero pages.`);
  }

  const pages: PdfPagePlanItem[] = [];
  for (let i = 0; i < pageCount; i += 1) {
    const p = doc.getPage(i);
    const { width, height } = p.getSize();
    const angle = ((p.getRotation().angle % 360) + 360) % 360;
    pages.push({
      id: nextPdfItemId('src'),
      kind: 'source-page',
      sourceId,
      sourcePageIndex: i,
      sourceFileName: fileName,
      widthPt: Math.round(width * 100) / 100,
      heightPt: Math.round(height * 100) / 100,
      baseRotationDeg: angle,
      addedRotationDeg: 0,
    });
  }

  return {
    source: {
      sourceId,
      fileName,
      bytes,
      pageCount,
    },
    pages,
  };
}

export function createBlankPagePlanItem(
  widthPt = 595.28,
  heightPt = 841.89,
  label?: string
): PdfPagePlanItem {
  return {
    id: nextPdfItemId('blank'),
    kind: 'blank-page',
    sourceFileName: label ?? 'Blank Page',
    widthPt,
    heightPt,
    baseRotationDeg: 0,
    addedRotationDeg: 0,
  };
}

/**
 * Parses 1-based range string like "1, 3-5, 8" into unique ordered 0-based indices.
 */
export function parsePageRangesExpression(expr: string, totalPages: number): number[] {
  if (totalPages <= 0) {
    throw new Error('لا توجد صفحات متاحة / No pages available.');
  }
  const trimmed = expr.trim();
  if (!trimmed) {
    throw new Error('أدخل أرقام أو نطاق الصفحات مثل 1-3, 5 / Enter page numbers or ranges such as 1-3, 5.');
  }

  const result: number[] = [];
  const seen = new Set<number>();
  const tokens = trimmed.split(/[,،]+/).map((s) => s.trim()).filter(Boolean);
  if (tokens.length === 0) {
    throw new Error('صيغة نطاق الصفحات غير صالحة / Invalid page range expression.');
  }

  for (const token of tokens) {
    const matchRange = /^(\d+)\s*-\s*(\d+)$/.exec(token);
    if (matchRange) {
      const start = Number(matchRange[1]);
      const end = Number(matchRange[2]);
      if (start < 1 || end < 1 || start > totalPages || end > totalPages) {
        throw new Error(`النطاق «${token}» خارج حدود عدد الصفحات (1..${totalPages}) / Range "${token}" exceeds 1..${totalPages}.`);
      }
      const step = start <= end ? 1 : -1;
      for (let p = start; step > 0 ? p <= end : p >= end; p += step) {
        const idx = p - 1;
        if (!seen.has(idx)) {
          seen.add(idx);
          result.push(idx);
        }
      }
      continue;
    }

    const matchSingle = /^(\d+)$/.exec(token);
    if (matchSingle) {
      const p = Number(matchSingle[1]);
      if (p < 1 || p > totalPages) {
        throw new Error(`رقم الصفحة ${p} خارج الحدود (1..${totalPages}) / Page ${p} is out of bounds.`);
      }
      const idx = p - 1;
      if (!seen.has(idx)) {
        seen.add(idx);
        result.push(idx);
      }
      continue;
    }

    throw new Error(`رمز غير مفهوم «${token}» — استخدم أرقامًا مثل 1-3, 5 / Unrecognized token "${token}".`);
  }

  return result;
}

export function parseSplitGroupsExpression(expr: string, totalPages: number): number[][] {
  const rawGroups = expr
    .split(/[;؛\n]+/)
    .map((g) => g.trim())
    .filter(Boolean);

  if (rawGroups.length === 0) {
    throw new Error('أدخل مجموعات مفصولة بفاصلة منقوطة مثل 1-2; 3-4 / Enter semicolon-separated groups like 1-2; 3-4.');
  }

  return rawGroups.map((groupExpr) => parsePageRangesExpression(groupExpr, totalPages));
}

export function reorderPageItems(
  items: PdfPagePlanItem[],
  fromIndex: number,
  toIndex: number
): PdfPagePlanItem[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items;
  }
  const copy = items.slice();
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

export function insertPageItemsAt(
  items: PdfPagePlanItem[],
  insertAtIndex: number,
  newItems: PdfPagePlanItem[]
): PdfPagePlanItem[] {
  if (newItems.length === 0) return items;
  const clampedIndex = Math.max(0, Math.min(items.length, insertAtIndex));
  const copy = items.slice();
  copy.splice(clampedIndex, 0, ...newItems);
  return copy;
}

export function rotatePageItemsByIds(
  items: PdfPagePlanItem[],
  targetIds: Set<string>,
  deltaDeg: 90 | -90 | 180
): PdfPagePlanItem[] {
  if (targetIds.size === 0) return items;
  return items.map((item) => {
    if (!targetIds.has(item.id)) return item;
    const next = (((item.addedRotationDeg + deltaDeg) % 360) + 360) % 360;
    return {
      ...item,
      addedRotationDeg: next as RotationStep,
    };
  });
}

export function deletePageItemsByIds(
  items: PdfPagePlanItem[],
  targetIds: Set<string>
): PdfPagePlanItem[] {
  if (targetIds.size === 0) return items;
  return items.filter((item) => !targetIds.has(item.id));
}

export async function buildPdfFromPlan(
  sources: Map<string, Uint8Array>,
  plan: PdfPagePlanItem[]
): Promise<Uint8Array> {
  if (plan.length === 0) {
    throw new Error('لا توجد صفحات في المستند النهائي / Output PDF plan has zero pages.');
  }

  const outDoc = await PDFDocument.create();
  const loadedSourceDocs = new Map<string, PDFDocument>();

  for (const item of plan) {
    if (item.kind === 'blank-page') {
      const swap = item.addedRotationDeg === 90 || item.addedRotationDeg === 270;
      const w = swap ? item.heightPt : item.widthPt;
      const h = swap ? item.widthPt : item.heightPt;
      outDoc.addPage([w, h]);
      continue;
    }

    if (!item.sourceId || item.sourcePageIndex === undefined) {
      throw new Error('بيانات مصدر الصفحة غير مكتملة / Missing source reference for page.');
    }

    let srcDoc = loadedSourceDocs.get(item.sourceId);
    if (!srcDoc) {
      const srcBytes = sources.get(item.sourceId);
      if (!srcBytes) {
        throw new Error(`الملف المصدري (${item.sourceFileName || item.sourceId}) غير متوفر / Source PDF missing.`);
      }
      srcDoc = await PDFDocument.load(srcBytes, { ignoreEncryption: false });
      loadedSourceDocs.set(item.sourceId, srcDoc);
    }

    const [copiedPage] = await outDoc.copyPages(srcDoc, [item.sourcePageIndex]);
    if (item.addedRotationDeg !== 0) {
      const finalAngle = (((item.baseRotationDeg + item.addedRotationDeg) % 360) + 360) % 360;
      copiedPage.setRotation(degrees(finalAngle));
    }
    outDoc.addPage(copiedPage);
  }

  return await outDoc.save();
}

export async function extractPagesSubsetPdf(
  sources: Map<string, Uint8Array>,
  plan: PdfPagePlanItem[],
  zeroBasedPlanIndices: number[]
): Promise<Uint8Array> {
  const subset: PdfPagePlanItem[] = [];
  for (const idx of zeroBasedPlanIndices) {
    if (idx >= 0 && idx < plan.length) {
      subset.push(plan[idx]);
    }
  }
  return buildPdfFromPlan(sources, subset);
}

export async function splitPlanIntoMultiplePdfs(options: {
  sources: Map<string, Uint8Array>;
  plan: PdfPagePlanItem[];
  baseName: string;
  mode: 'every-page' | 'every-n-pages' | 'custom-groups';
  pagesPerChunk?: number;
  customGroupsExpr?: string;
}): Promise<SplitPdfOutputFile[]> {
  const { sources, plan, baseName, mode, pagesPerChunk = 1, customGroupsExpr = '' } = options;
  if (plan.length === 0) {
    throw new Error('لا توجد صفحات لتقسيمها / No pages available to split.');
  }

  const safeBase = baseName.replace(/\.pdf$/i, '').replace(/[^a-zA-Z0-9\u0600-\u06FF._-]/g, '-') || 'document';
  const indexGroups: number[][] = [];

  if (mode === 'every-page') {
    for (let i = 0; i < plan.length; i += 1) {
      indexGroups.push([i]);
    }
  } else if (mode === 'every-n-pages') {
    const chunk = Math.max(1, Math.min(plan.length, Math.round(pagesPerChunk)));
    for (let i = 0; i < plan.length; i += chunk) {
      const grp: number[] = [];
      for (let j = i; j < Math.min(plan.length, i + chunk); j += 1) {
        grp.push(j);
      }
      indexGroups.push(grp);
    }
  } else {
    const parsedGroups = parseSplitGroupsExpression(customGroupsExpr, plan.length);
    for (const grp of parsedGroups) {
      indexGroups.push(grp);
    }
  }

  const outputs: SplitPdfOutputFile[] = [];
  const padWidth = String(indexGroups.length).length < 2 ? 2 : String(indexGroups.length).length;

  for (let i = 0; i < indexGroups.length; i += 1) {
    const indices = indexGroups[i];
    const pdfBytes = await extractPagesSubsetPdf(sources, plan, indices);
    const numLabel = String(i + 1).padStart(padWidth, '0');
    const suffix = mode === 'every-page' ? `page-${numLabel}` : `part-${numLabel}`;
    outputs.push({
      name: `${safeBase}-${suffix}.pdf`,
      bytes: pdfBytes,
      pageCount: indices.length,
    });
  }

  return outputs;
}

export function packageSplitPdfsToZip(files: SplitPdfOutputFile[]): Uint8Array {
  const entries: ZipEntryInput[] = files.map((f) => ({
    name: f.name,
    data: f.bytes,
  }));
  return buildZipArchive(entries);
}
