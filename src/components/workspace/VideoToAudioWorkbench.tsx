import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileAudio,
  Film,
  Loader2,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Upload,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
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
import { formatBytes } from '../../lib/imageEngine.ts';

interface TrackMeta {
  durationSec: number;
  sampleRate: number;
  channels: number;
  peakDb: number;
  waveformPeaks: number[];
}

export function VideoToAudioWorkbench() {
  const { lang, t } = useApp();
  const isRtl = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [trackMeta, setTrackMeta] = useState<TrackMeta | null>(null);
  const [isInspecting, setIsInspecting] = useState(false);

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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [sourceUrl, resultUrl]);

  const handleFile = useCallback(
    async (incoming: File) => {
      setError(null);
      setResult(null);
      if (resultUrl) {
        URL.revokeObjectURL(resultUrl);
        setResultUrl(null);
      }
      if (sourceUrl) {
        URL.revokeObjectURL(sourceUrl);
      }

      const nextUrl = URL.createObjectURL(incoming);
      setFile(incoming);
      setSourceUrl(nextUrl);
      setTrackMeta(null);
      setIsInspecting(true);

      try {
        const meta = await inspectMediaAudioTrack(incoming);
        setTrackMeta(meta);
        setStartSec(0);
        setEndSec(Math.round(meta.durationSec * 10) / 10);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        setError(
          msg ||
            t(
              'تعذر قراءة المسار الصوتي من هذا الملف. جرّب ملف MP4 أو WebM يحتوي على صوت مدعوم من المتصفح.',
              'Could not decode an audio track from this file. Try an MP4 or WebM file with a browser-supported audio codec.'
            )
        );
      } finally {
        setIsInspecting(false);
      }
    },
    [resultUrl, sourceUrl, t]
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

  const estimatedBytes = useMemo(() => {
    if (!trackMeta) return 0;
    const ch = mono ? 1 : Math.min(2, trackMeta.channels);
    return estimateAudioSizeBytes(selectedDuration, format, sampleRate, ch, bitrateKbps);
  }, [bitrateKbps, format, mono, sampleRate, selectedDuration, trackMeta]);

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

  const handleReset = useCallback(() => {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setFile(null);
    setSourceUrl(null);
    setTrackMeta(null);
    setResult(null);
    setResultUrl(null);
    setError(null);
    setProgress(0);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [resultUrl, sourceUrl]);

  const stageLabel =
    progressStage === 'decoding'
      ? t('فك ترميز المسار الصوتي...', 'Decoding audio track...')
      : progressStage === 'resampling'
      ? t('إعادة ضبط معدل العينة...', 'Resampling audio...')
      : progressStage === 'encoding'
      ? t(`تشفير الملف بصيغة ${format.toUpperCase()}...`, `Encoding ${format.toUpperCase()}...`)
      : t('اكتمل الاستخراج بنجاح', 'Extraction complete');

  const isVideoFile = file?.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|m4v)$/i.test(file?.name ?? '');

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-6">
      {/* Privacy banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)]">
        <div className="flex items-center gap-2">
          <Film className="h-4 w-4 text-[var(--accent-text)] shrink-0" />
          <span>
            {t(
              'استخراج محلي 100% عبر المتصفح (Web Audio + مشفر MP3/WAV مدمج) — لا يتم رفع أي فيديو لأي خادم.',
              '100% browser-local extraction (Web Audio + built-in MP3/WAV encoder) — no video ever leaves your device.'
            )}
          </span>
        </div>
        {file && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t('ملف جديد', 'New File')}</span>
          </button>
        )}
      </div>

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
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
            <Upload className="h-7 w-7" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[var(--text-primary)]">
            {t('اسحب ملف الفيديو هنا أو اضغط للاختيار', 'Drop a video file here or click to browse')}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-[var(--text-secondary)]">
            {t(
              'يدعم ملفات MP4 و WebM و MOV و M4A و OGG و WAV (يُفضّل الملفات حتى 150 ميجابايت لسرعة المتصفح).',
              'Supports MP4, WebM, MOV, M4A, OGG, and WAV files (up to 150 MB recommended for fast browser decoding).'
            )}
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
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Source Preview + Waveform */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-[var(--text-primary)]">{file.name}</p>
                  <p className="text-xs font-mono-tabular text-[var(--text-secondary)]">
                    {formatBytes(file.size)}
                    {trackMeta ? ` · ${formatAudioDuration(trackMeta.durationSec)} · ${trackMeta.sampleRate} Hz` : ''}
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
                  className="mt-4 max-h-[280px] w-full rounded-xl bg-black object-contain"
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

              {trackMeta && (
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

            {/* Result Card */}
            {result && resultUrl && (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">{result.suggestedFileName}</p>
                      <p className="text-xs font-mono-tabular text-[var(--text-secondary)]">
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
          </div>

          {/* Export Settings Panel */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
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
                    ~{formatBytes(estimatedBytes)}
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
                {isExtracting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileAudio className="h-4 w-4" />
                )}
                <span>
                  {isExtracting
                    ? t('جاري استخراج الصوت...', 'Extracting audio...')
                    : t(`استخراج الصوت (${format.toUpperCase()})`, `Extract Audio (${format.toUpperCase()})`)}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
