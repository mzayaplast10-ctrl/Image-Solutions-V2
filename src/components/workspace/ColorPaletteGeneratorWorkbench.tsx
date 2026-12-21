import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Library,
  Lock,
  Plus,
  Redo2,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Undo2,
  Unlock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  CURATED_PALETTES,
  PALETTE_CATEGORIES,
  type CuratedPalette,
  type PaletteCategoryId,
} from '../../data/colorPalettesLibrary.ts';
import {
  formatHsl,
  formatRgb,
  hexToRgb,
  hslToRgb,
  normalizeHex,
  parseHslString,
  parseRgbString,
  rgbToHex,
  rgbToHsl,
  type RgbColor,
} from '../../lib/colorDesignEngine.ts';
import {
  exportPaletteAsCss,
  exportPaletteAsJson,
  exportPaletteAsTailwind,
  generateExtraColorHex,
  generateHarmoniousColumns,
  getReadableOnColor,
  renderStudioPalettePng,
  simulateColorBlindness,
  type ColorBlindnessType,
  type HarmonyMode,
  type PaletteColumn,
} from '../../lib/paletteStudioEngine.ts';

type WorkbenchTab = 'generator' | 'library';
type ExportTab = 'css' | 'tailwind' | 'json';

const INITIAL_COLUMNS: PaletteColumn[] = [
  { id: 'c1', hex: '#1E1B4B', locked: false },
  { id: 'c2', hex: '#6D28D9', locked: false },
  { id: 'c3', hex: '#C026D3', locked: false },
  { id: 'c4', hex: '#06B6D4', locked: false },
  { id: 'c5', hex: '#F0F9FF', locked: false },
];

const HARMONY_OPTIONS: Array<{ id: HarmonyMode; ar: string; en: string }> = [
  { id: 'auto', ar: 'تلقائي ذكي', en: 'Smart Auto' },
  { id: 'analogous', ar: 'متجاور', en: 'Analogous' },
  { id: 'complementary', ar: 'متكامل', en: 'Complementary' },
  { id: 'triadic', ar: 'ثلاثي', en: 'Triadic' },
  { id: 'split-complementary', ar: 'متكامل منقسم', en: 'Split Comp' },
  { id: 'monochromatic', ar: 'أحادي اللون', en: 'Monochromatic' },
  { id: 'tetradic', ar: 'رباعي', en: 'Tetradic' },
];

const CVD_OPTIONS: Array<{ id: ColorBlindnessType; ar: string; en: string }> = [
  { id: 'normal', ar: 'رؤية طبيعية', en: 'Normal Vision' },
  { id: 'protanopia', ar: 'بروتاناوبيا (الأحمر)', en: 'Protanopia' },
  { id: 'deuteranopia', ar: 'ديوترانوبيا (الأخضر)', en: 'Deuteranopia' },
  { id: 'tritanopia', ar: 'تريتانوبيا (الأزرق)', en: 'Tritanopia' },
  { id: 'achromatopsia', ar: 'أكروماتوبسيا (رمادي)', en: 'Achromatopsia' },
];

let nextColSeq = 100;
const makeColId = () => `col-${++nextColSeq}`;

