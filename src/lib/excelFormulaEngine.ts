import { cellKey, type ExcelTableState } from './excelTableStudioEngine.ts';

export type FormulaScalar = number | string | boolean;

export interface FormulaEvalResult {
  raw: string;
  isFormula: boolean;
  value: FormulaScalar | null;
  display: string;
  error?: string;
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'string'; value: string }
  | { type: 'ident'; value: string }
  | { type: 'ref'; ref: string }
  | { type: 'colon' }
  | { type: 'comma' }
  | { type: 'semicolon' }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'percent' }
  | { type: 'op'; value: string }
  | { type: 'eof' };

const CELL_REF_RE = /^\$?([A-Za-z]{1,3})\$?(\d+)$/;

export function isFormulaString(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  return trimmed.startsWith('=') && trimmed.length > 1;
}

export function columnLettersToIndex(letters: string): number {
  const upper = letters.toUpperCase();
  let index = 0;
  for (let i = 0; i < upper.length; i++) {
    index = index * 26 + (upper.charCodeAt(i) - 64);
  }
  return index - 1;
}

export function parseCellRef(token: string): { r: number; c: number } | null {
  const match = CELL_REF_RE.exec(token.trim());
  if (!match) return null;
  const c = columnLettersToIndex(match[1]);
  const r = Number(match[2]) - 1;
  if (!Number.isFinite(r) || !Number.isFinite(c) || r < 0 || c < 0) return null;
  return { r, c };
}

function tokenizeFormula(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const len = expr.length;

  while (i < len) {
    const ch = expr[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      i++;
      continue;
    }

    // String literal "..."
    if (ch === '"') {
      i++;
      let str = '';
      while (i < len) {
        if (expr[i] === '"' && expr[i + 1] === '"') {
          str += '"';
          i += 2;
        } else if (expr[i] === '"') {
          i++;
          break;
        } else {
          str += expr[i++];
        }
      }
      tokens.push({ type: 'string', value: str });
      continue;
    }

    // Number literal
    if ((ch >= '0' && ch <= '9') || (ch === '.' && expr[i + 1] >= '0' && expr[i + 1] <= '9')) {
      let numStr = '';
      while (i < len && ((expr[i] >= '0' && expr[i] <= '9') || expr[i] === '.')) {
        numStr += expr[i++];
      }
      const num = Number(numStr);
      if (!Number.isFinite(num)) throw new Error('#ERROR!');
      tokens.push({ type: 'number', value: num });
      continue;
    }

    // Single-char delimiters
    if (ch === ':') {
      tokens.push({ type: 'colon' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma' });
      i++;
      continue;
    }
    if (ch === ';') {
      tokens.push({ type: 'semicolon' });
      i++;
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }
    if (ch === '%') {
      tokens.push({ type: 'percent' });
      i++;
      continue;
    }

    // Two-char comparison operators
    const two = expr.slice(i, i + 2);
    if (two === '<=' || two === '>=' || two === '<>') {
      tokens.push({ type: 'op', value: two });
      i += 2;
      continue;
    }

    // Single-char operators
    if ('+-*/^=<>'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }

    // Identifier or cell reference (supports $A$1)
    if (ch === '$' || (ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch === '_') {
      let word = '';
      while (
        i < len &&
        ((expr[i] >= 'A' && expr[i] <= 'Z') ||
          (expr[i] >= 'a' && expr[i] <= 'z') ||
          (expr[i] >= '0' && expr[i] <= '9') ||
          expr[i] === '$' ||
          expr[i] === '_' ||
          expr[i] === '.')
      ) {
        word += expr[i++];
      }
      if (CELL_REF_RE.test(word)) {
        tokens.push({ type: 'ref', ref: word });
      } else {
        tokens.push({ type: 'ident', value: word.toUpperCase() });
      }
      continue;
    }

    throw new Error('#ERROR!');
  }

  tokens.push({ type: 'eof' });
  return tokens;
}

function toNumeric(val: FormulaScalar | null | undefined): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/,/g, '');
    if (cleaned === '') return 0;
    if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
      const n = Number(cleaned);
      return Number.isFinite(n) ? n : 0;
    }
    throw new Error('#VALUE!');
  }
  return 0;
}

function toOptionalNumeric(val: FormulaScalar | null | undefined): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string') {
    const cleaned = val.trim().replace(/,/g, '');
    if (cleaned === '') return null;
    if (/^-?\d+(\.\d+)?$/.test(cleaned)) {
      const n = Number(cleaned);
      return Number.isFinite(n) ? n : null;
    }
  }
  return null;
}

function isTruthy(val: FormulaScalar | null | undefined): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') return val.trim().toLowerCase() === 'true' || toNumeric(val) !== 0;
  return false;
}

