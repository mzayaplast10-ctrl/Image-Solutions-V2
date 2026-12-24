import { useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import { BrowserMultiFormatReader } from '@zxing/browser';
import {
  Archive,
  Barcode,
  Check,
  Copy,
  Download,
  Layers,
  Printer,
  ScanLine,
  Sparkles,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { BARCODE_GEN_SCANNER_UI } from '../../i18n/barcodeGenScannerStrings.ts';
import {
  BARCODE_SAMPLES,
  BATCH_BARCODE_SAMPLE,
  buildBarcodeSvg,
  buildPrintableLabelSheetHtml,
  parseBatchBarcodeInput,
  type BarcodeSymbology,
} from '../../lib/barcodeEngine.ts';
import { printHtmlViaHiddenIframe } from '../../lib/cvResumeEngine.ts';
import { QuickShortcutButton, QuickShortcutsStrip, StickyActionToolbar } from './ExcelWorkspaceChrome.tsx';

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function svgToPngBlob(svg: string, width: number, height: number, scale = 3): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG export failed'));
      }, 'image/png');
    };
    img.onerror = () => reject(new Error('SVG load error'));
    img.src = svgToDataUrl(svg);
  });
}

const FORMATS: Array<{ id: BarcodeSymbology; label: string }> = [
  { id: 'EAN13', label: 'EAN-13' },
  { id: 'UPCA', label: 'UPC-A' },
  { id: 'CODE128', label: 'Code 128' },
  { id: 'CODE39', label: 'Code 39' },
  { id: 'ITF', label: 'ITF' },
];

