export type JsonIndentOption = 2 | 4 | 'tab';

export interface JsonValidationError {
  message: string;
  line: number;
  column: number;
  position: number;
  snippet: string;
}

export interface JsonStats {
  bytes: number;
  chars: number;
  keys: number;
  maxDepth: number;
  arrays: number;
  objects: number;
  primitives: number;
}

export type JsonValidationResult =
  | {
      ok: true;
      value: unknown;
      stats: JsonStats;
    }
  | {
      ok: false;
      error: JsonValidationError;
    };

function getUtf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).length;
  }
  return Buffer.byteLength(text, 'utf8');
}

export function computePositionLineColumn(
  text: string,
  position: number
): { line: number; column: number; snippet: string } {
  const clamped = Math.max(0, Math.min(text.length, position));
  let line = 1;
  let lastLineStart = 0;
  for (let i = 0; i < clamped; i++) {
    if (text.charCodeAt(i) === 10) {
      line += 1;
      lastLineStart = i + 1;
    }
  }
  const column = clamped - lastLineStart + 1;
  const lineEndIdx = text.indexOf('\n', lastLineStart);
  const snippet = text
    .slice(lastLineStart, lineEndIdx === -1 ? text.length : lineEndIdx)
    .replace(/\r$/, '');

  return { line, column, snippet };
}

function extractErrorPosition(message: string, input: string): number {
  // V8 / Node 20+: "... at position 42"
  const posMatch = message.match(/at position\s+(\d+)/i);
  if (posMatch) {
    return Math.max(0, Math.min(input.length, Number.parseInt(posMatch[1], 10)));
  }

  // Firefox / Safari: "line 3 column 7"
  const lineColMatch = message.match(/line\s+(\d+)\s+column\s+(\d+)/i);
  if (lineColMatch) {
    const targetLine = Math.max(1, Number.parseInt(lineColMatch[1], 10));
    const targetCol = Math.max(1, Number.parseInt(lineColMatch[2], 10));
    const lines = input.split('\n');
    let offset = 0;
    for (let i = 0; i < Math.min(targetLine - 1, lines.length); i++) {
      offset += lines[i].length + 1;
    }
    return Math.max(0, Math.min(input.length, offset + targetCol - 1));
  }

  // Unexpected end of JSON input -> point at the end of non-whitespace content
  if (/unexpected end of json input/i.test(message)) {
    const trimmedLen = input.trimEnd().length;
    return Math.max(0, trimmedLen > 0 ? trimmedLen : 0);
  }

  return 0;
}

export function computeJsonStats(value: unknown, rawText: string): JsonStats {
  let keys = 0;
  let arrays = 0;
  let objects = 0;
  let primitives = 0;
  let maxDepth = 0;

  const visit = (node: unknown, depth: number) => {
    if (depth > maxDepth) maxDepth = depth;
    if (Array.isArray(node)) {
      arrays += 1;
      for (const item of node) {
        visit(item, depth + 1);
      }
      return;
    }
    if (node !== null && typeof node === 'object') {
      objects += 1;
      const entries = Object.entries(node as Record<string, unknown>);
      keys += entries.length;
      for (const [, v] of entries) {
        visit(v, depth + 1);
      }
      return;
    }
    primitives += 1;
  };

  visit(value, 1);

  return {
    bytes: getUtf8ByteLength(rawText),
    chars: rawText.length,
    keys,
    maxDepth,
    arrays,
    objects,
    primitives,
  };
}

export function validateAndParseJson(input: string): JsonValidationResult {
  if (!input.trim()) {
    return {
      ok: false,
      error: {
        message: 'JSON input is empty',
        line: 1,
        column: 1,
        position: 0,
        snippet: '',
      },
    };
  }

  try {
    const value: unknown = JSON.parse(input);
    return {
      ok: true,
      value,
      stats: computeJsonStats(value, input),
    };
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : 'Invalid JSON syntax';
    const position = extractErrorPosition(rawMessage, input);
    const { line, column, snippet } = computePositionLineColumn(input, position);

    return {
      ok: false,
      error: {
        message: rawMessage,
        line,
        column,
        position,
        snippet,
      },
    };
  }
}

export function sortJsonKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sortJsonKeysDeep(item));
  }
  if (value !== null && typeof value === 'object') {
    const sorted: Record<string, unknown> = {};
    const keys = Object.keys(value as Record<string, unknown>).sort((a, b) =>
      a.localeCompare(b, 'en', { sensitivity: 'base' })
    );
    for (const key of keys) {
      sorted[key] = sortJsonKeysDeep((value as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return value;
}

export function formatJson(
  input: string,
  indent: JsonIndentOption = 2,
  sortKeys = false
): { ok: true; output: string; stats: JsonStats } | { ok: false; error: JsonValidationError } {
  const parsed = validateAndParseJson(input);
  if (!parsed.ok) return parsed;
  const target = sortKeys ? sortJsonKeysDeep(parsed.value) : parsed.value;
  const space = indent === 'tab' ? '\t' : indent;
  const output = JSON.stringify(target, null, space);
  return {
    ok: true,
    output,
    stats: computeJsonStats(target, output),
  };
}

export function minifyJson(
  input: string,
  sortKeys = false
): { ok: true; output: string; stats: JsonStats } | { ok: false; error: JsonValidationError } {
  const parsed = validateAndParseJson(input);
  if (!parsed.ok) return parsed;
  const target = sortKeys ? sortJsonKeysDeep(parsed.value) : parsed.value;
  const output = JSON.stringify(target);
  return {
    ok: true,
    output,
    stats: computeJsonStats(target, output),
  };
}

export function formatJsonErrorSummaryAr(error: JsonValidationError): string {
  if (error.message === 'JSON input is empty') {
    return 'الحقل فارغ — الصق نص JSON أو ارفع ملف .json للتحقق والتنسيق.';
  }
  return `خطأ في صياغة JSON عند السطر ${error.line}، العمود ${error.column}: ${error.message}`;
}

export function formatJsonErrorSummaryEn(error: JsonValidationError): string {
  if (error.message === 'JSON input is empty') {
    return 'Input is empty — paste JSON text or upload a .json file to validate and format.';
  }
  return `JSON syntax error at line ${error.line}, column ${error.column}: ${error.message}`;
}

export const SAMPLE_JSON_DOCUMENT = `{
  "platform": "Image Solutions",
  "version": "2.4.0",
  "privacy": {
    "localOnly": true,
    "serverUploads": false,
    "supportedLocales": ["ar", "en"]
  },
  "sections": [
    { "id": "image", "activeTools": 28 },
    { "id": "pdf", "activeTools": 18 },
    { "id": "file", "activeTools": 13 },
    { "id": "text", "activeTools": 8 }
  ],
  "limits": {
    "maxFileSizeMB": 100,
    "notes": null
  }
}`;