export function formatCalculatedNumber(num: number): string {
  if (!Number.isFinite(num)) return '#NUM!';
  const normalized = Math.abs(num) < 1e-11 ? 0 : num;
  if (Number.isInteger(normalized)) return String(normalized);
  // Strip IEEE-754 floating point noise while keeping up to 4 decimals
  const fixed = normalized.toFixed(4).replace(/\.?0+$/, '');
  return fixed === '-0' ? '0' : fixed;
}

function formatScalar(val: FormulaScalar | null): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return formatCalculatedNumber(val);
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  return val;
}

interface EvaluatorContext {
  state: ExcelTableState;
  cache: Map<string, FormulaEvalResult>;
  visiting: Set<string>;
}

function parseRawScalar(raw: string): FormulaScalar | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const cleaned = trimmed.replace(/,/g, '');
  if (/^-?\d+(\.\d+)?$/.test(cleaned) && !/^0\d+$/.test(cleaned)) {
    const num = Number(cleaned);
    if (Number.isFinite(num)) return num;
  }
  if (/^-?\d+(\.\d+)?%$/.test(cleaned)) {
    const num = Number(cleaned.slice(0, -1)) / 100;
    if (Number.isFinite(num)) return num;
  }
  return raw;
}

function evalCellValue(ctx: EvaluatorContext, r: number, c: number): FormulaScalar | null {
  if (r < 0 || c < 0 || r >= ctx.state.rowCount || c >= ctx.state.colCount) {
    throw new Error('#REF!');
  }
  const key = cellKey(r, c);
  const cached = ctx.cache.get(key);
  if (cached) {
    if (cached.error) throw new Error(cached.error);
    return cached.value;
  }
  const raw = ctx.state.cells[key]?.value ?? '';
  if (!isFormulaString(raw)) {
    return parseRawScalar(raw);
  }
  const evaluated = evaluateCellInternal(ctx, r, c);
  if (evaluated.error) throw new Error(evaluated.error);
  return evaluated.value;
}

class FormulaParser {
  private pos = 0;
  private readonly tokens: Token[];
  private readonly ctx: EvaluatorContext;

  constructor(tokens: Token[], ctx: EvaluatorContext) {
    this.tokens = tokens;
    this.ctx = ctx;
  }

  private peek(): Token {
    return this.tokens[this.pos] ?? { type: 'eof' };
  }

  private consume(): Token {
    return this.tokens[this.pos++] ?? { type: 'eof' };
  }

  parse(): FormulaScalar | null {
    const val = this.parseComparison();
    if (this.peek().type !== 'eof') {
      throw new Error('#ERROR!');
    }
    return val;
  }

  private parseComparison(): FormulaScalar | null {
    let left = this.parseAddSub();
    while (true) {
      const tok = this.peek();
      if (tok.type === 'op' && ['=', '<>', '<', '<=', '>', '>='].includes(tok.value)) {
        this.consume();
        const right = this.parseAddSub();
        const lNum = toOptionalNumeric(left);
        const rNum = toOptionalNumeric(right);
        const l = lNum !== null && rNum !== null ? lNum : String(left ?? '').toLowerCase();
        const r = lNum !== null && rNum !== null ? rNum : String(right ?? '').toLowerCase();
        switch (tok.value) {
          case '=':
            left = l === r;
            break;
          case '<>':
            left = l !== r;
            break;
          case '<':
            left = l < r;
            break;
          case '<=':
            left = l <= r;
            break;
          case '>':
            left = l > r;
            break;
          case '>=':
            left = l >= r;
            break;
        }
      } else {
        break;
      }
    }
    return left;
  }

