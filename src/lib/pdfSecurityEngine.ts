import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFRef,
  PDFStream,
  type SecurityOptions,
} from '@cantoo/pdf-lib';
import type { Language } from '../types/tools.ts';

export type PdfEncryptionAlgorithm = 'AES-256' | 'AES-128';

export interface PdfPermissionsConfig {
  printing: 'highResolution' | 'lowResolution' | false;
  copying: boolean;
  modifying: boolean;
  annotating: boolean;
  fillingForms: boolean;
  documentAssembly: boolean;
  contentAccessibility: boolean;
}

export interface PdfMetadataSnapshot {
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  creator?: string;
  producer?: string;
  creationDate?: string;
  modificationDate?: string;
  customInfoKeys: string[];
  hasXmpMetadata: boolean;
  xmpBytesLength: number;
  hasPieceInfo: boolean;
  hasJavaScript: boolean;
}

export interface PdfSecurityInspectionResult {
  isEncrypted: boolean;
  requiresPassword: boolean;
  wrongPassword: boolean;
  pageCount: number;
  hasAcroForm: boolean;
  formFieldCount: number;
  annotationCount: number;
  metadata: PdfMetadataSnapshot;
  fileSizeBytes: number;
}

export interface PdfEncryptRequest {
  userPassword: string;
  ownerPassword: string;
  algorithm: PdfEncryptionAlgorithm;
  permissions: PdfPermissionsConfig;
  currentPassword?: string;
}

export interface PdfEncryptResult {
  pdfBytes: Uint8Array;
  algorithm: PdfEncryptionAlgorithm;
  hasOpenPassword: boolean;
  hasOwnerPassword: boolean;
  pageCount: number;
}

export interface PdfUnlockRequest {
  password: string;
  authorizedConfirmed: boolean;
}

export interface PdfUnlockResult {
  pdfBytes: Uint8Array;
  wasEncrypted: boolean;
  pageCount: number;
  verifiedUnencrypted: boolean;
}

export interface PdfScrubMetadataOptions {
  scrubTitle: boolean;
  scrubAuthor: boolean;
  scrubSubject: boolean;
  scrubKeywords: boolean;
  scrubCreatorProducer: boolean;
  scrubDates: boolean;
  scrubCustomInfo: boolean;
  scrubXmpStream: boolean;
  scrubPieceInfo: boolean;
  scrubJavaScript: boolean;
  password?: string;
}

export interface PdfScrubMetadataResult {
  pdfBytes: Uint8Array;
  before: PdfMetadataSnapshot;
  after: PdfMetadataSnapshot;
  removedCount: number;
}

export interface PdfFlattenResult {
  pdfBytes: Uint8Array;
  flattenedFormFields: number;
  clearedAnnotations: number;
  pageCount: number;
}

export interface PdfRedactionBox {
  id: string;
  pageNumber: number; // 1-based
  /** Normalized 0..1 from left */
  x: number;
  /** Normalized 0..1 from top */
  y: number;
  /** Normalized 0..1 */
  width: number;
  /** Normalized 0..1 */
  height: number;
  label?: string;
}

export interface PdfTextDiffLine {
  kind: 'unchanged' | 'added' | 'removed';
  text: string;
  lineA?: number;
  lineB?: number;
}

export interface PdfPageTextDiffResult {
  pageNumber: number;
  lines: PdfTextDiffLine[];
  addedLines: number;
  removedLines: number;
  unchangedLines: number;
  addedWords: number;
  removedWords: number;
  textSimilarityPercent: number;
}

export interface PdfMetadataDiffItem {
  field: string;
  labelAr: string;
  labelEn: string;
  valueA: string;
  valueB: string;
}

export const DEFAULT_PDF_PERMISSIONS: PdfPermissionsConfig = {
  printing: 'highResolution',
  copying: false,
  modifying: false,
  annotating: false,
  fillingForms: true,
  documentAssembly: false,
  contentAccessibility: true,
};

