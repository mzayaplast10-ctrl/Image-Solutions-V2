import JSZip from 'jszip';
import { buildXlsxFromTables, containsArabicText, serializeTableToCsv } from './pdfExtractEngine.ts';
import type { FileConversionAlert } from './fileSimpleEngine.ts';
import {
  attemptMojibakeRepair,
  cleanUnicodeExtractedText,
  decodeTextBytesSmart,
  detectScriptsInText,
  type SmartDecodedTextResult,
} from './multilingualTextEngine.ts';

export type FileStage4Mode = 'sql-converter' | 'subtitle-converter' | 'hash-compare';

// ============================================================================
// PART 1: SQL DUMP & SCHEMA <-> CSV / JSON / XLSX CONVERTER
// ============================================================================

export type SqlDialect = 'postgresql' | 'mysql' | 'sqlite';

export interface SqlColumnSchema {
  name: string;
  sqlType: string;
  nullable: boolean;
  isPrimaryKey: boolean;
}

export interface ParsedSqlTable {
  name: string;
  columns: SqlColumnSchema[];
  rows: Array<Array<string | number | boolean | null>>;
  rowCount: number;
  isRtl: boolean;
}

export interface ParsedSqlDumpResult {
  tables: ParsedSqlTable[];
  totalRows: number;
  statementCount: number;
  sourceDecoding?: SmartDecodedTextResult;
  detectedScripts: string[];
  alerts: FileConversionAlert[];
}

export interface GeneratedSqlResult {
  sqlText: string;
  tableName: string;
  dialect: SqlDialect;
  columns: SqlColumnSchema[];
  rowCount: number;
  alerts: FileConversionAlert[];
}

function unquoteSqlIdentifier(raw: string): string {
  const s = raw.trim();
  if (
    (s.startsWith('`') && s.endsWith('`')) ||
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith('[') && s.endsWith(']'))
  ) {
    return s.slice(1, -1).trim();
  }
  return s;
}

function stripSchemaPrefix(rawName: string): string {
  const parts = rawName.split('.').map(unquoteSqlIdentifier).filter(Boolean);
  return parts[parts.length - 1] || 'table_data';
}

function splitSqlStatementsRespectingQuotes(sql: string): string[] {
  const statements: string[] = [];
  let cur = '';
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let i = 0;

  while (i < sql.length) {
    const ch = sql[i];
    const next = sql[i + 1];

    // Comments outside quotes
    if (!inSingle && !inDouble && !inBacktick) {
      if ((ch === '-' && next === '-') || ch === '#') {
        while (i < sql.length && sql[i] !== '\n') i++;
        cur += '\n';
        continue;
      }
      if (ch === '/' && next === '*') {
        i += 2;
        while (i < sql.length && !(sql[i] === '*' && sql[i + 1] === '/')) i++;
        i += 2;
        cur += ' ';
        continue;
      }
    }

    if (inSingle) {
      cur += ch;
      if (ch === '\\' && next !== undefined) {
        cur += next;
        i += 2;
        continue;
      }
      if (ch === "'" && next === "'") {
        cur += next;
        i += 2;
        continue;
      }
      if (ch === "'") inSingle = false;
      i++;
      continue;
    }

    if (inDouble) {
      cur += ch;
      if (ch === '"' && next === '"') {
        cur += next;
        i += 2;
        continue;
      }
      if (ch === '"') inDouble = false;
      i++;
      continue;
    }

    if (inBacktick) {
      cur += ch;
      if (ch === '`') inBacktick = false;
      i++;
      continue;
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inBacktick = true;
    else if (ch === ';') {
      const trimmed = cur.trim();
      if (trimmed) statements.push(trimmed);
      cur = '';
      i++;
      continue;
    }

    cur += ch;
    i++;
  }

  const tail = cur.trim();
  if (tail) statements.push(tail);
  return statements;
}

function splitTopLevelSqlItems(body: string): string[] {
  const items: string[] = [];
  let cur = '';
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;

  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    const next = body[i + 1];

    if (inSingle) {
      cur += ch;
      if (ch === '\\' && next !== undefined) {
        cur += next;
        i++;
        continue;
      }
      if (ch === "'" && next === "'") {
        cur += next;
        i++;
        continue;
      }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      cur += ch;
      if (ch === '"') inDouble = false;
      continue;
    }
    if (inBacktick) {
      cur += ch;
      if (ch === '`') inBacktick = false;
      continue;
    }

    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inBacktick = true;
    else if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ',' && depth === 0) {
      if (cur.trim()) items.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) items.push(cur.trim());
  return items;
}