  private parseAddSub(): FormulaScalar | null {
    let left = this.parseMulDiv();
    while (true) {
      const tok = this.peek();
      if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        this.consume();
        const right = this.parseMulDiv();
        const a = toNumeric(left);
        const b = toNumeric(right);
        left = tok.value === '+' ? a + b : a - b;
      } else {
        break;
      }
    }
    return left;
  }

  private parseMulDiv(): FormulaScalar | null {
    let left = this.parsePower();
    while (true) {
      const tok = this.peek();
      if (tok.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        this.consume();
        const right = this.parsePower();
        const a = toNumeric(left);
        const b = toNumeric(right);
        if (tok.value === '/') {
          if (b === 0) throw new Error('#DIV/0!');
          left = a / b;
        } else {
          left = a * b;
        }
      } else {
        break;
      }
    }
    return left;
  }

  private parsePower(): FormulaScalar | null {
    let base = this.parseUnary();
    const tok = this.peek();
    if (tok.type === 'op' && tok.value === '^') {
      this.consume();
      const exp = this.parsePower();
      const result = Math.pow(toNumeric(base), toNumeric(exp));
      if (!Number.isFinite(result)) throw new Error('#NUM!');
      base = result;
    }
    return base;
  }

  private parseUnary(): FormulaScalar | null {
    const tok = this.peek();
    if (tok.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      this.consume();
      const val = this.parseUnary();
      return tok.value === '-' ? -toNumeric(val) : toNumeric(val);
    }
    let val = this.parsePrimary();
    while (this.peek().type === 'percent') {
      this.consume();
      val = toNumeric(val) / 100;
    }
    return val;
  }

  private parsePrimary(): FormulaScalar | null {
    const tok = this.peek();

    if (tok.type === 'number') {
      this.consume();
      return tok.value;
    }

    if (tok.type === 'string') {
      this.consume();
      return tok.value;
    }

    if (tok.type === 'lparen') {
      this.consume();
      const inner = this.parseComparison();
      if (this.peek().type !== 'rparen') throw new Error('#ERROR!');
      this.consume();
      return inner;
    }

    if (tok.type === 'ref') {
      this.consume();
      const parsed = parseCellRef(tok.ref);
      if (!parsed) throw new Error('#REF!');
      return evalCellValue(this.ctx, parsed.r, parsed.c);
    }

    if (tok.type === 'ident') {
      this.consume();
      if (tok.value === 'TRUE') return true;
      if (tok.value === 'FALSE') return false;
      if (this.peek().type !== 'lparen') throw new Error('#NAME?');
      this.consume(); // '('
      return this.parseFunctionCall(tok.value);
    }

    throw new Error('#ERROR!');
  }

  private collectArgValues(): Array<FormulaScalar | null> {
    const values: Array<FormulaScalar | null> = [];
    if (this.peek().type === 'rparen') {
      this.consume();
      return values;
    }

    while (true) {
      const startTok = this.peek();
      const nextTok = this.tokens[this.pos + 1];

      // Handle cell range like A1:B5 directly as function argument
      if (startTok.type === 'ref' && nextTok?.type === 'colon') {
        const endTok = this.tokens[this.pos + 2];
        if (!endTok || endTok.type !== 'ref') throw new Error('#REF!');
        this.pos += 3;
        const start = parseCellRef(startTok.ref);
        const end = parseCellRef(endTok.ref);
        if (!start || !end) throw new Error('#REF!');
        const r1 = Math.min(start.r, end.r);
        const r2 = Math.max(start.r, end.r);
        const c1 = Math.min(start.c, end.c);
        const c2 = Math.max(start.c, end.c);
        if (r2 >= this.ctx.state.rowCount || c2 >= this.ctx.state.colCount) {
          throw new Error('#REF!');
        }
        for (let r = r1; r <= r2; r++) {
          for (let c = c1; c <= c2; c++) {
            values.push(evalCellValue(this.ctx, r, c));
          }
        }
      } else {
        values.push(this.parseComparison());
      }

      const sep = this.peek();
      if (sep.type === 'comma' || sep.type === 'semicolon') {
        this.consume();
        continue;
      }
      if (sep.type === 'rparen') {
        this.consume();
        break;
      }
      throw new Error('#ERROR!');
    }

    return values;
  }

  private parseRawIfArgs(): FormulaScalar | null {
    const cond = this.parseComparison();
    const sep1 = this.peek();
    if (sep1.type !== 'comma' && sep1.type !== 'semicolon') throw new Error('#ERROR!');
    this.consume();

    const truthy = isTruthy(cond);
    let trueVal: FormulaScalar | null = null;
    if (truthy) {
      trueVal = this.parseComparison();
    } else {
      this.skipBalancedArg();
    }

    const sep2 = this.peek();
    if (sep2.type === 'rparen') {
      this.consume();
      return truthy ? trueVal : false;
    }
    if (sep2.type !== 'comma' && sep2.type !== 'semicolon') throw new Error('#ERROR!');
    this.consume();

    let falseVal: FormulaScalar | null = null;
    if (!truthy) {
      falseVal = this.parseComparison();
    } else {
      this.skipBalancedArg();
    }

    if (this.peek().type !== 'rparen') throw new Error('#ERROR!');
    this.consume();
    return truthy ? trueVal : falseVal;
  }

  private skipBalancedArg(): void {
    let depth = 0;
    while (this.pos < this.tokens.length) {
      const tok = this.tokens[this.pos];
      if (tok.type === 'lparen') {
        depth++;
        this.pos++;
      } else if (tok.type === 'rparen') {
        if (depth === 0) return;
        depth--;
        this.pos++;
      } else if ((tok.type === 'comma' || tok.type === 'semicolon') && depth === 0) {
        return;
      } else if (tok.type === 'eof') {
        throw new Error('#ERROR!');
      } else {
        this.pos++;
      }
    }
  }

  private parseFunctionCall(name: string): FormulaScalar | null {
    if (name === 'IF') {
      return this.parseRawIfArgs();
    }

    const args = this.collectArgValues();

    switch (name) {
      case 'SUM': {
        let total = 0;
        for (const v of args) {
          const n = toOptionalNumeric(v);
          if (n !== null) total += n;
        }
        return total;
      }
      case 'AVERAGE':
      case 'AVG': {
        let total = 0;
        let count = 0;
        for (const v of args) {
          const n = toOptionalNumeric(v);
          if (n !== null) {
            total += n;
            count++;
          }
        }
        if (count === 0) throw new Error('#DIV/0!');
        return total / count;
      }
      case 'COUNT': {
        let count = 0;
        for (const v of args) {
          if (toOptionalNumeric(v) !== null) count++;
        }
        return count;
      }
      case 'COUNTA': {
        let count = 0;
        for (const v of args) {
          if (v !== null && v !== undefined && String(v).trim() !== '') count++;
        }
        return count;
      }
      case 'MIN': {
        const nums = args.map(toOptionalNumeric).filter((n): n is number => n !== null);
        return nums.length ? Math.min(...nums) : 0;
      }
      case 'MAX': {
        const nums = args.map(toOptionalNumeric).filter((n): n is number => n !== null);
        return nums.length ? Math.max(...nums) : 0;
      }
      case 'ROUND': {
        if (args.length < 1 || args.length > 2) throw new Error('#VALUE!');
        const num = toNumeric(args[0]);
        const digits = args.length === 2 ? Math.trunc(toNumeric(args[1])) : 0;
        const factor = Math.pow(10, digits);
        return Math.round(num * factor) / factor;
      }
      case 'ABS': {
        if (args.length !== 1) throw new Error('#VALUE!');
        return Math.abs(toNumeric(args[0]));
      }
      default:
        throw new Error('#NAME?');
    }
  }
}

