import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileAudio,
  Film,
  Loader2,
  Minimize2,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { VIDEO_COMPRESSOR_UI } from '../../i18n/videoCompressorStrings.ts';
import {
  estimateAudioSizeBytes,
  extractAudioFromMediaFile,
  formatAudioDuration,
  inspectMediaAudioTrack,
  type AudioExportFormat,
  type AudioSampleRate,
  type ExtractedAudioResult,
  type Mp3BitrateKbps,
} from '../../lib/videoToAudioEngine.ts';
import {
  compressVideoInBrowser,
  DEFAULT_VIDEO_COMPRESSION_OPTIONS,
  estimateCompressedVideoBytes,
  pickSupportedVideoMimeType,
  VIDEO_COMPRESSION_PRESETS,
  type CompressedVideoResult,
  type VideoCompressionOptions,
  type VideoPresetId,
} from '../../lib/videoCompressorEngine.ts';
import { formatBytes } from '../../lib/imageEngine.ts';
import { QuickShortcutsStrip, StickyActionToolbar } from './ExcelWorkspaceChrome.tsx';

type WorkspaceMode = 'audio' | 'compress';

interface TrackMeta {
  durationSec: number;
  sampleRate: number;
  channels: number;
  peakDb: number;
  waveformPeaks: number[];
}

