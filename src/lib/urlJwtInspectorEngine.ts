export interface QueryParamRow {
  id: string;
  key: string;
  value: string;
  isUtm: boolean;
}

export interface ParsedUrlDetails {
  valid: boolean;
  error?: string;
  rawInput: string;
  normalizedUrl: string;
  protocol: string;
  isUnsafeProtocol: boolean;
  origin: string;
  hostname: string;
  port: string;
  pathname: string;
  hash: string;
  params: QueryParamRow[];
  utmParams: QueryParamRow[];
}

export const UTM_PARAM_KEYS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
] as const;

export const UTM_PRESET_LABELS: Record<(typeof UTM_PARAM_KEYS)[number], { ar: string; en: string; placeholder: string }> = {
  utm_source: { ar: 'المصدر (utm_source)', en: 'Source (utm_source)', placeholder: 'google, newsletter, instagram' },
  utm_medium: { ar: 'الوسيط (utm_medium)', en: 'Medium (utm_medium)', placeholder: 'cpc, email, social' },
  utm_campaign: { ar: 'الحملة (utm_campaign)', en: 'Campaign (utm_campaign)', placeholder: 'ramadan_offer_2026' },
  utm_term: { ar: 'الكلمة المفتاحية (utm_term)', en: 'Term (utm_term)', placeholder: 'pdf+tools' },
  utm_content: { ar: 'المحتوى / الإعلان (utm_content)', en: 'Content (utm_content)', placeholder: 'header_banner' },
  utm_id: { ar: 'معرّف الحملة (utm_id)', en: 'Campaign ID (utm_id)', placeholder: 'cmp_104' },
};

const UNSAFE_PROTOCOLS = new Set(['javascript:', 'data:', 'vbscript:', 'file:']);

export function isUtmKey(key: string): boolean {
  return key.trim().toLowerCase().startsWith('utm_');
}

export function parseUrlDetails(rawInput: string): ParsedUrlDetails {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      error: 'empty',
      rawInput,
      normalizedUrl: '',
      protocol: '',
      isUnsafeProtocol: false,
      origin: '',
      hostname: '',
      port: '',
      pathname: '',
      hash: '',
      params: [],
      utmParams: [],
    };
  }

  let candidate = trimmed;
  // Auto-prepend https:// only for bare domains like "example.com/path?a=1"
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate) && !candidate.startsWith('/')) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    const unsafe = UNSAFE_PROTOCOLS.has(parsed.protocol.toLowerCase());
    const params: QueryParamRow[] = [];
    let idx = 0;
    parsed.searchParams.forEach((value, key) => {
      params.push({
        id: `p-${idx++}`,
        key,
        value,
        isUtm: isUtmKey(key),
      });
    });

    return {
      valid: true,
      rawInput,
      normalizedUrl: parsed.href,
      protocol: parsed.protocol.replace(/:$/, ''),
      isUnsafeProtocol: unsafe,
      origin: parsed.origin === 'null' ? '' : parsed.origin,
      hostname: parsed.hostname,
      port: parsed.port,
      pathname: parsed.pathname,
      hash: parsed.hash.replace(/^#/, ''),
      params,
      utmParams: params.filter((p) => p.isUtm),
    };
  } catch {
    return {
      valid: false,
      error: 'invalid_url',
      rawInput,
      normalizedUrl: '',
      protocol: '',
      isUnsafeProtocol: false,
      origin: '',
      hostname: '',
      port: '',
      pathname: '',
      hash: '',
      params: [],
      utmParams: [],
    };
  }
}