function findMatchingCloseParen(text: string, openIdx: number): number {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;

  for (let i = openIdx; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inSingle) {
      if (ch === '\\' && next !== undefined) {
        i++;
        continue;
      }
      if (ch === "'" && next === "'") {
        i++;
        continue;
      }
      if (ch === "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      if (ch === '"') inDouble = false;
      continue;
    }
    if (inBacktick) {
      if (ch === '`') inBacktick = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === '`') inBacktick = true;
    else if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function parseSqlLiteralValue(token: string): string | number | boolean | null {
  const s = token.trim();
  if (/^null$/i.test(s)) return null;
  if (/^true$/i.test(s)) return true;
  if (/^false$/i.test(s)) return false;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(s)) {
    const n = Number(s);
    if (Number.isFinite(n)) return n;
  }
  // N'Arabic String' or E'...' or '...'
  const strMatch = s.match(/^(?:[NnEe])?'([\s\S]*)'$/);
  if (strMatch) {
    return strMatch[1]
      .replace(/''/g, "'")
      .replace(/\\'/g, "'")
      .replace(/\\"/g, '"')
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\\\/g, '\\');
  }
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    return s.slice(1, -1).replace(/""/g, '"');
  }
  return s;
}

/**
 * Parses CREATE TABLE schemas and multi-row INSERT INTO tuples from `.sql` dumps
 * (MySQL, PostgreSQL, SQLite) with automatic UTF-8 / Windows-1256 Arabic decoding.
 */
export function parseSqlDump(input: string | Uint8Array): ParsedSqlDumpResult {
  const alerts: FileConversionAlert[] = [];
  let sourceDecoding: SmartDecodedTextResult | undefined;
  let cleanSql: string;

  if (input instanceof Uint8Array) {
    sourceDecoding = decodeTextBytesSmart(input);
    cleanSql = sourceDecoding.text;
    if (sourceDecoding.wasRepairedMojibake || !sourceDecoding.encodingLabel.startsWith('UTF-8')) {
      alerts.push({
        severity: 'info',
        code: 'SQL_ENCODING_RECOVERED',
        messageAr: `تم فك ترميز ملف SQL بنجاح (${sourceDecoding.encodingLabel}) مع الحفاظ الكامل على النصوص العربية.`,
        messageEn: `Decoded SQL dump (${sourceDecoding.encodingLabel}) preserving all Arabic & Unicode text.`,
      });
    }
  } else {
    const rep = attemptMojibakeRepair(input ?? '');
    const uni = cleanUnicodeExtractedText(rep.text);
    cleanSql = uni.text;
    if (rep.repaired) {
      alerts.push({
        severity: 'info',
        code: 'MOJIBAKE_REPAIRED',
        messageAr: `تم إصلاح تشوه النصوص (${rep.repairedFrom}) داخل سكربت SQL.`,
        messageEn: `Repaired garbled text encoding (${rep.repairedFrom}) in SQL script.`,
      });
    }
  }

  if (!cleanSql.trim()) {
    throw new Error('ملف SQL فارغ. الصق أو ارفع استعلامات CREATE TABLE أو INSERT INTO.');
  }

  const statements = splitSqlStatementsRespectingQuotes(cleanSql);
  const tableMap = new Map<string, ParsedSqlTable>();

  const ensureTable = (name: string): ParsedSqlTable => {
    const key = name.toLowerCase();
    let tbl = tableMap.get(key);
    if (!tbl) {
      tbl = { name, columns: [], rows: [], rowCount: 0, isRtl: containsArabicText(name) };
      tableMap.set(key, tbl);
    }
    return tbl;
  };

  for (const stmt of statements) {
    const createMatch = stmt.match(
      /^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([`"[\]\w.-]+)\s*\(/i
    );
    if (createMatch) {
      const tblName = stripSchemaPrefix(createMatch[1]);
      const openIdx = stmt.indexOf('(');
      const closeIdx = openIdx >= 0 ? findMatchingCloseParen(stmt, openIdx) : -1;
      if (openIdx >= 0 && closeIdx > openIdx) {
        const body = stmt.slice(openIdx + 1, closeIdx);
        const defs = splitTopLevelSqlItems(body);
        const tbl = ensureTable(tblName);
        for (const def of defs) {
          if (/^(?:PRIMARY\s+KEY|UNIQUE|FOREIGN\s+KEY|CONSTRAINT|CHECK|KEY|INDEX|FULLTEXT)\b/i.test(def)) {
            continue;
          }
          const colMatch = def.match(/^([`"[\]][^`"[\]]+[`"[\]]|[A-Za-z_\u0600-\u06FF][\w\u0600-\u06FF$]*)\s+([\s\S]+)$/);
          if (colMatch) {
            const colName = unquoteSqlIdentifier(colMatch[1]);
            const rest = colMatch[2].trim();
            const typeMatch = rest.match(/^([A-Za-z]+(?:\s*\([^)]+\))?)/);
            const sqlType = typeMatch ? typeMatch[1].toUpperCase() : 'TEXT';
            const nullable = !/\bNOT\s+NULL\b/i.test(rest);
            const isPrimaryKey = /\bPRIMARY\s+KEY\b/i.test(rest);
            if (!tbl.columns.some((c) => c.name.toLowerCase() === colName.toLowerCase())) {
              tbl.columns.push({ name: colName, sqlType, nullable, isPrimaryKey });
            }
          }
        }
      }
      continue;
    }

    const insertMatch = stmt.match(
      /^INSERT\s+(?:INTO\s+|IGNORE\s+INTO\s+)?([`"[\]\w.-]+)\s*(?:\(([^)]*)\))?\s+VALUES\s*([\s\S]+)$/i
    );
    if (insertMatch) {
      const tblName = stripSchemaPrefix(insertMatch[1]);
      const explicitCols = insertMatch[2]
        ? splitTopLevelSqlItems(insertMatch[2]).map(unquoteSqlIdentifier)
        : null;
      const valuesPart = insertMatch[3].trim();
      const tbl = ensureTable(tblName);

      if (explicitCols && tbl.columns.length === 0) {
        tbl.columns = explicitCols.map((name) => ({
          name,
          sqlType: 'TEXT',
          nullable: true,
          isPrimaryKey: false,
        }));
      }

      // Parse tuples `(...), (...)` cleanly
      let cursor = 0;
      while (cursor < valuesPart.length) {
        const nextOpen = valuesPart.indexOf('(', cursor);
        if (nextOpen === -1) break;
        const closeIdx = findMatchingCloseParen(valuesPart, nextOpen);
        if (closeIdx === -1) break;
        const tupleBody = valuesPart.slice(nextOpen + 1, closeIdx);
        const rawVals = splitTopLevelSqlItems(tupleBody).map(parseSqlLiteralValue);

        if (tbl.columns.length === 0) {
          tbl.columns = rawVals.map((_, idx) => ({
            name: `col_${idx + 1}`,
            sqlType: 'TEXT',
            nullable: true,
            isPrimaryKey: false,
          }));
        }

        let orderedRow: Array<string | number | boolean | null>;
        if (explicitCols && explicitCols.length > 0 && tbl.columns.length > 0) {
          const valByCol = new Map<string, string | number | boolean | null>();
          explicitCols.forEach((cn, idx) => {
            valByCol.set(cn.toLowerCase(), rawVals[idx] ?? null);
            if (!tbl.columns.some((c) => c.name.toLowerCase() === cn.toLowerCase())) {
              tbl.columns.push({ name: cn, sqlType: 'TEXT', nullable: true, isPrimaryKey: false });
            }
          });
          orderedRow = tbl.columns.map((c) => valByCol.get(c.name.toLowerCase()) ?? null);
        } else {
          orderedRow = tbl.columns.map((_, idx) => rawVals[idx] ?? null);
        }

        if (orderedRow.some((v) => typeof v === 'string' && containsArabicText(v))) {
          tbl.isRtl = true;
        }
        tbl.rows.push(orderedRow);
        tbl.rowCount = tbl.rows.length;
        cursor = closeIdx + 1;
      }
    }
  }

  const tables = Array.from(tableMap.values());
  if (tables.length === 0) {
    throw new Error(
      'لم يتم العثور على جداول CREATE TABLE أو صفوف INSERT INTO صالحة في مدخلات SQL.'
    );
  }

  const totalRows = tables.reduce((s, t) => s + t.rowCount, 0);
  if (totalRows === 0) {
    alerts.push({
      severity: 'warning',
      code: 'SQL_SCHEMA_ONLY',
      messageAr: 'يحتوي ملف SQL على تعريفات أعمدة CREATE TABLE فقط بدون صفوف INSERT INTO.',
      messageEn: 'SQL dump contains CREATE TABLE schemas only with zero INSERT INTO data rows.',
    });
  }

  return {
    tables,
    totalRows,
    statementCount: statements.length,
    sourceDecoding,
    detectedScripts: detectScriptsInText(cleanSql).scripts,
    alerts,
  };
}

export function exportSqlTableToFormat(
  table: ParsedSqlTable,
  targetFormat: 'csv' | 'json' | 'xlsx',
  options: { includeBom?: boolean } = {}
): { bytes: Uint8Array; textPreview: string; mimeType: string; extension: string } {
  const headers = table.columns.map((c) => c.name);
  const matrix: string[][] = [
    headers,
    ...table.rows.map((r) => r.map((v) => (v === null || v === undefined ? '' : String(v)))),
  ];

  if (targetFormat === 'json') {
    const records = table.rows.map((row) => {
      const obj: Record<string, unknown> = {};
      headers.forEach((h, idx) => {
        obj[h] = row[idx] ?? null;
      });
      return obj;
    });
    const textPreview = JSON.stringify(records, null, 2);
    return {
      bytes: new TextEncoder().encode(textPreview),
      textPreview,
      mimeType: 'application/json;charset=utf-8',
      extension: 'json',
    };
  }

  if (targetFormat === 'csv') {
    const textPreview = serializeTableToCsv(matrix, options.includeBom !== false);
    return {
      bytes: new TextEncoder().encode(textPreview),
      textPreview,
      mimeType: 'text/csv;charset=utf-8',
      extension: 'csv',
    };
  }

  const xlsxBytes = buildXlsxFromTables([
    {
      id: table.name,
      pageNumber: 1,
      titleAr: table.name,
      titleEn: table.name,
      isRtl: table.isRtl,
      rows: matrix,
    },
  ]);
  return {
    bytes: xlsxBytes,
    textPreview: '',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    extension: 'xlsx',
  };
}

function inferSqlColumnType(values: unknown[], dialect: SqlDialect): string {
  const nonEmpty = values.filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
  if (nonEmpty.length === 0) return 'TEXT';

  const allBool = nonEmpty.every((v) => typeof v === 'boolean' || /^(true|false)$/i.test(String(v).trim()));
  if (allBool) return dialect === 'sqlite' ? 'INTEGER' : 'BOOLEAN';

  const allInt = nonEmpty.every((v) => /^-?\d+$/.test(String(v).trim()));
  if (allInt) return 'INTEGER';

  const allFloat = nonEmpty.every((v) => /^-?\d+(?:\.\d+)?$/.test(String(v).trim()));
  if (allFloat) return dialect === 'mysql' ? 'DOUBLE' : 'REAL';

  const maxLen = nonEmpty.reduce<number>((mx, v) => Math.max(mx, String(v).length), 0);
  if (dialect === 'mysql' && maxLen <= 190) return 'VARCHAR(255)';
  return 'TEXT';
}

function parseSimpleCsvLinesForSql(text: string): string[][] {
  const firstLine = text.split(/\r?\n/)[0] ?? '';
  const semi = (firstLine.match(/;/g) ?? []).length;
  const tab = (firstLine.match(/\t/g) ?? []).length;
  const comma = (firstLine.match(/,/g) ?? []).length;
  const delimiter: ',' | ';' | '\t' = tab > comma && tab > semi ? '\t' : semi > comma ? ';' : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    if (row.some((c) => c.trim().length > 0)) rows.push(row);
  }
  return rows;
}

/**
 * Compiles CSV or JSON array tables into dialect-specific CREATE TABLE + INSERT INTO SQL scripts.
 */
export function generateSqlFromTabular(
  input: string | Uint8Array,
  options: {
    tableName?: string;
    dialect?: SqlDialect;
    sourceFormat?: 'auto' | 'csv' | 'json';
    includeCreateTable?: boolean;
  } = {}
): GeneratedSqlResult {
  const alerts: FileConversionAlert[] = [];
  const rawText =
    input instanceof Uint8Array
      ? decodeTextBytesSmart(input).text
      : cleanUnicodeExtractedText(attemptMojibakeRepair(input ?? '').text).text;

  if (!rawText.trim()) {
    throw new Error('النص المدخل فارغ. أدخل CSV أو JSON لإنشاء استعلامات SQL.');
  }

  const dialect: SqlDialect = options.dialect ?? 'postgresql';
  const rawTableName = (options.tableName ?? 'imported_records')
    .trim()
    .replace(/[^\w\u0600-\u06FF]/g, '_') || 'imported_records';

  const trimmed = rawText.replace(/^\uFEFF/, '').trim();
  const isJson =
    options.sourceFormat === 'json' ||
    (options.sourceFormat !== 'csv' && (trimmed.startsWith('[') || trimmed.startsWith('{')));

  let headers: string[] = [];
  let rowValues: Array<Array<unknown>> = [];

  if (isJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      throw new Error(`JSON غير صالح: ${err instanceof Error ? err.message : ''}`);
    }
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    if (arr.length === 0) throw new Error('مصفوفة JSON فارغة.');
    const keySet = new Set<string>();
    arr.forEach((item) => {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        Object.keys(item as Record<string, unknown>).forEach((k) => keySet.add(k));
      } else {
        keySet.add('value');
      }
    });
    headers = Array.from(keySet);
    rowValues = arr.map((item) =>
      item && typeof item === 'object' && !Array.isArray(item)
        ? headers.map((h) => {
            const v = (item as Record<string, unknown>)[h];
            return v !== null && typeof v === 'object' ? JSON.stringify(v) : v ?? null;
          })
        : [item]
    );
  } else {
    const matrix = parseSimpleCsvLinesForSql(trimmed);
    if (matrix.length < 1) throw new Error('تعذر استخراج صفوف CSV صالحة.');
    headers = matrix[0].map((h, idx) => h.trim() || `col_${idx + 1}`);
    rowValues = matrix.slice(1).map((r) => headers.map((_, idx) => (r[idx] === '' ? null : r[idx] ?? null)));
  }

  const quoteId = (id: string) =>
    dialect === 'mysql'
      ? `\`${id.replace(/`/g, '``')}\``
      : `"${id.replace(/"/g, '""')}"`;

  const columns: SqlColumnSchema[] = headers.map((name, cIdx) => {
    const colVals = rowValues.map((r) => r[cIdx]);
    return {
      name,
      sqlType: inferSqlColumnType(colVals, dialect),
      nullable: colVals.some((v) => v === null || v === undefined || String(v).trim() === ''),
      isPrimaryKey: cIdx === 0 && /^(id|رقم)$/i.test(name),
    };
  });

  const formatLiteral = (val: unknown, sqlType: string): string => {
    if (val === null || val === undefined || val === '') return 'NULL';
    if (sqlType === 'BOOLEAN') {
      const b = typeof val === 'boolean' ? val : /^true$/i.test(String(val).trim());
      return b ? 'TRUE' : 'FALSE';
    }
    if ((sqlType === 'INTEGER' || sqlType === 'REAL' || sqlType === 'DOUBLE') && /^-?\d+(?:\.\d+)?$/.test(String(val).trim())) {
      return String(val).trim();
    }
    const escaped = String(val).replace(/'/g, "''");
    return `'${escaped}'`;
  };

  const parts: string[] = [
    `-- Generated by Image Solutions Stage F-4 (${dialect.toUpperCase()})`,
  ];

  if (options.includeCreateTable !== false) {
    const colDefs = columns.map(
      (c) =>
        `  ${quoteId(c.name)} ${c.sqlType}${c.isPrimaryKey ? ' PRIMARY KEY' : c.nullable ? '' : ' NOT NULL'}`
    );
    parts.push(`CREATE TABLE IF NOT EXISTS ${quoteId(rawTableName)} (\n${colDefs.join(',\n')}\n);`);
  }

  if (rowValues.length > 0) {
    const colsList = columns.map((c) => quoteId(c.name)).join(', ');
    const tupleStrings = rowValues.map(
      (r) => `  (${columns.map((c, ci) => formatLiteral(r[ci], c.sqlType)).join(', ')})`
    );
    parts.push(`INSERT INTO ${quoteId(rawTableName)} (${colsList}) VALUES\n${tupleStrings.join(',\n')};`);
  }

  return {
    sqlText: parts.join('\n\n'),
    tableName: rawTableName,
    dialect,
    columns,
    rowCount: rowValues.length,
    alerts,
  };
}