export function VideoToAudioWorkbench() {
  const { lang, t } = useApp();
  const ui = VIDEO_COMPRESSOR_UI[lang] || VIDEO_COMPRESSOR_UI.en;
  const isRtl = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const compressAbortRef = useRef<AbortController | null>(null);

  const [mode, setMode] = useState<WorkspaceMode>('audio');
  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [trackMeta, setTrackMeta] = useState<TrackMeta | null>(null);
  const [videoMeta, setVideoMeta] = useState<{ w: number; h: number; durationSec: number } | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);

  // Audio extraction states
  const [format, setFormat] = useState<AudioExportFormat>('mp3');
  const [sampleRate, setSampleRate] = useState<AudioSampleRate>(44100);
  const [bitrateKbps, setBitrateKbps] = useState<Mp3BitrateKbps>(128);
  const [mono, setMono] = useState(false);
  const [normalize, setNormalize] = useState(false);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(0);

  const [isExtracting, setIsExtracting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressStage, setProgressStage] = useState<'decoding' | 'resampling' | 'encoding' | 'done'>('decoding');
  const [result, setResult] = useState<ExtractedAudioResult | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);

  // Video compression states
  const [compOpts, setCompOpts] = useState<VideoCompressionOptions>(DEFAULT_VIDEO_COMPRESSION_OPTIONS);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compProgress, setCompProgress] = useState(0);
  const [compResult, setCompResult] = useState<CompressedVideoResult | null>(null);
  const [compUrl, setCompUrl] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      if (resultUrl) URL.revokeObjectURL(resultUrl);
      if (compUrl) URL.revokeObjectURL(compUrl);
    };
  }, [sourceUrl, resultUrl, compUrl]);

  const handleFile = useCallback(
    async (incoming: File) => {
      setError(null);
      setResult(null);
      setCompResult(null);
      if (resultUrl) {
        URL.revokeObjectURL(resultUrl);
        setResultUrl(null);
      }
      if (compUrl) {
        URL.revokeObjectURL(compUrl);
        setCompUrl(null);
      }
      if (sourceUrl) {
        URL.revokeObjectURL(sourceUrl);
      }

      const nextUrl = URL.createObjectURL(incoming);
      setFile(incoming);
      setSourceUrl(nextUrl);
      setTrackMeta(null);
      setVideoMeta(null);
      setIsInspecting(true);

      const isVideo =
        incoming.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|m4v)$/i.test(incoming.name);
      if (isVideo) {
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.src = nextUrl;
        probe.onloadedmetadata = () => {
          setVideoMeta({
            w: probe.videoWidth || 0,
            h: probe.videoHeight || 0,
            durationSec: Number.isFinite(probe.duration) ? probe.duration : 0,
          });
        };
      }

      try {
        const meta = await inspectMediaAudioTrack(incoming);
        setTrackMeta(meta);
        setStartSec(0);
        setEndSec(Math.round(meta.durationSec * 10) / 10);
      } catch (err) {
        if (!isVideo) {
          const msg = err instanceof Error ? err.message : '';
          setError(
            msg ||
              t(
                'تعذر قراءة المسار الصوتي من هذا الملف. جرّب ملف MP4 أو WebM يحتوي على صوت مدعوم من المتصفح.',
                'Could not decode an audio track from this file. Try an MP4 or WebM file with a browser-supported audio codec.'
              )
          );
        } else {
          // Video may be silent; switch cleanly to video compression tab
          setMode('compress');
        }
      } finally {
        setIsInspecting(false);
      }
    },
    [compUrl, resultUrl, sourceUrl, t]
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      const f = e.dataTransfer.files?.[0];
      if (f) void handleFile(f);
    },
    [handleFile]
  );

  const selectedDuration = useMemo(() => {
    if (!trackMeta) return 0;
    const end = endSec > startSec ? Math.min(endSec, trackMeta.durationSec) : trackMeta.durationSec;
    return Math.max(0, end - Math.max(0, startSec));
  }, [endSec, startSec, trackMeta]);

  const estimatedAudioBytes = useMemo(() => {
    if (!trackMeta) return 0;
    const ch = mono ? 1 : Math.min(2, trackMeta.channels);
    return estimateAudioSizeBytes(selectedDuration, format, sampleRate, ch, bitrateKbps);
  }, [bitrateKbps, format, mono, sampleRate, selectedDuration, trackMeta]);

  const effectiveDurationSec = videoMeta?.durationSec || trackMeta?.durationSec || 0;
  const estimatedVideoBytes = useMemo(
    () =>
      estimateCompressedVideoBytes(
        effectiveDurationSec,
        compOpts.videoBitrateKbps,
        compOpts.audioBitrateKbps,
        compOpts.muteAudio
      ),
    [compOpts.audioBitrateKbps, compOpts.muteAudio, compOpts.videoBitrateKbps, effectiveDurationSec]
  );

  const supportedCodecInfo = useMemo(
    () => pickSupportedVideoMimeType(compOpts.preferMp4),
    [compOpts.preferMp4]
  );

  const handleExtract = useCallback(async () => {
    if (!file || !trackMeta) return;
    setError(null);
    setIsExtracting(true);
    setProgress(5);
    setProgressStage('decoding');
    if (resultUrl) {
      URL.revokeObjectURL(resultUrl);
      setResultUrl(null);
    }

    try {
      const extracted = await extractAudioFromMediaFile(file, {
        format,
        sampleRate,
        mp3BitrateKbps: bitrateKbps,
        mono,
        normalize,
        startSec,
        endSec: endSec > startSec ? endSec : undefined,
        onProgress: (pct, stage) => {
          setProgress(pct);
          setProgressStage(stage);
        },
      });
      const blob = new Blob([extracted.bytes.buffer as ArrayBuffer], { type: extracted.mimeType });
      const url = URL.createObjectURL(blob);
      setResult(extracted);
      setResultUrl(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setError(
        msg ||
          t(
            'حدث خطأ أثناء استخراج الصوت. تأكد من سلامة الفيديو والنطاق الزمني المحدد.',
            'Failed to extract audio. Verify the video file and selected trim range.'
          )
      );
    } finally {
      setIsExtracting(false);
    }
  }, [bitrateKbps, endSec, file, format, mono, normalize, resultUrl, sampleRate, startSec, t, trackMeta]);

  const handleCompress = useCallback(async () => {
    if (!file) return;
    setError(null);
    setCompResult(null);
    if (compUrl) {
      URL.revokeObjectURL(compUrl);
      setCompUrl(null);
    }
    const ctrl = new AbortController();
    compressAbortRef.current = ctrl;
    setIsCompressing(true);
    setCompProgress(0);

    try {
      const compressed = await compressVideoInBrowser(
        file,
        compOpts,
        (pct) => setCompProgress(pct),
        ctrl.signal
      );
      const url = URL.createObjectURL(compressed.blob);
      setCompResult(compressed);
      setCompUrl(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!ctrl.signal.aborted) {
        setError(msg || ui.compressError);
      }
    } finally {
      setIsCompressing(false);
      compressAbortRef.current = null;
    }
  }, [compOpts, compUrl, file, ui.compressError]);

  const applyPreset = useCallback((id: Exclude<VideoPresetId, 'custom'>) => {
    const p = VIDEO_COMPRESSION_PRESETS[id];
    setMode('compress');
    setCompOpts((prev) => ({
      ...prev,
      preset: id,
      maxShortSide: p.maxShortSide,
      videoBitrateKbps: p.videoBitrateKbps,
      audioBitrateKbps: p.audioBitrateKbps,
      fps: p.fps,
    }));
  }, []);

  const handleReset = useCallback(() => {
    compressAbortRef.current?.abort();
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    if (compUrl) URL.revokeObjectURL(compUrl);
    setFile(null);
    setSourceUrl(null);
    setTrackMeta(null);
    setVideoMeta(null);
    setResult(null);
    setResultUrl(null);
    setCompResult(null);
    setCompUrl(null);
    setError(null);
    setProgress(0);
    setCompProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [compUrl, resultUrl, sourceUrl]);

  const stageLabel =
    progressStage === 'decoding'
      ? t('فك ترميز المسار الصوتي...', 'Decoding audio track...')
      : progressStage === 'resampling'
      ? t('إعادة ضبط معدل العينة...', 'Resampling audio...')
      : progressStage === 'encoding'
      ? t(`تشفير الملف بصيغة ${format.toUpperCase()}...`, `Encoding ${format.toUpperCase()}...`)
      : t('اكتمل الاستخراج بنجاح', 'Extraction complete');

  const isVideoFile =
    Boolean(file) &&
    (file!.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|m4v)$/i.test(file!.name));

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,audio/*,.mp4,.webm,.mov,.m4a,.ogg,.wav,.mp3"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
        }}
      />

      <StickyActionToolbar
        title={isRtl ? 'مستخرج الصوت وضغط الفيديو الخفيف' : 'Audio Extractor & Video Compressor'}
        localBadge={isRtl ? 'محلي 100%' : '100% Local'}
        privacyNote={ui.dropHintCompress}
        secondaryActions={
          <>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Upload className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>{ui.uploadBtn}</span>
            </button>
            {file && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{ui.newFile}</span>
              </button>
            )}
          </>
        }
        primaryActions={
          <div className="flex items-center gap-1 rounded-xl bg-[var(--bg-page)] p-1">
            <button
              type="button"
              onClick={() => setMode('audio')}
              className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                mode === 'audio'
                  ? 'brand-gradient text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FileAudio className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{ui.tabAudio}</span>
              <span className="sm:hidden">MP3/WAV</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('compress')}
              className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors ${
                mode === 'compress'
                  ? 'brand-gradient text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Minimize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{ui.tabCompress}</span>
              <span className="sm:hidden">Video</span>
            </button>
          </div>
        }
      />

      <QuickShortcutsStrip label={ui.quickLabel}>
        <button
          type="button"
          onClick={() => {
            setMode('audio');
            setFormat('mp3');
            setBitrateKbps(128);
          }}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            mode === 'audio' && format === 'mp3'
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
          }`}
        >
          MP3 128k
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('audio');
            setFormat('wav');
          }}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            mode === 'audio' && format === 'wav'
              ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)]'
          }`}
        >
          WAV PCM
        </button>
        {(
          [
            { id: 'whatsapp', label: ui.presetWhatsapp },
            { id: 'email', label: ui.presetEmail },
            { id: 'balanced', label: ui.presetBalanced },
            { id: 'ultra-small', label: ui.presetUltraSmall },
          ] as Array<{ id: Exclude<VideoPresetId, 'custom'>; label: string }>
        ).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p.id)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              mode === 'compress' && compOpts.preset === p.id
                ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </QuickShortcutsStrip>

      {/* Upload Dropzone */}
      {!file && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
          }}
          className="cursor-pointer rounded-2xl border-2 border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-14 text-center transition-colors hover:border-[var(--btn-primary)] hover:bg-[var(--bg-elevated)]"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
            <Film className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[var(--text-primary)]">
            {t('اسحب ملف الفيديو هنا أو اضغط للاختيار', 'Drop a video file here or click to browse')}
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-xs text-[var(--text-secondary)]">
            {ui.dropHintCompress}
          </p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-600 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {file && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Source Preview + Waveform + Result Card */}
          <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[var(--text-primary)]">{file.name}</p>
                  <p className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                    {formatBytes(file.size)}
                    {videoMeta && videoMeta.w > 0 ? ` · ${videoMeta.w}×${videoMeta.h}` : ''}
                    {effectiveDurationSec > 0 ? ` · ${formatAudioDuration(effectiveDurationSec)}` : ''}
                    {trackMeta ? ` · ${trackMeta.sampleRate} Hz` : ''}
                  </p>
                </div>
                {trackMeta && (
                  <span className="text-xs font-semibold text-emerald-500">
                    {trackMeta.channels === 1 ? t('أحادي (Mono)', 'Mono') : t('ستيريو (Stereo)', 'Stereo')}
                    {' · '}
                    {trackMeta.peakDb} dB
                  </span>
                )}
              </div>

              {sourceUrl && isVideoFile && (
                <video
                  src={sourceUrl}
                  controls
                  playsInline
                  className="mt-4 max-h-[300px] w-full rounded-xl bg-black object-contain"
                />
              )}

              {sourceUrl && !isVideoFile && (
                <audio src={sourceUrl} controls className="mt-4 w-full" />
              )}

              {isInspecting && (
                <div className="mt-4 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-text)]" />
                  <span>{t('جاري تحليل المسار الصوتي...', 'Analyzing audio track...')}</span>
                </div>
              )}

              {mode === 'audio' && trackMeta && (
                <div className="mt-4">
                  <div className="mb-1.5 flex items-center justify-between text-xs text-[var(--text-secondary)]">
                    <span>{t('شكل الموجة الصوتية', 'Audio Waveform')}</span>
                    <span className="font-mono-tabular">
                      {formatAudioDuration(startSec)} – {formatAudioDuration(endSec || trackMeta.durationSec)}
                    </span>
                  </div>
                  <div className="flex h-16 items-center gap-[2px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2 py-2">
                    {trackMeta.waveformPeaks.map((amp, idx) => {
                      const ratio = idx / Math.max(1, trackMeta.waveformPeaks.length - 1);
                      const startRatio = trackMeta.durationSec > 0 ? startSec / trackMeta.durationSec : 0;
                      const endRatio =
                        trackMeta.durationSec > 0
                          ? (endSec > startSec ? endSec : trackMeta.durationSec) / trackMeta.durationSec
                          : 1;
                      const inside = ratio >= startRatio && ratio <= endRatio;
                      return (
                        <div
                          key={idx}
                          className={`flex-1 rounded-full transition-colors ${
                            inside ? 'bg-[var(--btn-primary)]' : 'bg-[var(--border-subtle)]'
                          }`}
                          style={{ height: `${Math.max(10, Math.round(amp * 100))}%` }}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Audio Result Card */}
            {mode === 'audio' && result && resultUrl && (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">{result.suggestedFileName}</p>
                      <p className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                        {formatBytes(result.bytes.length)} · {formatAudioDuration(result.durationSec)} ·{' '}
                        {result.sampleRate} Hz · {result.channels === 1 ? 'Mono' : 'Stereo'}
                      </p>
                    </div>
                  </div>
                  <a
                    href={resultUrl}
                    download={result.suggestedFileName}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Download className="h-4 w-4" />
                    <span>{t(`تحميل ${result.extension.toUpperCase()}`, `Download ${result.extension.toUpperCase()}`)}</span>
                  </a>
                </div>
                <audio src={resultUrl} controls className="mt-4 w-full" />
              </div>
            )}

            {/* Video Compression Result Card */}
            {mode === 'compress' && compResult && compUrl && (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">{ui.compressDone}</p>
                      <p className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                        {compResult.width}×{compResult.height} · {compResult.extension.toUpperCase()}
                      </p>
                    </div>
                  </div>
                  <a
                    href={compUrl}
                    download={compResult.suggestedFileName}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-lg brand-gradient px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
                  >
                    <Download className="h-4 w-4" />
                    <span>{ui.downloadCompressed}</span>
                  </a>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-center text-xs">
                  <div>
                    <p className="text-[11px] text-[var(--text-secondary)]">{ui.originalSize}</p>
                    <p className="font-mono-tabular font-bold text-[var(--text-primary)]">
                      {formatBytes(compResult.originalBytes)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--text-secondary)]">{ui.newSize}</p>
                    <p className="font-mono-tabular font-bold text-[var(--accent-text)]">
                      {formatBytes(compResult.compressedBytes)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[var(--text-secondary)]">{ui.savedLabel}</p>
                    <p
                      className={`font-mono-tabular font-bold ${
                        compResult.savedPercent >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'
                      }`}
                    >
                      {compResult.savedPercent >= 0 ? `-${compResult.savedPercent}%` : `+${Math.abs(compResult.savedPercent)}%`}
                    </p>
                  </div>
                </div>

                {compResult.savedPercent < 0 && (
                  <p className="text-[11px] font-medium text-amber-600 dark:text-amber-300">{ui.largerNote}</p>
                )}

                <video src={compUrl} controls playsInline className="max-h-[260px] w-full rounded-xl bg-black object-contain" />
              </div>
            )}
          </div>

          {/* Right Settings Column */}
          <div className="space-y-4 lg:col-span-5">
            {mode === 'audio' ? (
              <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                  <SlidersHorizontal className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>{t('إعدادات الصوت المستخرج', 'Output Audio Settings')}</span>
                </div>

                {/* Format */}
                <div>
                  <label className="mb-2 block text-xs font-semibold text-[var(--text-secondary)]">
                    {t('صيغة الملف الناتج', 'Output Format')}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['mp3', 'wav'] as const).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setFormat(fmt)}
                        className={`rounded-lg border px-3 py-2.5 text-xs font-bold transition-colors ${
                          format === fmt
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        {fmt === 'mp3'
                          ? t('MP3 (حجم مضغوط)', 'MP3 (Compressed)')
                          : t('WAV (جودة أصلية PCM)', 'WAV (Lossless PCM)')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sample Rate & Bitrate */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      {t('معدل العينة (Sample Rate)', 'Sample Rate')}
                    </label>
                    <select
                      value={sampleRate}
                      onChange={(e) => setSampleRate(Number(e.target.value) as AudioSampleRate)}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      <option value={48000}>48000 Hz</option>
                      <option value={44100}>44100 Hz (CD)</option>
                      <option value={22050}>22050 Hz</option>
                      <option value={16000}>16000 Hz (Voice)</option>
                    </select>
                  </div>

                  {format === 'mp3' && (
                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                        {t('معدل البت (Bitrate)', 'MP3 Bitrate')}
                      </label>
                      <select
                        value={bitrateKbps}
                        onChange={(e) => setBitrateKbps(Number(e.target.value) as Mp3BitrateKbps)}
                        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                      >
                        <option value={64}>64 kbps</option>
                        <option value={96}>96 kbps</option>
                        <option value={128}>128 kbps</option>
                        <option value={192}>192 kbps</option>
                        <option value={256}>256 kbps</option>
                        <option value={320}>320 kbps</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Trim range */}
                {trackMeta && (
                  <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                      <Scissors className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                      <span>{t('قص اختياري للمقطع (بالثواني)', 'Optional Trim (seconds)')}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                          {t('من ثانية', 'Start (s)')}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={Math.max(0, trackMeta.durationSec - 0.1)}
                          step={0.5}
                          value={startSec}
                          onChange={(e) => setStartSec(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-[var(--text-secondary)]">
                          {t('إلى ثانية', 'End (s)')}
                        </label>
                        <input
                          type="number"
                          min={0.1}
                          max={Math.ceil(trackMeta.durationSec * 10) / 10}
                          step={0.5}
                          value={endSec}
                          onChange={(e) => setEndSec(Math.min(trackMeta.durationSec, Number(e.target.value) || 0))}
                          className="w-full rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Checkboxes */}
                <div className="space-y-2.5 text-xs text-[var(--text-primary)]">
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={mono}
                      onChange={(e) => setMono(e.target.checked)}
                      className="h-4 w-4 accent-[var(--btn-primary)]"
                    />
                    <span>{t('تحويل إلى قناة أحادية (Mono) لتقليل الحجم للبودكاست والكلام', 'Downmix to Mono (smaller size for voice/podcasts)')}</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={normalize}
                      onChange={(e) => setNormalize(e.target.checked)}
                      className="h-4 w-4 accent-[var(--btn-primary)]"
                    />
                    <span>{t('موازنة مستوى الصوت تلقائيًا (Normalize Peak)', 'Auto-normalize audio volume peak')}</span>
                  </label>
                </div>

                {trackMeta && (
                  <div className="flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
                    <span>{t('الحجم التقديري للناتج:', 'Estimated output size:')}</span>
                    <span className="font-mono-tabular font-bold text-[var(--text-primary)]">
                      ~{formatBytes(estimatedAudioBytes)}
                    </span>
                  </div>
                )}

                {isExtracting && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <span>{stageLabel}</span>
                      <span className="font-mono-tabular font-bold">{progress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                      <div
                        className="h-full rounded-full brand-gradient transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={!trackMeta || isExtracting || isInspecting}
                  onClick={() => void handleExtract()}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl brand-gradient px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isExtracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileAudio className="h-4 w-4" />}
                  <span>
                    {isExtracting
                      ? t('جاري استخراج الصوت...', 'Extracting audio...')
                      : t(`استخراج الصوت (${format.toUpperCase()})`, `Extract Audio (${format.toUpperCase()})`)}
                  </span>
                </button>
              </div>
            ) : (
              <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
                <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                  <Minimize2 className="h-4 w-4 text-[var(--accent-text)]" />
                  <span>{ui.outputSettings}</span>
                </div>

                {/* Preset Grid */}
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'ultra-small', label: ui.presetUltraSmall },
                      { id: 'whatsapp', label: ui.presetWhatsapp },
                      { id: 'email', label: ui.presetEmail },
                      { id: 'hd', label: ui.presetHd },
                    ] as Array<{ id: Exclude<VideoPresetId, 'custom'>; label: string }>
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id)}
                      className={`rounded-lg border px-2.5 py-2 text-[11px] font-bold transition-colors ${
                        compOpts.preset === p.id
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {/* Resolution & FPS */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      {ui.resolutionLabel}
                    </label>
                    <select
                      value={compOpts.maxShortSide ?? 0}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setCompOpts((prev) => ({
                          ...prev,
                          preset: 'custom',
                          maxShortSide: v === 0 ? null : v,
                        }));
                      }}
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      <option value={0}>{ui.resolutionOriginal}</option>
                      <option value={1080}>1080p</option>
                      <option value={720}>720p</option>
                      <option value={480}>480p</option>
                      <option value={360}>360p</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                      {ui.fpsLabel}
                    </label>
                    <select
                      value={compOpts.fps}
                      onChange={(e) =>
                        setCompOpts((prev) => ({ ...prev, preset: 'custom', fps: Number(e.target.value) }))
                      }
                      className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                    >
                      <option value={30}>30 FPS</option>
                      <option value={24}>24 FPS</option>
                      <option value={18}>18 FPS</option>
                      <option value={15}>15 FPS</option>
                    </select>
                  </div>
                </div>

                {/* Video Bitrate slider */}
                <div className="text-xs">
                  <div className="mb-1 flex justify-between font-semibold text-[var(--text-primary)]">
                    <span>{ui.bitrateLabel}</span>
                    <span className="font-mono-tabular text-[var(--accent-text)]">
                      {compOpts.videoBitrateKbps} kbps
                    </span>
                  </div>
                  <input
                    type="range"
                    min={300}
                    max={6000}
                    step={50}
                    value={compOpts.videoBitrateKbps}
                    onChange={(e) =>
                      setCompOpts((prev) => ({
                        ...prev,
                        preset: 'custom',
                        videoBitrateKbps: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>

                {/* Toggles */}
                <div className="space-y-2.5 text-xs text-[var(--text-primary)]">
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={compOpts.muteAudio}
                      onChange={(e) => setCompOpts((prev) => ({ ...prev, muteAudio: e.target.checked }))}
                      className="h-4 w-4 accent-[var(--btn-primary)]"
                    />
                    <span>{ui.muteAudio}</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={compOpts.preferMp4}
                      onChange={(e) => setCompOpts((prev) => ({ ...prev, preferMp4: e.target.checked }))}
                      className="h-4 w-4 accent-[var(--btn-primary)]"
                    />
                    <span>{ui.preferMp4}</span>
                  </label>
                </div>

                <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3 text-xs">
                  <div className="flex items-center justify-between text-[var(--text-secondary)]">
                    <span>{ui.formatLabel}:</span>
                    <span className="font-mono-tabular font-bold uppercase text-[var(--text-primary)]">
                      {supportedCodecInfo.extension}
                    </span>
                  </div>
                  {effectiveDurationSec > 0 && (
                    <div className="flex items-center justify-between text-[var(--text-secondary)]">
                      <span>{ui.estSizeLabel}</span>
                      <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                        ~{formatBytes(estimatedVideoBytes)}
                      </span>
                    </div>
                  )}
                </div>

                <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">{ui.realtimeNote}</p>

                {isCompressing && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                      <span>{ui.compressing}</span>
                      <span className="font-mono-tabular font-bold">{compProgress}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[var(--border-subtle)]">
                      <div
                        className="h-full rounded-full brand-gradient transition-all"
                        style={{ width: `${compProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!isVideoFile || isCompressing}
                    onClick={() => void handleCompress()}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl brand-gradient px-5 py-2.5 text-sm font-bold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isCompressing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Minimize2 className="h-4 w-4" />}
                    <span>{isCompressing ? ui.compressing : ui.compressAction}</span>
                  </button>
                  {isCompressing && (
                    <button
                      type="button"
                      onClick={() => compressAbortRef.current?.abort()}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 text-xs font-bold text-rose-600 dark:text-rose-300"
                    >
                      <X className="h-4 w-4" />
                      <span>{ui.cancel}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