function isPasswordFailureError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  const name = err instanceof Error ? err.name.toLowerCase() : '';
  return (
    name.includes('encrypted') ||
    msg.includes('password') ||
    msg.includes('encrypted') ||
    msg.includes('incorrect')
  );
}

function readStreamByteLength(obj: unknown): number {
  if (!obj) return 0;
  if (obj instanceof PDFRawStream) {
    return obj.contents.length;
  }
  if (obj instanceof PDFStream) {
    return obj.getContents().length;
  }
  return 0;
}

function extractMetadataSnapshotFromDoc(doc: PDFDocument): PdfMetadataSnapshot {
  const standardInfoKeys = new Set([
    '/Title',
    '/Author',
    '/Subject',
    '/Keywords',
    '/Creator',
    '/Producer',
    '/CreationDate',
    '/ModDate',
  ]);

  const customInfoKeys: string[] = [];
  const infoRef = doc.context.trailerInfo.Info;
  if (infoRef) {
    const infoDict = doc.context.lookupMaybe(infoRef, PDFDict);
    if (infoDict) {
      for (const key of infoDict.keys()) {
        const keyStr = key.asString();
        if (!standardInfoKeys.has(keyStr)) {
          customInfoKeys.push(keyStr.replace(/^\//, ''));
        }
      }
    }
  }

  let hasXmpMetadata = false;
  let xmpBytesLength = 0;
  const xmpName = PDFName.of('Metadata');
  if (doc.catalog.has(xmpName)) {
    hasXmpMetadata = true;
    const raw = doc.catalog.lookup(xmpName);
    xmpBytesLength = readStreamByteLength(raw);
  }

  let hasPieceInfo = doc.catalog.has(PDFName.of('PieceInfo'));
  if (!hasPieceInfo) {
    for (const page of doc.getPages()) {
      if (page.node.has(PDFName.of('PieceInfo'))) {
        hasPieceInfo = true;
        break;
      }
    }
  }

  let hasJavaScript = false;
  if (doc.catalog.has(PDFName.of('OpenAction')) || doc.catalog.has(PDFName.of('AA'))) {
    hasJavaScript = true;
  }
  const namesDict = doc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
  if (namesDict && namesDict.has(PDFName.of('JavaScript'))) {
    hasJavaScript = true;
  }

  const safeCall = <T,>(fn: () => T | undefined): T | undefined => {
    try {
      return fn();
    } catch {
      return undefined;
    }
  };

  const cDate = safeCall(() => doc.getCreationDate());
  const mDate = safeCall(() => doc.getModificationDate());

  return {
    title: safeCall(() => doc.getTitle()) || undefined,
    author: safeCall(() => doc.getAuthor()) || undefined,
    subject: safeCall(() => doc.getSubject()) || undefined,
    keywords: safeCall(() => doc.getKeywords()) || undefined,
    creator: safeCall(() => doc.getCreator()) || undefined,
    producer: safeCall(() => doc.getProducer()) || undefined,
    creationDate: cDate ? cDate.toISOString() : undefined,
    modificationDate: mDate ? mDate.toISOString() : undefined,
    customInfoKeys,
    hasXmpMetadata,
    xmpBytesLength,
    hasPieceInfo,
    hasJavaScript,
  };
}

function countDocumentAnnotations(doc: PDFDocument): number {
  let count = 0;
  for (const page of doc.getPages()) {
    const annots = page.node.Annots();
    if (annots) {
      count += annots.size();
    }
  }
  return count;
}

/**
 * Inspects encryption state, AcroForm count, annotation count, and /Info + XMP metadata
 * without attempting to bypass passwords.
 */
export async function inspectPdfSecurityAndMetadata(
  bytes: Uint8Array,
  password?: string
): Promise<PdfSecurityInspectionResult> {
  // First try loading cleanly without ignoreEncryption to detect lock state honestly.
  try {
    const doc = await PDFDocument.load(bytes, {
      password: password || undefined,
      updateMetadata: false,
    });
    const acro = doc.catalog.AcroForm();
    let formFieldCount = 0;
    if (acro) {
      try {
        formFieldCount = doc.getForm().getFields().length;
      } catch {
        formFieldCount = 0;
      }
    }
    return {
      isEncrypted: doc.isEncrypted || Boolean(password),
      requiresPassword: false,
      wrongPassword: false,
      pageCount: doc.getPageCount(),
      hasAcroForm: Boolean(acro && formFieldCount > 0),
      formFieldCount,
      annotationCount: countDocumentAnnotations(doc),
      metadata: extractMetadataSnapshotFromDoc(doc),
      fileSizeBytes: bytes.length,
    };
  } catch (err) {
    if (isPasswordFailureError(err)) {
      const supplied = Boolean(password && password.length > 0);
      return {
        isEncrypted: true,
        requiresPassword: true,
        wrongPassword: supplied,
        pageCount: 0,
        hasAcroForm: false,
        formFieldCount: 0,
        annotationCount: 0,
        metadata: {
          customInfoKeys: [],
          hasXmpMetadata: false,
          xmpBytesLength: 0,
          hasPieceInfo: false,
          hasJavaScript: false,
        },
        fileSizeBytes: bytes.length,
      };
    }
    throw err;
  }
}

/**
 * Encrypts a PDF document with AES-256 (default ISO 32000-2) or AES-128 and granular permissions.
 * Preserves existing pages and refuses to bypass an already-encrypted document without its password.
 */
export async function encryptPdfWithPassword(
  bytes: Uint8Array,
  request: PdfEncryptRequest
): Promise<PdfEncryptResult> {
  const userPw = request.userPassword.trim();
  const ownerPw = request.ownerPassword.trim();
  if (!userPw && !ownerPw) {
    throw new Error('يجب إدخال كلمة مرور واحدة على الأقل (للمستخدم أو للمالك).');
  }

  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes, {
      password: request.currentPassword || undefined,
      updateMetadata: false,
    });
  } catch (err) {
    if (isPasswordFailureError(err)) {
      throw new Error(
        'الملف محمي بكلمة مرور حاليًا. أدخل كلمة المرور الحالية المصرح لك بها أو فك القفل أولًا.'
      );
    }
    throw err;
  }

  // Copy cleanly to a fresh PDFDocument when re-encrypting an unlocked doc so old /Encrypt trailer is clean
  let targetDoc = doc;
  if (request.currentPassword) {
    const clean = await PDFDocument.create({ updateMetadata: false });
    const copied = await clean.copyPages(doc, doc.getPageIndices());
    for (const p of copied) clean.addPage(p);
    targetDoc = clean;
  }

  const securityOptions: SecurityOptions = {
    algorithm: request.algorithm,
    userPassword: userPw || undefined,
    ownerPassword: ownerPw || userPw,
    permissions: {
      printing: request.permissions.printing,
      copying: request.permissions.copying,
      modifying: request.permissions.modifying,
      annotating: request.permissions.annotating,
      fillingForms: request.permissions.fillingForms,
      documentAssembly: request.permissions.documentAssembly,
      contentAccessibility: request.permissions.contentAccessibility,
    },
  };

  targetDoc.encrypt(securityOptions);
  const pdfBytes = await targetDoc.save({ useObjectStreams: false });

  return {
    pdfBytes,
    algorithm: request.algorithm,
    hasOpenPassword: Boolean(userPw),
    hasOwnerPassword: Boolean(ownerPw || userPw),
    pageCount: targetDoc.getPageCount(),
  };
}

