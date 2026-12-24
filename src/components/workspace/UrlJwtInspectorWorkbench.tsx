import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Link2,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  buildSampleJwt,
  formatRelativeSeconds,
  inspectJwtToken,
  isUtmKey,
  parseUrlDetails,
  rebuildUrlWithParams,
  SAMPLE_URL_WITH_UTM,
  stripAllUtmParams,
  UTM_PARAM_KEYS,
  UTM_PRESET_LABELS,
  type QueryParamRow,
} from '../../lib/urlJwtInspectorEngine.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { HistoryControls } from './HistoryControls.tsx';

type ActiveTab = 'url' | 'jwt';

interface UrlJwtHistoryState {
  rawUrl: string;
  paramsOverride: QueryParamRow[] | null;
  hashOverride: string | null;
  rawJwt: string;
}

export function UrlJwtInspectorWorkbench() {
  const { lang, t } = useApp();
  const isRtl = lang === 'ar';
  const [tab, setTab] = useState<ActiveTab>('url');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const initialState = useMemo<UrlJwtHistoryState>(
    () => ({
      rawUrl: SAMPLE_URL_WITH_UTM,
      paramsOverride: null,
      hashOverride: null,
      rawJwt: buildSampleJwt(),
    }),
    []
  );
  const inspectorHistory = useHistory<UrlJwtHistoryState>(initialState, {
    maxSteps: 20,
    debounceMs: 250,
    allowInTextInputs: false,
  });
  const { rawUrl, paramsOverride, hashOverride, rawJwt } = inspectorHistory.state;

  const parsedUrl = useMemo(() => parseUrlDetails(rawUrl), [rawUrl]);
  const activeParams = paramsOverride ?? parsedUrl.params;
  const activeHash = hashOverride ?? parsedUrl.hash;
  const rebuiltUrl = useMemo(
    () => (parsedUrl.valid ? rebuildUrlWithParams(parsedUrl, activeParams, activeHash) : ''),
    [activeHash, activeParams, parsedUrl]
  );
  const jwtInfo = useMemo(() => inspectJwtToken(rawJwt), [rawJwt]);

  const setParamsOverride = (next: QueryParamRow[] | null, immediate = true) =>
    inspectorHistory.set((p) => ({ ...p, paramsOverride: next }), { immediate });
  const setHashOverride = (next: string | null) =>
    inspectorHistory.set((p) => ({ ...p, hashOverride: next }));
  const setRawJwt = (next: string, immediate = false) =>
    inspectorHistory.set((p) => ({ ...p, rawJwt: next }), { immediate });

  const copyText = (value: string, key: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleRawUrlChange = (next: string, immediate = false) => {
    inspectorHistory.set(
      (p) => ({ ...p, rawUrl: next, paramsOverride: null, hashOverride: null }),
      { immediate }
    );
  };

  const updateParam = (id: string, patch: Partial<Pick<QueryParamRow, 'key' | 'value'>>) => {
    const next = activeParams.map((row) => {
      if (row.id !== id) return row;
      const nextKey = patch.key ?? row.key;
      return {
        ...row,
        ...patch,
        key: nextKey,
        isUtm: isUtmKey(nextKey),
      };
    });
    setParamsOverride(next, false);
  };

  const removeParam = (id: string) => {
    setParamsOverride(activeParams.filter((row) => row.id !== id), true);
  };

  const addParam = (key = '', value = '') => {
    setParamsOverride(
      [
        ...activeParams,
        {
          id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          key,
          value,
          isUtm: isUtmKey(key),
        },
      ],
      true
    );
  };

  const existingKeysLower = useMemo(
    () => new Set(activeParams.map((p) => p.key.trim().toLowerCase())),
    [activeParams]
  );

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-6">
      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] pb-4">
        <button
          type="button"
          onClick={() => setTab('url')}
          className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
            tab === 'url'
              ? 'brand-gradient text-white'
              : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
          }`}
        >
          <Link2 className="h-4 w-4" />
          <span>{t('محلل الروابط ومعاملات UTM', 'URL & UTM Inspector')}</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('jwt')}
          className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors ${
            tab === 'jwt'
              ? 'brand-gradient text-white'
              : 'border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
          }`}
        >
          <KeyRound className="h-4 w-4" />
          <span>{t('مُفكّك ومحلل رموز JWT', 'JWT Token Decoder')}</span>
        </button>
      </div>

      {/* ================= TAB 1: URL & UTM ================= */}
      {tab === 'url' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-bold text-[var(--text-primary)]">
                {t('أدخل أو الصق الرابط الطويل', 'Paste or Enter Any URL')}
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleRawUrlChange(SAMPLE_URL_WITH_UTM, true)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>{t('مثال UTM', 'Load Sample')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRawUrlChange('', true)}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                >
                  {t('مسح', 'Clear')}
                </button>
              </div>
            </div>

            <textarea
              dir="ltr"
              rows={3}
              value={rawUrl}
              onChange={(e) => handleRawUrlChange(e.target.value)}
              placeholder="https://example.com/page?utm_source=google&utm_medium=cpc"
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)]"
            />

            {!parsedUrl.valid && rawUrl.trim().length > 0 && (
              <div className="flex items-center gap-2 text-xs text-rose-500">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{t('صيغة الرابط غير صالحة — تأكد من كتابة النطاق بشكل صحيح.', 'Invalid URL format — check the domain syntax.')}</span>
              </div>
            )}

            {parsedUrl.valid && parsedUrl.isUnsafeProtocol && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-300">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>
                  {t(
                    `تحذير أمني: هذا الرابط يستخدم بروتوكولًا غير آمن (${parsedUrl.protocol}:).`,
                    `Security warning: This URL uses an unsafe protocol (${parsedUrl.protocol}:).`
                  )}
                </span>
              </div>
            )}
          </div>

          {parsedUrl.valid && (
            <>
              {/* Parsed Structure Grid */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: t('البروتوكول', 'Protocol'), value: parsedUrl.protocol.toUpperCase() },
                  { label: t('النطاق (Host)', 'Hostname'), value: parsedUrl.hostname || '-' },
                  { label: t('المسار (Path)', 'Path'), value: parsedUrl.pathname || '/' },
                  {
                    label: t('معاملات التتبع UTM', 'UTM Parameters'),
                    value: String(activeParams.filter((p) => p.isUtm).length),
                  },
                ].map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3"
                  >
                    <p className="text-[11px] font-semibold text-[var(--text-secondary)]">{item.label}</p>
                    <p dir="ltr" className="mt-1 truncate font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                      {item.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Query & UTM Editor */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t(`تحرير المعاملات (${activeParams.length})`, `Query & UTM Parameters (${activeParams.length})`)}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => addParam('', '')}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                    >
                      <Plus className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                      <span>{t('إضافة معامل', 'Add Param')}</span>
                    </button>
                    {activeParams.some((p) => p.isUtm) && (
                      <button
                        type="button"
                        onClick={() => setParamsOverride(stripAllUtmParams(activeParams))}
                        className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{t('حذف كل UTM', 'Strip All UTM')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Quick-add missing UTM chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    {t('إضافة سريعة:', 'Quick add:')}
                  </span>
                  {UTM_PARAM_KEYS.filter((k) => !existingKeysLower.has(k)).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => addParam(k, '')}
                      className="rounded-md border border-dashed border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--accent-text)] hover:border-[var(--btn-primary)]"
                    >
                      + {k}
                    </button>
                  ))}
                </div>

                {/* Rows */}
                {activeParams.length === 0 ? (
                  <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-center text-xs text-[var(--text-secondary)]">
                    {t('لا توجد معاملات استعلام في هذا الرابط حالياً.', 'No query parameters in this URL yet.')}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeParams.map((row) => {
                      const preset = UTM_PRESET_LABELS[row.key.trim().toLowerCase() as keyof typeof UTM_PRESET_LABELS];
                      return (
                        <div
                          key={row.id}
                          className={`grid grid-cols-1 gap-2 rounded-lg border p-2.5 sm:grid-cols-12 sm:items-center ${
                            row.isUtm
                              ? 'border-[var(--btn-primary)]/40 bg-[var(--purple-panel)]/35'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
                          }`}
                        >
                          <div className="sm:col-span-4">
                            <input
                              dir="ltr"
                              type="text"
                              value={row.key}
                              onChange={(e) => updateParam(row.id, { key: e.target.value })}
                              placeholder="key"
                              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 font-mono-tabular text-xs font-semibold text-[var(--text-primary)]"
                            />
                          </div>
                          <div className="sm:col-span-7">
                            <input
                              dir="ltr"
                              type="text"
                              value={row.value}
                              onChange={(e) => updateParam(row.id, { value: e.target.value })}
                              placeholder={preset?.placeholder ?? 'value'}
                              className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                            />
                          </div>
                          <div className="flex justify-end sm:col-span-1">
                            <button
                              type="button"
                              onClick={() => removeParam(row.id)}
                              aria-label={t('حذف المعامل', 'Remove parameter')}
                              className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-rose-500/10 hover:text-rose-500"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Hash / Fragment */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    {t('القسم الداخلي (#Hash):', 'Fragment (#Hash):')}
                  </span>
                  <input
                    dir="ltr"
                    type="text"
                    value={activeHash}
                    onChange={(e) => setHashOverride(e.target.value)}
                    placeholder="section-id"
                    className="min-w-[180px] flex-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                  />
                </div>
              </div>

              {/* Rebuilt Output URL */}
              <div className="rounded-2xl border border-[var(--btn-primary)]/40 bg-[var(--bg-surface)] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('الرابط النهائي المُحدّث', 'Rebuilt Final URL')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => copyText(rebuiltUrl, 'rebuilt')}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                  >
                    {copiedKey === 'rebuilt' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'rebuilt' ? t('تم النسخ', 'Copied') : t('نسخ الرابط', 'Copy URL')}</span>
                  </button>
                </div>
                <div
                  dir="ltr"
                  className="break-all rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                >
                  {rebuiltUrl}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ================= TAB 2: JWT DECODER ================= */}
      {tab === 'jwt' && (
        <div className="space-y-5">
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            <span>
              {t(
                'فك ترميز محلي وآمن 100%: لا يغادر رمز JWT متصفحك أبدًا. هذه الأداة تعرض المحتوى فقط ولا تقوم بالتحقق من صحة التوقيع السري.',
                '100% local & private decoding: your JWT never leaves this browser. This inspector decodes Base64URL claims only and does not verify cryptographic signatures.'
              )}
            </span>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-bold text-[var(--text-primary)]">
                {t('الصق رمز JWT (مع أو بدون كلمة Bearer)', 'Paste JWT Token (with or without Bearer prefix)')}
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRawJwt(buildSampleJwt(), true)}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>{t('رمز تجريبي', 'Sample JWT')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRawJwt('', true)}
                  className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                >
                  {t('مسح', 'Clear')}
                </button>
              </div>
            </div>

            <textarea
              dir="ltr"
              rows={4}
              value={rawJwt}
              onChange={(e) => setRawJwt(e.target.value)}
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] break-all"
            />

            {!jwtInfo.valid && rawJwt.trim().length > 0 && (
              <div className="flex items-center gap-2 text-xs text-rose-500">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  {jwtInfo.error === 'invalid_format'
                    ? t('يجب أن يتكون رمز JWT من 3 أجزاء مفصولة بنقطة (header.payload.signature).', 'A JWT must contain 3 dot-separated segments (header.payload.signature).')
                    : jwtInfo.error === 'invalid_base64'
                    ? t('تعذر فك ترميز Base64URL في الرأس أو الحمولة.', 'Failed to decode Base64URL in header or payload.')
                    : t('محتوى الرأس أو الحمولة ليس كائن JSON صالحًا.', 'Header or payload is not valid JSON.')}
                </span>
              </div>
            )}
          </div>

          {jwtInfo.valid && (
            <>
              {/* Security & Status Summary */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3">
                  <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('الخوارزمية (alg)', 'Algorithm (alg)')}
                  </p>
                  <p dir="ltr" className="mt-1 font-mono-tabular text-sm font-bold text-[var(--text-primary)]">
                    {jwtInfo.algorithm} · {jwtInfo.tokenType}
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:col-span-2">
                  <p className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('حالة الصلاحية الزمنية', 'Expiration Status')}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-sm font-bold">
                    {jwtInfo.expiryStatus === 'valid' && (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {t(
                            `سارٍ زمنياً — ينتهي خلال ${formatRelativeSeconds(jwtInfo.secondsUntilExp ?? 0, 'ar')}`,
                            `Active — expires in ${formatRelativeSeconds(jwtInfo.secondsUntilExp ?? 0, 'en')}`
                          )}
                        </span>
                      </>
                    )}
                    {jwtInfo.expiryStatus === 'expired' && (
                      <>
                        <AlertTriangle className="h-4 w-4 text-rose-500 shrink-0" />
                        <span className="text-rose-600 dark:text-rose-400">
                          {t(
                            `منتهي الصلاحية منذ ${formatRelativeSeconds(jwtInfo.secondsUntilExp ?? 0, 'ar')}`,
                            `Expired ${formatRelativeSeconds(jwtInfo.secondsUntilExp ?? 0, 'en')} ago`
                          )}
                        </span>
                      </>
                    )}
                    {jwtInfo.expiryStatus === 'not-yet-valid' && (
                      <>
                        <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                        <span className="text-amber-600 dark:text-amber-400">
                          {t('غير سارٍ بعد (قبل وقت nbf)', 'Not yet valid (before nbf claim)')}
                        </span>
                      </>
                    )}
                    {jwtInfo.expiryStatus === 'no-exp' && (
                      <span className="text-[var(--text-secondary)]">
                        {t('لا يحتوي على حقل انتهاء صلاحية (exp)', 'No expiration claim (exp) present')}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {jwtInfo.isUnsignedWarning && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-700 dark:text-amber-300">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {t(
                      'تحذير أمني: الرمز يستخدم خوارزمية "none" أو يفتقد جزء التوقيع، وهو غير آمن في بيئات الإنتاج.',
                      'Security warning: Token uses alg "none" or is missing its signature segment.'
                    )}
                  </span>
                </div>
              )}

              {/* Header + Payload JSON */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {t('الرأس (HEADER)', 'HEADER')}
                    </h3>
                    <button
                      type="button"
                      onClick={() => copyText(jwtInfo.headerRaw, 'header')}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      {copiedKey === 'header' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{t('نسخ', 'Copy')}</span>
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                  >
                    {jwtInfo.headerRaw}
                  </pre>
                </div>

                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {t('الحمولة والبيانات (PAYLOAD)', 'PAYLOAD')}
                    </h3>
                    <button
                      type="button"
                      onClick={() => copyText(jwtInfo.payloadRaw, 'payload')}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      {copiedKey === 'payload' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{t('نسخ', 'Copy')}</span>
                    </button>
                  </div>
                  <pre
                    dir="ltr"
                    className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-mono-tabular text-xs text-[var(--text-primary)]"
                  >
                    {jwtInfo.payloadRaw}
                  </pre>
                </div>
              </div>

              {/* Decoded Timestamps & Signature */}
              {jwtInfo.timestamps.length > 0 && (
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t('الطوابع الزمنية المُفكَّكة', 'Decoded Timestamps')}
                  </h3>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    {jwtInfo.timestamps.map((ts) => (
                      <div
                        key={ts.key}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs"
                      >
                        <p className="font-mono-tabular font-bold text-[var(--accent-text)]">
                          {ts.key === 'iat'
                            ? t('تاريخ الإصدار (iat)', 'Issued At (iat)')
                            : ts.key === 'nbf'
                            ? t('صالح بدءاً من (nbf)', 'Not Before (nbf)')
                            : t('تاريخ الانتهاء (exp)', 'Expires At (exp)')}
                        </p>
                        <p dir="ltr" className="mt-1 font-mono-tabular text-[var(--text-primary)]">
                          {ts.iso}
                        </p>
                        <p dir="ltr" className="mt-0.5 font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                          Unix: {ts.unixSeconds}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {t('جزء التوقيع (SIGNATURE — خام)', 'SIGNATURE (Raw)')}
                </h3>
                <p
                  dir="ltr"
                  className="break-all rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-mono-tabular text-xs text-[var(--text-secondary)]"
                >
                  {jwtInfo.signaturePart || t('(فارغ)', '(empty)')}
                </p>
              </div>
            </>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <HistoryControls
          canUndo={inspectorHistory.canUndo}
          canRedo={inspectorHistory.canRedo}
          onUndo={inspectorHistory.undo}
          onRedo={inspectorHistory.redo}
          historyCount={inspectorHistory.historyCount}
          futureCount={inspectorHistory.futureCount}
          onReset={() => inspectorHistory.set(initialState, { immediate: true })}
          compact
        />
      </div>
    </div>
  );
}
