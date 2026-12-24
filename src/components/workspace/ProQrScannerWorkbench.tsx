import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { BrowserMultiFormatReader } from '@zxing/browser';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  QrCode,
  RotateCcw,
  ScanLine,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { PRO_QR_SCANNER_UI } from '../../i18n/proQrScannerStrings.ts';
import {
  DEFAULT_PRO_QR_PAYLOAD,
  DEFAULT_PRO_QR_STYLE,
  buildProQrPayload,
  buildProQrSvg,
  type ProQrPayloadData,
  type ProQrPayloadType,
  type ProQrStyleOptions,
} from '../../lib/proQrEngine.ts';
import type { QrDotStyle, QrEccLevel, QrEyeStyle } from '../../lib/qrCodeLogoEngine.ts';
import { parseQrPayload, sanitizeSafeExternalUrl, type ParsedQrPayload } from '../../lib/qrPayloadParser.ts';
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

async function renderSvgToPngBlob(svg: string, sizePx: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = sizePx;
      canvas.height = sizePx;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, sizePx, sizePx);
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG export failed'));
      }, 'image/png');
    };
    img.onerror = () => reject(new Error('Failed to load SVG into canvas'));
    img.src = svgToDataUrl(svg);
  });
}

export function ProQrScannerWorkbench() {
  const { lang } = useApp();
  const ui = PRO_QR_SCANNER_UI[lang];

  const [tab, setTab] = useState<'generate' | 'scan'>('generate');
  const [payloadData, setPayloadData] = useState<ProQrPayloadData>(DEFAULT_PRO_QR_PAYLOAD);
  const [style, setStyle] = useState<ProQrStyleOptions>(DEFAULT_PRO_QR_STYLE);
  const [exportSize, setExportSize] = useState<number>(1024);
  const [copiedKey, setCopiedKey] = useState<'svg' | 'payload' | 'scan' | null>(null);
  const [scanBusy, setScanBusy] = useState(false);
  const [scanPreviewUrl, setScanPreviewUrl] = useState<string | null>(null);
  const [scanFormat, setScanFormat] = useState<string | null>(null);
  const [scanParsed, setScanParsed] = useState<ParsedQrPayload | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState<string>('');

  const logoInputRef = useRef<HTMLInputElement>(null);
  const scanInputRef = useRef<HTMLInputElement>(null);

  const payload = useMemo(() => buildProQrPayload(payloadData), [payloadData]);

  useEffect(() => {
    try {
      setQrSvg(buildProQrSvg(payload, style, 1024));
    } catch {
      setQrSvg('');
    }
  }, [payload, style]);

  const qrPreviewSrc = useMemo(() => (qrSvg ? svgToDataUrl(qrSvg) : ''), [qrSvg]);

  const markCopied = (key: 'svg' | 'payload' | 'scan') => {
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
  };

  const handleCopyText = async (text: string, key: 'svg' | 'payload' | 'scan') => {
    try {
      await navigator.clipboard.writeText(text);
      markCopied(key);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleDownloadSvg = () => {
    if (!qrSvg) return;
    downloadBlob(new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' }), `pro-qr-${payloadData.type}.svg`);
  };

  const handleDownloadPng = async () => {
    if (!qrSvg) return;
    const highResSvg = buildProQrSvg(payload, style, exportSize);
    const blob = await renderSvgToPngBlob(highResSvg, exportSize);
    downloadBlob(blob, `pro-qr-${payloadData.type}-${exportSize}px.png`);
  };

  const handleLogoFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setStyle((prev) => ({ ...prev, logoDataUrl: reader.result as string, eccLevel: 'H' }));
      }
    };
    reader.readAsDataURL(file);
  };

  const decodeDataUrl = async (dataUrl: string) => {
    setScanBusy(true);
    setScanError(null);
    setScanParsed(null);
    setScanFormat(null);
    setScanPreviewUrl(dataUrl);
    try {
      const reader = new BrowserMultiFormatReader();
      const img = new Image();
      img.src = dataUrl;
      await new Promise<void>((res, rej) => {
        img.onload = () => res();
        img.onerror = () => rej(new Error('Image load error'));
      });
      const result = await reader.decodeFromImageElement(img);
      const raw = result.getText();
      setScanFormat(result.getBarcodeFormat().toString());
      setScanParsed(parseQrPayload(raw));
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
    const sampleUrl = await QRCode.toDataURL('https://imagesolutions.app/ar/pro-qr-generator-scanner', {
      width: 512,
      margin: 2,
      errorCorrectionLevel: 'M',
    });
    await decodeDataUrl(sampleUrl);
  };

  const handleReset = () => {
    setPayloadData(DEFAULT_PRO_QR_PAYLOAD);
    setStyle(DEFAULT_PRO_QR_STYLE);
    setScanPreviewUrl(null);
    setScanParsed(null);
    setScanFormat(null);
    setScanError(null);
  };

  const payloadTypes: Array<{ id: ProQrPayloadType; label: string }> = [
    { id: 'url', label: ui.typeUrl },
    { id: 'wifi', label: ui.typeWifi },
    { id: 'whatsapp', label: ui.typeWhatsapp },
    { id: 'vcard', label: ui.typeVcard },
    { id: 'text', label: ui.typeText },
  ];

  const dotStyles: Array<{ id: QrDotStyle; label: string }> = [
    { id: 'square', label: ui.dotSquare },
    { id: 'rounded', label: ui.dotRounded },
    { id: 'dots', label: ui.dotCircles },
    { id: 'diamond', label: ui.dotDiamond },
  ];

  const eyeStyles: Array<{ id: QrEyeStyle; label: string }> = [
    { id: 'square', label: ui.eyeSquare },
    { id: 'rounded', label: ui.eyeRounded },
    { id: 'circle', label: ui.eyeCircle },
  ];

  const safeScannedUrl = scanParsed?.safeUrl ? sanitizeSafeExternalUrl(scanParsed.safeUrl) : null;

  return (
    <div className="space-y-4">
      <StickyActionToolbar
        title={tab === 'generate' ? ui.tabGenerate : ui.tabScan}
        localBadge={ui.localBadge}
        privacyNote={ui.scanHint}
        secondaryActions={
          <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-1">
            <button
              type="button"
              onClick={() => setTab('generate')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                tab === 'generate'
                  ? 'brand-gradient text-white shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>{ui.tabGenerate}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('scan')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                tab === 'scan'
                  ? 'brand-gradient text-white shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ScanLine className="h-3.5 w-3.5" />
              <span>{ui.tabScan}</span>
            </button>
          </div>
        }
        primaryActions={
          tab === 'generate' ? (
            <>
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{ui.reset}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyText(qrSvg, 'svg')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                {copiedKey === 'svg' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedKey === 'svg' ? ui.copied : ui.copySvg}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSvg}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{ui.exportSvg}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadPng()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-95"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{ui.exportPng}</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void handleTrySampleScan()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>{ui.scanSampleBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => scanInputRef.current?.click()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-95"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{ui.scanUploadBtn}</span>
              </button>
            </>
          )
        }
      />

      {tab === 'generate' ? (
        <>
          <QuickShortcutsStrip label={ui.quickLabel}>
            {payloadTypes.map((pt) => (
              <QuickShortcutButton
                key={pt.id}
                active={payloadData.type === pt.id}
                onClick={() => setPayloadData((prev) => ({ ...prev, type: pt.id }))}
              >
                {pt.label}
              </QuickShortcutButton>
            ))}
          </QuickShortcutsStrip>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
            {/* Controls Column */}
            <div className="space-y-4 lg:col-span-5">
              {/* Payload Fields */}
              <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                {payloadData.type === 'url' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[var(--text-primary)]">{ui.fieldUrl}</span>
                    <input
                      type="url"
                      dir="ltr"
                      value={payloadData.url}
                      onChange={(e) => setPayloadData((p) => ({ ...p, url: e.target.value }))}
                      className="min-h-[40px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                    />
                  </label>
                )}

                {payloadData.type === 'text' && (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-bold text-[var(--text-primary)]">{ui.fieldText}</span>
                    <textarea
                      rows={4}
                      value={payloadData.text}
                      onChange={(e) => setPayloadData((p) => ({ ...p, text: e.target.value }))}
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm text-[var(--text-primary)]"
                    />
                  </label>
                )}

                {payloadData.type === 'wifi' && (
                  <div className="space-y-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-primary)]">{ui.fieldSsid}</span>
                      <input
                        type="text"
                        value={payloadData.wifiSsid}
                        onChange={(e) => setPayloadData((p) => ({ ...p, wifiSsid: e.target.value }))}
                        className="min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                      />
                    </label>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-[var(--text-primary)]">{ui.fieldPassword}</span>
                        <input
                          type="text"
                          dir="ltr"
                          value={payloadData.wifiPassword}
                          disabled={payloadData.wifiEncryption === 'nopass'}
                          onChange={(e) => setPayloadData((p) => ({ ...p, wifiPassword: e.target.value }))}
                          className="min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)] disabled:opacity-50"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-[var(--text-primary)]">{ui.fieldEncryption}</span>
                        <select
                          value={payloadData.wifiEncryption}
                          onChange={(e) =>
                            setPayloadData((p) => ({
                              ...p,
                              wifiEncryption: e.target.value as 'WPA' | 'WEP' | 'nopass',
                            }))
                          }
                          className="min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                        >
                          <option value="WPA">WPA / WPA2 / WPA3</option>
                          <option value="WEP">WEP</option>
                          <option value="nopass">None (Open)</option>
                        </select>
                      </label>
                    </div>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-secondary)]">
                      <input
                        type="checkbox"
                        checked={payloadData.wifiHidden}
                        onChange={(e) => setPayloadData((p) => ({ ...p, wifiHidden: e.target.checked }))}
                        className="h-4 w-4 rounded accent-[var(--btn-primary)]"
                      />
                      <span>{ui.fieldHidden}</span>
                    </label>
                  </div>
                )}

                {payloadData.type === 'whatsapp' && (
                  <div className="space-y-3">
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-primary)]">{ui.fieldPhone}</span>
                      <input
                        type="tel"
                        dir="ltr"
                        value={payloadData.waPhone}
                        onChange={(e) => setPayloadData((p) => ({ ...p, waPhone: e.target.value }))}
                        className="min-h-[38px] w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-sm text-[var(--text-primary)]"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs font-bold text-[var(--text-primary)]">{ui.fieldMessage}</span>
                      <textarea
                        rows={3}
                        value={payloadData.waMessage}
                        onChange={(e) => setPayloadData((p) => ({ ...p, waMessage: e.target.value }))}
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-sm text-[var(--text-primary)]"
                      />
                    </label>
                  </div>
                )}

                {payloadData.type === 'vcard' && (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder={ui.fieldFirstName}
                      value={payloadData.vcFirstName}
                      onChange={(e) => setPayloadData((p) => ({ ...p, vcFirstName: e.target.value }))}
                      className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      placeholder={ui.fieldLastName}
                      value={payloadData.vcLastName}
                      onChange={(e) => setPayloadData((p) => ({ ...p, vcLastName: e.target.value }))}
                      className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      placeholder={ui.fieldOrg}
                      value={payloadData.vcOrg}
                      onChange={(e) => setPayloadData((p) => ({ ...p, vcOrg: e.target.value }))}
                      className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      placeholder={ui.fieldTitle}
                      value={payloadData.vcTitle}
                      onChange={(e) => setPayloadData((p) => ({ ...p, vcTitle: e.target.value }))}
                      className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="tel"
                      dir="ltr"
                      placeholder={ui.fieldPhone}
                      value={payloadData.vcPhone}
                      onChange={(e) => setPayloadData((p) => ({ ...p, vcPhone: e.target.value }))}
                      className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="email"
                      dir="ltr"
                      placeholder={ui.fieldEmail}
                      value={payloadData.vcEmail}
                      onChange={(e) => setPayloadData((p) => ({ ...p, vcEmail: e.target.value }))}
                      className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="url"
                      dir="ltr"
                      placeholder={ui.fieldWebsite}
                      value={payloadData.vcWebsite}
                      onChange={(e) => setPayloadData((p) => ({ ...p, vcWebsite: e.target.value }))}
                      className="min-h-[38px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs text-[var(--text-primary)] sm:col-span-2"
                    />
                  </div>
                )}
              </section>

              {/* Colors & Gradient */}
              <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                    <span>{ui.fgColor}</span>
                    <input
                      type="color"
                      value={style.fgColor}
                      onChange={(e) => setStyle((s) => ({ ...s, fgColor: e.target.value }))}
                      className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                    <span>{ui.bgColor}</span>
                    <input
                      type="color"
                      value={style.bgColor}
                      disabled={style.transparentBg}
                      onChange={(e) => setStyle((s) => ({ ...s, bgColor: e.target.value }))}
                      className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent disabled:opacity-40"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={style.useGradient}
                      onChange={(e) => setStyle((s) => ({ ...s, useGradient: e.target.checked }))}
                      className="h-4 w-4 rounded accent-[var(--btn-primary)]"
                    />
                    <span>{ui.gradientToggle}</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={style.transparentBg}
                      onChange={(e) => setStyle((s) => ({ ...s, transparentBg: e.target.checked }))}
                      className="h-4 w-4 rounded accent-[var(--btn-primary)]"
                    />
                    <span>{ui.transparentBg}</span>
                  </label>
                </div>

                {style.useGradient && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <label className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                      <span>{ui.secondColor}</span>
                      <input
                        type="color"
                        value={style.gradientColor2}
                        onChange={(e) => setStyle((s) => ({ ...s, gradientColor2: e.target.value }))}
                        className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent"
                      />
                    </label>
                    <label className="block space-y-1 text-xs font-semibold text-[var(--text-secondary)]">
                      <div className="flex justify-between">
                        <span>{ui.gradientAngle}</span>
                        <span>{style.gradientAngle}°</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        value={style.gradientAngle}
                        onChange={(e) => setStyle((s) => ({ ...s, gradientAngle: Number(e.target.value) }))}
                        className="w-full accent-[var(--btn-primary)]"
                      />
                    </label>
                  </div>
                )}
              </section>

              {/* Shapes, ECC & Logo */}
              <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-primary)]">{ui.dotStyle}</span>
                  <div className="grid grid-cols-4 gap-1.5">
                    {dotStyles.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setStyle((s) => ({ ...s, dotStyle: d.id }))}
                        className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                          style.dotStyle === d.id
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-bold text-[var(--text-primary)]">{ui.eyeStyle}</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {eyeStyles.map((eStyle) => (
                      <button
                        key={eStyle.id}
                        type="button"
                        onClick={() => setStyle((s) => ({ ...s, eyeStyle: eStyle.id }))}
                        className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                          style.eyeStyle === eStyle.id
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {eStyle.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs font-bold text-[var(--text-primary)]">{ui.eccLevel}</span>
                    <select
                      value={style.eccLevel}
                      onChange={(e) => setStyle((s) => ({ ...s, eccLevel: e.target.value as QrEccLevel }))}
                      className="min-h-[36px] w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 text-xs text-[var(--text-primary)]"
                    >
                      <option value="L">L (7%)</option>
                      <option value="M">M (15%)</option>
                      <option value="Q">Q (25%)</option>
                      <option value="H">H (30%)</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="flex justify-between text-xs font-bold text-[var(--text-primary)]">
                      <span>{ui.margin}</span>
                      <span>{style.marginModules}</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      value={style.marginModules}
                      onChange={(e) => setStyle((s) => ({ ...s, marginModules: Number(e.target.value) }))}
                      className="mt-2 w-full accent-[var(--btn-primary)]"
                    />
                  </label>
                </div>

                <div className="border-t border-[var(--border-subtle)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-primary)]">{ui.logoTitle}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                      >
                        <ImagePlus className="h-3.5 w-3.5" />
                        <span>{ui.uploadLogo}</span>
                      </button>
                      {style.logoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setStyle((s) => ({ ...s, logoDataUrl: null }))}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>{ui.removeLogo}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleLogoFile(e.target.files?.[0])}
                  />
                  {style.logoDataUrl && (
                    <label className="mt-2.5 block space-y-1 text-xs font-semibold text-[var(--text-secondary)]">
                      <div className="flex justify-between">
                        <span>{ui.logoSize}</span>
                        <span>{style.logoScalePercent}%</span>
                      </div>
                      <input
                        type="range"
                        min={14}
                        max={28}
                        value={style.logoScalePercent}
                        onChange={(e) => setStyle((s) => ({ ...s, logoScalePercent: Number(e.target.value) }))}
                        className="w-full accent-[var(--btn-primary)]"
                      />
                    </label>
                  )}
                </div>
              </section>
            </div>

            {/* Sticky Live Preview Column */}
            <div className="lg:sticky lg:top-[76px] lg:col-span-7">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">{ui.previewTitle}</h2>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold text-[var(--text-secondary)]">{ui.exportSize}</span>
                    {[512, 1024, 2048].map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setExportSize(sz)}
                        className={`cursor-pointer rounded-md border px-2 py-1 text-[11px] font-bold ${
                          exportSize === sz
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {sz}px
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  className="mx-auto flex max-w-[440px] items-center justify-center rounded-2xl border border-[var(--border-subtle)] p-6"
                  style={{
                    backgroundImage: style.transparentBg
                      ? 'repeating-conic-gradient(#cbd5e1 0% 25%, transparent 0% 50%)'
                      : undefined,
                    backgroundSize: style.transparentBg ? '18px 18px' : undefined,
                    backgroundColor: style.transparentBg ? '#f8fafc' : style.bgColor,
                  }}
                >
                  {qrPreviewSrc && (
                    <img
                      src={qrPreviewSrc}
                      alt={ui.previewTitle}
                      className="aspect-square w-full max-w-[360px] object-contain"
                    />
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2.5">
                  <code dir="ltr" className="max-w-full truncate text-xs text-[var(--text-secondary)]">
                    {payload}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(payload, 'payload')}
                    className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-primary)]"
                  >
                    {copiedKey === 'payload' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'payload' ? ui.copied : ui.copyPayload}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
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
                  <QrCode className="h-4 w-4" />
                  <span>{ui.scanSampleBtn}</span>
                </button>
              </div>
              {scanPreviewUrl && (
                <img
                  src={scanPreviewUrl}
                  alt="Scanned QR preview"
                  className="mt-2 max-h-56 rounded-xl border border-[var(--border-subtle)] bg-white p-2 object-contain"
                />
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="min-h-[260px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              {scanBusy ? (
                <div className="flex h-52 items-center justify-center text-sm font-semibold text-[var(--text-secondary)]">
                  ...
                </div>
              ) : scanParsed ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-2 rounded-lg bg-emerald-500/12 px-3 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <Check className="h-4 w-4" />
                      <span>{ui.scanSuccess}</span>
                    </div>
                    {scanFormat && (
                      <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-secondary)]">
                        {ui.scanFormat}: {scanFormat}
                      </span>
                    )}
                  </div>

                  <pre
                    dir="ltr"
                    className="overflow-x-auto whitespace-pre-wrap break-all rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-4 text-xs text-[var(--text-primary)]"
                  >
                    {scanParsed.raw}
                  </pre>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyText(scanParsed.raw, 'scan')}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)]"
                    >
                      {copiedKey === 'scan' ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                      <span>{copiedKey === 'scan' ? ui.copied : ui.copyPayload}</span>
                    </button>
                    {safeScannedUrl && (
                      <a
                        href={safeScannedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg brand-gradient px-3.5 py-2 text-xs font-bold text-white"
                      >
                        <ExternalLink className="h-4 w-4" />
                        <span>{ui.scanOpenLink}</span>
                      </a>
                    )}
                  </div>
                </div>
              ) : scanError ? (
                <div className="flex h-52 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-center text-sm font-semibold text-rose-600 dark:text-rose-300">
                  {scanError}
                </div>
              ) : (
                <div className="flex h-52 flex-col items-center justify-center gap-2 text-center text-sm text-[var(--text-secondary)]">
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