/**
 * Authorized password removal ONLY: requires explicit user authorization confirmation
 * and the valid user/owner password. Never cracks or bypasses unknown passwords.
 */
export async function unlockPdfWithPassword(
  bytes: Uint8Array,
  request: PdfUnlockRequest
): Promise<PdfUnlockResult> {
  if (!request.authorizedConfirmed) {
    throw new Error('يلزم تأكيد امتلاكك لحق الوصول القانوني للمستند قبل إزالة الحماية.');
  }

  // First check whether the document is even encrypted
  let alreadyOpen = false;
  try {
    const probe = await PDFDocument.load(bytes, { updateMetadata: false });
    alreadyOpen = !probe.isEncrypted;
    if (alreadyOpen) {
      const saved = await probe.save({ useObjectStreams: false });
      return {
        pdfBytes: saved,
        wasEncrypted: false,
        pageCount: probe.getPageCount(),
        verifiedUnencrypted: true,
      };
    }
  } catch (err) {
    if (!isPasswordFailureError(err)) {
      throw err;
    }
  }

  if (!request.password) {
    throw new Error('الملف محمي بكلمة مرور. أدخل كلمة المرور المصرح بها لإزالة الحماية.');
  }

  let decryptedDoc: PDFDocument;
  try {
    decryptedDoc = await PDFDocument.load(bytes, {
      password: request.password,
      updateMetadata: false,
    });
  } catch (err) {
    if (isPasswordFailureError(err)) {
      throw new Error('كلمة المرور غير صحيحة؛ لم يتم فتح الملف أو إزالة التشفير.');
    }
    throw err;
  }

  // Rebuild into a fresh unencrypted document so trailer /Encrypt is completely removed
  const cleanDoc = await PDFDocument.create({ updateMetadata: false });
  const copied = await cleanDoc.copyPages(decryptedDoc, decryptedDoc.getPageIndices());
  for (const p of copied) {
    cleanDoc.addPage(p);
  }

  // Preserve basic safe title/author only if readable after decryption
  try {
    const title = decryptedDoc.getTitle();
    if (title) cleanDoc.setTitle(title);
    const author = decryptedDoc.getAuthor();
    if (author) cleanDoc.setAuthor(author);
  } catch {
    // Some encrypted info dictionaries remain non-UTF strings; ignore safely
  }

  const pdfBytes = await cleanDoc.save({ useObjectStreams: false });

  // Verify the saved result loads cleanly with zero password
  const verifyDoc = await PDFDocument.load(pdfBytes, { updateMetadata: false });

  return {
    pdfBytes,
    wasEncrypted: true,
    pageCount: verifyDoc.getPageCount(),
    verifiedUnencrypted: !verifyDoc.isEncrypted,
  };
}