export function buildSampleSqlDump(): string {
  return `-- Bilingual PostgreSQL / MySQL / SQLite Sample Dump
CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  full_name VARCHAR(180) NOT NULL,
  city VARCHAR(100) NOT NULL,
  tier VARCHAR(40),
  active BOOLEAN NOT NULL
);

INSERT INTO customers (id, full_name, city, tier, active) VALUES
  (1, 'سارة المنصور', 'الرياض', 'Enterprise', TRUE),
  (2, 'خالد العتيبي', 'جدة', 'Pro', TRUE),
  (3, 'Daniel Carter', 'London', 'Standard', FALSE);

CREATE TABLE orders (
  order_id INTEGER PRIMARY KEY,
  customer_name TEXT NOT NULL,
  amount_usd REAL NOT NULL,
  notes TEXT
);

INSERT INTO orders (order_id, customer_name, amount_usd, notes) VALUES
  (501, 'سارة المنصور', 1450.50, 'حزمة التصميم السنوية'),
  (502, 'خالد العتيبي', 890.00, 'معالجة المستندات');
`;
}

// ============================================================================
// PART 2: SUBTITLE & TRANSCRIPT CONVERTER + TIME-SHIFT SYNC
// ============================================================================

export type SubtitleFormat = 'srt' | 'vtt' | 'ass' | 'lrc' | 'txt';