export function rebuildUrlWithParams(
  base: ParsedUrlDetails,
  params: QueryParamRow[],
  hashOverride?: string
): string {
  if (!base.valid || !base.normalizedUrl) return '';
  try {
    const parsed = new URL(base.normalizedUrl);
    parsed.search = '';
    for (const row of params) {
      const k = row.key.trim();
      if (!k) continue;
      parsed.searchParams.append(k, row.value);
    }
    const nextHash = (hashOverride ?? base.hash).replace(/^#/, '').trim();
    parsed.hash = nextHash ? `#${nextHash}` : '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function stripAllUtmParams(params: QueryParamRow[]): QueryParamRow[] {
  return params.filter((p) => !isUtmKey(p.key));
}

export interface JwtClaimTimestamp {
  key: 'iat' | 'nbf' | 'exp';
  unixSeconds: number;
  iso: string;
}

export type JwtExpiryStatus = 'valid' | 'expired' | 'not-yet-valid' | 'no-exp';

export interface JwtInspectionResult {
  valid: boolean;
  error?: 'empty' | 'invalid_format' | 'invalid_base64' | 'invalid_json';
  tokenWithoutBearer: string;
  headerRaw: string;
  payloadRaw: string;
  signaturePart: string;
  header: Record<string, unknown> | null;
  payload: Record<string, unknown> | null;
  algorithm: string;
  tokenType: string;
  isUnsignedWarning: boolean;
  expiryStatus: JwtExpiryStatus;
  timestamps: JwtClaimTimestamp[];
  secondsUntilExp: number | null;
  warnings: string[];
}

export function decodeBase64UrlToUtf8(segment: string): string {
  const clean = segment.replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    throw new Error('invalid_base64');
  }
  const padLen = (4 - (clean.length % 4)) % 4;
  const padded = clean + '='.repeat(padLen);

  let binary = '';
  if (typeof atob === 'function') {
    binary = atob(padded);
  } else {
    binary = Buffer.from(padded, 'base64').toString('binary');
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

export function encodeUtf8ToBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function' ? btoa(binary) : Buffer.from(binary, 'binary').toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function inspectJwtToken(rawToken: string, nowUnixSec = Math.floor(Date.now() / 1000)): JwtInspectionResult {
  const stripped = rawToken.trim().replace(/^Bearer\s+/i, '').trim();
  const baseFail = (error: JwtInspectionResult['error']): JwtInspectionResult => ({
    valid: false,
    error,
    tokenWithoutBearer: stripped,
    headerRaw: '',
    payloadRaw: '',
    signaturePart: '',
    header: null,
    payload: null,
    algorithm: '',
    tokenType: '',
    isUnsignedWarning: false,
    expiryStatus: 'no-exp',
    timestamps: [],
    secondsUntilExp: null,
    warnings: [],
  });

  if (!stripped) return baseFail('empty');
  const parts = stripped.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1]) {
    return baseFail('invalid_format');
  }

  let headerText = '';
  let payloadText = '';
  try {
    headerText = decodeBase64UrlToUtf8(parts[0]);
    payloadText = decodeBase64UrlToUtf8(parts[1]);
  } catch {
    return baseFail('invalid_base64');
  }

  let header: Record<string, unknown>;
  let payload: Record<string, unknown>;
  try {
    const h = JSON.parse(headerText);
    const p = JSON.parse(payloadText);
    if (typeof h !== 'object' || h === null || Array.isArray(h)) return baseFail('invalid_json');
    if (typeof p !== 'object' || p === null || Array.isArray(p)) return baseFail('invalid_json');
    header = h as Record<string, unknown>;
    payload = p as Record<string, unknown>;
  } catch {
    return baseFail('invalid_json');
  }

  const algorithm = typeof header.alg === 'string' ? header.alg : 'unknown';
  const tokenType = typeof header.typ === 'string' ? header.typ : 'JWT';
  const warnings: string[] = [];
  const isUnsignedWarning = algorithm.toLowerCase() === 'none' || parts[2].trim().length === 0;
  if (algorithm.toLowerCase() === 'none') {
    warnings.push('alg_none');
  }
  if (parts[2].trim().length === 0) {
    warnings.push('missing_signature');
  }

  const timestamps: JwtClaimTimestamp[] = [];
  for (const key of ['iat', 'nbf', 'exp'] as const) {
    const val = payload[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      const d = new Date(val * 1000);
      if (!Number.isNaN(d.getTime())) {
        timestamps.push({
          key,
          unixSeconds: val,
          iso: d.toISOString(),
        });
      }
    }
  }

  let expiryStatus: JwtExpiryStatus = 'no-exp';
  let secondsUntilExp: number | null = null;
  const nbf = typeof payload.nbf === 'number' ? payload.nbf : null;
  const exp = typeof payload.exp === 'number' ? payload.exp : null;

  if (exp !== null && Number.isFinite(exp)) {
    secondsUntilExp = Math.round(exp - nowUnixSec);
    if (nowUnixSec >= exp) {
      expiryStatus = 'expired';
    } else if (nbf !== null && Number.isFinite(nbf) && nowUnixSec < nbf) {
      expiryStatus = 'not-yet-valid';
    } else {
      expiryStatus = 'valid';
    }
  } else if (nbf !== null && Number.isFinite(nbf) && nowUnixSec < nbf) {
    expiryStatus = 'not-yet-valid';
  }

  return {
    valid: true,
    tokenWithoutBearer: stripped,
    headerRaw: JSON.stringify(header, null, 2),
    payloadRaw: JSON.stringify(payload, null, 2),
    signaturePart: parts[2],
    header,
    payload,
    algorithm,
    tokenType,
    isUnsignedWarning,
    expiryStatus,
    timestamps,
    secondsUntilExp,
    warnings,
  };
}

export function formatRelativeSeconds(seconds: number, lang: 'ar' | 'en'): string {
  const abs = Math.abs(Math.round(seconds));
  const days = Math.floor(abs / 86400);
  const hours = Math.floor((abs % 86400) / 3600);
  const mins = Math.floor((abs % 3600) / 60);
  const secs = abs % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(lang === 'ar' ? `${days} يوم` : `${days}d`);
  if (hours > 0) parts.push(lang === 'ar' ? `${hours} ساعة` : `${hours}h`);
  if (mins > 0 && days === 0) parts.push(lang === 'ar' ? `${mins} دقيقة` : `${mins}m`);
  if (parts.length === 0) parts.push(lang === 'ar' ? `${secs} ثانية` : `${secs}s`);
  return parts.join(lang === 'ar' ? ' و ' : ' ');
}

export const SAMPLE_URL_WITH_UTM =
  'https://example.com/products/design-kit?utm_source=instagram&utm_medium=social&utm_campaign=summer_launch_2026&utm_content=reel_bio&ref=studio&lang=ar#pricing';

export function buildSampleJwt(nowUnixSec = Math.floor(Date.now() / 1000)): string {
  const header = encodeUtf8ToBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = encodeUtf8ToBase64Url(
    JSON.stringify({
      sub: 'user_849201',
      name: 'Ahmed Mansour',
      role: 'editor',
      scope: 'tools:read tools:export',
      iat: nowUnixSec - 1800,
      exp: nowUnixSec + 7200,
    })
  );
  return `${header}.${payload}.demoSignatureOnlyNotCryptographicallyVerified`;
}