/**
 * Scrubs selected or all /Info metadata entries, XMP /Metadata catalog stream,
 * /PieceInfo app remnants, and document-level /JavaScript triggers cleanly.
 */
export async function scrubPdfMetadata(
  bytes: Uint8Array,
  options: PdfScrubMetadataOptions
): Promise<PdfScrubMetadataResult> {
  const doc = await PDFDocument.load(bytes, {
    password: options.password || undefined,
    updateMetadata: false,
  });

  const before = extractMetadataSnapshotFromDoc(doc);
  let removedCount = 0;

  const infoRef = doc.context.trailerInfo.Info;
  const infoDict = infoRef ? doc.context.lookupMaybe(infoRef, PDFDict) : undefined;

  const deleteInfoKey = (keyName: string) => {
    if (!infoDict) return false;
    const key = PDFName.of(keyName);
    if (infoDict.has(key)) {
      infoDict.delete(key);
      removedCount += 1;
      return true;
    }
    return false;
  };

  if (options.scrubTitle) deleteInfoKey('Title');
  if (options.scrubAuthor) deleteInfoKey('Author');
  if (options.scrubSubject) deleteInfoKey('Subject');
  if (options.scrubKeywords) deleteInfoKey('Keywords');
  if (options.scrubCreatorProducer) {
    deleteInfoKey('Creator');
    deleteInfoKey('Producer');
  }
  if (options.scrubDates) {
    deleteInfoKey('CreationDate');
    deleteInfoKey('ModDate');
  }
  if (options.scrubCustomInfo && infoDict) {
    const keepKeys = new Set([
      '/Title',
      '/Author',
      '/Subject',
      '/Keywords',
      '/Creator',
      '/Producer',
      '/CreationDate',
      '/ModDate',
    ]);
    for (const k of [...infoDict.keys()]) {
      if (!keepKeys.has(k.asString())) {
        infoDict.delete(k);
        removedCount += 1;
      }
    }
  }

  // If all standard + custom fields are cleared, drop Info from trailer if empty
  if (infoDict && infoDict.keys().length === 0) {
    delete doc.context.trailerInfo.Info;
  }

  if (options.scrubXmpStream && doc.catalog.has(PDFName.of('Metadata'))) {
    doc.catalog.delete(PDFName.of('Metadata'));
    removedCount += 1;
  }

  if (options.scrubPieceInfo) {
    if (doc.catalog.has(PDFName.of('PieceInfo'))) {
      doc.catalog.delete(PDFName.of('PieceInfo'));
      removedCount += 1;
    }
    for (const page of doc.getPages()) {
      if (page.node.has(PDFName.of('PieceInfo'))) {
        page.node.delete(PDFName.of('PieceInfo'));
        removedCount += 1;
      }
    }
  }

  if (options.scrubJavaScript) {
    if (doc.catalog.has(PDFName.of('OpenAction'))) {
      doc.catalog.delete(PDFName.of('OpenAction'));
      removedCount += 1;
    }
    if (doc.catalog.has(PDFName.of('AA'))) {
      doc.catalog.delete(PDFName.of('AA'));
      removedCount += 1;
    }
    const namesDict = doc.catalog.lookupMaybe(PDFName.of('Names'), PDFDict);
    if (namesDict && namesDict.has(PDFName.of('JavaScript'))) {
      namesDict.delete(PDFName.of('JavaScript'));
      removedCount += 1;
    }
  }

  // updateMetadata: false on load/create ensures pdf-lib does NOT re-inject Producer / CreationDate
  const pdfBytes = await doc.save({
    useObjectStreams: false,
  });

  const verifyDoc = await PDFDocument.load(pdfBytes, { updateMetadata: false });
  const after = extractMetadataSnapshotFromDoc(verifyDoc);

  return {
    pdfBytes,
    before,
    after,
    removedCount,
  };
}

