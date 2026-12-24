import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileAudio,
  Loader2,
  Pause,
  Play,
  Repeat,
  Scissors,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { useHistory } from '../../hooks/useHistory.ts';
import { formatBytes } from '../../lib/imageEngine.ts';
import {
  estimateAudioSizeBytes,
  formatAudioDuration,
  type AudioExportFormat,
  type Mp3BitrateKbps,
} from '../../lib/videoToAudioEngine.ts';
import {
  buildDemoToneChannels,
  clampTrimRange,
  computeWaveformBuckets,
  DEFAULT_AUDIO_TRIM_OPTIONS,
  exportTrimmedPcm,
  formatTimePrecise,
  type AudioTrimOptions,
  type FadeCurve,
  type TrimExportResult,
  type WaveformBucket,
} from '../../lib/audioTrimmerEngine.ts';
import { HistoryControls } from './HistoryControls.tsx';

interface LoadedAudioData {
  fileName: string;
  sampleRate: number;
  durationSec: number;
  channels: Float32Array[];
  buckets: WaveformBucket[];
  fileSizeBytes: number;
}

type DragTarget = 'start' | 'end' | 'region' | null;

const WAVEFORM_WIDTH = 960;
const WAVEFORM_HEIGHT = 200;

function downloadUint8(bytes: Uint8Array, mimeType: string, fileName: string) {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  const blob = new Blob([safeCopy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AudioTrimmerWorkbench() {
  const { t } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const playStartCtxTimeRef = useRef<number>(0);
  const playStartOffsetSecRef = useRef<number>(0);

  const dragTargetRef = useRef<DragTarget>(null);
  const dragOriginRef = useRef<{ x: number; startSec: number; endSec: number }>({
    x: 0,
    startSec: 0,
    endSec: 0,
  });
  const liveRangeRef = useRef<{ startSec: number; endSec: number } | null>(null);

  const [audioData, setAudioData] = useState<LoadedAudioData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [loopEnabled, setLoopEnabled] = useState(true);
  const [playheadSec, setPlayheadSec] = useState<number>(0);

  const [exportResult, setExportResult] = useState<TrimExportResult | null>(null);
  const [exportUrl, setExportUrl] = useState<string | null>(null);

  const {
    state: opts,
    set: setOpts,
    undo: undoOpts,
    redo: redoOpts,
    reset: resetOpts,
    canUndo,
    canRedo,
    historyCount,
    futureCount,
  } = useHistory<AudioTrimOptions>(DEFAULT_AUDIO_TRIM_OPTIONS, {
    maxSteps: 20,
    debounceMs: 220,
    enableShortcuts: true,
    allowInTextInputs: false,
  });

  const stopPlayback = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.onended = null;
        sourceNodeRef.current.stop();
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore already stopped source node errors
      }
      sourceNodeRef.current = null;
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopPlayback();
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      if (exportUrl) {
        URL.revokeObjectURL(exportUrl);
      }
    };
  }, [exportUrl, stopPlayback]);

  const loadAudioFile = useCallback(
    async (file: File) => {
      stopPlayback();
      setError(null);
      setExportResult(null);
      if (exportUrl) {
        URL.revokeObjectURL(exportUrl);
        setExportUrl(null);
      }
      setIsLoading(true);
      try {
        const ab = await file.arrayBuffer();
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          throw new Error(t('المتصفح الحالي لا يدعم Web Audio API.', 'Your browser does not support Web Audio API.'));
        }
        const ctx = new AudioCtx();
        let decoded: AudioBuffer;
        try {
          decoded = await ctx.decodeAudioData(ab.slice(0));
        } finally {
          await ctx.close().catch(() => {});
        }

        const chCount = Math.min(2, decoded.numberOfChannels);
        const channels: Float32Array[] = [];
        for (let c = 0; c < chCount; c++) {
          channels.push(decoded.getChannelData(c).slice());
        }
        const buckets = computeWaveformBuckets(channels[0], 180);
        const duration = decoded.duration;
        const defaultEnd = Math.min(duration, Math.max(0.5, duration > 30 ? 30 : duration));

        setAudioData({
          fileName: file.name,
          sampleRate: decoded.sampleRate,
          durationSec: duration,
          channels,
          buckets,
          fileSizeBytes: file.size,
        });
        setPlayheadSec(0);
        resetOpts({
          ...DEFAULT_AUDIO_TRIM_OPTIONS,
          startSec: 0,
          endSec: Math.round(defaultEnd * 100) / 100,
          sampleRate: decoded.sampleRate === 48000 ? 48000 : decoded.sampleRate === 22050 ? 22050 : 44100,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        setError(
          msg ||
            t(
              'تعذر قراءة الملف الصوتي. جرّب صيغة MP3 أو WAV أو OGG أو M4A مدعومة.',
              'Could not decode this audio file. Try a supported MP3, WAV, OGG, or M4A file.'
            )
        );
      } finally {
        setIsLoading(false);
      }
    },
    [exportUrl, resetOpts, stopPlayback, t]
  );

  const loadDemoAudio = useCallback(() => {
    stopPlayback();
    setError(null);
    setExportResult(null);
    if (exportUrl) {
      URL.revokeObjectURL(exportUrl);
      setExportUrl(null);
    }
    const demo = buildDemoToneChannels(20, 44100);
    const buckets = computeWaveformBuckets(demo.left, 180);
    setAudioData({
      fileName: 'demo-chime-ringtone.wav',
      sampleRate: demo.sampleRate,
      durationSec: demo.durationSec,
      channels: [demo.left, demo.right],
      buckets,
      fileSizeBytes: Math.round(44 + demo.left.length * 4),
    });
    setPlayheadSec(2);
    resetOpts({
      ...DEFAULT_AUDIO_TRIM_OPTIONS,
      startSec: 2,
      endSec: 12,
      fadeInSec: 0.6,
      fadeOutSec: 1.2,
    });
  }, [exportUrl, resetOpts, stopPlayback]);

  // Draw waveform canvas including active region, fade curves, handles, and playhead.
  const drawWaveform = useCallback(
    (overrideRange?: { startSec: number; endSec: number } | null) => {
      const canvas = canvasRef.current;
      if (!canvas || !audioData) return;
      const dpr = Math.min(2, window.devicePixelRatio || 2);
      if (canvas.width !== WAVEFORM_WIDTH * dpr || canvas.height !== WAVEFORM_HEIGHT * dpr) {
        canvas.width = WAVEFORM_WIDTH * dpr;
        canvas.height = WAVEFORM_HEIGHT * dpr;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = WAVEFORM_WIDTH;
      const h = WAVEFORM_HEIGHT;
      const midY = h / 2;
      const dur = Math.max(0.2, audioData.durationSec);
      const startSec = overrideRange?.startSec ?? opts.startSec;
      const endSec = overrideRange?.endSec ?? opts.endSec;

      const startX = Math.max(0, Math.min(w, (startSec / dur) * w));
      const endX = Math.max(startX + 4, Math.min(w, (endSec / dur) * w));
      const playX = Math.max(0, Math.min(w, (playheadSec / dur) * w));

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // Subtle background
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, w, h);

      // Center baseline
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();

      // Active trimmed highlight region
      ctx.fillStyle = 'rgba(139, 92, 246, 0.16)';
      ctx.fillRect(startX, 0, endX - startX, h);

      // Draw waveform bars
      const count = audioData.buckets.length;
      const barStep = w / count;
      const barWidth = Math.max(2, barStep * 0.64);
      const maxBarHalfH = h * 0.41;

      for (let i = 0; i < count; i++) {
        const b = audioData.buckets[i];
        const x = i * barStep + (barStep - barWidth) / 2;
        const barCenter = x + barWidth / 2;
        const inSelection = barCenter >= startX && barCenter <= endX;

        const yTop = midY - b.max * maxBarHalfH;
        const yBot = midY - b.min * maxBarHalfH;
        const barH = Math.max(4, yBot - yTop);

        ctx.fillStyle = inSelection ? '#C084FC' : 'rgba(148, 163, 184, 0.34)';
        ctx.beginPath();
        ctx.roundRect(x, yTop, barWidth, barH, 2);
        ctx.fill();
      }

      // Draw fade-in / fade-out envelope curve inside selected region
      const clipDur = Math.max(0.1, endSec - startSec);
      const effFadeIn = Math.min(opts.fadeInSec, clipDur / 2);
      const effFadeOut = Math.min(opts.fadeOutSec, clipDur / 2);
      const selWidth = endX - startX;
      const fadeInPx = (effFadeIn / clipDur) * selWidth;
      const fadeOutPx = (effFadeOut / clipDur) * selWidth;

      if (fadeInPx > 2 || fadeOutPx > 2) {
        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(startX, h - 10);
        if (fadeInPx > 2) {
          if (opts.fadeCurve === 'smooth') {
            ctx.quadraticCurveTo(startX + fadeInPx * 0.35, 22, startX + fadeInPx, 16);
          } else {
            ctx.lineTo(startX + fadeInPx, 16);
          }
        } else {
          ctx.lineTo(startX, 16);
        }
        ctx.lineTo(endX - fadeOutPx, 16);
        if (fadeOutPx > 2) {
          if (opts.fadeCurve === 'smooth') {
            ctx.quadraticCurveTo(endX - fadeOutPx * 0.35, 22, endX, h - 10);
          } else {
            ctx.lineTo(endX, h - 10);
          }
        } else {
          ctx.lineTo(endX, h - 10);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Dim outside edges
      ctx.fillStyle = 'rgba(2, 6, 23, 0.56)';
      ctx.fillRect(0, 0, startX, h);
      ctx.fillRect(endX, 0, w - endX, h);

      // Start & End trim handle bars
      const drawHandle = (xPos: number, isStart: boolean) => {
        ctx.fillStyle = '#A855F7';
        ctx.fillRect(xPos - 2, 0, 4, h);

        const pillW = 14;
        const pillH = 38;
        const pillX = isStart ? Math.max(0, xPos - 2) : Math.min(w - pillW, xPos - pillW + 2);
        const pillY = midY - pillH / 2;
        ctx.fillStyle = '#9333EA';
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, pillH, 5);
        ctx.fill();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(pillX + pillW / 2 - 2, pillY + 12);
        ctx.lineTo(pillX + pillW / 2 - 2, pillY + pillH - 12);
        ctx.moveTo(pillX + pillW / 2 + 2, pillY + 12);
        ctx.lineTo(pillX + pillW / 2 + 2, pillY + pillH - 12);
        ctx.stroke();
      };

      drawHandle(startX, true);
      drawHandle(endX, false);

      // Playhead line
      if (isPlaying || (playheadSec > 0 && playheadSec <= dur)) {
        ctx.strokeStyle = '#34D399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(playX, 0);
        ctx.lineTo(playX, h);
        ctx.stroke();
      }

      ctx.restore();
    },
    [audioData, isPlaying, opts.endSec, opts.fadeCurve, opts.fadeInSec, opts.fadeOutSec, opts.startSec, playheadSec]
  );

  useEffect(() => {
    drawWaveform(liveRangeRef.current);
  }, [drawWaveform]);

  const startPlayback = useCallback(() => {
    if (!audioData) return;
    stopPlayback();

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const { startSec, endSec } = clampTrimRange(opts.startSec, opts.endSec, audioData.durationSec);
    const clipDur = Math.max(0.2, endSec - startSec);
    const numCh = audioData.channels.length;
    const frameCount = Math.max(1, Math.round(clipDur * audioData.sampleRate));
    const startSample = Math.max(0, Math.round(startSec * audioData.sampleRate));

    const buffer = ctx.createBuffer(numCh, frameCount, audioData.sampleRate);
    for (let c = 0; c < numCh; c++) {
      const src = audioData.channels[c];
      const dst = buffer.getChannelData(c);
      for (let i = 0; i < frameCount; i++) {
        dst[i] = src[startSample + i] ?? 0;
      }
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = loopEnabled;

    const gainNode = ctx.createGain();
    const baseGain = Math.max(0, Math.min(2, opts.volumePercent / 100));
    const now = ctx.currentTime;
    const effFadeIn = Math.min(opts.fadeInSec, clipDur / 2);
    const effFadeOut = Math.min(opts.fadeOutSec, clipDur / 2);

    if (effFadeIn > 0.01) {
      gainNode.gain.setValueAtTime(0.001, now);
      gainNode.gain.linearRampToValueAtTime(baseGain, now + effFadeIn);
    } else {
      gainNode.gain.setValueAtTime(baseGain, now);
    }

    if (!loopEnabled && effFadeOut > 0.01) {
      gainNode.gain.setValueAtTime(baseGain, now + Math.max(effFadeIn, clipDur - effFadeOut));
      gainNode.gain.linearRampToValueAtTime(0.001, now + clipDur);
    }

    source.connect(gainNode);
    gainNode.connect(ctx.destination);
    sourceNodeRef.current = source;
    playStartCtxTimeRef.current = now;
    playStartOffsetSecRef.current = startSec;

    source.onended = () => {
      if (sourceNodeRef.current === source) {
        stopPlayback();
        setPlayheadSec(startSec);
      }
    };

    source.start(now);
    setIsPlaying(true);

    const tick = () => {
      if (!audioCtxRef.current || !sourceNodeRef.current) return;
      const elapsed = audioCtxRef.current.currentTime - playStartCtxTimeRef.current;
      const localOffset = loopEnabled ? elapsed % clipDur : Math.min(clipDur, elapsed);
      setPlayheadSec(playStartOffsetSecRef.current + localOffset);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [audioData, loopEnabled, opts.endSec, opts.fadeInSec, opts.fadeOutSec, opts.startSec, opts.volumePercent, stopPlayback]);

  // Pointer interaction on waveform canvas for dragging handles or seeking
  const getTimeFromClientX = (clientX: number, rect: DOMRect): number => {
    if (!audioData) return 0;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return ratio * audioData.durationSec;
  };

  const handleWaveformPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!audioData) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickSec = getTimeFromClientX(e.clientX, rect);
    const tolSec = (18 / Math.max(1, rect.width)) * audioData.durationSec;

    let target: DragTarget = null;
    if (Math.abs(clickSec - opts.startSec) <= tolSec) {
      target = 'start';
    } else if (Math.abs(clickSec - opts.endSec) <= tolSec) {
      target = 'end';
    } else if (clickSec > opts.startSec && clickSec < opts.endSec) {
      target = 'region';
      setPlayheadSec(clickSec);
    } else {
      // Jump nearest boundary slightly or seek
      if (Math.abs(clickSec - opts.startSec) < Math.abs(clickSec - opts.endSec)) {
        target = 'start';
      } else {
        target = 'end';
      }
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    dragTargetRef.current = target;
    dragOriginRef.current = { x: clickSec, startSec: opts.startSec, endSec: opts.endSec };
    liveRangeRef.current = { startSec: opts.startSec, endSec: opts.endSec };
  };

  const handleWaveformPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!audioData || !dragTargetRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const currSec = getTimeFromClientX(e.clientX, rect);
    const orig = dragOriginRef.current;

    let next: { startSec: number; endSec: number };
    if (dragTargetRef.current === 'start') {
      next = clampTrimRange(currSec, orig.endSec, audioData.durationSec);
    } else if (dragTargetRef.current === 'end') {
      next = clampTrimRange(orig.startSec, currSec, audioData.durationSec);
    } else {
      const delta = currSec - orig.x;
      const clipLen = orig.endSec - orig.startSec;
      const clampedStart = Math.max(0, Math.min(audioData.durationSec - clipLen, orig.startSec + delta));
      next = {
        startSec: Math.round(clampedStart * 100) / 100,
        endSec: Math.round((clampedStart + clipLen) * 100) / 100,
      };
    }

    liveRangeRef.current = next;
    drawWaveform(next);
  };

  const finishWaveformDrag = () => {
    if (!dragTargetRef.current || !liveRangeRef.current) return;
    const finalRange = liveRangeRef.current;
    dragTargetRef.current = null;
    liveRangeRef.current = null;
    setPlayheadSec(finalRange.startSec);
    setOpts(
      (prev) => ({
        ...prev,
        startSec: finalRange.startSec,
        endSec: finalRange.endSec,
      }),
      { immediate: true }
    );
  };

  const applyDurationPreset = (sec: number | 'full') => {
    if (!audioData) return;
    if (sec === 'full') {
      setOpts((prev) => ({ ...prev, startSec: 0, endSec: Math.round(audioData.durationSec * 100) / 100 }), {
        immediate: true,
      });
      return;
    }
    const clamped = clampTrimRange(opts.startSec, opts.startSec + sec, audioData.durationSec);
    const adjustedStart =
      clamped.endSec - clamped.startSec < sec
        ? Math.max(0, Math.round((audioData.durationSec - sec) * 100) / 100)
        : clamped.startSec;
    const finalRange = clampTrimRange(adjustedStart, adjustedStart + sec, audioData.durationSec);
    setOpts((prev) => ({ ...prev, startSec: finalRange.startSec, endSec: finalRange.endSec }), { immediate: true });
  };

  const selectedDuration = useMemo(() => {
    if (!audioData) return 0;
    const clamped = clampTrimRange(opts.startSec, opts.endSec, audioData.durationSec);
    return Math.max(0, clamped.endSec - clamped.startSec);
  }, [audioData, opts.endSec, opts.startSec]);

  const estimatedBytes = useMemo(() => {
    if (!audioData) return 0;
    const outChannels = opts.mono ? 1 : audioData.channels.length;
    return estimateAudioSizeBytes(selectedDuration, opts.format, audioData.sampleRate, outChannels, opts.mp3BitrateKbps);
  }, [audioData, opts.format, opts.mono, opts.mp3BitrateKbps, selectedDuration]);

  const handleExport = () => {
    if (!audioData) return;
    stopPlayback();
    setError(null);
    setIsExporting(true);
    setExportProgress(5);
    setTimeout(() => {
      try {
        const res = exportTrimmedPcm(
          audioData.channels,
          audioData.sampleRate,
          audioData.fileName,
          opts,
          (ratio) => setExportProgress(Math.round(ratio * 100))
        );
        if (exportUrl) URL.revokeObjectURL(exportUrl);
        const copy = new Uint8Array(res.bytes.byteLength);
        copy.set(res.bytes);
        const url = URL.createObjectURL(new Blob([copy.buffer], { type: res.mimeType }));
        setExportResult(res);
        setExportUrl(url);
        setExportProgress(100);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('حدث خطأ أثناء قص وتصدير الملف الصوتي.', 'Export failed.'));
      } finally {
        setIsExporting(false);
      }
    }, 30);
  };

  return (
    <div className="space-y-6">
      {/* Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          const f = e.dataTransfer.files?.[0];
          if (f) void loadAudioFile(f);
        }}
        className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
          isDraggingFile
            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/40'
            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm,.opus"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void loadAudioFile(f);
            e.target.value = '';
          }}
        />
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--purple-panel)] text-[var(--accent-text)]">
          <Scissors className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-lg font-bold text-[var(--text-primary)]">
          {t('قاصّ وصانع المقاطع الصوتية والنغمات', 'Audio Trimmer & Ringtone Maker')}
        </h2>
        <p className="mx-auto mt-1 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)]">
          {t(
            'اعرض الموجة الصوتية التفاعلية وحدد بداية ونهاية النغمة بدقة مع التلاشي التدريجي (Fade In/Out) وتصدير MP3 أو WAV محلياً 100%.',
            'Visualize the interactive waveform, drag precise start/end trim handles, apply smooth Fade In/Out, and export MP3 or WAV locally.'
          )}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl brand-gradient px-5 py-2 text-sm font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span>{audioData ? t('استبدال الملف الصوتي', 'Replace Audio File') : t('اختر ملفاً صوتياً', 'Choose Audio File')}</span>
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={loadDemoAudio}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{t('جرّب نغمة نموذجية جاهزة', 'Try Demo Audio Clip')}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {audioData && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Interactive Waveform Workspace */}
          <div className="space-y-4 lg:sticky lg:top-[72px] lg:col-span-8 lg:self-start">
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 md:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <FileAudio className="h-4 w-4 text-[var(--accent-text)]" />
                  <span className="font-bold text-[var(--text-primary)]">{audioData.fileName}</span>
                  <span className="font-mono-tabular text-[var(--text-muted)]">
                    · {formatAudioDuration(audioData.durationSec)} · {audioData.sampleRate} Hz ·{' '}
                    {audioData.channels.length === 1 ? 'Mono' : 'Stereo'}
                  </span>
                </div>
                <span className="font-mono-tabular font-bold text-[var(--accent-text)]">
                  {t('المدة المختارة:', 'Selected:')} {formatTimePrecise(selectedDuration)}
                </span>
              </div>

              {/* Waveform Canvas */}
              <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-slate-950 touch-none select-none">
                <canvas
                  ref={canvasRef}
                  width={WAVEFORM_WIDTH}
                  height={WAVEFORM_HEIGHT}
                  onPointerDown={handleWaveformPointerDown}
                  onPointerMove={handleWaveformPointerMove}
                  onPointerUp={finishWaveformDrag}
                  onPointerCancel={finishWaveformDrag}
                  className="block h-auto w-full aspect-[960/200] cursor-ew-resize"
                  aria-label={t('الموجة الصوتية التفاعلية لقص المقطع', 'Interactive audio waveform trimmer')}
                />
              </div>

              {/* Timeline readout */}
              <div className="mt-2 flex items-center justify-between font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                <span>{formatTimePrecise(0)}</span>
                <span>
                  {t('البداية', 'Start')}: <strong className="text-[var(--text-primary)]">{formatTimePrecise(opts.startSec)}</strong>
                  {' · '}
                  {t('النهاية', 'End')}: <strong className="text-[var(--text-primary)]">{formatTimePrecise(opts.endSec)}</strong>
                </span>
                <span>{formatTimePrecise(audioData.durationSec)}</span>
              </div>

              {/* Playback Bar */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => (isPlaying ? stopPlayback() : startPlayback())}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg brand-gradient px-4 py-1.5 text-xs font-bold text-white"
                  >
                    {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{isPlaying ? t('إيقاف المعاينة', 'Pause Preview') : t('تشغيل المقطع المحدد', 'Play Selection')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      stopPlayback();
                      setPlayheadSec(opts.startSec);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <Square className="h-3.5 w-3.5" />
                    <span>{t('إيقاف', 'Stop')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLoopEnabled((v) => !v)}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      loopEnabled
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5" />
                    <span>{t('تكرار النغمة', 'Loop')}</span>
                  </button>
                </div>

                {/* Quick Ringtone Duration Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {([15, 30, 40, 60] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      disabled={audioData.durationSec < 1}
                      onClick={() => applyDurationPreset(Math.min(sec, audioData.durationSec))}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-40"
                    >
                      {sec}s
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => applyDurationPreset('full')}
                    className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    {t('كامل', 'Full')}
                  </button>
                </div>
              </div>

              {/* Unified Undo/Redo Bar Directly Under Workspace Preview */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3">
                <HistoryControls
                  canUndo={canUndo}
                  canRedo={canRedo}
                  onUndo={undoOpts}
                  onRedo={redoOpts}
                  onReset={() =>
                    resetOpts({
                      ...DEFAULT_AUDIO_TRIM_OPTIONS,
                      startSec: 0,
                      endSec: Math.round(Math.min(audioData.durationSec, 30) * 100) / 100,
                    })
                  }
                  historyCount={historyCount}
                  futureCount={futureCount}
                  compact
                />
                <span className="text-[11px] text-[var(--text-muted)]">
                  {t('اسحب المقبضين أو المنطقة المظللة لتحديد النغمة بدقة', 'Drag either handle or the highlighted region to trim')}
                </span>
              </div>
            </div>

            {/* Export Result Card */}
            {exportResult && exportUrl && (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 md:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        {t('المقطع الصوتي جاهز للتنزيل!', 'Your Trimmed Audio Clip Is Ready!')}
                      </p>
                      <p className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                        {exportResult.suggestedFileName} · {formatTimePrecise(exportResult.durationSec)} ·{' '}
                        {formatBytes(exportResult.bytes.length)} · {exportResult.peakDb} dB
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadUint8(exportResult.bytes, exportResult.mimeType, exportResult.suggestedFileName)}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-4 w-4" />
                    <span>{t(`تنزيل ${exportResult.extension.toUpperCase()}`, `Download ${exportResult.extension.toUpperCase()}`)}</span>
                  </button>
                </div>
                <audio controls src={exportUrl} className="mt-3 w-full" />
              </div>
            )}
          </div>

          {/* Controls Sidebar */}
          <aside className="space-y-4 lg:col-span-4">
            {/* Exact Start/End Controls */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <h3 className="text-xs font-bold text-[var(--text-primary)]">
                {t('نطاق القص الدقيق (ثواني)', 'Exact Trim Range (Seconds)')}
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="trim-start" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('وقت البداية', 'Start Time (s)')}
                  </label>
                  <input
                    id="trim-start"
                    type="number"
                    min={0}
                    max={Math.max(0, audioData.durationSec - 0.2)}
                    step={0.1}
                    value={opts.startSec}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      const clamped = clampTrimRange(val, opts.endSec, audioData.durationSec);
                      setOpts((prev) => ({ ...prev, ...clamped }));
                    }}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 font-mono-tabular text-xs font-bold text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label htmlFor="trim-end" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('وقت النهاية', 'End Time (s)')}
                  </label>
                  <input
                    id="trim-end"
                    type="number"
                    min={0.2}
                    max={audioData.durationSec}
                    step={0.1}
                    value={opts.endSec}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      const clamped = clampTrimRange(opts.startSec, val, audioData.durationSec);
                      setOpts((prev) => ({ ...prev, ...clamped }));
                    }}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 font-mono-tabular text-xs font-bold text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </div>

            {/* Fade In / Fade Out & Volume */}
            <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <h3 className="text-xs font-bold text-[var(--text-primary)]">
                {t('التلاشي التدريجي ومستوى الصوت', 'Fade In/Out & Volume')}
              </h3>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="fade-in" className="text-[var(--text-secondary)]">
                    {t('تلاشي الدخول (Fade In)', 'Fade In')}
                  </label>
                  <span className="font-mono-tabular text-[var(--text-primary)]">{opts.fadeInSec.toFixed(1)}s</span>
                </div>
                <input
                  id="fade-in"
                  type="range"
                  min={0}
                  max={5}
                  step={0.1}
                  value={opts.fadeInSec}
                  onChange={(e) => setOpts((prev) => ({ ...prev, fadeInSec: Number(e.target.value) }))}
                  className="mt-1.5 w-full accent-[var(--btn-primary)]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="fade-out" className="text-[var(--text-secondary)]">
                    {t('تلاشي الخروج (Fade Out)', 'Fade Out')}
                  </label>
                  <span className="font-mono-tabular text-[var(--text-primary)]">{opts.fadeOutSec.toFixed(1)}s</span>
                </div>
                <input
                  id="fade-out"
                  type="range"
                  min={0}
                  max={5}
                  step={0.1}
                  value={opts.fadeOutSec}
                  onChange={(e) => setOpts((prev) => ({ ...prev, fadeOutSec: Number(e.target.value) }))}
                  className="mt-1.5 w-full accent-[var(--btn-primary)]"
                />
              </div>

              <div className="flex items-center gap-2">
                {(['smooth', 'linear'] as FadeCurve[]).map((curve) => (
                  <button
                    key={curve}
                    type="button"
                    onClick={() => setOpts((prev) => ({ ...prev, fadeCurve: curve }), { immediate: true })}
                    className={`flex-1 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition-colors ${
                      opts.fadeCurve === curve
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {curve === 'smooth' ? t('تلاشي ناعم (منحني)', 'Smooth Curve') : t('تلاشي خطي', 'Linear')}
                  </button>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="clip-vol" className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>{t('مستوى الصوت', 'Volume')}</span>
                  </label>
                  <span className="font-mono-tabular text-[var(--text-primary)]">{opts.volumePercent}%</span>
                </div>
                <input
                  id="clip-vol"
                  type="range"
                  min={20}
                  max={200}
                  step={5}
                  value={opts.volumePercent}
                  onChange={(e) => setOpts((prev) => ({ ...prev, volumePercent: Number(e.target.value) }))}
                  className="mt-1.5 w-full accent-[var(--btn-primary)]"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--text-primary)]">
                <span>{t('موازنة الذروة تلقائياً (Normalize)', 'Auto-normalize peak loudness')}</span>
                <input
                  type="checkbox"
                  checked={opts.normalize}
                  onChange={(e) => setOpts((prev) => ({ ...prev, normalize: e.target.checked }), { immediate: true })}
                  className="h-4 w-4 rounded accent-[var(--btn-primary)]"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--text-primary)]">
                <span>{t('تحويل إلى قناة أحادية (Mono)', 'Mix down to Mono')}</span>
                <input
                  type="checkbox"
                  checked={opts.mono}
                  onChange={(e) => setOpts((prev) => ({ ...prev, mono: e.target.checked }), { immediate: true })}
                  className="h-4 w-4 rounded accent-[var(--btn-primary)]"
                />
              </label>
            </div>

            {/* Export Settings */}
            <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <h3 className="text-xs font-bold text-[var(--text-primary)]">
                {t('إعدادات التصدير', 'Export Format & Quality')}
              </h3>

              <div className="grid grid-cols-2 gap-2">
                {(['mp3', 'wav'] as AudioExportFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setOpts((prev) => ({ ...prev, format: fmt }), { immediate: true })}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                      opts.format === fmt
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {fmt === 'mp3' ? 'MP3 (مضغوط)' : 'WAV (PCM نقي)'}
                  </button>
                ))}
              </div>

              {opts.format === 'mp3' && (
                <div>
                  <label htmlFor="mp3-br" className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {t('جودة MP3 (Bitrate)', 'MP3 Bitrate')}
                  </label>
                  <select
                    id="mp3-br"
                    value={opts.mp3BitrateKbps}
                    onChange={(e) =>
                      setOpts((prev) => ({ ...prev, mp3BitrateKbps: Number(e.target.value) as Mp3BitrateKbps }), {
                        immediate: true,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    <option value={96}>96 kbps ({t('خفيف', 'Compact')})</option>
                    <option value={128}>128 kbps ({t('متوازن', 'Standard')})</option>
                    <option value={192}>192 kbps ({t('عالي', 'High')})</option>
                    <option value={256}>256 kbps ({t('ممتاز', 'Very High')})</option>
                    <option value={320}>320 kbps ({t('أقصى جودة', 'Max Quality')})</option>
                  </select>
                </div>
              )}

              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span>{t('الحجم التقديري:', 'Estimated size:')}</span>
                <span className="font-mono-tabular font-bold text-[var(--text-primary)]">{formatBytes(estimatedBytes)}</span>
              </div>

              <button
                type="button"
                disabled={isExporting || selectedDuration < 0.2}
                onClick={handleExport}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl brand-gradient px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t(`جارٍ التصدير ${exportProgress}%`, `Exporting ${exportProgress}%`)}</span>
                  </>
                ) : (
                  <>
                    <Scissors className="h-4 w-4" />
                    <span>{t(`قص وتصدير ${opts.format.toUpperCase()}`, `Trim & Export ${opts.format.toUpperCase()}`)}</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                <span>
                  {t('قص وترميز محلي 100% — ملفاتك الصوتية لا تغادر جهازك.', '100% local trimming & encoding — zero uploads.')}
                </span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
