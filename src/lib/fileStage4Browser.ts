import JSZip from 'jszip';
import { parseOdsWorkbook } from './fileOfficeEngine.ts';
import { parseXlsxWorkbook, type ParsedSpreadsheetWorkbook } from './pdfOfficeEngine.ts';
import { serializeTableToCsv } from './pdfExtractEngine.ts';
import {
  compareBinaryBuffers,
  computeAllFileHashes,
  convertAndShiftSubtitles,
  exportSqlTableToFormat,
  generateSqlFromTabular,
  mergeOrderedChunks,
  parseSqlDump,
  splitBytesIntoChunks,
  type BinaryDiffResult,
  type FileChecksumReport,
  type GeneratedSqlResult,
  type ParsedSqlDumpResult,
  type ParsedSqlTable,
  type SplitFileBundleResult,
  type SqlDialect,
  type SubtitleConvertResult,
  type SubtitleFormat,
} from './fileStage4Engine.ts';

export async function parseSqlFileOrTextBrowser(
  source: File | string
): Promise<ParsedSqlDumpResult> {
  if (typeof source === 'string') {
    return parseSqlDump(source);
  }
  const bytes = new Uint8Array(await source.arrayBuffer());
  return parseSqlDump(bytes);
}

export function exportSqlTableBrowser(
  table: ParsedSqlTable,
  targetFormat: 'csv' | 'json' | 'xlsx',
  includeBom = true
) {
  return exportSqlTableToFormat(table, targetFormat, { includeBom });
}