/**
 * Flattens interactive AcroForm fields (plus orphaned widgets via @cantoo/pdf-lib)
 * and optionally strips non-widget interactive annotations from page /Annots arrays.
 */
export async function flattenPdfAcroFormAndAnnotations(
  bytes: Uint8Array,
  options?: {
    flattenForms?: boolean;
    stripRemainingAnnotations?: boolean;
    password?: string;
  }
): Promise<PdfFlattenResult> {
  const flattenForms = options?.flattenForms ?? true;
  const stripRemainingAnnotations = options?.stripRemainingAnnotations ?? false;

  const doc = await PDFDocument.load(bytes, {
    password: options?.password || undefined,
    updateMetadata: false,
  });

  let flattenedFormFields = 0;
  if (flattenForms) {
    const acro = doc.catalog.AcroForm();
    if (acro) {
      try {
        const form = doc.getForm();
        flattenedFormFields = form.getFields().length;
        form.flatten({ updateFieldAppearances: true });
      } catch {
        // Fallback: clear AcroForm entry if malformed
        doc.catalog.delete(PDFName.of('AcroForm'));
      }
    }
  }

  let clearedAnnotations = 0;
  if (stripRemainingAnnotations) {
    for (const page of doc.getPages()) {
      const annots = page.node.Annots();
      if (annots && annots.size() > 0) {
        clearedAnnotations += annots.size();
        page.node.delete(PDFName.of('Annots'));
      }
    }
  } else if (flattenForms) {
    // Also clean any leftover Widget annotations if AcroForm existed without Fields array entries
    for (const page of doc.getPages()) {
      const annots = page.node.Annots();
      if (!annots) continue;
      const kept: PDFRef[] = [];
      for (let i = 0; i < annots.size(); i++) {
        const entry = annots.get(i);
        const dict = doc.context.lookupMaybe(entry, PDFDict);
        const subtype = dict?.get(PDFName.of('Subtype'))?.toString();
        if (subtype === '/Widget') {
          clearedAnnotations += 1;
        } else if (entry instanceof PDFRef) {
          kept.push(entry);
        }
      }
      if (kept.length === 0 && annots.size() > 0) {
        page.node.delete(PDFName.of('Annots'));
      } else if (kept.length !== annots.size()) {
        const nextArr = PDFArray.withContext(doc.context);
        for (const r of kept) nextArr.push(r);
        page.node.set(PDFName.of('Annots'), nextArr);
      }
    }
  }

  const pdfBytes = await doc.save({
    useObjectStreams: false,
  });

  return {
    pdfBytes,
    flattenedFormFields,
    clearedAnnotations,
    pageCount: doc.getPageCount(),
  };
}