export interface SubtitleCue {
  index: number;
  startMs: number;
  endMs: number;
  text: string;
  isRtl: boolean;
}

export interface SubtitleConvertResult {
  sourceFormat: SubtitleFormat;
  targetFormat: SubtitleFormat;
  sourceDecoding?: SmartDecodedTextResult;
  cues: SubtitleCue[];
  outputText: string;
  shiftMsApplied: number;
  clampedZeroCount: number;
  alerts: FileConversionAlert[];
}

export function detectSubtitleFormat(rawText: string): SubtitleFormat {
  const s = (rawText ?? '').replace(/^\uFEFF/, '').trim();
  if (/^WEBVTT\b/i.test(s)) return 'vtt';
  if (/^\[Script Info\]/im.test(s) || /^Dialogue:\s*\d+,/im.test(s)) return 'ass';
  if (/\d{2}:\d{2}:\d{2},\d{3}\s*-->\s*\d{2}:\d{2}:\d{2},\d{3}/.test(s)) return 'srt';
  if (/\d{2}:\d{2}(?::\d{2})?\.\d{2,3}\s*-->\s*\d{2}:\d{2}(?::\d{2})?\.\d{2,3}/.test(s)) return 'vtt';
  if (/^\[\d{1,2}:\d{2}(?:[.:]\d{2,3})?\]/m.test(s)) return 'lrc';
  return 'txt';
}