export function BarcodeGenScannerWorkbench() {
  const { lang } = useApp();
  const ui = BARCODE_GEN_SCANNER_UI[lang];

  const [tab, setTab] = useState<'single' | 'batch' | 'scan'>('single');
  const [format, setFormat] = useState<BarcodeSymbology>('EAN13');
  const [value, setValue] = useState<string>(BARCODE_SAMPLES.EAN13);
  const [productLabel, setProductLabel] = useState<string>('Specialty Coffee 500g');
  const [price, setPrice] = useState<string>('$12.50');
  const [fgColor, setFgColor] = useState<string>('#0f172a');
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [barHeight, setBarHeight] = useState<number>(92);
  const [moduleWidth, setModuleWidth] = useState<number>(2);
  const [showText, setShowText] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<'svg' | 'scan' | null>(null);

  const [batchRaw, setBatchRaw] = useState<string>(BATCH_BARCODE_SAMPLE);
  const [batchColumns, setBatchColumns] = useState<number>(3);
  const [zipBusy, setZipBusy] = useState<boolean>(false);

  const [scanBusy, setScanBusy] = useState<boolean>(false);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [scanText, setScanText] = useState<string | null>(null);
  const [scanFormat, setScanFormat] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const scanInputRef = useRef<HTMLInputElement>(null);

  const singleResult = useMemo(
    () =>
      buildBarcodeSvg({
        format,
        value,
        label: productLabel,
        price,
        fgColor,
        bgColor,
        height: barHeight,
        moduleWidth,
        showText,
      }),
    [format, value, productLabel, price, fgColor, bgColor, barHeight, moduleWidth, showText]
  );

  const batchItems = useMemo(() => parseBatchBarcodeInput(batchRaw), [batchRaw]);

  const batchRendered = useMemo(
    () =>
      batchItems.map((item) => ({
        item,
        res: buildBarcodeSvg({
          format,
          value: item.value,
          label: item.label,
          price: item.price,
          fgColor,
          bgColor,
          height: 68,
          moduleWidth: 2,
          showText: true,
        }),
      })),
    [batchItems, format, fgColor, bgColor]
  );

  const markCopied = (key: 'svg' | 'scan') => {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const handleCopyText = async (text: string, key: 'svg' | 'scan') => {
    try {
      await navigator.clipboard.writeText(text);
      markCopied(key);
    } catch {
      // Clipboard blocked
    }
  };

  const switchFormat = (next: BarcodeSymbology) => {
    setFormat(next);
    setValue(BARCODE_SAMPLES[next]);
  };

  const handleDownloadSvg = () => {
    if (!singleResult.encoded.ok) return;
    downloadBlob(
      new Blob([singleResult.svg], { type: 'image/svg+xml;charset=utf-8' }),
      `barcode-${format}-${singleResult.encoded.normalizedValue}.svg`
    );
  };

  const handleDownloadPng = async () => {
    if (!singleResult.encoded.ok) return;
    const blob = await svgToPngBlob(singleResult.svg, singleResult.width, singleResult.height, 3);
    downloadBlob(blob, `barcode-${format}-${singleResult.encoded.normalizedValue}.png`);
  };

  const handlePrintBatch = () => {
    if (batchItems.length === 0) return;
    const html = buildPrintableLabelSheetHtml(
      batchItems,
      format,
      { fgColor, bgColor, height: 70, moduleWidth: 2, showText: true },
      batchColumns
    );
    printHtmlViaHiddenIframe(html);
  };

  const handleExportZip = async () => {
    if (batchRendered.length === 0) return;
    setZipBusy(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < batchRendered.length; i++) {
        const entry = batchRendered[i];
        if (!entry.res.encoded.ok) continue;
        const safeName = `${String(i + 1).padStart(2, '0')}_${entry.res.encoded.normalizedValue.replace(/[^\w-]+/g, '_')}`;
        zip.file(`${safeName}.svg`, entry.res.svg);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, `barcodes-${format}-batch.zip`);
    } finally {
      setZipBusy(false);
    }
  };

  const decodeDataUrl = async (dataUrl: string) => {
    setScanBusy(true);
    setScanError(null);
    setScanText(null);
    setScanFormat(null);
    setScanPreviewUrl(dataUrl);
    try {
      const reader = new BrowserMultiFormatReader();
      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error('Image load failed'));
      });
      const result = await reader.decodeFromImageElement(img);
      setScanText(result.getText());
      setScanFormat(result.getBarcodeFormat().toString());
    } catch {
      setScanError(ui.scanNoCode);
    } finally {
      setScanBusy(false);
    }
  };

  const handleScanUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void decodeDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleTrySampleScan = async () => {
    const sample = buildBarcodeSvg({
      format: 'EAN13',
      value: BARCODE_SAMPLES.EAN13,
      fgColor: '#000000',
      bgColor: '#ffffff',
      height: 110,
      moduleWidth: 3,
      quietZone: 14,
      showText: false,
    });
    const pngBlob = await svgToPngBlob(sample.svg, sample.width, sample.height, 2);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void decodeDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(pngBlob);
  };

  return (
    <div className="space-y-4">
      <StickyActionToolbar
        title={tab === 'single' ? ui.tabSingle : tab === 'batch' ? ui.tabBatch : ui.tabScan}
        localBadge={ui.localBadge}
        privacyNote={ui.scanHint}
        secondaryActions={
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
            <button
              type="button"
              onClick={() => setTab('single')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                tab === 'single' ? 'brand-gradient text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Barcode className="h-3.5 w-3.5" />
              <span>{ui.tabSingle}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('batch')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                tab === 'batch' ? 'brand-gradient text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{ui.tabBatch}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('scan')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                tab === 'scan' ? 'brand-gradient text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ScanLine className="h-3.5 w-3.5" />
              <span>{ui.tabScan}</span>
            </button>
          </div>
        }
        primaryActions={
          tab === 'single' ? (
            <>
              <button
                type="button"
                disabled={!singleResult.encoded.ok}
                onClick={() => void handleCopyText(singleResult.svg, 'svg')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-45"
              >
                {copiedKey === 'svg' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'svg' ? ui.copied : ui.copySvg}</span>
              </button>
              <button
                type="button"
                disabled={!singleResult.encoded.ok}
                onClick={handleDownloadSvg}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{ui.exportSvg}</span>
              </button>
              <button
                type="button"
                disabled={!singleResult.encoded.ok}
                onClick={() => void handleDownloadPng()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-45"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{ui.exportPng}</span>
              </button>
            </>
          ) : tab === 'batch' ? (
            <>
              <button
                type="button"
                onClick={() => setBatchRaw(BATCH_BARCODE_SAMPLE)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{ui.loadSample}</span>
              </button>
              <button
                type="button"
                disabled={zipBusy || batchItems.length === 0}
                onClick={() => void handleExportZip()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-45"
              >
                <Archive className="h-3.5 w-3.5" />
                <span>{ui.exportZip}</span>
              </button>
              <button
                type="button"
                disabled={batchItems.length === 0}
                onClick={handlePrintBatch}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-45"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>{ui.printLabels}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void handleTrySampleScan()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]"
              >
                <Barcode className="h-3.5 w-3.5" />
                <span>{ui.scanSampleBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => scanInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{ui.scanUploadBtn}</span>
              </button>
            </>
          )
        }
      />

      {tab !== 'scan' && (
        <QuickShortcutsStrip label={ui.quickLabel}>
          {FORMATS.map((f) => (
            <QuickShortcutButton key={f.id} active={format === f.id} onClick={() => switchFormat(f.id)}>
              {f.label}
            </QuickShortcutButton>
          ))}
        </QuickShortcutsStrip>
      )}

      {tab === 'single' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-[var(--text-primary)]">{ui.valueLabel}</span>
                <input
                  type="text"
                  dir="ltr"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 font-mono text-sm font-bold text-[var(--text-primary)]"
                />
              </label>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[var(--text-primary)]">{ui.productLabel}</span>
                  <input
                    type="text"
                    value={productLabel}
                    onChange={(e) => setProductLabel(e.target.value)}
                    className="min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-bold text-[var(--text-primary)]">{ui.priceLabel}</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                  />
                </label>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                  <span>{ui.fgColor}</span>
                  <input
                    type="color"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                  <span>{ui.bgColor}</span>
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs font-semibold text-[var(--text-secondary)]">
                  <div className="flex justify-between">
                    <span>{ui.barHeight}</span>
                    <span>{barHeight}px</span>
                  </div>
                  <input
                    type="range"
                    min={44}
                    max={160}
                    value={barHeight}
                    onChange={(e) => setBarHeight(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </label>
                <label className="block space-y-1 text-xs font-semibold text-[var(--text-secondary)]">
                  <div className="flex justify-between">
                    <span>{ui.barWidth}</span>
                    <span>{moduleWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={4}
                    value={moduleWidth}
                    onChange={(e) => setModuleWidth(Number(e.target.value))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </label>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={showText}
                  onChange={(e) => setShowText(e.target.checked)}
                  className="h-4 w-4 rounded accent-[var(--btn-primary)]"
                />
                <span>{ui.showText}</span>
              </label>
            </section>
          </div>

          <div className="lg:sticky lg:top-[76px] lg:col-span-7">
            <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-[var(--text-primary)]">{ui.previewTitle}</h2>
                <div className="flex flex-wrap items-center gap-2">
                  {singleResult.encoded.ok && singleResult.encoded.checkDigit !== undefined && (
                    <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-primary)]">
                      {ui.checkDigitBadge}: <span className="font-mono">{singleResult.encoded.checkDigit}</span>
                    </span>
                  )}
                  {singleResult.encoded.ok && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      <Check className="h-3.5 w-3.5" />
                      <span>{ui.validLabel}</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex min-h-[260px] items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-6">
                <img
                  src={svgToDataUrl(singleResult.svg)}
                  alt={singleResult.encoded.displayText || format}
                  className="max-h-[260px] w-auto max-w-full rounded-lg shadow-sm"
                />
              </div>

              {!singleResult.encoded.ok && singleResult.encoded.error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
                  {singleResult.encoded.error}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'batch' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 lg:col-span-5">
            <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--text-primary)]">{ui.tabBatch}</span>
                <span className="rounded-md bg-[var(--purple-panel)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-text)]">
                  {ui.batchCount}: {batchItems.length}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">{ui.batchHint}</p>
              <textarea
                rows={10}
                dir="ltr"
                value={batchRaw}
                onChange={(e) => setBatchRaw(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 font-mono text-xs leading-relaxed text-[var(--text-primary)]"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-xs font-bold text-[var(--text-primary)]">{ui.batchColumns}</span>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setBatchColumns(c)}
                      className={`h-8 w-8 cursor-pointer rounded-lg border text-xs font-bold ${
                        batchColumns === c
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <div className="lg:sticky lg:top-[76px] lg:col-span-7">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <div
                className="grid gap-3"
                style={{ gridTemplateColumns: `repeat(${Math.min(batchColumns, 3)}, minmax(0, 1fr))` }}
              >
                {batchRendered.map(({ item, res }) => (
                  <div
                    key={item.id}
                    className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] bg-white p-2.5"
                  >
                    <img
                      src={svgToDataUrl(res.svg)}
                      alt={item.label || item.value}
                      className="h-auto max-w-full"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'scan' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <input
            ref={scanInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleScanUpload(e.target.files?.[0])}
          />

          <div className="lg:col-span-5">
            <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
                <ScanLine className="h-7 w-7" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[var(--text-primary)]">{ui.scanUploadTitle}</h2>
                <p className="text-xs text-[var(--text-secondary)]">{ui.scanHint}</p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => scanInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl brand-gradient px-4 py-2.5 text-xs font-bold text-white"
                >
                  <Upload className="h-4 w-4" />
                  <span>{ui.scanUploadBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleTrySampleScan()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2.5 text-xs font-bold text-[var(--text-primary)]"
                >
                  <Barcode className="h-4 w-4" />
                  <span>{ui.scanSampleBtn}</span>
                </button>
              </div>
              {scanPreviewUrl && (
                <img
                  src={scanPreviewUrl}
                  alt="Scanned barcode"
                  className="mt-2 max-h-48 rounded-xl border border-[var(--border-subtle)] bg-white p-2 object-contain"
                />
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="min-h-[240px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              {scanBusy ? (
                <div className="flex h-44 items-center justify-center text-sm font-semibold text-[var(--text-secondary)]">
                  ...
                </div>
              ) : scanText ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/12 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <Check className="h-4 w-4" />
                      <span>{ui.scanSuccess}</span>
                    </span>
                    {scanFormat && (
                      <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-secondary)]">
                        {ui.scanFormat}: {scanFormat}
                      </span>
                    )}
                  </div>
                  <div
                    dir="ltr"
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-center font-mono text-xl font-extrabold tracking-wider text-[var(--text-primary)]"
                  >
                    {scanText}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(scanText, 'scan')}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg brand-gradient px-4 py-2 text-xs font-bold text-white"
                  >
                    {copiedKey === 'scan' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    <span>{copiedKey === 'scan' ? ui.copied : ui.scanCopyValue}</span>
                  </button>
                </div>
              ) : scanError ? (
                <div className="flex h-44 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-center text-sm font-semibold text-rose-600 dark:text-rose-300">
                  {scanError}
                </div>
              ) : (
                <div className="flex h-44 flex-col items-center justify-center gap-2 text-center text-sm text-[var(--text-secondary)]">
                  <ScanLine className="h-8 w-8 opacity-40" />
                  <span>{ui.scanUploadTitle}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