function splitMeaningfulLines(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function countWords(lines: string[]): number {
  let count = 0;
  for (const line of lines) {
    const parts = line.trim().split(/\s+/).filter(Boolean);
    count += parts.length;
  }
  return count;
}

/**
 * Longest-Common-Subsequence line-level diff for comparing extracted page texts between two PDFs.
 */
export function computeTextLinesDiff(
  textA: string,
  textB: string,
  pageNumber = 1
): PdfPageTextDiffResult {
  const a = splitMeaningfulLines(textA);
  const b = splitMeaningfulLines(textB);

  const n = a.length;
  const m = b.length;

  // Build DP table safely (bounded per page)
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const lines: PdfTextDiffLine[] = [];
  let i = 0;
  let j = 0;
  let addedLines = 0;
  let removedLines = 0;
  let unchangedLines = 0;
  const addedStrings: string[] = [];
  const removedStrings: string[] = [];

  while (i < n && j < m) {
    if (a[i] === b[j]) {
      lines.push({ kind: 'unchanged', text: a[i], lineA: i + 1, lineB: j + 1 });
      unchangedLines += 1;
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({ kind: 'removed', text: a[i], lineA: i + 1 });
      removedLines += 1;
      removedStrings.push(a[i]);
      i += 1;
    } else {
      lines.push({ kind: 'added', text: b[j], lineB: j + 1 });
      addedLines += 1;
      addedStrings.push(b[j]);
      j += 1;
    }
  }

  while (i < n) {
    lines.push({ kind: 'removed', text: a[i], lineA: i + 1 });
    removedLines += 1;
    removedStrings.push(a[i]);
    i += 1;
  }
  while (j < m) {
    lines.push({ kind: 'added', text: b[j], lineB: j + 1 });
    addedLines += 1;
    addedStrings.push(b[j]);
    j += 1;
  }

  const totalTokens = Math.max(a.length + b.length, 1);
  const textSimilarityPercent =
    n === 0 && m === 0 ? 100 : Math.round(((2 * unchangedLines) / totalTokens) * 100);

  return {
    pageNumber,
    lines,
    addedLines,
    removedLines,
    unchangedLines,
    addedWords: countWords(addedStrings),
    removedWords: countWords(removedStrings),
    textSimilarityPercent,
  };
}

export function computeMetadataDiff(
  metaA: PdfMetadataSnapshot,
  metaB: PdfMetadataSnapshot
): PdfMetadataDiffItem[] {
  const fields: Array<[keyof PdfMetadataSnapshot, string, string]> = [
    ['title', 'العنوان (Title)', 'Title'],
    ['author', 'المؤلف (Author)', 'Author'],
    ['subject', 'الموضوع (Subject)', 'Subject'],
    ['keywords', 'الكلمات المفتاحية (Keywords)', 'Keywords'],
    ['creator', 'التطبيق المنشئ (Creator)', 'Creator'],
    ['producer', 'المنتج (Producer)', 'Producer'],
  ];

  const diffs: PdfMetadataDiffItem[] = [];
  for (const [key, labelAr, labelEn] of fields) {
    const valA = String(metaA[key] ?? '—');
    const valB = String(metaB[key] ?? '—');
    if (valA !== valB) {
      diffs.push({
        field: String(key),
        labelAr,
        labelEn,
        valueA: valA,
        valueB: valB,
      });
    }
  }
  return diffs;
}

export function buildPdfComparisonReportText(
  params: {
    fileAName: string;
    fileBName: string;
    pagesA: number;
    pagesB: number;
    overallSimilarityPercent: number;
    metadataDiffs: PdfMetadataDiffItem[];
    pageDiffs: Array<PdfPageTextDiffResult & { visualDiffPercent?: number }>;
  },
  lang: Language
): string {
  const lines: string[] = [];
  if (lang === 'ar') {
    lines.push('=== تقرير مقارنة ملفين PDF (Image Solutions) ===');
    lines.push(`الملف الأول (A): ${params.fileAName} (${params.pagesA} صفحات)`);
    lines.push(`الملف الثاني (B): ${params.fileBName} (${params.pagesB} صفحات)`);
    lines.push(`نسبة التطابق النصي الإجمالية: ${params.overallSimilarityPercent}%`);
    lines.push('');
    lines.push('--- فروقات البيانات الوصفية (Metadata) ---');
    if (params.metadataDiffs.length === 0) {
      lines.push('لا توجد فروقات في الحقول الوصفية الأساسية.');
    } else {
      for (const m of params.metadataDiffs) {
        lines.push(`${m.labelAr}: A=[${m.valueA}] -> B=[${m.valueB}]`);
      }
    }
    lines.push('');
    lines.push('--- الفروقات صفحة بصفحة ---');
    for (const p of params.pageDiffs) {
      lines.push(
        `صفحة ${p.pageNumber}: تطابق نصي ${p.textSimilarityPercent}% | +${p.addedLines} سطر مضاف | -${p.removedLines} سطر محذوف${
          typeof p.visualDiffPercent === 'number' ? ` | اختلاف بصري ${p.visualDiffPercent.toFixed(2)}%` : ''
        }`
      );
      for (const l of p.lines) {
        if (l.kind === 'added') lines.push(`  + ${l.text}`);
        else if (l.kind === 'removed') lines.push(`  - ${l.text}`);
      }
    }
  } else {
    lines.push('=== PDF Two-Document Comparison Report (Image Solutions) ===');
    lines.push(`Document A: ${params.fileAName} (${params.pagesA} pages)`);
    lines.push(`Document B: ${params.fileBName} (${params.pagesB} pages)`);
    lines.push(`Overall Text Similarity: ${params.overallSimilarityPercent}%`);
    lines.push('');
    lines.push('--- Metadata Differences ---');
    if (params.metadataDiffs.length === 0) {
      lines.push('No metadata differences detected.');
    } else {
      for (const m of params.metadataDiffs) {
        lines.push(`${m.labelEn}: A=[${m.valueA}] -> B=[${m.valueB}]`);
      }
    }
    lines.push('');
    lines.push('--- Page-by-Page Differences ---');
    for (const p of params.pageDiffs) {
      lines.push(
        `Page ${p.pageNumber}: Text similarity ${p.textSimilarityPercent}% | +${p.addedLines} added | -${p.removedLines} removed${
          typeof p.visualDiffPercent === 'number' ? ` | Visual pixel diff ${p.visualDiffPercent.toFixed(2)}%` : ''
        }`
      );
      for (const l of p.lines) {
        if (l.kind === 'added') lines.push(`  + ${l.text}`);
        else if (l.kind === 'removed') lines.push(`  - ${l.text}`);
      }
    }
  }
  return lines.join('\n');
}
