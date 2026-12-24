import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crop,
  Download,
  Film,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { VIDEO_TRIMMER_UI } from '../../i18n/videoTrimmerStrings.ts';
import {
  ASPECT_PRESETS,
  buildTrimmedFilename,
  clampTrimRange,
  computeDrawGeometry,
  computeTargetDimensions,
  estimateTrimmedBytes,
  formatFileSize,
  formatTimecode,
  getVideoBitrateBps,
  pickVideoExportMime,
  type AspectPresetId,
  type FitMode,
  type VideoOutputFormat,
} from '../../lib/videoTrimmerResizerEngine.ts';

const BG_COLOR_SWATCHES = ['#09090b', '#1e1b4b', '#0f172a', '#ffffff', '#7c3aed', '#e11d48'];

interface ExportedVideoInfo {
  url: string;
  filename: string;
  extension: 'webm' | 'mp4';
  sizeBytes: number;
  width: number;
  height: number;
  durationSec: number;
}

export function VideoTrimmerResizerWorkbench() {
  const { lang } = useApp();
  const ui = VIDEO_TRIMMER_UI[lang];

  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceName, setSourceName] = useState<string>('demo-clip.webm');
  const [sourceBytes, setSourceBytes] = useState<number>(0);
  const [srcDims, setSrcDims] = useState<{ width: number; height: number }>({ width: 1280, height: 720 });
  const [durationSec, setDurationSec] = useState<number>(0);
  const [trimStart, setTrimStart] = useState<number>(0);
  const [trimEnd, setTrimEnd] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const [preset, setPreset] = useState<AspectPresetId>('9:16');
  const [customW, setCustomW] = useState<number>(1080);
  const [customH, setCustomH] = useState<number>(1350);
  const [fitMode, setFitMode] = useState<FitMode>('blur');
  const [blurPx, setBlurPx] = useState<number>(22);
  const [bgColor, setBgColor] = useState<string>('#09090b');
  const [keepAudio, setKeepAudio] = useState<boolean>(true);
  const [outputFormat, setOutputFormat] = useState<VideoOutputFormat>('webm');

  const [isGeneratingDemo, setIsGeneratingDemo] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportPct, setExportPct] = useState<number>(0);
  const [exported, setExported] = useState<ExportedVideoInfo | null>(null);
  const [notice, setNotice] = useState<{ tone: 'info' | 'warn'; text: string } | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const exportCancelRef = useRef<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const audioDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const sourceUrlRef = useRef<string | null>(null);
  const exportedUrlRef = useRef<string | null>(null);
  const fallbackDurationRef = useRef<number>(0);
  const syntheticDemoRef = useRef<boolean>(false);
  const syntheticTimeRef = useRef<number>(0);
  const syntheticPlayingRef = useRef<boolean>(false);
  const lastTickMsRef = useRef<number>(0);
  const demoCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const paintSyntheticSourceFrame = useCallback((t: number) => {
    if (!demoCanvasRef.current) {
      const c = document.createElement('canvas');
      c.width = 960;
      c.height = 540;
      demoCanvasRef.current = c;
    }
    const dc = demoCanvasRef.current;
    const ctx = dc.getContext('2d');
    if (!ctx) return dc;
    const grad = ctx.createLinearGradient(0, 0, dc.width, dc.height);
    grad.addColorStop(0, '#4c1d95');
    grad.addColorStop(0.5, '#0284c7');
    grad.addColorStop(1, '#be185d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, dc.width, dc.height);
    for (let i = 0; i < 3; i++) {
      const cx = 480 + Math.cos(t * (1.2 + i * 0.4) + i * 2) * 260;
      const cy = 270 + Math.sin(t * (1.1 + i * 0.3) + i * 1.6) * 120;
      ctx.beginPath();
      ctx.arc(cx, cy, 70 + i * 16, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.16 + i * 0.06})`;
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Image Solutions Demo', 480, 240);
    ctx.font = '600 28px monospace';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(`16:9 → 9:16 / 1:1 / 4:5  ·  ${t.toFixed(1)}s`, 480, 315);
    return dc;
  }, []);

  sourceUrlRef.current = sourceUrl;
  exportedUrlRef.current = exported?.url ?? null;

  const targetDims = useMemo(
    () => computeTargetDimensions(srcDims.width, srcDims.height, preset, customW, customH, 1280),
    [srcDims.width, srcDims.height, preset, customW, customH]
  );

  const trimDuration = Math.max(0, Number((trimEnd - trimStart).toFixed(2)));
  const estBytes = useMemo(
    () => estimateTrimmedBytes(sourceBytes, durationSec, trimDuration),
    [sourceBytes, durationSec, trimDuration]
  );

  // Sync live refs for smooth canvas draw loop
  const drawOptsRef = useRef({ targetDims, fitMode, blurPx, bgColor, trimStart, trimEnd, isExporting });
  drawOptsRef.current = { targetDims, fitMode, blurPx, bgColor, trimStart, trimEnd, isExporting };

  const renderCanvasFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { targetDims: dims, fitMode: mode, blurPx: blur, bgColor: color } = drawOptsRef.current;

    if (canvas.width !== dims.width || canvas.height !== dims.height) {
      canvas.width = dims.width;
      canvas.height = dims.height;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = color;
    ctx.fillRect(0, 0, dims.width, dims.height);

    let sourceEl: HTMLVideoElement | HTMLCanvasElement | null = null;
    let sw = 0;
    let sh = 0;

    if (syntheticDemoRef.current) {
      const dc = paintSyntheticSourceFrame(syntheticTimeRef.current);
      sourceEl = dc;
      sw = dc.width;
      sh = dc.height;
    } else {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || video.videoWidth <= 0) return;
      sourceEl = video;
      sw = video.videoWidth;
      sh = video.videoHeight;
    }

    const geom = computeDrawGeometry(sw, sh, dims.width, dims.height, mode);

    if (mode === 'blur' && geom.bgCover) {
      const b = geom.bgCover;
      ctx.save();
      ctx.filter = `blur(${Math.max(4, blur)}px) brightness(0.72)`;
      // Slight overscan avoids bright blur edge artifacts
      const pad = Math.max(24, blur * 2);
      ctx.drawImage(sourceEl, b.sx, b.sy, b.sw, b.sh, b.dx - pad, b.dy - pad, b.dw + pad * 2, b.dh + pad * 2);
      ctx.restore();
    }

    const f = geom.fg;
    ctx.drawImage(sourceEl, f.sx, f.sy, f.sw, f.sh, f.dx, f.dy, f.dw, f.dh);
  }, [paintSyntheticSourceFrame]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore teardown
        }
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => undefined);
      }
      if (sourceUrlRef.current) URL.revokeObjectURL(sourceUrlRef.current);
      if (exportedUrlRef.current) URL.revokeObjectURL(exportedUrlRef.current);
    };
  }, []);

  // Re-render preview frame whenever layout settings change while paused
  useEffect(() => {
    if (!sourceUrl) return;
    renderCanvasFrame();
  }, [sourceUrl, targetDims, fitMode, blurPx, bgColor, currentTime, renderCanvasFrame]);

  // Keep canvas updating smoothly during playback
  useEffect(() => {
    if (!sourceUrl) return;
    lastTickMsRef.current = performance.now();
    const tick = (now: number) => {
      if (syntheticDemoRef.current && syntheticPlayingRef.current) {
        const dt = Math.min(0.1, Math.max(0, (now - lastTickMsRef.current) / 1000));
        let nextT = syntheticTimeRef.current + dt;
        if (nextT >= drawOptsRef.current.trimEnd) nextT = drawOptsRef.current.trimStart;
        syntheticTimeRef.current = nextT;
        setCurrentTime(nextT);
      } else {
        const v = videoRef.current;
        if (v && !v.paused) {
          setCurrentTime(v.currentTime);
          if (!drawOptsRef.current.isExporting && v.currentTime >= drawOptsRef.current.trimEnd) {
            v.currentTime = drawOptsRef.current.trimStart;
          }
        }
      }
      lastTickMsRef.current = now;
      renderCanvasFrame();
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [sourceUrl, renderCanvasFrame]);

  const loadVideoBlob = useCallback((blob: Blob, name: string, knownDurationSec = 0) => {
    setNotice(null);
    syntheticDemoRef.current = false;
    syntheticPlayingRef.current = false;
    fallbackDurationRef.current = knownDurationSec;
    setExported((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
    setSourceUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(blob);
    });
    setSourceName(name);
    setSourceBytes(blob.size);
    setIsPlaying(false);
    setCurrentTime(0);
    setTrimStart(0);
    setTrimEnd(knownDurationSec > 0 ? Number(knownDurationSec.toFixed(2)) : 0);
    setDurationSec(knownDurationSec);
  }, []);

  const loadSyntheticDemo = useCallback(() => {
    setNotice(null);
    syntheticDemoRef.current = true;
    syntheticTimeRef.current = 0.8;
    syntheticPlayingRef.current = false;
    fallbackDurationRef.current = 4.0;
    setExported((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
    setSourceUrl((prev) => {
      if (prev && !prev.startsWith('synthetic:')) URL.revokeObjectURL(prev);
      return 'synthetic://demo-clip';
    });
    setSourceName('image-solutions-demo.webm');
    setSourceBytes(1_240_000);
    setSrcDims({ width: 960, height: 540 });
    setDurationSec(4.0);
    setTrimStart(0);
    setTrimEnd(4.0);
    setCurrentTime(0.8);
    setIsPlaying(false);
    setTimeout(renderCanvasFrame, 20);
  }, [renderCanvasFrame]);

  const handleFileSelected = (file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov|ogg|m4v)$/i.test(file.name)) {
      setNotice({ tone: 'warn', text: ui.invalidFileNotice });
      return;
    }
    loadVideoBlob(file, file.name);
  };

  const handleGenerateDemoClip = useCallback(async () => {
    if (typeof MediaRecorder === 'undefined') {
      setNotice({ tone: 'warn', text: ui.invalidFileNotice });
      return;
    }
    setNotice(null);
    setIsGeneratingDemo(true);
    try {
      const demoCanvas = document.createElement('canvas');
      demoCanvas.width = 960;
      demoCanvas.height = 540;
      const ctx = demoCanvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      const stream = demoCanvas.captureStream(30);
      const mimeInfo = pickVideoExportMime('webm', undefined, false);
      const recorder = mimeInfo.mimeType
        ? new MediaRecorder(stream, { mimeType: mimeInfo.mimeType, videoBitsPerSecond: 2_200_000 })
        : new MediaRecorder(stream);

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: chunks[0]?.type || 'video/webm' }));
      });

      const drawFrame = (t: number) => {
        const grad = ctx.createLinearGradient(0, 0, demoCanvas.width, demoCanvas.height);
        grad.addColorStop(0, '#4c1d95');
        grad.addColorStop(0.5, '#0284c7');
        grad.addColorStop(1, '#be185d');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, demoCanvas.width, demoCanvas.height);

        // Moving luminous circles
        for (let i = 0; i < 3; i++) {
          const cx = 480 + Math.cos(t * (1.2 + i * 0.4) + i * 2) * 260;
          const cy = 270 + Math.sin(t * (1.1 + i * 0.3) + i * 1.6) * 120;
          ctx.beginPath();
          ctx.arc(cx, cy, 70 + i * 16, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255,255,255,${0.14 + i * 0.05})`;
          ctx.fill();
        }

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 54px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Image Solutions Demo', 480, 240);
        ctx.font = '600 28px monospace';
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.fillText(`16:9 → 9:16 / 1:1 / 4:5  ·  ${t.toFixed(1)}s`, 480, 315);
      };

      // Paint initial frame before starting recorder so the track is immediately non-empty
      drawFrame(0);
      recorder.start(100);
      const totalMs = 3000;
      const startAt = performance.now();

      await new Promise<void>((resolve) => {
        const timer = window.setInterval(() => {
          const elapsed = performance.now() - startAt;
          drawFrame(elapsed / 1000);
          if (elapsed >= totalMs) {
            window.clearInterval(timer);
            resolve();
          }
        }, 33);
      });

      const recordedSec = Math.max(1, (performance.now() - startAt) / 1000);
      if (recorder.state === 'recording') {
        try {
          recorder.requestData();
        } catch {
          // Ignore requestData errors on older browsers
        }
        recorder.stop();
      }
      const blob = await donePromise;
      stream.getTracks().forEach((t) => t.stop());
      if (blob.size < 2048) {
        loadSyntheticDemo();
        return;
      }
      loadVideoBlob(blob, 'image-solutions-demo.webm', recordedSec);
    } catch {
      loadSyntheticDemo();
    } finally {
      setIsGeneratingDemo(false);
    }
  }, [loadVideoBlob, loadSyntheticDemo]);

  const applyDetectedDuration = useCallback((rawDur: number) => {
    const valid = Number.isFinite(rawDur) && rawDur > 0 ? rawDur : fallbackDurationRef.current;
    if (valid > 0) {
      setDurationSec(valid);
      setTrimEnd((prev) => (prev <= 0 || prev > valid ? Number(valid.toFixed(2)) : prev));
    }
  }, []);

  const handleLoadedMetadata = () => {
    const v = videoRef.current;
    if (!v) return;
    const vw = v.videoWidth || 1280;
    const vh = v.videoHeight || 720;
    setSrcDims({ width: vw, height: vh });
    setCurrentTime(0);

    if (Number.isFinite(v.duration) && v.duration > 0) {
      const dur = v.duration;
      setDurationSec(dur);
      setTrimStart(0);
      setTrimEnd(Number(dur.toFixed(2)));
      try {
        v.currentTime = Math.min(0.05, dur / 2);
      } catch {
        // Ignore initial seek error
      }
      setTimeout(renderCanvasFrame, 60);
    } else if (fallbackDurationRef.current > 0) {
      const dur = fallbackDurationRef.current;
      setDurationSec(dur);
      setTrimStart(0);
      setTrimEnd(Number(dur.toFixed(2)));
      try {
        v.currentTime = 0.05;
      } catch {
        // Ignore initial seek error
      }
      setTimeout(renderCanvasFrame, 60);
    } else {
      // Chromium workaround for uploaded WebM blobs lacking duration metadata
      const onProbeUpdate = () => {
        v.removeEventListener('timeupdate', onProbeUpdate);
        if (Number.isFinite(v.duration) && v.duration > 0) {
          applyDetectedDuration(v.duration);
        }
        try {
          v.currentTime = 0.01;
        } catch {
          // Ignore reset seek error
        }
        setTimeout(renderCanvasFrame, 60);
      };
      v.addEventListener('timeupdate', onProbeUpdate);
      try {
        v.currentTime = 1e101;
      } catch {
        v.removeEventListener('timeupdate', onProbeUpdate);
      }
    }
  };

  const togglePlay = () => {
    if (isExporting) return;
    if (syntheticDemoRef.current) {
      const next = !syntheticPlayingRef.current;
      syntheticPlayingRef.current = next;
      if (next && (syntheticTimeRef.current < trimStart || syntheticTimeRef.current >= trimEnd - 0.05)) {
        syntheticTimeRef.current = trimStart;
        setCurrentTime(trimStart);
      }
      lastTickMsRef.current = performance.now();
      setIsPlaying(next);
      return;
    }
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      if (v.currentTime < trimStart || v.currentTime >= trimEnd - 0.05) {
        v.currentTime = trimStart;
      }
      v.muted = !keepAudio;
      v.play().then(() => setIsPlaying(true)).catch(() => undefined);
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const updateStart = (next: number) => {
    const clamped = clampTrimRange(next, trimEnd, durationSec);
    setTrimStart(clamped.start);
    setTrimEnd(clamped.end);
    setCurrentTime(clamped.start);
    if (syntheticDemoRef.current) {
      syntheticTimeRef.current = clamped.start;
      renderCanvasFrame();
    } else if (videoRef.current) {
      videoRef.current.currentTime = clamped.start;
    }
  };

  const updateEnd = (next: number) => {
    const clamped = clampTrimRange(trimStart, next, durationSec);
    setTrimStart(clamped.start);
    setTrimEnd(clamped.end);
    setCurrentTime(clamped.end);
    if (syntheticDemoRef.current) {
      syntheticTimeRef.current = clamped.end;
      renderCanvasFrame();
    } else if (videoRef.current) {
      videoRef.current.currentTime = clamped.end;
    }
  };

  const handleSeek = (next: number) => {
    const clamped = Math.max(0, Math.min(durationSec, next));
    setCurrentTime(clamped);
    if (syntheticDemoRef.current) {
      syntheticTimeRef.current = clamped;
      renderCanvasFrame();
    } else if (videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
  };

  const handleCancelExport = () => {
    exportCancelRef.current = true;
    const r = mediaRecorderRef.current;
    if (r && r.state !== 'inactive') {
      try {
        r.stop();
      } catch {
        // Ignore stop error
      }
    }
    if (videoRef.current) {
      videoRef.current.pause();
    }
    setIsExporting(false);
    setExportPct(0);
    setIsPlaying(false);
  };

  const handleExport = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !sourceUrl || trimDuration <= 0.1) return;

    setNotice(null);
    exportCancelRef.current = false;
    setExported((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });

    video.pause();
    setIsPlaying(false);
    setIsExporting(true);
    setExportPct(0);

    try {
      canvas.width = targetDims.width;
      canvas.height = targetDims.height;

      // Seek cleanly to trimStart before recording
      video.currentTime = trimStart;
      await new Promise<void>((resolve) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        video.addEventListener('seeked', onSeeked);
        window.setTimeout(resolve, 600);
      });

      renderCanvasFrame();

      const canvasStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

      // Route video audio into MediaStreamDestination once per element when keepAudio is true
      video.muted = !keepAudio;
      if (keepAudio) {
        try {
          if (!audioCtxRef.current) {
            audioCtxRef.current = new AudioContext();
          }
          const ctx = audioCtxRef.current;
          if (ctx.state === 'suspended') {
            await ctx.resume();
          }
          if (!audioSourceRef.current) {
            audioSourceRef.current = ctx.createMediaElementSource(video);
          }
          if (!audioDestRef.current) {
            audioDestRef.current = ctx.createMediaStreamDestination();
          }
          // Connect to both recorder destination and speakers cleanly
          audioSourceRef.current.disconnect();
          audioSourceRef.current.connect(audioDestRef.current);
          const audioTrack = audioDestRef.current.stream.getAudioTracks()[0];
          if (audioTrack) tracks.push(audioTrack);
        } catch {
          // Graceful fallback when source has no audio track or browser blocks routing
        }
      }

      const finalStream = new MediaStream(tracks);
      const mimeInfo = pickVideoExportMime(outputFormat, undefined, finalStream.getAudioTracks().length > 0);
      const options: MediaRecorderOptions = {
        videoBitsPerSecond: getVideoBitrateBps(targetDims.width, targetDims.height),
      };
      if (mimeInfo.mimeType) options.mimeType = mimeInfo.mimeType;

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(finalStream, options);
      } catch {
        recorder = new MediaRecorder(finalStream);
      }
      mediaRecorderRef.current = recorder;

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      const stopPromise = new Promise<void>((resolve) => {
        recorder.onstop = () => resolve();
      });

      recorder.start(200);
      await video.play();
      setIsPlaying(true);

      await new Promise<void>((resolve) => {
        const watcher = window.setInterval(() => {
          if (exportCancelRef.current || !video) {
            window.clearInterval(watcher);
            resolve();
            return;
          }
          const progress = Math.min(
            100,
            Math.max(0, Math.round(((video.currentTime - trimStart) / trimDuration) * 100))
          );
          setExportPct(progress);
          setCurrentTime(video.currentTime);

          if (video.currentTime >= trimEnd || video.ended) {
            window.clearInterval(watcher);
            resolve();
          }
        }, 80);
      });

      video.pause();
      setIsPlaying(false);
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      await stopPromise;

      if (exportCancelRef.current) return;

      const blobType = chunks[0]?.type || mimeInfo.mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: blobType });
      const actualExt: 'webm' | 'mp4' = blobType.includes('mp4') ? 'mp4' : 'webm';
      const url = URL.createObjectURL(blob);

      setExported({
        url,
        filename: buildTrimmedFilename(sourceName, preset, actualExt),
        extension: actualExt,
        sizeBytes: blob.size,
        width: targetDims.width,
        height: targetDims.height,
        durationSec: trimDuration,
      });
      setExportPct(100);

      if (outputFormat === 'mp4' && actualExt !== 'mp4') {
        setNotice({ tone: 'info', text: ui.mp4FallbackNotice });
      }
    } catch {
      setNotice({ tone: 'warn', text: ui.invalidFileNotice });
    } finally {
      if (audioSourceRef.current && audioCtxRef.current) {
        try {
          audioSourceRef.current.disconnect();
          audioSourceRef.current.connect(audioCtxRef.current.destination);
        } catch {
          // Ignore reconnect errors
        }
      }
      setIsExporting(false);
    }
  }, [
    sourceUrl,
    trimStart,
    trimEnd,
    trimDuration,
    targetDims,
    keepAudio,
    outputFormat,
    preset,
    sourceName,
    renderCanvasFrame,
    ui.mp4FallbackNotice,
    ui.invalidFileNotice,
  ]);

  const startPct = durationSec > 0 ? (trimStart / durationSec) * 100 : 0;
  const endPct = durationSec > 0 ? (trimEnd / durationSec) * 100 : 100;
  const playPct = durationSec > 0 ? (currentTime / durationSec) * 100 : 0;

  return (
    <div className="space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,.mp4,.webm,.mov,.ogg,.m4v"
        className="hidden"
        onChange={(e) => {
          handleFileSelected(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {/* Hidden source video driving canvas rendering & audio extraction */}
      {sourceUrl && !sourceUrl.startsWith('synthetic:') && (
        <video
          ref={videoRef}
          src={sourceUrl}
          playsInline
          muted
          preload="auto"
          onLoadedMetadata={handleLoadedMetadata}
          onDurationChange={(e) => applyDetectedDuration(e.currentTarget.duration)}
          onLoadedData={() => renderCanvasFrame()}
          onCanPlay={() => renderCanvasFrame()}
          onSeeked={() => renderCanvasFrame()}
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
      )}

      {/* Sticky / Docked Action Toolbar */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 py-3 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>{ui.badgeLocal}</span>
          </span>
          {sourceUrl && (
            <span
              dir="ltr"
              className="font-mono-tabular rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-bold text-[var(--text-primary)]"
            >
              {targetDims.width}×{targetDims.height} · {formatTimecode(trimDuration)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isExporting}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--btn-primary)] disabled:opacity-50"
          >
            <Upload className="h-4 w-4" />
            <span>{ui.uploadVideo}</span>
          </button>

          <button
            type="button"
            disabled={isExporting || isGeneratingDemo}
            onClick={handleGenerateDemoClip}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--btn-primary)] disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
            <span>{isGeneratingDemo ? ui.generatingDemo : ui.loadDemo}</span>
          </button>

          {sourceUrl && !isExporting && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--btn-primary-hover)]"
            >
              <Scissors className="h-4 w-4" />
              <span>{ui.exportVideo}</span>
            </button>
          )}

          {isExporting && (
            <button
              type="button"
              onClick={handleCancelExport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-rose-700"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
              <span>{ui.cancelExport}</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Notice */}
      {notice && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            notice.tone === 'warn'
              ? 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              : 'border-sky-500/35 bg-sky-500/10 text-sky-700 dark:text-sky-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Desktop Split View */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Controls Column */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Aspect Ratio Presets */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
              <Crop className="h-4 w-4 text-[var(--accent-text)]" />
              <span>{ui.aspectHeading}</span>
            </h3>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {ASPECT_PRESETS.map((p) => {
                const selected = preset === p.id;
                const label =
                  p.id === 'original'
                    ? ui.presetOriginal
                    : p.id === 'custom'
                    ? ui.presetCustom
                    : p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isExporting}
                    onClick={() => setPreset(p.id)}
                    className={`flex flex-col items-start rounded-lg border px-3 py-2 text-start transition disabled:opacity-50 ${
                      selected
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="font-mono-tabular text-xs font-bold">{label}</span>
                    <span className="text-[11px] opacity-80">{p.badge}</span>
                  </button>
                );
              })}
            </div>

            {preset === 'custom' && (
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  <span>{ui.widthLabel}</span>
                  <input
                    type="number"
                    min={128}
                    max={3840}
                    step={2}
                    value={customW}
                    onChange={(e) => setCustomW(Number(e.target.value) || 1080)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                  />
                </label>
                <label className="text-xs font-semibold text-[var(--text-secondary)]">
                  <span>{ui.heightLabel}</span>
                  <input
                    type="number"
                    min={128}
                    max={3840}
                    step={2}
                    value={customH}
                    onChange={(e) => setCustomH(Number(e.target.value) || 1080)}
                    className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 font-mono-tabular text-xs text-[var(--text-primary)]"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Background & Fit Mode */}
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
              <Maximize2 className="h-4 w-4 text-[var(--accent-text)]" />
              <span>{ui.fitModeHeading}</span>
            </h3>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['blur', ui.fitBlur],
                  ['color', ui.fitColor],
                  ['cover', ui.fitCover],
                ] as const
              ).map(([mId, label]) => (
                <button
                  key={mId}
                  type="button"
                  onClick={() => setFitMode(mId)}
                  className={`rounded-lg border px-2 py-2 text-center text-[11px] font-semibold leading-tight transition ${
                    fitMode === mId
                      ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {fitMode === 'blur' && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>{ui.blurStrengthLabel}</span>
                  <span className="font-mono-tabular font-bold text-[var(--text-primary)]">{blurPx}px</span>
                </div>
                <input
                  type="range"
                  min={6}
                  max={48}
                  step={2}
                  value={blurPx}
                  onChange={(e) => setBlurPx(Number(e.target.value))}
                  className="w-full accent-[var(--btn-primary)]"
                />
              </div>
            )}

            {fitMode === 'color' && (
              <div className="space-y-2">
                <span className="block text-xs text-[var(--text-secondary)]">{ui.bgColorLabel}</span>
                <div className="flex flex-wrap items-center gap-2">
                  {BG_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setBgColor(hex)}
                      aria-label={hex}
                      className={`h-7 w-7 rounded-md border-2 transition ${
                        bgColor.toLowerCase() === hex ? 'border-[var(--btn-primary)] scale-105' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="h-7 w-10 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Audio & Export Format */}
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.audioExportHeading}</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => setKeepAudio(true)}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                  keepAudio
                    ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                }`}
              >
                <Volume2 className="h-4 w-4" />
                <span>{ui.keepAudioLabel}</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => setKeepAudio(false)}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                  !keepAudio
                    ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                }`}
              >
                <VolumeX className="h-4 w-4" />
                <span>{ui.muteAudioLabel}</span>
              </button>
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.formatLabel}
              </span>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {(['webm', 'mp4'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    disabled={isExporting}
                    onClick={() => setOutputFormat(fmt)}
                    className={`rounded-lg border px-3 py-2 text-xs font-bold uppercase transition disabled:opacity-50 ${
                      outputFormat === fmt
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            {sourceUrl && (
              <div className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-2.5 text-[11px]">
                <div>
                  <span className="text-[var(--text-secondary)]">{ui.sourceLabel}</span>
                  <p dir="ltr" className="font-mono-tabular font-bold text-[var(--text-primary)]">
                    {srcDims.width}×{srcDims.height}
                  </p>
                </div>
                <div>
                  <span className="text-[var(--text-secondary)]">{ui.outputLabel}</span>
                  <p dir="ltr" className="font-mono-tabular font-bold text-[var(--accent-text)]">
                    {targetDims.width}×{targetDims.height}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            <span>{ui.privacyNote}</span>
          </div>
        </aside>

        {/* Preview Stage & Interactive Timeline Column */}
        <section className="space-y-4 lg:col-span-8">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingOver(true);
            }}
            onDragLeave={() => setIsDraggingOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingOver(false);
              handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            className={`overflow-hidden rounded-xl border bg-[var(--bg-surface)] transition ${
              isDraggingOver ? 'border-[var(--btn-primary)] ring-2 ring-[var(--btn-primary)]/30' : 'border-[var(--border-subtle)]'
            }`}
          >
            {!sourceUrl ? (
              <div className="flex aspect-video w-full flex-col items-center justify-center bg-zinc-950 p-6 text-center text-zinc-200">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/5">
                  <Film className="h-8 w-8 text-sky-400" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-white">{ui.dropTitle}</h3>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-zinc-400 sm:text-sm">
                  {ui.dropDesc}
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-2 rounded-lg bg-[var(--btn-primary)] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[var(--btn-primary-hover)]"
                  >
                    <Upload className="h-4 w-4" />
                    <span>{ui.uploadVideo}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isGeneratingDemo}
                    onClick={handleGenerateDemoClip}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15 disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4 text-sky-300" />
                    <span>{isGeneratingDemo ? ui.generatingDemo : ui.loadDemo}</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-zinc-950 p-3">
                  <canvas
                    ref={canvasRef}
                    className="max-h-full max-w-full rounded-md object-contain shadow-2xl"
                  />
                  {isExporting && (
                    <div className="absolute inset-x-4 bottom-4 rounded-xl border border-white/15 bg-black/80 px-4 py-3 text-white backdrop-blur-md">
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span>{ui.exportingProgress(exportPct)}</span>
                        <span className="font-mono-tabular">{exportPct}%</span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/15">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-400 to-purple-500 transition-all duration-150"
                          style={{ width: `${exportPct}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Interactive Trim Timeline */}
                <div className="space-y-3 border-t border-[var(--border-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={togglePlay}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3 py-1.5 text-xs font-bold text-white hover:bg-[var(--btn-primary-hover)] disabled:opacity-50"
                      >
                        {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                        <span>{isPlaying ? ui.pausePreview : ui.playSelection}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => updateStart(currentTime)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                      >
                        {ui.setStartNow}
                      </button>
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => updateEnd(currentTime)}
                        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
                      >
                        {ui.setEndNow}
                      </button>
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => {
                          setTrimStart(0);
                          setTrimEnd(Number(durationSec.toFixed(2)));
                          handleSeek(0);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>{ui.resetTrim}</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
                      <span>
                        {ui.selectedDurationLabel}:{' '}
                        <strong className="font-mono-tabular text-[var(--accent-text)]">
                          {formatTimecode(trimDuration)}
                        </strong>
                      </span>
                      {estBytes > 0 && (
                        <span>
                          {ui.estimatedSizeLabel}:{' '}
                          <strong className="font-mono-tabular text-[var(--text-primary)]">
                            ~{formatFileSize(estBytes)}
                          </strong>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Visual Timeline Track */}
                  <div className="relative h-12 w-full select-none overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)]">
                    {/* Shaded excluded start/end regions */}
                    <div
                      className="absolute inset-y-0 start-0 bg-black/40"
                      style={{ width: `${startPct}%` }}
                    />
                    <div
                      className="absolute inset-y-0 end-0 bg-black/40"
                      style={{ width: `${Math.max(0, 100 - endPct)}%` }}
                    />
                    {/* Active selection highlight */}
                    <div
                      className="absolute inset-y-0 border-x-4 border-[var(--btn-primary)] bg-[var(--btn-primary)]/15"
                      style={{ insetInlineStart: `${startPct}%`, width: `${Math.max(0, endPct - startPct)}%` }}
                    />
                    {/* Live playhead */}
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow"
                      style={{ insetInlineStart: `${playPct}%` }}
                    />
                    {/* Transparent interactive seek bar */}
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.1, durationSec)}
                      step={0.05}
                      value={currentTime}
                      disabled={isExporting}
                      aria-label={ui.timelineHeading}
                      onChange={(e) => handleSeek(Number(e.target.value))}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </div>

                  {/* Exact Start / End Precision Sliders */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-xs">
                      <div className="flex items-center justify-between text-[var(--text-secondary)]">
                        <span className="font-semibold">{ui.startLabel}</span>
                        <span className="font-mono-tabular font-bold text-[var(--text-primary)]">
                          {formatTimecode(trimStart)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0.1, durationSec)}
                        step={0.05}
                        disabled={isExporting}
                        value={trimStart}
                        onChange={(e) => updateStart(Number(e.target.value))}
                        className="w-full accent-[var(--btn-primary)]"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <div className="flex items-center justify-between text-[var(--text-secondary)]">
                        <span className="font-semibold">{ui.endLabel}</span>
                        <span className="font-mono-tabular font-bold text-[var(--text-primary)]">
                          {formatTimecode(trimEnd)}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0.1, durationSec)}
                        step={0.05}
                        disabled={isExporting}
                        value={trimEnd}
                        onChange={(e) => updateEnd(Number(e.target.value))}
                        className="w-full accent-[var(--btn-primary)]"
                      />
                    </label>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Exported Output Preview Card */}
          {exported && (
            <div className="overflow-hidden rounded-xl border border-emerald-500/35 bg-[var(--bg-surface)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
                <div>
                  <h4 className="text-sm font-bold text-[var(--text-primary)]">{ui.exportDoneTitle}</h4>
                  <p dir="ltr" className="mt-0.5 font-mono-tabular text-xs text-[var(--text-secondary)]">
                    {exported.width}×{exported.height} · {formatTimecode(exported.durationSec)} ·{' '}
                    {formatFileSize(exported.sizeBytes)} · {exported.extension.toUpperCase()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={exported.url}
                    download={exported.filename}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[var(--btn-primary-hover)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{ui.downloadVideo}</span>
                  </a>
                  <button
                    type="button"
                    aria-label={ui.discardExport}
                    onClick={() => {
                      URL.revokeObjectURL(exported.url);
                      setExported(null);
                    }}
                    className="rounded-lg border border-[var(--border-subtle)] p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="flex aspect-video w-full items-center justify-center bg-black p-2">
                <video
                  src={exported.url}
                  controls
                  playsInline
                  className="max-h-full max-w-full rounded object-contain"
                />
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