export function ColorPaletteGeneratorWorkbench() {
  const { lang, t, theme } = useApp();

  const [activeTab, setActiveTab] = useState<WorkbenchTab>('generator');
  const [columns, setColumns] = useState<PaletteColumn[]>(INITIAL_COLUMNS);
  const [history, setHistory] = useState<PaletteColumn[][]>([INITIAL_COLUMNS]);
  const [historyIdx, setHistoryIdx] = useState(0);

  const [harmonyMode, setHarmonyMode] = useState<HarmonyMode>('auto');
  const [baseColorHex, setBaseColorHex] = useState<string>('#6D28D9');
  const [cvdMode, setCvdMode] = useState<ColorBlindnessType>('normal');
  const [activePaletteName, setActivePaletteName] = useState<string>('Custom Harmony');
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [editFormat, setEditFormat] = useState<'hex' | 'rgb' | 'hsl'>('hex');
  const [editText, setEditText] = useState('');

  const [libraryCategory, setLibraryCategory] = useState<PaletteCategoryId>('all');
  const [exportTab, setExportTab] = useState<ExportTab>('css');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const commitColumns = useCallback(
    (next: PaletteColumn[]) => {
      setColumns(next);
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIdx + 1);
        const updated = [...sliced, next].slice(-25);
        setHistoryIdx(updated.length - 1);
        return updated;
      });
    },
    [historyIdx]
  );

  const handleGenerate = useCallback(() => {
    const next = generateHarmoniousColumns(columns, harmonyMode);
    setActivePaletteName(t('لوحة متناسقة مخصصة', 'Custom Harmony'));
    commitColumns(next);
  }, [columns, harmonyMode, commitColumns, t]);

  const handleGenerateFromBase = useCallback(
    (seedOverride?: string) => {
      const normalized = normalizeHex(seedOverride ?? baseColorHex) ?? '#6D28D9';
      const next = generateHarmoniousColumns(columns, harmonyMode, normalized);
      setActivePaletteName(t(`متناسق من ${normalized}`, `Harmony from ${normalized}`));
      commitColumns(next);
    },
    [baseColorHex, columns, harmonyMode, commitColumns, t]
  );

  const handleUndo = () => {
    if (historyIdx <= 0) return;
    const nextIdx = historyIdx - 1;
    setHistoryIdx(nextIdx);
    setColumns(history[nextIdx]);
  };

  const handleRedo = () => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    setHistoryIdx(nextIdx);
    setColumns(history[nextIdx]);
  };

  // Spacebar shortcut to regenerate unlocked palette colors
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || activeTab !== 'generator') return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        tag === 'button' ||
        target?.isContentEditable
      ) {
        return;
      }
      event.preventDefault();
      handleGenerate();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, handleGenerate]);

  const handleToggleLock = (id: string) => {
    setColumns((prev) => prev.map((c) => (c.id === id ? { ...c, locked: !c.locked } : c)));
  };

  const handleRemoveColumn = (id: string) => {
    if (columns.length <= 2) return;
    const next = columns.filter((c) => c.id !== id);
    if (editingColId === id) setEditingColId(null);
    commitColumns(next);
  };

  const handleAddColumn = () => {
    if (columns.length >= 8) return;
    const next = [...columns, { id: makeColId(), hex: generateExtraColorHex(columns), locked: false }];
    commitColumns(next);
  };

  const handleMoveColumn = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= columns.length) return;
    const next = [...columns];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    commitColumns(next);
  };

  const handleUpdateColorHex = (id: string, hex: string) => {
    const norm = normalizeHex(hex);
    if (!norm) return;
    setColumns((prev) => prev.map((c) => (c.id === id ? { ...c, hex: norm } : c)));
  };

  const openEditor = (col: PaletteColumn) => {
    if (editingColId === col.id) {
      setEditingColId(null);
      return;
    }
    setEditingColId(col.id);
    const rgb = hexToRgb(col.hex) ?? { r: 124, g: 58, b: 237 };
    setEditText(
      editFormat === 'rgb'
        ? formatRgb(rgb)
        : editFormat === 'hsl'
        ? formatHsl(rgbToHsl(rgb))
        : col.hex
    );
  };

  const handleEditFormatChange = (fmt: 'hex' | 'rgb' | 'hsl', col: PaletteColumn) => {
    setEditFormat(fmt);
    const rgb = hexToRgb(col.hex) ?? { r: 124, g: 58, b: 237 };
    setEditText(
      fmt === 'rgb' ? formatRgb(rgb) : fmt === 'hsl' ? formatHsl(rgbToHsl(rgb)) : col.hex
    );
  };

  const handleEditorTextChange = (id: string, raw: string) => {
    setEditText(raw);
    let parsed: RgbColor | null = null;
    if (editFormat === 'hex') parsed = hexToRgb(raw);
    else if (editFormat === 'rgb') parsed = parseRgbString(raw);
    else {
      const hsl = parseHslString(raw);
      parsed = hsl ? hslToRgb(hsl) : null;
    }
    if (!parsed) {
      parsed = hexToRgb(raw) ?? parseRgbString(raw);
      if (!parsed) {
        const hsl = parseHslString(raw);
        if (hsl) parsed = hslToRgb(hsl);
      }
    }
    if (parsed) {
      handleUpdateColorHex(id, rgbToHex(parsed));
    }
  };

  const applyLibraryPalette = (palette: CuratedPalette) => {
    const next: PaletteColumn[] = palette.colors.map((hex) => ({
      id: makeColId(),
      hex: hex.toUpperCase(),
      locked: false,
    }));
    setActivePaletteName(lang === 'ar' ? palette.nameAr : palette.nameEn);
    setEditingColId(null);
    commitColumns(next);
    setActiveTab('generator');
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  const displayedHexes = useMemo(
    () => columns.map((c) => simulateColorBlindness(c.hex, cvdMode)),
    [columns, cvdMode]
  );

  const rawHexes = useMemo(() => columns.map((c) => c.hex.toUpperCase()), [columns]);

  const exportCode = useMemo(() => {
    if (exportTab === 'tailwind') return exportPaletteAsTailwind(rawHexes, 'palette');
    if (exportTab === 'json') return exportPaletteAsJson(rawHexes, activePaletteName);
    return exportPaletteAsCss(rawHexes, 'palette');
  }, [exportTab, rawHexes, activePaletteName]);

  const handleDownloadPng = () => {
    const dataUrl = renderStudioPalettePng(displayedHexes, {
      title: activePaletteName,
      subtitle:
        cvdMode === 'normal'
          ? t(
              `${columns.length} ألوان متناسقة — تم التوليد محلياً داخل المتصفح`,
              `${columns.length} harmonious colors — generated locally in browser`
            )
          : t(
              `محاكاة رؤية: ${CVD_OPTIONS.find((o) => o.id === cvdMode)?.ar ?? cvdMode}`,
              `Simulated vision: ${CVD_OPTIONS.find((o) => o.id === cvdMode)?.en ?? cvdMode}`
            ),
      isDark: theme === 'dark',
    });
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `color-palette-${columns.length}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const filteredLibrary = useMemo(
    () =>
      libraryCategory === 'all'
        ? CURATED_PALETTES
        : libraryCategory === 'brand'
        ? CURATED_PALETTES.filter((p) => p.isBrand)
        : CURATED_PALETTES.filter((p) => p.category === libraryCategory),
    [libraryCategory]
  );

  const editingColumn = editingColId ? columns.find((c) => c.id === editingColId) : null;

  return (
    <div className="space-y-6">
      {/* Mode Switcher: Generator vs 40-Palette Library */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 md:p-4">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
          <button
            type="button"
            onClick={() => setActiveTab('generator')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'generator'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>{t('مولد الألوان التفاعلي', 'Interactive Generator')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'library'
                ? 'brand-gradient text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Library className="h-4 w-4" />
            <span>{t('مكتبة اللوحات الجاهزة (40)', 'Curated Library (40)')}</span>
          </button>
        </div>

        {activeTab === 'generator' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyIdx <= 0}
              aria-label={t('تراجع', 'Undo')}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)] disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyIdx >= history.length - 1}
              aria-label={t('إعادة', 'Redo')}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)] disabled:opacity-40 cursor-pointer"
            >
              <Redo2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleAddColumn}
              disabled={columns.length >= 8}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] disabled:opacity-40 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>{t('إضافة لون', 'Add Color')}</span>
            </button>
            <button
              type="button"
              onClick={handleGenerate}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 py-1.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>{t('توليد (Space)', 'Generate (Space)')}</span>
            </button>
          </div>
        )}
      </div>

      {activeTab === 'generator' ? (
        <>
          {/* Harmony, Base Color Seed & Color Blindness Simulator Toolbar */}
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:grid-cols-3">
            <div>
              <label htmlFor="palette-harmony-select" className="block text-xs font-bold text-[var(--text-secondary)]">
                {t('قاعدة التناغم اللوني', 'Color Harmony Rule')}
              </label>
              <select
                id="palette-harmony-select"
                value={harmonyMode}
                onChange={(e) => setHarmonyMode(e.target.value as HarmonyMode)}
                className="mt-1.5 w-full min-h-[42px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              >
                {HARMONY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {t(opt.ar, opt.en)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="palette-base-color" className="block text-xs font-bold text-[var(--text-secondary)]">
                {t('التوليد انطلاقاً من لون أساسي', 'Generate from Base Color')}
              </label>
              <div className="mt-1.5 flex items-center gap-2">
                <input
                  id="palette-base-color"
                  type="color"
                  value={normalizeHex(baseColorHex) ?? '#6D28D9'}
                  onChange={(e) => setBaseColorHex(e.target.value.toUpperCase())}
                  className="h-[42px] w-12 shrink-0 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-0.5"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={baseColorHex}
                  onChange={(e) => {
                    const val = e.target.value;
                    setBaseColorHex(val);
                  }}
                  onBlur={() => {
                    const norm = normalizeHex(baseColorHex);
                    if (norm) setBaseColorHex(norm);
                  }}
                  className="min-h-[42px] w-24 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 font-mono-tabular text-xs font-bold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleGenerateFromBase()}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center rounded-lg border border-[var(--btn-primary)]/40 bg-[var(--purple-panel)] px-3 text-xs font-bold text-[var(--accent-text)] hover:opacity-90 cursor-pointer whitespace-nowrap"
                >
                  {t('توليد منه', 'Seed')}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="palette-cvd-select" className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-secondary)]">
                <Eye className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>{t('محاكي رؤية عمى الألوان (Accessibility)', 'Color Blindness Simulator')}</span>
              </label>
              <select
                id="palette-cvd-select"
                value={cvdMode}
                onChange={(e) => setCvdMode(e.target.value as ColorBlindnessType)}
                className="mt-1.5 w-full min-h-[42px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
              >
                {CVD_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {t(opt.ar, opt.en)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {cvdMode !== 'normal' && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-500">
              <span>
                {t(
                  `أنت تعاين اللوحة الآن بمحاكاة «${CVD_OPTIONS.find((o) => o.id === cvdMode)?.ar}» — الأكواد المصدّرة تحفظ الألوان الأصلية ما لم تحدد التصدير المرئي.`,
                  `Simulating "${CVD_OPTIONS.find((o) => o.id === cvdMode)?.en}" vision — code exports preserve original colors while PNG captures what you see.`
                )}
              </span>
              <button
                type="button"
                onClick={() => setCvdMode('normal')}
                className="underline hover:opacity-80 cursor-pointer"
              >
                {t('العودة للرؤية الطبيعية', 'Reset to Normal')}
              </button>
            </div>
          )}

          {/* Palette Columns Canvas */}
          <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-sm">
            <div
              className="grid min-h-[340px] w-full"
              style={{
                gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`,
              }}
            >
              {columns.map((col, idx) => {
                const shownHex = displayedHexes[idx];
                const onColor = getReadableOnColor(shownHex);
                const rgb = hexToRgb(col.hex) ?? { r: 0, g: 0, b: 0 };
                const hsl = rgbToHsl(rgb);
                const isEditing = editingColId === col.id;
                const copyId = `col-${col.id}`;

                return (
                  <div
                    key={col.id}
                    className={`relative flex flex-col justify-between p-3 transition-colors md:p-4 ${
                      isEditing ? 'ring-2 ring-inset ring-white/80' : ''
                    }`}
                    style={{ backgroundColor: shownHex, color: onColor }}
                  >
                    {/* Top Column Actions */}
                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleLock(col.id)}
                        title={col.locked ? t('إلغاء قفل اللون', 'Unlock color') : t('قفل اللون', 'Lock color')}
                        aria-label={col.locked ? t('إلغاء قفل اللون', 'Unlock color') : t('قفل اللون', 'Lock color')}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/15 transition-colors hover:bg-black/30 cursor-pointer"
                      >
                        {col.locked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5 opacity-80" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditor(col)}
                        title={t('تعديل اللون (HEX / RGB / HSL)', 'Edit color (HEX / RGB / HSL)')}
                        aria-label={t('تعديل اللون', 'Edit color')}
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/15 transition-colors hover:bg-black/30 cursor-pointer"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                      </button>
                      {columns.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveColumn(col.id)}
                          title={t('حذف هذا العمود', 'Remove column')}
                          aria-label={t('حذف هذا العمود', 'Remove column')}
                          className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/15 transition-colors hover:bg-rose-600/80 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Center Reorder */}
                    <div className="my-6 flex items-center justify-center gap-1 opacity-75 hover:opacity-100">
                      <button
                        type="button"
                        onClick={() => handleMoveColumn(idx, lang === 'ar' ? 1 : -1)}
                        disabled={lang === 'ar' ? idx === columns.length - 1 : idx === 0}
                        aria-label={t('تحريك', 'Move')}
                        className="flex h-7 w-7 items-center justify-center rounded-md bg-black/10 hover:bg-black/25 disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveColumn(idx, lang === 'ar' ? -1 : 1)}
                        disabled={lang === 'ar' ? idx === 0 : idx === columns.length - 1}
                        aria-label={t('تحريك', 'Move')}
                        className="flex h-7 w-7 items-center justify-center rounded-md bg-black/10 hover:bg-black/25 disabled:opacity-25 cursor-pointer"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Bottom Color Readout & Copy */}
                    <div className="space-y-1 text-center">
                      <button
                        type="button"
                        onClick={() => handleCopy(copyId, col.hex)}
                        className="mx-auto inline-flex items-center gap-1.5 rounded-lg bg-black/15 px-2.5 py-1 font-mono-tabular text-xs font-bold hover:bg-black/30 md:text-sm cursor-pointer"
                      >
                        {copiedKey === copyId ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3 w-3 opacity-80" />}
                        <span>{col.hex}</span>
                      </button>
                      {cvdMode !== 'normal' && shownHex !== col.hex && (
                        <p className="font-mono-tabular text-[10px] font-semibold opacity-80">
                          {t('المحاكاة:', 'Sim:')} {shownHex}
                        </p>
                      )}
                      <p dir="ltr" className="hidden truncate font-mono-tabular text-[10px] opacity-80 sm:block">
                        {formatRgb(rgb)}
                      </p>
                      <p dir="ltr" className="hidden truncate font-mono-tabular text-[10px] opacity-75 md:block">
                        {formatHsl(hsl)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Inline Color Editor Panel */}
          {editingColumn && (
            <div className="rounded-2xl border border-[var(--btn-primary)]/50 bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={editingColumn.hex}
                    onChange={(e) => {
                      handleUpdateColorHex(editingColumn.id, e.target.value);
                      const rgb = hexToRgb(e.target.value);
                      if (rgb) {
                        setEditText(
                          editFormat === 'rgb'
                            ? formatRgb(rgb)
                            : editFormat === 'hsl'
                            ? formatHsl(rgbToHsl(rgb))
                            : e.target.value.toUpperCase()
                        );
                      }
                    }}
                    className="h-11 w-12 cursor-pointer rounded-lg border border-[var(--border-subtle)] bg-transparent p-0.5"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {t('تعديل درجة اللون يدوياً', 'Fine-Tune Color Shade')}
                    </h3>
                    <p className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                      {editingColumn.hex}
                    </p>
                  </div>
                </div>

                <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1 text-xs font-bold uppercase">
                  {(['hex', 'rgb', 'hsl'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => handleEditFormatChange(fmt, editingColumn)}
                      className={`rounded-md px-2.5 py-1 cursor-pointer ${
                        editFormat === fmt ? 'brand-gradient text-white' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const rgb = hexToRgb(editingColumn.hex) ?? { r: 124, g: 58, b: 237 };
                const hsl = rgbToHsl(rgb);
                return (
                  <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        {editFormat.toUpperCase()}
                      </label>
                      <input
                        dir="ltr"
                        type="text"
                        value={editText}
                        onChange={(e) => handleEditorTextChange(editingColumn.id, e.target.value)}
                        className="mt-1.5 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 font-mono-tabular text-sm font-semibold text-[var(--text-primary)] focus:border-[var(--btn-primary)] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        H ({hsl.h}°)
                        <input
                          type="range"
                          min={0}
                          max={359}
                          value={hsl.h}
                          onChange={(e) => {
                            const nextHex = rgbToHex(hslToRgb({ ...hsl, h: Number(e.target.value) }));
                            handleUpdateColorHex(editingColumn.id, nextHex);
                            const nRgb = hexToRgb(nextHex)!;
                            setEditText(editFormat === 'rgb' ? formatRgb(nRgb) : editFormat === 'hsl' ? formatHsl(rgbToHsl(nRgb)) : nextHex);
                          }}
                          className="mt-2 w-full accent-[var(--btn-primary)]"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        S ({hsl.s}%)
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={hsl.s}
                          onChange={(e) => {
                            const nextHex = rgbToHex(hslToRgb({ ...hsl, s: Number(e.target.value) }));
                            handleUpdateColorHex(editingColumn.id, nextHex);
                            const nRgb = hexToRgb(nextHex)!;
                            setEditText(editFormat === 'rgb' ? formatRgb(nRgb) : editFormat === 'hsl' ? formatHsl(rgbToHsl(nRgb)) : nextHex);
                          }}
                          className="mt-2 w-full accent-[var(--btn-primary)]"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        L ({hsl.l}%)
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={hsl.l}
                          onChange={(e) => {
                            const nextHex = rgbToHex(hslToRgb({ ...hsl, l: Number(e.target.value) }));
                            handleUpdateColorHex(editingColumn.id, nextHex);
                            const nRgb = hexToRgb(nextHex)!;
                            setEditText(editFormat === 'rgb' ? formatRgb(nRgb) : editFormat === 'hsl' ? formatHsl(rgbToHsl(nRgb)) : nextHex);
                          }}
                          className="mt-2 w-full accent-[var(--btn-primary)]"
                        />
                      </label>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* Export Studio: PNG / CSS Variables / Tailwind Config / JSON */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Code2 className="h-5 w-5 text-[var(--accent-text)]" />
                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {t('تصدير ونسخ لوحة الألوان', 'Export & Copy Palette')}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1 text-xs font-bold">
                  {(
                    [
                      { id: 'css', label: 'CSS Variables' },
                      { id: 'tailwind', label: 'Tailwind Config' },
                      { id: 'json', label: 'JSON' },
                    ] as Array<{ id: ExportTab; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setExportTab(item.id)}
                      className={`rounded-md px-3 py-1.5 cursor-pointer ${
                        exportTab === item.id ? 'brand-gradient text-white' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy('export-code', exportCode)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] cursor-pointer"
                >
                  {copiedKey === 'export-code' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedKey === 'export-code' ? t('تم النسخ!', 'Copied!') : t('نسخ الكود', 'Copy Code')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{t('تصدير صورة PNG', 'Export PNG')}</span>
                </button>
              </div>
            </div>

            <pre
              dir="ltr"
              className="mt-4 max-h-[260px] overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)]"
            >
              {exportCode}
            </pre>
          </section>
        </>
      ) : (
        /* 40 Curated Palettes Library Tab */
        <section className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[var(--text-primary)]">
                {t('مكتبة اللوحات الجاهزة (40 لوحة متناسقة وفريدة)', 'Curated Palette Library (40 Unique Palettes)')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {t('اضغط على أي لوحة لتطبيقها فوراً داخل المولد وتعديل ألوانها أو تصديرها.', 'Click any palette to load it into the generator for tweaking or export.')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {PALETTE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setLibraryCategory(cat.id)}
                  className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    libraryCategory === cat.id
                      ? 'brand-gradient text-white'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:border-[var(--btn-primary)]'
                  }`}
                >
                  {t(cat.ar, cat.en)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {filteredLibrary.map((palette) => (
              <div
                key={palette.id}
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] transition-colors hover:border-[var(--btn-primary)]"
              >
                <div className="flex h-24 w-full">
                  {palette.colors.map((hex) => (
                    <button
                      key={`${palette.id}-${hex}`}
                      type="button"
                      onClick={() => handleCopy(`${palette.id}-${hex}`, hex)}
                      title={`${hex} — ${t('نسخ الكود', 'Copy HEX')}`}
                      style={{ backgroundColor: hex }}
                      className="flex-1 transition-all hover:flex-[1.6] cursor-pointer"
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold text-[var(--text-primary)]">
                      {t(palette.nameAr, palette.nameEn)}
                    </h3>
                    <p className="font-mono-tabular text-[10px] text-[var(--text-secondary)]">
                      {palette.colors[0]} · {palette.colors[2]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => applyLibraryPalette(palette)}
                    className="shrink-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--accent-text)] hover:border-[var(--btn-primary)] hover:bg-[var(--purple-panel)] cursor-pointer"
                  >
                    {t('تطبيق وتعديل', 'Apply')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