function parseTimestampMs(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':');
  let h = 0;
  let m = 0;
  let secStr = '0';
  if (parts.length === 3) {
    h = Number(parts[0]) || 0;
    m = Number(parts[1]) || 0;
    secStr = parts[2] ?? '0';
  } else if (parts.length === 2) {
    m = Number(parts[0]) || 0;
    secStr = parts[1] ?? '0';
  } else {
    secStr = parts[0] ?? '0';
  }
  const [secWhole, fracRaw = '0'] = secStr.split('.');
  const sec = Number(secWhole) || 0;
  const ms = Number(fracRaw.padEnd(3, '0').slice(0, 3)) || 0;
  return Math.max(0, Math.round(((h * 3600 + m * 60 + sec) * 1000) + ms));
}

function formatTimestampSrt(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const h = Math.floor(clamped / 3600000);
  const m = Math.floor((clamped % 3600000) / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const rem = clamped % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(rem).padStart(3, '0')}`;
}

function formatTimestampVtt(ms: number): string {
  return formatTimestampSrt(ms).replace(',', '.');
}

function formatTimestampAss(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const h = Math.floor(clamped / 3600000);
  const m = Math.floor((clamped % 3600000) / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const cs = Math.floor((clamped % 1000) / 10);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function formatTimestampLrc(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const m = Math.floor(clamped / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const cs = Math.floor((clamped % 1000) / 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function stripCueTags(text: string): string {
  return text
    .replace(/\{\\[^}]*\}/g, '') // ASS style overrides {\an8}, {\pos(...)}
    .replace(/<\/?(?:i|b|u|s|font|c|ruby|rt|v|lang)\b[^>]*>/gi, '')
    .trim();
}

export function parseSubtitlesText(
  inputText: string,
  sourceFormat?: 'auto' | SubtitleFormat
): { format: SubtitleFormat; cues: SubtitleCue[] } {
  const norm = inputText.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  const format: SubtitleFormat =
    !sourceFormat || sourceFormat === 'auto' ? detectSubtitleFormat(norm) : sourceFormat;

  const cues: SubtitleCue[] = [];

  if (format === 'srt' || format === 'vtt') {
    const blocks = norm.split(/\n{2,}/);
    for (const block of blocks) {
      const lines = block
        .split('\n')
        .map((l) => l.trimEnd())
        .filter((l) => l.trim().length > 0);
      if (lines.length === 0) continue;
      if (/^(?:WEBVTT|NOTE|STYLE|REGION)\b/i.test(lines[0])) continue;

      const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
      if (timeLineIdx === -1) continue;

      const timeLine = lines[timeLineIdx];
      const arrowIdx = timeLine.indexOf('-->');
      const startPart = timeLine.slice(0, arrowIdx).trim();
      // VTT allows cue settings after end timestamp (e.g. `align:start line:90%`)
      const endPart = timeLine.slice(arrowIdx + 3).trim().split(/\s+/)[0] ?? '';

      const startMs = parseTimestampMs(startPart);
      const endMs = Math.max(startMs + 200, parseTimestampMs(endPart));
      const body = lines.slice(timeLineIdx + 1).join('\n').trim();
      if (!body) continue;

      cues.push({
        index: cues.length + 1,
        startMs,
        endMs,
        text: body,
        isRtl: containsArabicText(body),
      });
    }
  } else if (format === 'ass') {
    const lines = norm.split('\n');
    let textColIdx = 9;
    for (const line of lines) {
      if (/^Format:/i.test(line)) {
        const cols = line.slice(7).split(',').map((c) => c.trim().toLowerCase());
        const foundText = cols.indexOf('text');
        if (foundText !== -1) textColIdx = foundText;
      } else if (/^Dialogue:/i.test(line)) {
        const body = line.slice(9).trim();
        const parts: string[] = [];
        let rem = body;
        for (let k = 0; k < textColIdx; k++) {
          const comma = rem.indexOf(',');
          if (comma === -1) break;
          parts.push(rem.slice(0, comma).trim());
          rem = rem.slice(comma + 1);
        }
        parts.push(rem);
        const startMs = parseTimestampMs(parts[1] ?? '0:00:00.00');
        const endMs = Math.max(startMs + 200, parseTimestampMs(parts[2] ?? '0:00:02.00'));
        const rawDialogue = (parts[textColIdx] ?? '')
          .replace(/\\N/g, '\n')
          .replace(/\\n/g, '\n')
          .replace(/\\h/g, ' ')
          .trim();
        if (!rawDialogue) continue;
        cues.push({
          index: cues.length + 1,
          startMs,
          endMs,
          text: rawDialogue,
          isRtl: containsArabicText(rawDialogue),
        });
      }
    }
  } else if (format === 'lrc') {
    const lines = norm.split('\n');
    const timed: Array<{ startMs: number; text: string }> = [];
    for (const line of lines) {
      const m = line.match(/^\[(\d{1,2}:\d{2}(?:[.:]\d{2,3})?)\](.*)$/);
      if (!m) continue;
      const startMs = parseTimestampMs(`00:${m[1]}`);
      const text = m[2].trim();
      if (text) timed.push({ startMs, text });
    }
    for (let i = 0; i < timed.length; i++) {
      const cur = timed[i];
      const next = timed[i + 1];
      const endMs = next ? Math.max(cur.startMs + 400, next.startMs - 50) : cur.startMs + 3000;
      cues.push({
        index: i + 1,
        startMs: cur.startMs,
        endMs,
        text: cur.text,
        isRtl: containsArabicText(cur.text),
      });
    }
  } else {
    // Plain text lines -> sequential 3-second cues
    const lines = norm.split('\n').map((l) => l.trim()).filter(Boolean);
    lines.forEach((line, idx) => {
      cues.push({
        index: idx + 1,
        startMs: idx * 3000,
        endMs: idx * 3000 + 2800,
        text: line,
        isRtl: containsArabicText(line),
      });
    });
  }

  return { format, cues };
}

/**
 * Converts and time-shifts subtitles across SRT, WebVTT, ASS, LRC, and TXT
 * with automatic Windows-1256 Arabic encoding recovery and optional RTL embedding.
 */
export function convertAndShiftSubtitles(
  input: string | Uint8Array,
  options: {
    sourceFormat?: 'auto' | SubtitleFormat;
    targetFormat: SubtitleFormat;
    shiftMs?: number;
    stripFormattingTags?: boolean;
    wrapRtlEmbedding?: boolean;
    includeBom?: boolean;
    title?: string;
  }
): SubtitleConvertResult {
  const alerts: FileConversionAlert[] = [];
  let sourceDecoding: SmartDecodedTextResult | undefined;
  let cleanInput: string;

  if (input instanceof Uint8Array) {
    sourceDecoding = decodeTextBytesSmart(input);
    cleanInput = sourceDecoding.text;
    if (sourceDecoding.wasRepairedMojibake || !sourceDecoding.encodingLabel.startsWith('UTF-8')) {
      alerts.push({
        severity: 'info',
        code: 'SUBTITLE_ENCODING_RECOVERED',
        messageAr: `تم إصلاح ترميز الترجمة (${sourceDecoding.encodingLabel}) إلى UTF-8 القياسي لضمان ظهور الحروف العربية دون رموز غريبة.`,
        messageEn: `Recovered subtitle encoding (${sourceDecoding.encodingLabel}) to standard UTF-8 so Arabic letters display cleanly.`,
      });
    }
  } else {
    const rep = attemptMojibakeRepair(input ?? '');
    cleanInput = cleanUnicodeExtractedText(rep.text).text;
    if (rep.repaired) {
      alerts.push({
        severity: 'info',
        code: 'MOJIBAKE_REPAIRED',
        messageAr: `تم إصلاح تشوه النصوص (${rep.repairedFrom}) قبل التحويل.`,
        messageEn: `Repaired garbled text encoding (${rep.repairedFrom}) before converting.`,
      });
    }
  }

  if (!cleanInput.trim()) {
    throw new Error('ملف أو نص الترجمة فارغ.');
  }

  const { format: sourceFormat, cues: rawCues } = parseSubtitlesText(
    cleanInput,
    options.sourceFormat
  );
  if (rawCues.length === 0) {
    throw new Error(
      'لم يتم العثور على سطور ترجمة زمنية صالحة داخل الإدخال. تحقق من الصيغة أو التوقيتات.'
    );
  }

  const shiftMs = Math.round(options.shiftMs ?? 0);
  let clampedZeroCount = 0;

  const processedCues: SubtitleCue[] = rawCues.map((cue, idx) => {
    const shiftedStart = cue.startMs + shiftMs;
    const shiftedEnd = cue.endMs + shiftMs;
    if (shiftedStart < 0) clampedZeroCount += 1;

    const startMs = Math.max(0, shiftedStart);
    const endMs = Math.max(startMs + 250, shiftedEnd);
    let text = options.stripFormattingTags !== false ? stripCueTags(cue.text) : cue.text;
    const isRtl = containsArabicText(text);
    if (options.wrapRtlEmbedding && isRtl && options.targetFormat !== 'txt') {
      text = text
        .split('\n')
        .map((ln) => (containsArabicText(ln) ? `\u202B${ln}\u202C` : ln))
        .join('\n');
    }

    return {
      index: idx + 1,
      startMs,
      endMs,
      text,
      isRtl,
    };
  });

  if (clampedZeroCount > 0) {
    alerts.push({
      severity: 'warning',
      code: 'SUBTITLE_NEGATIVE_CLAMPED',
      messageAr: `تم تثبيت ${clampedZeroCount} سطر عند الصفر (00:00:00) لأن التقديم السالب كان سيجعل توقيتها سالبًا.`,
      messageEn: `Clamped ${clampedZeroCount} cues to 00:00:00 because negative shift exceeded cue start time.`,
    });
  }

  let body = '';
  const targetFormat = options.targetFormat;

  if (targetFormat === 'srt') {
    body = processedCues
      .map((c) => `${c.index}\n${formatTimestampSrt(c.startMs)} --> ${formatTimestampSrt(c.endMs)}\n${c.text}`)
      .join('\n\n');
  } else if (targetFormat === 'vtt') {
    const cuesText = processedCues
      .map((c) => `${c.index}\n${formatTimestampVtt(c.startMs)} --> ${formatTimestampVtt(c.endMs)}\n${c.text}`)
      .join('\n\n');
    body = `WEBVTT\n\n${cuesText}`;
  } else if (targetFormat === 'ass') {
    const title = options.title?.trim() || 'Image Solutions Subtitle';
    const header = `[Script Info]
Title: ${title}
ScriptType: v4.00+
WrapStyle: 0
ScaledBorderAndShadow: yes
PlayResX: 1920
PlayResY: 1080

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,IBM Plex Sans Arabic,56,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,2.5,1,2,40,40,48,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`;
    const events = processedCues
      .map(
        (c) =>
          `Dialogue: 0,${formatTimestampAss(c.startMs)},${formatTimestampAss(c.endMs)},Default,,0,0,0,,${c.text.replace(/\n/g, '\\N')}`
      )
      .join('\n');
    body = `${header}\n${events}`;
  } else if (targetFormat === 'lrc') {
    body = processedCues
      .map((c) => `[${formatTimestampLrc(c.startMs)}]${c.text.replace(/\n/g, ' ')}`)
      .join('\n');
  } else {
    body = processedCues.map((c) => c.text).join('\n');
  }

  const outputText = options.includeBom && targetFormat !== 'txt' ? `\uFEFF${body}` : body;

  return {
    sourceFormat,
    targetFormat,
    sourceDecoding,
    cues: processedCues,
    outputText,
    shiftMsApplied: shiftMs,
    clampedZeroCount,
    alerts,
  };
}

export function buildSampleArabicSubtitleSrt(): string {
  return `1
00:00:01,000 --> 00:00:04,200
مرحباً بكم في محرر ومزامن الترجمات الاحترافي

2
00:00:04,800 --> 00:00:08,500
<i>يدعم المحرك تحويل SRT وWebVTT وASS بدقة كاملة</i>

3
00:00:09,100 --> 00:00:13,000
Bilingual subtitles stay aligned even after time shifting!
`;
}

// ============================================================================
// PART 3: HASH AUDIT, BINARY COMPARE & FILE SPLIT / REASSEMBLE
// ============================================================================

export interface FileChecksumReport {
  fileName: string;
  byteLength: number;
  crc32: string;
  md5: string;
  sha1: string;
  sha256: string;
  sha384: string;
  sha512: string;
}

export interface BinaryDiffResult {
  fileA: { name: string; size: number; sha256: string };
  fileB: { name: string; size: number; sha256: string };
  identical: boolean;
  sizeDeltaBytes: number;
  comparedBytesCount: number;
  differingBytesCount: number;
  matchPercent: number;
  firstDiffOffset: number | null;
  hexPreviewA: string;
  hexPreviewB: string;
}

export interface SplitFileChunk {
  index: number;
  partName: string;
  bytes: Uint8Array;
  sha256: string;
}

export interface SplitFileBundleResult {
  originalName: string;
  originalSize: number;
  originalSha256: string;
  chunkSizeBytes: number;
  chunks: SplitFileChunk[];
  manifestJson: string;
  zipBytes: Uint8Array;
}

// IEEE 802.3 CRC-32 table
const CRC32_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

export function computeCrc32Hex(bytes: Uint8Array): string {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return ((crc ^ 0xffffffff) >>> 0).toString(16).padStart(8, '0');
}

/**
 * Pure TypeScript RFC 1321 MD5 implementation (works identically in browser & Node).
 */
export function computeMd5Hex(inputBytes: Uint8Array): string {
  const origLen = inputBytes.length;
  const bitLen = origLen * 8;
  const padLen = (((56 - ((origLen + 1) % 64)) + 64) % 64);
  const totalLen = origLen + 1 + padLen + 8;
  const buf = new Uint8Array(totalLen);
  buf.set(inputBytes, 0);
  buf[origLen] = 0x80;

  const view = new DataView(buf.buffer);
  view.setUint32(totalLen - 8, bitLen >>> 0, true);
  view.setUint32(totalLen - 4, Math.floor(bitLen / 0x100000000) >>> 0, true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  const S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i++) {
    K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0;
  }

  for (let offset = 0; offset < totalLen; offset += 64) {
    const M = new Uint32Array(16);
    for (let j = 0; j < 16; j++) {
      M[j] = view.getUint32(offset + j * 4, true);
    }

    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;

    for (let i = 0; i < 64; i++) {
      let F = 0;
      let g = 0;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      F = (F + A + K[i] + M[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      const rot = S[i];
      B = (B + ((F << rot) | (F >>> (32 - rot)))) >>> 0;
    }

    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const out = new Uint8Array(16);
  const ov = new DataView(out.buffer);
  ov.setUint32(0, a0, true);
  ov.setUint32(4, b0, true);
  ov.setUint32(8, c0, true);
  ov.setUint32(12, d0, true);
  return Array.from(out, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function digestWebCryptoHex(
  algo: 'SHA-1' | 'SHA-256' | 'SHA-384' | 'SHA-512',
  bytes: Uint8Array
): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('واجهة WebCrypto غير متوفرة في بيئة التشغيل الحالية.');
  }
  const digest = await subtle.digest(algo, new Uint8Array(bytes));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function computeAllFileHashes(
  bytes: Uint8Array,
  fileName = 'file'
): Promise<FileChecksumReport> {
  const [sha1, sha256, sha384, sha512] = await Promise.all([
    digestWebCryptoHex('SHA-1', bytes),
    digestWebCryptoHex('SHA-256', bytes),
    digestWebCryptoHex('SHA-384', bytes),
    digestWebCryptoHex('SHA-512', bytes),
  ]);

  return {
    fileName,
    byteLength: bytes.length,
    crc32: computeCrc32Hex(bytes),
    md5: computeMd5Hex(bytes),
    sha1,
    sha256,
    sha384,
    sha512,
  };
}

function bytesToHexSlice(bytes: Uint8Array, start: number, count = 16): string {
  if (start >= bytes.length) return '(EOF)';
  const end = Math.min(bytes.length, start + count);
  return Array.from(bytes.subarray(start, end), (b) => b.toString(16).padStart(2, '0')).join(' ');
}

export async function compareBinaryBuffers(
  bytesA: Uint8Array,
  nameA: string,
  bytesB: Uint8Array,
  nameB: string
): Promise<BinaryDiffResult> {
  const [sha256A, sha256B] = await Promise.all([
    digestWebCryptoHex('SHA-256', bytesA),
    digestWebCryptoHex('SHA-256', bytesB),
  ]);

  const maxLen = Math.max(bytesA.length, bytesB.length);
  const minLen = Math.min(bytesA.length, bytesB.length);
  let differingBytesCount = Math.abs(bytesA.length - bytesB.length);
  let firstDiffOffset: number | null = bytesA.length !== bytesB.length ? minLen : null;

  for (let i = 0; i < minLen; i++) {
    if (bytesA[i] !== bytesB[i]) {
      differingBytesCount += 1;
      if (firstDiffOffset === null || i < firstDiffOffset) {
        firstDiffOffset = i;
      }
    }
  }

  const identical = differingBytesCount === 0 && sha256A === sha256B;
  const matchPercent =
    maxLen === 0 ? 100 : Math.max(0, Math.round(((maxLen - differingBytesCount) / maxLen) * 10000) / 100);

  const previewOffset = firstDiffOffset ?? 0;

  return {
    fileA: { name: nameA, size: bytesA.length, sha256: sha256A },
    fileB: { name: nameB, size: bytesB.length, sha256: sha256B },
    identical,
    sizeDeltaBytes: bytesB.length - bytesA.length,
    comparedBytesCount: maxLen,
    differingBytesCount,
    matchPercent,
    firstDiffOffset,
    hexPreviewA: bytesToHexSlice(bytesA, previewOffset, 16),
    hexPreviewB: bytesToHexSlice(bytesB, previewOffset, 16),
  };
}

export async function splitBytesIntoChunks(
  bytes: Uint8Array,
  fileName: string,
  chunkSizeBytes: number
): Promise<SplitFileBundleResult> {
  const safeChunkSize = Math.max(1024, Math.floor(chunkSizeBytes));
  if (bytes.length === 0) {
    throw new Error('الملف فارغ ولا يمكن تقسيمه.');
  }

  const originalSha256 = await digestWebCryptoHex('SHA-256', bytes);
  const chunks: SplitFileChunk[] = [];
  const totalParts = Math.ceil(bytes.length / safeChunkSize);

  if (totalParts > 500) {
    throw new Error(
      `عدد الأجزاء الناتج (${totalParts}) كبير جدًا؛ اختر حجم جزء أكبر لتفادي إرهاق المتصفح.`
    );
  }

  const zip = new JSZip();
  for (let i = 0; i < totalParts; i++) {
    const start = i * safeChunkSize;
    const end = Math.min(bytes.length, start + safeChunkSize);
    const slice = bytes.slice(start, end);
    const sha256 = await digestWebCryptoHex('SHA-256', slice);
    const partName = `${fileName}.part-${String(i + 1).padStart(3, '0')}`;
    chunks.push({ index: i + 1, partName, bytes: slice, sha256 });
    zip.file(partName, slice);
  }

  const manifestObj = {
    originalName: fileName,
    originalSize: bytes.length,
    originalSha256,
    chunkSizeBytes: safeChunkSize,
    partCount: chunks.length,
    parts: chunks.map((c) => ({
      index: c.index,
      partName: c.partName,
      size: c.bytes.length,
      sha256: c.sha256,
    })),
  };
  const manifestJson = JSON.stringify(manifestObj, null, 2);
  zip.file(`${fileName}.manifest.json`, manifestJson);

  const zipBytes = await zip.generateAsync({
    type: 'uint8array',
    compression: 'STORE',
  });

  return {
    originalName: fileName,
    originalSize: bytes.length,
    originalSha256,
    chunkSizeBytes: safeChunkSize,
    chunks,
    manifestJson,
    zipBytes,
  };
}

export async function mergeOrderedChunks(
  parts: Array<{ name: string; bytes: Uint8Array }>,
  expectedSha256?: string
): Promise<{
  mergedBytes: Uint8Array;
  outputFileName: string;
  sha256: string;
  verifiedExpectedSha: boolean | null;
}> {
  if (parts.length === 0) {
    throw new Error('أضف أجزاء الملف بالترتيب أولًا لدمجها.');
  }

  const sorted = [...parts].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const totalLen = sorted.reduce((s, p) => s + p.bytes.length, 0);
  const mergedBytes = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of sorted) {
    mergedBytes.set(p.bytes, pos);
    pos += p.bytes.length;
  }

  const sha256 = await digestWebCryptoHex('SHA-256', mergedBytes);
  const outputFileName = sorted[0].name.replace(/\.part-\d+$/i, '') || 'reassembled-file.bin';
  const expectedClean = expectedSha256?.trim().toLowerCase();
  const verifiedExpectedSha = expectedClean ? expectedClean === sha256.toLowerCase() : null;

  return {
    mergedBytes,
    outputFileName,
    sha256,
    verifiedExpectedSha,
  };
}
