import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  analyzePasswordStrength,
  generatePasswordBatch,
  type PassphraseOptions,
  type PasswordGeneratorOptions,
  type PasswordStrengthTier,
} from '../../lib/passwordEngine.ts';

function getTierStyles(tier: PasswordStrengthTier) {
  switch (tier) {
    case 'weak':
      return {
        bar: 'bg-rose-500',
        text: 'text-rose-500',
        border: 'border-rose-500/40',
        bg: 'bg-rose-500/10',
      };
    case 'medium':
      return {
        bar: 'bg-amber-500',
        text: 'text-amber-500',
        border: 'border-amber-500/40',
        bg: 'bg-amber-500/10',
      };
    case 'strong':
      return {
        bar: 'bg-sky-500',
        text: 'text-sky-400',
        border: 'border-sky-500/40',
        bg: 'bg-sky-500/10',
      };
    case 'very-strong':
      return {
        bar: 'bg-emerald-500',
        text: 'text-emerald-500',
        border: 'border-emerald-500/40',
        bg: 'bg-emerald-500/10',
      };
  }
}

export function PasswordToolWorkbench() {
  const { lang, t } = useApp();

  const [genMode, setGenMode] = useState<'password' | 'passphrase'>('password');
  const [batchCount, setBatchCount] = useState<number>(1);
  const [pwOptions, setPwOptions] = useState<PasswordGeneratorOptions>({
    length: 16,
    includeUppercase: true,
    includeLowercase: true,
    includeNumbers: true,
    includeSymbols: true,
    excludeSimilar: false,
  });
  const [ppOptions, setPpOptions] = useState<PassphraseOptions>({
    wordCount: 5,
    separator: '-',
    capitalize: true,
    includeNumber: true,
  });

  const [generatedList, setGeneratedList] = useState<string[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checkerValue, setCheckerValue] = useState<string>('');
  const [showCheckerPassword, setShowCheckerPassword] = useState<boolean>(false);

  const regenerate = useCallback(
    (
      nextMode: 'password' | 'passphrase' = genMode,
      nextCount: number = batchCount,
      nextPw: PasswordGeneratorOptions = pwOptions,
      nextPp: PassphraseOptions = ppOptions
    ) => {
      try {
        const list = generatePasswordBatch(nextCount, nextMode, nextPw, nextPp);
        setGeneratedList(list);
      } catch {
        setGeneratedList([]);
      }
    },
    [batchCount, genMode, ppOptions, pwOptions]
  );

  // Generate initial password on mount using Web Crypto
  useEffect(() => {
    regenerate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copyText = useCallback((value: string, key: string) => {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
  }, []);

  const toggleCharacterGroup = useCallback(
    (key: 'includeUppercase' | 'includeLowercase' | 'includeNumbers' | 'includeSymbols') => {
      const next = { ...pwOptions, [key]: !pwOptions[key] };
      const activeCount = [
        next.includeUppercase,
        next.includeLowercase,
        next.includeNumbers,
        next.includeSymbols,
      ].filter(Boolean).length;
      if (activeCount === 0) return; // Keep at least one character type active
      setPwOptions(next);
      regenerate('password', batchCount, next, ppOptions);
    },
    [batchCount, ppOptions, pwOptions, regenerate]
  );

  const primaryGeneratedReport = useMemo(
    () => analyzePasswordStrength(generatedList[0] ?? ''),
    [generatedList]
  );

  const checkerReport = useMemo(
    () => analyzePasswordStrength(checkerValue),
    [checkerValue]
  );

  const primaryStyles = getTierStyles(primaryGeneratedReport.tier);
  const checkerStyles = getTierStyles(checkerReport.tier);

  return (
    <div className="space-y-6">
      {/* 1. Smart CSPRNG Generator Panel */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('مولد كلمات المرور المشفّر محليًا', 'Cryptographic Password Generator')}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {t(
                  'توليد عشوائي حقيقي عبر window.crypto.getRandomValues دون إرسال أو حفظ أي بيانات.',
                  'True CSPRNG generation via window.crypto.getRandomValues with zero uploads or storage.'
                )}
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-0.5">
            <button
              type="button"
              onClick={() => {
                setGenMode('password');
                regenerate('password', batchCount, pwOptions, ppOptions);
              }}
              className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition-colors ${
                genMode === 'password'
                  ? 'bg-[var(--btn-primary)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('كلمة مرور عشوائية', 'Random Password')}
            </button>
            <button
              type="button"
              onClick={() => {
                setGenMode('passphrase');
                regenerate('passphrase', batchCount, pwOptions, ppOptions);
              }}
              className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition-colors ${
                genMode === 'passphrase'
                  ? 'bg-[var(--btn-primary)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('عبارة مرور سهلة الحفظ', 'Memorable Passphrase')}
            </button>
          </div>
        </div>

        {/* Controls */}
        {genMode === 'password' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                  <label htmlFor="pw-length-slider">
                    {t('طول كلمة المرور', 'Password Length')}
                  </label>
                  <span className="font-mono-tabular text-base text-[var(--accent-text)]">
                    {pwOptions.length} {t('حرفًا', 'chars')}
                  </span>
                </div>
                <input
                  id="pw-length-slider"
                  type="range"
                  min={8}
                  max={128}
                  value={pwOptions.length}
                  onChange={(e) => {
                    const next = { ...pwOptions, length: Number(e.target.value) };
                    setPwOptions(next);
                    regenerate('password', batchCount, next, ppOptions);
                  }}
                  className="mt-3 w-full accent-[var(--btn-primary)] cursor-pointer"
                />
                <div className="mt-1 flex justify-between font-mono-tabular text-[10px] text-[var(--text-secondary)]">
                  <span>8</span>
                  <span>16</span>
                  <span>32</span>
                  <span>64</span>
                  <span>128</span>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                  <label htmlFor="pw-batch-slider">
                    {t('عدد كلمات المرور المولّدة دفعة واحدة', 'Batch Count (Generate at Once)')}
                  </label>
                  <span className="font-mono-tabular text-base text-[var(--accent-text)]">
                    {batchCount}
                  </span>
                </div>
                <input
                  id="pw-batch-slider"
                  type="range"
                  min={1}
                  max={10}
                  value={batchCount}
                  onChange={(e) => {
                    const nextCount = Number(e.target.value);
                    setBatchCount(nextCount);
                    regenerate(genMode, nextCount, pwOptions, ppOptions);
                  }}
                  className="mt-3 w-full accent-[var(--btn-primary)] cursor-pointer"
                />
                <div className="mt-1 flex justify-between font-mono-tabular text-[10px] text-[var(--text-secondary)]">
                  <span>1</span>
                  <span>5</span>
                  <span>10</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { key: 'includeUppercase' as const, labelAr: 'أحرف كبيرة (A-Z)', labelEn: 'Uppercase (A-Z)' },
                { key: 'includeLowercase' as const, labelAr: 'أحرف صغيرة (a-z)', labelEn: 'Lowercase (a-z)' },
                { key: 'includeNumbers' as const, labelAr: 'أرقام (0-9)', labelEn: 'Numbers (0-9)' },
                { key: 'includeSymbols' as const, labelAr: 'رموز (!@#$%^&*)', labelEn: 'Symbols (!@#$%^&*)' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer hover:border-[var(--btn-primary)]"
                >
                  <input
                    type="checkbox"
                    checked={pwOptions[item.key]}
                    onChange={() => toggleCharacterGroup(item.key)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                  <span>{t(item.labelAr, item.labelEn)}</span>
                </label>
              ))}

              <label className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer hover:border-[var(--btn-primary)]">
                <input
                  type="checkbox"
                  checked={pwOptions.excludeSimilar}
                  onChange={() => {
                    const next = { ...pwOptions, excludeSimilar: !pwOptions.excludeSimilar };
                    setPwOptions(next);
                    regenerate('password', batchCount, next, ppOptions);
                  }}
                  className="h-4 w-4 accent-[var(--btn-primary)]"
                />
                <span>{t('استبعاد المتشابهة (0,O,l,1,I)', 'Exclude Similar (0,O,l,1,I)')}</span>
              </label>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                  <label htmlFor="pp-words-slider">
                    {t('عدد الكلمات العشوائية (مفصولة بشرطة)', 'Random Word Count (hyphenated)')}
                  </label>
                  <span className="font-mono-tabular text-base text-[var(--accent-text)]">
                    {ppOptions.wordCount} {t('كلمات', 'words')}
                  </span>
                </div>
                <input
                  id="pp-words-slider"
                  type="range"
                  min={4}
                  max={8}
                  value={ppOptions.wordCount}
                  onChange={(e) => {
                    const next = { ...ppOptions, wordCount: Number(e.target.value) };
                    setPpOptions(next);
                    regenerate('passphrase', batchCount, pwOptions, next);
                  }}
                  className="mt-3 w-full accent-[var(--btn-primary)] cursor-pointer"
                />
                <div className="mt-1 flex justify-between font-mono-tabular text-[10px] text-[var(--text-secondary)]">
                  <span>4</span>
                  <span>5</span>
                  <span>6</span>
                  <span>7</span>
                  <span>8</span>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4">
                <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
                  <label htmlFor="pp-batch-slider">
                    {t('عدد العبارات دفعة واحدة', 'Batch Count')}
                  </label>
                  <span className="font-mono-tabular text-base text-[var(--accent-text)]">
                    {batchCount}
                  </span>
                </div>
                <input
                  id="pp-batch-slider"
                  type="range"
                  min={1}
                  max={10}
                  value={batchCount}
                  onChange={(e) => {
                    const nextCount = Number(e.target.value);
                    setBatchCount(nextCount);
                    regenerate('passphrase', nextCount, pwOptions, ppOptions);
                  }}
                  className="mt-3 w-full accent-[var(--btn-primary)] cursor-pointer"
                />
                <div className="mt-1 flex justify-between font-mono-tabular text-[10px] text-[var(--text-secondary)]">
                  <span>1</span>
                  <span>5</span>
                  <span>10</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <label className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(ppOptions.capitalize)}
                  onChange={() => {
                    const next = { ...ppOptions, capitalize: !ppOptions.capitalize };
                    setPpOptions(next);
                    regenerate('passphrase', batchCount, pwOptions, next);
                  }}
                  className="h-4 w-4 accent-[var(--btn-primary)]"
                />
                <span>{t('تكبير الحرف الأول من كل كلمة', 'Capitalize Words')}</span>
              </label>

              <label className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(ppOptions.includeNumber)}
                  onChange={() => {
                    const next = { ...ppOptions, includeNumber: !ppOptions.includeNumber };
                    setPpOptions(next);
                    regenerate('passphrase', batchCount, pwOptions, next);
                  }}
                  className="h-4 w-4 accent-[var(--btn-primary)]"
                />
                <span>{t('إرفاق رقم عشوائي (لزيادة القوة)', 'Append Random 2-Digit Number')}</span>
              </label>
            </div>
          </div>
        )}

        {/* Action Row */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => regenerate()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg brand-gradient px-5 py-2 text-sm font-bold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            <span>{t('توليد جديد فورًا', 'Generate New')}</span>
          </button>

          {generatedList.length > 1 && (
            <button
              type="button"
              onClick={() => copyText(generatedList.join('\n'), 'copy-all')}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              {copiedKey === 'copy-all' ? (
                <Check className="h-4 w-4 text-emerald-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
              <span>
                {copiedKey === 'copy-all'
                  ? t('تم نسخ الكل!', 'All Copied!')
                  : t(`نسخ الكل (${generatedList.length})`, `Copy All (${generatedList.length})`)}
              </span>
            </button>
          )}
        </div>

        {/* Generated Passwords Output */}
        <div className="space-y-2.5">
          {generatedList.map((pw, idx) => {
            const copyKey = `pw-${idx}`;
            const isCopied = copiedKey === copyKey;
            return (
              <div
                key={`${idx}-${pw.slice(0, 6)}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3"
              >
                <span
                  dir="ltr"
                  className="min-w-0 flex-1 break-all font-mono-tabular text-sm md:text-base font-bold text-[var(--text-primary)] select-all"
                >
                  {pw}
                </span>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setCheckerValue(pw);
                      setShowCheckerPassword(true);
                    }}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    <span>{t('فحص', 'Check')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => copyText(pw, copyKey)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3 py-1 text-xs font-bold text-white hover:opacity-90"
                  >
                    {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{isCopied ? t('نُسخت!', 'Copied!') : t('نسخ', 'Copy')}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Live Strength Bar for Primary Generated Password */}
        {generatedList.length > 0 && (
          <div className={`rounded-xl border ${primaryStyles.border} ${primaryStyles.bg} p-4 space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-bold">
                <span className={primaryStyles.text}>
                  {t(primaryGeneratedReport.labelAr, primaryGeneratedReport.labelEn)}
                </span>
                <span className="text-[var(--text-secondary)]">·</span>
                <span className="font-mono-tabular text-[var(--text-primary)]">
                  {primaryGeneratedReport.entropyBits} bits
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                <Clock className="h-3.5 w-3.5" />
                <span>{t('الوقت التقديري للكسر:', 'Est. crack time:')}</span>
                <strong className="text-[var(--text-primary)]">
                  {lang === 'ar'
                    ? primaryGeneratedReport.crackTimeAr
                    : primaryGeneratedReport.crackTimeEn}
                </strong>
              </div>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-page)]">
              <div
                className={`h-full transition-all duration-300 ${primaryStyles.bar}`}
                style={{ width: `${primaryGeneratedReport.score}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. Interactive Strength & Crack Time Checker */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('فاحص قوة كلمة المرور ووقت الكسر', 'Password Strength & Crack-Time Checker')}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                {t(
                  'اكتب أو الصق أي كلمة مرور لحساب الإنتروبيا وتقدير الوقت اللازم لكسرها محليًا في متصفحك.',
                  'Type or paste any password to compute entropy bits and realistic brute-force crack time locally.'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const strongOne = generatePasswordBatch(1, 'password', { ...pwOptions, length: Math.max(16, pwOptions.length) }, ppOptions)[0];
              setCheckerValue(strongOne);
              setShowCheckerPassword(true);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            <span>{t('جرّب كلمة مرور قوية', 'Test a Strong Sample')}</span>
          </button>
        </div>

        <div className="relative flex items-center gap-2">
          <input
            type={showCheckerPassword ? 'text' : 'password'}
            dir="ltr"
            value={checkerValue}
            onChange={(e) => setCheckerValue(e.target.value)}
            placeholder={t('اكتب كلمة المرور هنا لفحص قوتها...', 'Enter a password to evaluate strength...')}
            aria-label={t('حقل فحص قوة كلمة المرور', 'Password strength input')}
            className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3 font-mono-tabular text-sm text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
          />

          <button
            type="button"
            onClick={() => setShowCheckerPassword((prev) => !prev)}
            aria-label={showCheckerPassword ? t('إخفاء كلمة المرور', 'Hide password') : t('إظهار كلمة المرور', 'Show password')}
            className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            {showCheckerPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>

          {checkerValue && (
            <button
              type="button"
              onClick={() => setCheckerValue('')}
              aria-label={t('مسح الحقل', 'Clear input')}
              className="inline-flex min-h-[46px] items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 text-[var(--text-secondary)] hover:text-rose-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Strength Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[var(--text-secondary)]">{t('مستوى الأمان:', 'Security Rating:')}</span>
            <span className={checkerStyles.text}>
              {checkerValue
                ? `${t(checkerReport.labelAr, checkerReport.labelEn)} (${checkerReport.score}/100)`
                : t('بانتظار الإدخال', 'Waiting for input')}
            </span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--bg-page)] border border-[var(--border-subtle)]">
            <div
              className={`h-full transition-all duration-300 ${checkerValue ? checkerStyles.bar : 'bg-transparent'}`}
              style={{ width: `${checkerValue ? checkerReport.score : 0}%` }}
            />
          </div>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
            <p className="text-xs text-[var(--text-secondary)]">{t('الإنتروبيا (Entropy)', 'Entropy')}</p>
            <p className="mt-1 font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
              {checkerReport.entropyBits} <span className="text-xs font-normal text-[var(--text-secondary)]">bits</span>
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
            <p className="text-xs text-[var(--text-secondary)]">{t('وقت الكسر التقديري', 'Est. Crack Time')}</p>
            <p className={`mt-1 text-sm md:text-base font-bold ${checkerValue ? checkerStyles.text : 'text-[var(--text-primary)]'}`}>
              {lang === 'ar' ? checkerReport.crackTimeAr : checkerReport.crackTimeEn}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
            <p className="text-xs text-[var(--text-secondary)]">{t('طول النص', 'Length')}</p>
            <p className="mt-1 font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
              {checkerValue.length}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
            <p className="text-xs text-[var(--text-secondary)]">{t('نطاق الأحرف (Pool)', 'Character Pool')}</p>
            <p className="mt-1 font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
              {checkerReport.poolSize}
            </p>
          </div>
        </div>

        {/* Character Class Checks */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 text-xs">
          {[
            { ok: checkerReport.hasLower, labelAr: 'أحرف صغيرة (a-z)', labelEn: 'Lowercase (a-z)' },
            { ok: checkerReport.hasUpper, labelAr: 'أحرف كبيرة (A-Z)', labelEn: 'Uppercase (A-Z)' },
            { ok: checkerReport.hasNumber, labelAr: 'أرقام (0-9)', labelEn: 'Numbers (0-9)' },
            { ok: checkerReport.hasSymbol, labelAr: 'رموز خاصة', labelEn: 'Symbols' },
          ].map((chk) => (
            <div
              key={chk.labelEn}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 font-semibold ${
                chk.ok
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-500'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{t(chk.labelAr, chk.labelEn)}</span>
            </div>
          ))}
        </div>

        {/* Actionable Tips */}
        <ul className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-xs text-[var(--text-secondary)]">
          {(lang === 'ar' ? checkerReport.tipsAr : checkerReport.tipsEn).map((tip, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-text)]" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>

        <p className="text-[11px] text-[var(--text-secondary)]">
          {t(
            'ملاحظة: يعتمد تقدير وقت الكسر على هجوم تخمين شامل دون اتصال بسرعة 10 مليارات محاولة في الثانية (GPU حديث). لا تُحفظ أو تُرسل أي كلمة مرور إلى أي خادم.',
            'Note: Crack-time estimates assume an offline GPU brute-force attack at 10 billion guesses/sec. Passwords are never saved or sent to any server.'
          )}
        </p>
      </div>
    </div>
  );
}