function evaluateCellInternal(
  ctx: EvaluatorContext,
  r: number,
  c: number
): FormulaEvalResult {
  const key = cellKey(r, c);
  const cached = ctx.cache.get(key);
  if (cached) return cached;

  const raw = ctx.state.cells[key]?.value ?? '';
  if (!isFormulaString(raw)) {
    const scalar = parseRawScalar(raw);
    const result: FormulaEvalResult = {
      raw,
      isFormula: false,
      value: scalar,
      display: raw,
    };
    ctx.cache.set(key, result);
    return result;
  }

  if (ctx.visiting.has(key)) {
    const circ: FormulaEvalResult = {
      raw,
      isFormula: true,
      value: null,
      display: '#CIRC!',
      error: '#CIRC!',
    };
    ctx.cache.set(key, circ);
    return circ;
  }

  ctx.visiting.add(key);
  try {
    const tokens = tokenizeFormula(raw.trim().slice(1));
    const parser = new FormulaParser(tokens, ctx);
    const value = parser.parse();
    const res: FormulaEvalResult = {
      raw,
      isFormula: true,
      value,
      display: formatScalar(value),
    };
    ctx.cache.set(key, res);
    return res;
  } catch (err) {
    const msg = err instanceof Error && err.message.startsWith('#') ? err.message : '#ERROR!';
    const res: FormulaEvalResult = {
      raw,
      isFormula: true,
      value: null,
      display: msg,
      error: msg,
    };
    ctx.cache.set(key, res);
    return res;
  } finally {
    ctx.visiting.delete(key);
  }
}

export function evaluateAllFormulas(
  state: ExcelTableState
): Record<string, FormulaEvalResult> {
  const ctx: EvaluatorContext = {
    state,
    cache: new Map(),
    visiting: new Set(),
  };

  const results: Record<string, FormulaEvalResult> = {};
  for (const [key, data] of Object.entries(state.cells)) {
    if (!isFormulaString(data?.value)) continue;
    const [rs, cs] = key.split(':');
    const r = Number(rs);
    const c = Number(cs);
    if (r >= 0 && r < state.rowCount && c >= 0 && c < state.colCount) {
      results[key] = evaluateCellInternal(ctx, r, c);
    }
  }
  return results;
}

export function evaluateCellFormula(
  state: ExcelTableState,
  r: number,
  c: number
): FormulaEvalResult {
  const ctx: EvaluatorContext = {
    state,
    cache: new Map(),
    visiting: new Set(),
  };
  return evaluateCellInternal(ctx, r, c);
}