export async function exportAllSqlTablesZipBrowser(
  tables: ParsedSqlTable[],
  targetFormat: 'csv' | 'json' | 'xlsx',
  includeBom = true
): Promise<{ bytes: Uint8Array; fileName: string; mimeType: string }> {
  if (tables.length === 0) {
    throw new Error('لا توجد جداول مستخرجة لتصديرها.');
  }
  const zip = new JSZip();
  tables.forEach((tbl, idx) => {
    const exported = exportSqlTableToFormat(tbl, targetFormat, { includeBom });
    const safeStem =
      tbl.name.replace(/[\\/:*?"<>|]/g, '_').trim() || `table_${idx + 1}`;
    zip.file(`${safeStem}.${exported.extension}`, exported.bytes);
  });

  const bytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  return {
    bytes,
    fileName: `sql-tables-${targetFormat}.zip`,
    mimeType: 'application/zip',
  };
}

export async function generateSqlFromFileOrTextBrowser(
  source: File | string,
  options: {
    tableName?: string;
    dialect?: SqlDialect;
    sourceFormat?: 'auto' | 'csv' | 'json';
    includeCreateTable?: boolean;
  } = {}
): Promise<GeneratedSqlResult & { sheetCount: number }> {
  if (typeof source === 'string') {
    const res = generateSqlFromTabular(source, options);
    return { ...res, sheetCount: 1 };
  }

  const lower = source.name.toLowerCase();
  const bytes = new Uint8Array(await source.arrayBuffer());
  const stem =
    source.name
      .replace(/\.[^.]+$/, '')
      .replace(/[^\w\u0600-\u06FF]/g, '_')
      .trim() || 'imported_table';

  if (lower.endsWith('.xlsx') || lower.endsWith('.ods')) {
    const wb: ParsedSpreadsheetWorkbook = lower.endsWith('.xlsx')
      ? await parseXlsxWorkbook(bytes)
      : await parseOdsWorkbook(bytes);

    const validSheets = wb.sheets.filter((s) => s.rows.length > 0);
    if (validSheets.length === 0) {
      throw new Error('لم يُعثر على بيانات جدولية داخل ملف الجداول المرفوع.');
    }

    const sqlParts: string[] = [];
    let totalRows = 0;
    let firstResult: GeneratedSqlResult | null = null;

    validSheets.forEach((sheet, idx) => {
      const csv = serializeTableToCsv(sheet.rows, false);
      const sheetTableName =
        validSheets.length === 1
          ? options.tableName?.trim() || sheet.name || stem
          : sheet.name || `${stem}_sheet_${idx + 1}`;

      const res = generateSqlFromTabular(csv, {
        tableName: sheetTableName,
        dialect: options.dialect,
        sourceFormat: 'csv',
        includeCreateTable: options.includeCreateTable,
      });
      if (!firstResult) firstResult = res;
      totalRows += res.rowCount;
      sqlParts.push(res.sqlText);
    });

    if (!firstResult) {
      throw new Error('تعذر توليد استعلامات SQL من أوراق العمل.');
    }

    const head: GeneratedSqlResult = firstResult;
    return {
      sqlText: sqlParts.join('\n\n'),
      tableName:
        validSheets.length === 1
          ? head.tableName
          : `${validSheets.length} tables`,
      dialect: head.dialect,
      columns: head.columns,
      rowCount: totalRows,
      alerts: head.alerts,
      sheetCount: validSheets.length,
    };
  }

  const inferredFormat = lower.endsWith('.json')
    ? 'json'
    : lower.endsWith('.csv') || lower.endsWith('.tsv')
      ? 'csv'
      : options.sourceFormat;

  const res = generateSqlFromTabular(bytes, {
    ...options,
    tableName: options.tableName?.trim() || stem,
    sourceFormat: inferredFormat,
  });
  return { ...res, sheetCount: 1 };
}

export async function convertSubtitleFileOrTextBrowser(
  source: File | string,
  options: {
    sourceFormat?: 'auto' | SubtitleFormat;
    targetFormat: SubtitleFormat;
    shiftMs?: number;
    stripFormattingTags?: boolean;
    wrapRtlEmbedding?: boolean;
    includeBom?: boolean;
    title?: string;
  }
): Promise<SubtitleConvertResult> {
  if (typeof source === 'string') {
    return convertAndShiftSubtitles(source, options);
  }
  const bytes = new Uint8Array(await source.arrayBuffer());
  return convertAndShiftSubtitles(bytes, {
    ...options,
    title: options.title || source.name.replace(/\.[^.]+$/, ''),
  });
}

export async function computeFileHashesBrowser(
  file: File
): Promise<FileChecksumReport> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return computeAllFileHashes(bytes, file.name);
}

export async function compareFilesBrowser(
  fileA: File,
  fileB: File
): Promise<BinaryDiffResult> {
  const [bytesA, bytesB] = await Promise.all([
    fileA.arrayBuffer().then((b) => new Uint8Array(b)),
    fileB.arrayBuffer().then((b) => new Uint8Array(b)),
  ]);
  return compareBinaryBuffers(bytesA, fileA.name, bytesB, fileB.name);
}

export async function splitFileBrowser(
  file: File,
  chunkSizeBytes: number
): Promise<SplitFileBundleResult> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return splitBytesIntoChunks(bytes, file.name, chunkSizeBytes);
}

export async function mergeChunkFilesBrowser(
  files: File[],
  expectedSha256?: string
): Promise<{
  mergedBytes: Uint8Array;
  outputFileName: string;
  sha256: string;
  verifiedExpectedSha: boolean | null;
  manifestOriginalName?: string;
  manifestExpectedSha256?: string;
}> {
  let manifestExpectedSha: string | undefined;
  let manifestOriginalName: string | undefined;

  const partFiles: File[] = [];
  for (const f of files) {
    if (f.name.toLowerCase().endsWith('.manifest.json')) {
      try {
        const parsed = JSON.parse(await f.text()) as {
          originalName?: string;
          originalSha256?: string;
        };
        if (parsed.originalSha256) manifestExpectedSha = parsed.originalSha256;
        if (parsed.originalName) manifestOriginalName = parsed.originalName;
      } catch {
        // Ignore malformed optional manifest
      }
    } else {
      partFiles.push(f);
    }
  }

  const parts = await Promise.all(
    partFiles.map(async (f) => ({
      name: f.name,
      bytes: new Uint8Array(await f.arrayBuffer()),
    }))
  );

  const effectiveSha = expectedSha256?.trim() || manifestExpectedSha;
  const merged = await mergeOrderedChunks(parts, effectiveSha);

  return {
    ...merged,
    outputFileName: manifestOriginalName || merged.outputFileName,
    manifestOriginalName,
    manifestExpectedSha256: manifestExpectedSha,
  };
}
