import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppWindow,
  Camera,
  CameraOff,
  Circle,
  Download,
  Film,
  Globe,
  Mic,
  MicOff,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import { SCREEN_RECORDER_UI } from '../../i18n/screenRecorderStrings.ts';
import {
  buildDisplayMediaConstraints,
  buildRecordingFilename,
  computeCanvasDimensions,
  computePipRect,
  formatDuration,
  formatFileSize,
  getRecommendedBitrateBps,
  isScreenCaptureSupported,
  pickSupportedMimeType,
  resolveAudioMixMode,
  type CaptureSurface,
  type CountdownOption,
  type FrameRateOption,
  type OutputFormat,
  type PipPosition,
  type PipShape,
  type PipSize,
  type RecorderStatus,
  type RecordingClip,
  type VideoQuality,
} from '../../lib/screenRecorderEngine.ts';

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  if (radius === 0) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function ScreenRecorderWorkbench() {
  const { lang } = useApp();
  const ui = SCREEN_RECORDER_UI[lang];

  const [supported] = useState<boolean>(() => isScreenCaptureSupported());
  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [surface, setSurface] = useState<CaptureSurface>('monitor');
  const [includeMic, setIncludeMic] = useState<boolean>(true);
  const [includeSystemAudio, setIncludeSystemAudio] = useState<boolean>(true);
  const [includeWebcam, setIncludeWebcam] = useState<boolean>(false);
  const [mirrorWebcam, setMirrorWebcam] = useState<boolean>(true);
  const [pipPosition, setPipPosition] = useState<PipPosition>('bottom-right');
  const [pipSize, setPipSize] = useState<PipSize>('md');
  const [pipShape, setPipShape] = useState<PipShape>('rounded');
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('webm');
  const [quality, setQuality] = useState<VideoQuality>('1080p');
  const [fps, setFps] = useState<FrameRateOption>(30);
  const [countdownSec, setCountdownSec] = useState<CountdownOption>(3);

  const [countdownValue, setCountdownValue] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [micMuted, setMicMuted] = useState<boolean>(false);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [notice, setNotice] = useState<{ tone: 'info' | 'warn'; text: string } | null>(null);
  const [clips, setClips] = useState<RecordingClip[]>([]);
  const [activeClipId, setActiveClipId] = useState<string | null>(null);

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const idleWebcamVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);

  const screenStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const idleCamStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const bgIntervalRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const segmentStartMsRef = useRef<number>(0);
  const activeMimeInfoRef = useRef<ReturnType<typeof pickSupportedMimeType> | null>(null);
  const activeCanvasSizeRef = useRef<{ width: number; height: number }>({ width: 1280, height: 720 });
  const clipsRef = useRef<RecordingClip[]>([]);

  // Live refs so the compositing loop always reads latest PiP settings without restarting
  const pipRef = useRef({ pipPosition, pipSize, pipShape, mirrorWebcam, includeWebcam });
  pipRef.current = { pipPosition, pipSize, pipShape, mirrorWebcam, includeWebcam };
  clipsRef.current = clips;

  const activeClip = clips.find((c) => c.id === activeClipId) ?? clips[0] ?? null;

  const stopTracks = (stream: MediaStream | null) => {
    if (!stream) return;
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // Ignore already-stopped track errors
      }
    });
  };

  const stopIdleWebcam = useCallback(() => {
    stopTracks(idleCamStreamRef.current);
    idleCamStreamRef.current = null;
    if (idleWebcamVideoRef.current) {
      idleWebcamVideoRef.current.srcObject = null;
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (bgIntervalRef.current !== null) {
      window.clearInterval(bgIntervalRef.current);
      bgIntervalRef.current = null;
    }
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const releaseCaptureResources = useCallback(() => {
    clearTimers();
    stopTracks(screenStreamRef.current);
    stopTracks(micStreamRef.current);
    stopTracks(camStreamRef.current);
    screenStreamRef.current = null;
    micStreamRef.current = null;
    camStreamRef.current = null;
    micAnalyserRef.current = null;
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
    if (camVideoRef.current) camVideoRef.current.srcObject = null;
    setMicLevel(0);
    setMicMuted(false);
  }, [clearTimers]);

  // Toggle live webcam preview in idle state when user enables Webcam PiP
  useEffect(() => {
    let cancelled = false;
    if (!includeWebcam || status === 'recording' || status === 'paused' || status === 'countdown' || status === 'preparing') {
      stopIdleWebcam();
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;

    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      .then((stream) => {
        if (cancelled) {
          stopTracks(stream);
          return;
        }
        stopIdleWebcam();
        idleCamStreamRef.current = stream;
        if (idleWebcamVideoRef.current) {
          idleWebcamVideoRef.current.srcObject = stream;
          idleWebcamVideoRef.current.play().catch(() => undefined);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNotice({ tone: 'warn', text: ui.webcamUnavailableNotice });
          setIncludeWebcam(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [includeWebcam, status, stopIdleWebcam, ui.webcamUnavailableNotice]);

  // Clean up all streams, timers, and object URLs on unmount
  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore teardown error
        }
      }
      releaseCaptureResources();
      stopIdleWebcam();
      clipsRef.current.forEach((clip) => URL.revokeObjectURL(clip.url));
    };
  }, [releaseCaptureResources, stopIdleWebcam]);

  const drawFrame = useCallback(() => {
    const canvas = previewCanvasRef.current;
    const screenVideo = screenVideoRef.current;
    if (!canvas || !screenVideo) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, cw, ch);

    if (screenVideo.readyState >= 2 && screenVideo.videoWidth > 0) {
      const svW = screenVideo.videoWidth;
      const svH = screenVideo.videoHeight;
      const scale = Math.min(cw / svW, ch / svH);
      const dw = svW * scale;
      const dh = svH * scale;
      const dx = (cw - dw) / 2;
      const dy = (ch - dh) / 2;
      ctx.drawImage(screenVideo, dx, dy, dw, dh);
    }

    const { includeWebcam: showCam, pipPosition: pos, pipSize: sz, pipShape: shp, mirrorWebcam: mir } =
      pipRef.current;
    const camVideo = camVideoRef.current;
    if (showCam && camVideo && camVideo.readyState >= 2 && camVideo.videoWidth > 0) {
      const rect = computePipRect(cw, ch, camVideo.videoWidth, camVideo.videoHeight, pos, sz, shp);
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = Math.max(10, Math.round(cw * 0.015));
      ctx.shadowOffsetY = 4;
      drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius);
      ctx.fillStyle = '#111827';
      ctx.fill();
      ctx.restore();

      ctx.save();
      drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius);
      ctx.clip();

      // Object-cover crop inside PiP frame
      const vidAspect = camVideo.videoWidth / camVideo.videoHeight;
      const boxAspect = rect.w / rect.h;
      let sx = 0;
      let sy = 0;
      let sw = camVideo.videoWidth;
      let sh = camVideo.videoHeight;
      if (vidAspect > boxAspect) {
        sw = camVideo.videoHeight * boxAspect;
        sx = (camVideo.videoWidth - sw) / 2;
      } else {
        sh = camVideo.videoWidth / boxAspect;
        sy = (camVideo.videoHeight - sh) / 2;
      }

      if (mir) {
        ctx.translate(rect.x + rect.w, rect.y);
        ctx.scale(-1, 1);
        ctx.drawImage(camVideo, sx, sy, sw, sh, 0, 0, rect.w, rect.h);
      } else {
        ctx.drawImage(camVideo, sx, sy, sw, sh, rect.x, rect.y, rect.w, rect.h);
      }
      ctx.restore();

      // Crisp border stroke around PiP frame
      ctx.save();
      drawRoundedRectPath(ctx, rect.x, rect.y, rect.w, rect.h, rect.radius);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = Math.max(2, Math.round(cw * 0.0025));
      ctx.stroke();
      ctx.restore();
    }
  }, []);

  const stopRecording = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
      releaseCaptureResources();
      setStatus(clipsRef.current.length > 0 ? 'stopped' : 'idle');
      return;
    }

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      if (recorder.state === 'recording') {
        accumulatedMsRef.current += Date.now() - segmentStartMsRef.current;
      }
      try {
        recorder.stop();
      } catch {
        releaseCaptureResources();
        setStatus(clipsRef.current.length > 0 ? 'stopped' : 'idle');
      }
    } else {
      releaseCaptureResources();
      setStatus(clipsRef.current.length > 0 ? 'stopped' : 'idle');
    }
  }, [releaseCaptureResources]);

  const togglePause = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;
    if (recorder.state === 'recording') {
      recorder.pause();
      accumulatedMsRef.current += Date.now() - segmentStartMsRef.current;
      setElapsedSec(Math.floor(accumulatedMsRef.current / 1000));
      setStatus('paused');
    } else if (recorder.state === 'paused') {
      segmentStartMsRef.current = Date.now();
      recorder.resume();
      setStatus('recording');
    }
  }, []);

  const toggleMicMute = useCallback(() => {
    const stream = micStreamRef.current;
    if (!stream) return;
    const nextMuted = !micMuted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
    if (nextMuted) setMicLevel(0);
  }, [micMuted]);

  const startCompositingAndRecorder = useCallback(() => {
    const canvas = previewCanvasRef.current;
    const screenStream = screenStreamRef.current;
    if (!canvas || !screenStream) return;

    const canvasStream = canvas.captureStream(fps);
    const composedTracks: MediaStreamTrack[] = [...canvasStream.getVideoTracks()];

    const systemAudioTracks = screenStream.getAudioTracks();
    const micAudioTracks = micStreamRef.current?.getAudioTracks() ?? [];
    const mixMode = resolveAudioMixMode(systemAudioTracks.length > 0, micAudioTracks.length > 0);

    if (mixMode === 'direct-system') {
      composedTracks.push(systemAudioTracks[0]);
    } else if (mixMode === 'direct-mic') {
      composedTracks.push(micAudioTracks[0]);
    } else if (mixMode === 'mix-both') {
      const ctx = audioCtxRef.current ?? new AudioContext();
      audioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => undefined);
      }
      const dest = ctx.createMediaStreamDestination();
      const sysSrc = ctx.createMediaStreamSource(new MediaStream([systemAudioTracks[0]]));
      const micSrc = ctx.createMediaStreamSource(new MediaStream([micAudioTracks[0]]));
      sysSrc.connect(dest);
      micSrc.connect(dest);
      dest.stream.getAudioTracks().forEach((t) => composedTracks.push(t));
    }

    const finalStream = new MediaStream(composedTracks);
    const mimeInfo = pickSupportedMimeType(outputFormat);
    activeMimeInfoRef.current = mimeInfo;

    const recorderOptions: MediaRecorderOptions = {
      videoBitsPerSecond: getRecommendedBitrateBps(quality, fps),
    };
    if (mimeInfo.mimeType) {
      recorderOptions.mimeType = mimeInfo.mimeType;
    }

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(finalStream, recorderOptions);
    } catch {
      recorder = new MediaRecorder(finalStream);
    }

    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunksRef.current.push(event.data);
      }
    };

    recorder.onstop = () => {
      const info = activeMimeInfoRef.current ?? {
        mimeType: 'video/webm',
        extension: 'webm' as const,
        actualFormat: 'webm' as const,
        isFallback: false,
      };
      const blobType = chunksRef.current[0]?.type || info.mimeType || 'video/webm';
      const blob = new Blob(chunksRef.current, { type: blobType });
      const actualExt: 'webm' | 'mp4' = blobType.includes('mp4') ? 'mp4' : 'webm';
      const durationSec = Math.max(1, Math.round(accumulatedMsRef.current / 1000));
      const clipId = `clip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const url = URL.createObjectURL(blob);

      const newClip: RecordingClip = {
        id: clipId,
        url,
        blob,
        filename: buildRecordingFilename(actualExt),
        mimeType: blobType,
        extension: actualExt,
        actualFormat: actualExt,
        durationSec,
        sizeBytes: blob.size,
        width: activeCanvasSizeRef.current.width,
        height: activeCanvasSizeRef.current.height,
        createdAt: Date.now(),
      };

      setClips((prev) => [newClip, ...prev].slice(0, 6));
      setActiveClipId(clipId);

      if (outputFormat === 'mp4' && actualExt !== 'mp4') {
        setNotice({ tone: 'info', text: ui.mp4FallbackNotice });
      }

      releaseCaptureResources();
      setStatus('stopped');
    };

    mediaRecorderRef.current = recorder;
    accumulatedMsRef.current = 0;
    segmentStartMsRef.current = Date.now();
    setElapsedSec(0);
    recorder.start(250);
    setStatus('recording');

    // Keep elapsed timer & mic level meter updated cleanly
    const levelBuffer = new Uint8Array(64);
    timerIntervalRef.current = window.setInterval(() => {
      const r = mediaRecorderRef.current;
      if (r && r.state === 'recording') {
        const ms = accumulatedMsRef.current + (Date.now() - segmentStartMsRef.current);
        setElapsedSec(Math.floor(ms / 1000));
      }
      const analyser = micAnalyserRef.current;
      if (analyser && micStreamRef.current?.getAudioTracks().some((t) => t.enabled)) {
        analyser.getByteFrequencyData(levelBuffer);
        let sum = 0;
        for (let i = 0; i < levelBuffer.length; i++) sum += levelBuffer[i];
        setMicLevel(Math.min(100, Math.round((sum / levelBuffer.length) * 1.4)));
      } else {
        setMicLevel(0);
      }
    }, 150);
  }, [fps, outputFormat, quality, releaseCaptureResources, ui.mp4FallbackNotice]);

  const startRecording = useCallback(async () => {
    if (!supported) return;
    setNotice(null);
    stopIdleWebcam();
    setStatus('preparing');

    try {
      const displayConstraints = buildDisplayMediaConstraints(surface, includeSystemAudio, quality, fps);
      const screenStream = await navigator.mediaDevices.getDisplayMedia(displayConstraints);
      screenStreamRef.current = screenStream;

      const screenVideo = screenVideoRef.current ?? document.createElement('video');
      screenVideo.muted = true;
      screenVideo.playsInline = true;
      screenVideo.srcObject = screenStream;
      screenVideoRef.current = screenVideo;
      await screenVideo.play();

      const dims = computeCanvasDimensions(
        screenVideo.videoWidth || 1280,
        screenVideo.videoHeight || 720,
        quality
      );
      activeCanvasSizeRef.current = dims;
      if (previewCanvasRef.current) {
        previewCanvasRef.current.width = dims.width;
        previewCanvasRef.current.height = dims.height;
      }

      // Optional microphone capture + live level analyser
      if (includeMic && navigator.mediaDevices?.getUserMedia) {
        try {
          const micStream = await navigator.mediaDevices.getUserMedia({
            audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
            video: false,
          });
          micStreamRef.current = micStream;
          const ctx = new AudioContext();
          audioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(micStream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          source.connect(analyser);
          micAnalyserRef.current = analyser;
        } catch {
          setNotice({ tone: 'warn', text: ui.micUnavailableNotice });
        }
      }

      // Optional webcam capture for Picture-in-Picture overlay
      if (includeWebcam && navigator.mediaDevices?.getUserMedia) {
        try {
          const camStream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false,
          });
          camStreamRef.current = camStream;
          const camVideo = camVideoRef.current ?? document.createElement('video');
          camVideo.muted = true;
          camVideo.playsInline = true;
          camVideo.srcObject = camStream;
          camVideoRef.current = camVideo;
          await camVideo.play();
        } catch {
          setNotice({ tone: 'warn', text: ui.webcamUnavailableNotice });
        }
      }

      // Stop gracefully if user hits browser's native "Stop sharing" bar
      const primaryTrack = screenStream.getVideoTracks()[0];
      if (primaryTrack) {
        primaryTrack.addEventListener('ended', () => {
          stopRecording();
        });
      }

      // Start compositing loop (rAF when visible + background interval fallback when tab is hidden)
      const loop = () => {
        drawFrame();
        rafRef.current = requestAnimationFrame(loop);
      };
      drawFrame();
      rafRef.current = requestAnimationFrame(loop);
      bgIntervalRef.current = window.setInterval(() => {
        if (document.hidden) drawFrame();
      }, Math.max(16, Math.round(1000 / Math.min(fps, 30))));

      if (countdownSec > 0) {
        let remaining = countdownSec;
        setCountdownValue(remaining);
        setStatus('countdown');
        countdownTimerRef.current = window.setInterval(() => {
          remaining -= 1;
          if (remaining <= 0) {
            if (countdownTimerRef.current !== null) {
              window.clearInterval(countdownTimerRef.current);
              countdownTimerRef.current = null;
            }
            setCountdownValue(0);
            startCompositingAndRecorder();
          } else {
            setCountdownValue(remaining);
          }
        }, 1000);
      } else {
        startCompositingAndRecorder();
      }
    } catch {
      releaseCaptureResources();
      setNotice({ tone: 'warn', text: ui.permissionCancelled });
      setStatus(clipsRef.current.length > 0 ? 'stopped' : 'idle');
    }
  }, [
    supported,
    stopIdleWebcam,
    surface,
    includeSystemAudio,
    quality,
    fps,
    includeMic,
    includeWebcam,
    countdownSec,
    drawFrame,
    startCompositingAndRecorder,
    stopRecording,
    releaseCaptureResources,
    ui.micUnavailableNotice,
    ui.webcamUnavailableNotice,
    ui.permissionCancelled,
  ]);

  const handleDownloadClip = (clip: RecordingClip) => {
    const a = document.createElement('a');
    a.href = clip.url;
    a.download = clip.filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleDiscardClip = (clipId: string) => {
    setClips((prev) => {
      const target = prev.find((c) => c.id === clipId);
      if (target) URL.revokeObjectURL(target.url);
      const next = prev.filter((c) => c.id !== clipId);
      if (next.length === 0) {
        setActiveClipId(null);
        setStatus('idle');
      } else if (activeClipId === clipId) {
        setActiveClipId(next[0].id);
      }
      return next;
    });
  };

  const isActive = status === 'recording' || status === 'paused';
  const isBusy = isActive || status === 'countdown' || status === 'preparing';

  const statusLabel =
    status === 'recording'
      ? ui.statusRecording
      : status === 'paused'
      ? ui.statusPaused
      : status === 'countdown'
      ? `${ui.statusCountdown} ${countdownValue}…`
      : status === 'preparing'
      ? ui.statusPreparing
      : status === 'stopped'
      ? ui.statusStopped
      : ui.statusIdle;

  const pipPreviewCornerClass =
    pipPosition === 'top-left'
      ? 'top-3 start-3'
      : pipPosition === 'top-right'
      ? 'top-3 end-3'
      : pipPosition === 'bottom-left'
      ? 'bottom-3 start-3'
      : 'bottom-3 end-3';

  const pipPreviewSizeClass =
    pipSize === 'sm' ? 'w-24 sm:w-28' : pipSize === 'lg' ? 'w-40 sm:w-48' : 'w-32 sm:w-36';

  const pipPreviewShapeClass =
    pipShape === 'circle'
      ? 'aspect-square rounded-full'
      : pipShape === 'rounded'
      ? 'aspect-video rounded-xl'
      : 'aspect-video rounded-none';

  return (
    <div className="space-y-4">
      {/* Hidden video elements for Screen & Webcam canvas compositing */}
      <video ref={screenVideoRef} className="hidden" muted playsInline />
      <video ref={camVideoRef} className="hidden" muted playsInline />

      {/* Sticky / Docked Action Toolbar */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-4 py-3 shadow-sm backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
              status === 'recording'
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-500'
                : status === 'paused'
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-500'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {status === 'recording' ? (
              <Circle className="h-2.5 w-2.5 animate-pulse fill-rose-500 text-rose-500" />
            ) : (
              <ShieldCheck className="h-3.5 w-3.5" />
            )}
            <span>{isBusy || status === 'stopped' ? statusLabel : ui.badgeLocal}</span>
          </span>

          {(isActive || status === 'countdown') && (
            <span className="font-mono-tabular rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-2.5 py-1 text-xs font-bold text-[var(--text-primary)]">
              {formatDuration(elapsedSec)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isBusy ? (
            <>
              <button
                type="button"
                disabled={!supported}
                onClick={startRecording}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--btn-primary)] px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[var(--btn-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Circle className="h-3.5 w-3.5 fill-current" />
                <span>{status === 'stopped' ? ui.newRecording : ui.startRecording}</span>
              </button>
              {activeClip && (
                <button
                  type="button"
                  onClick={() => handleDownloadClip(activeClip)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--btn-primary)]"
                >
                  <Download className="h-4 w-4" />
                  <span>{ui.download}</span>
                </button>
              )}
            </>
          ) : (
            <>
              {isActive && micStreamRef.current && (
                <button
                  type="button"
                  onClick={toggleMicMute}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                    micMuted
                      ? 'border-rose-500/40 bg-rose-500/10 text-rose-500'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  }`}
                >
                  {micMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  <span>{micMuted ? ui.unmuteMic : ui.muteMic}</span>
                </button>
              )}
              {isActive && (
                <button
                  type="button"
                  onClick={togglePause}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--btn-primary)]"
                >
                  {status === 'paused' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                  <span>{status === 'paused' ? ui.resume : ui.pause}</span>
                </button>
              )}
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-rose-700"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>{ui.stopAndPreview}</span>
              </button>
            </>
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

      {/* Unsupported browser fallback */}
      {!supported && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-5 text-sm text-rose-700 dark:text-rose-300">
          <p className="font-bold">{ui.unsupportedTitle}</p>
          <p className="mt-1 opacity-90">{ui.unsupportedDesc}</p>
        </div>
      )}

      {/* Desktop Split View Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Controls Column */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Capture Source Card */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.sourceHeading}</h3>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { id: 'monitor' as const, label: ui.surfaceMonitor, Icon: Monitor },
                { id: 'window' as const, label: ui.surfaceWindow, Icon: AppWindow },
                { id: 'browser' as const, label: ui.surfaceBrowser, Icon: Globe },
              ].map(({ id, label, Icon }) => {
                const selected = surface === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isBusy}
                    onClick={() => setSurface(id)}
                    className={`flex flex-col items-center gap-1.5 rounded-lg border px-2 py-2.5 text-center text-xs font-semibold transition disabled:opacity-50 ${
                      selected
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="leading-tight">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Audio & Webcam PiP Card */}
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.audioWebcamHeading}</h3>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setIncludeMic((v) => !v)}
              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
                includeMic
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {includeMic ? (
                  <Mic className="h-4 w-4 text-[var(--accent-text)]" />
                ) : (
                  <MicOff className="h-4 w-4" />
                )}
                <span>{ui.micLabel}</span>
              </span>
              <span className="text-xs font-bold">{includeMic ? 'ON' : 'OFF'}</span>
            </button>

            {includeMic && isActive && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                  <span>{ui.micLevelLabel}</span>
                  <span className="font-mono-tabular">{micMuted ? '0%' : `${micLevel}%`}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all duration-100"
                    style={{ width: `${micMuted ? 0 : micLevel}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setIncludeSystemAudio((v) => !v)}
              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
                includeSystemAudio
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {includeSystemAudio ? (
                  <Volume2 className="h-4 w-4 text-[var(--accent-text)]" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
                <span>{ui.systemAudioLabel}</span>
              </span>
              <span className="text-xs font-bold">{includeSystemAudio ? 'ON' : 'OFF'}</span>
            </button>

            {includeSystemAudio && (
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{ui.tabAudioTip}</p>
            )}

            <button
              type="button"
              disabled={isBusy}
              onClick={() => setIncludeWebcam((v) => !v)}
              className={`flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
                includeWebcam
                  ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {includeWebcam ? (
                  <Camera className="h-4 w-4 text-[var(--accent-text)]" />
                ) : (
                  <CameraOff className="h-4 w-4" />
                )}
                <span>{ui.webcamPipLabel}</span>
              </span>
              <span className="text-xs font-bold">{includeWebcam ? 'ON' : 'OFF'}</span>
            </button>

            {includeWebcam && (
              <div className="space-y-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
                <div>
                  <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {ui.pipPositionLabel}
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {(
                      [
                        ['top-left', ui.posTopLeft],
                        ['top-right', ui.posTopRight],
                        ['bottom-left', ui.posBottomLeft],
                        ['bottom-right', ui.posBottomRight],
                      ] as const
                    ).map(([posId, label]) => (
                      <button
                        key={posId}
                        type="button"
                        onClick={() => setPipPosition(posId)}
                        className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold transition ${
                          pipPosition === posId
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {ui.pipSizeLabel}
                  </span>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['sm', ui.sizeSm],
                        ['md', ui.sizeMd],
                        ['lg', ui.sizeLg],
                      ] as const
                    ).map(([sId, label]) => (
                      <button
                        key={sId}
                        type="button"
                        onClick={() => setPipSize(sId)}
                        className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold transition ${
                          pipSize === sId
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                    {ui.pipShapeLabel}
                  </span>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['circle', ui.shapeCircle],
                        ['rounded', ui.shapeRounded],
                        ['rect', ui.shapeRect],
                      ] as const
                    ).map(([shId, label]) => (
                      <button
                        key={shId}
                        type="button"
                        onClick={() => setPipShape(shId)}
                        className={`rounded-md border px-2 py-1.5 text-[11px] font-semibold transition ${
                          pipShape === shId
                            ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="flex cursor-pointer items-center justify-between pt-1 text-xs font-semibold text-[var(--text-primary)]">
                  <span>{ui.mirrorWebcamLabel}</span>
                  <input
                    type="checkbox"
                    checked={mirrorWebcam}
                    onChange={(e) => setMirrorWebcam(e.target.checked)}
                    className="h-4 w-4 accent-[var(--btn-primary)]"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Quality & Export Settings */}
          <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">{ui.exportSettingsHeading}</h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {ui.formatLabel}
                </span>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {(['webm', 'mp4'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      disabled={isBusy}
                      onClick={() => setOutputFormat(fmt)}
                      className={`rounded-md border px-2 py-1.5 text-xs font-bold uppercase transition disabled:opacity-50 ${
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

              <div>
                <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                  {ui.fpsLabel}
                </span>
                <div className="mt-1 grid grid-cols-3 gap-1">
                  {([24, 30, 60] as const).map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      disabled={isBusy}
                      onClick={() => setFps(rate)}
                      className={`rounded-md border px-1 py-1.5 font-mono-tabular text-xs font-bold transition disabled:opacity-50 ${
                        fps === rate
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {rate}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.qualityLabel}
              </span>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['720p', '720p HD'],
                    ['1080p', '1080p FHD'],
                    ['source', 'Source'],
                  ] as const
                ).map(([qId, label]) => (
                  <button
                    key={qId}
                    type="button"
                    disabled={isBusy}
                    onClick={() => setQuality(qId)}
                    className={`rounded-md border px-2 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                      quality === qId
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                {ui.countdownLabel}
              </span>
              <div className="mt-1 grid grid-cols-3 gap-1.5">
                {(
                  [
                    [0, ui.countdownOff],
                    [3, '3s'],
                    [5, '5s'],
                  ] as const
                ).map(([sec, label]) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={isBusy}
                    onClick={() => setCountdownSec(sec)}
                    className={`rounded-md border px-2 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                      countdownSec === sec
                        ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--accent-text)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-page)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Privacy Guarantee */}
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            <span>{ui.privacyNote}</span>
          </div>
        </aside>

        {/* Preview & Playback Stage Column */}
        <section className="space-y-4 lg:col-span-8">
          <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {/* Stage Canvas / Playback */}
            <div className="relative aspect-video w-full overflow-hidden bg-zinc-950">
              {/* Live Compositing Canvas (visible during countdown, recording, paused) */}
              <canvas
                ref={previewCanvasRef}
                width={1280}
                height={720}
                className={`h-full w-full object-contain ${
                  status === 'countdown' || status === 'recording' || status === 'paused'
                    ? 'block'
                    : 'hidden'
                }`}
              />

              {/* Countdown Overlay */}
              {status === 'countdown' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 text-white backdrop-blur-sm">
                  <span className="text-sm font-semibold opacity-90">{ui.statusCountdown}</span>
                  <span className="mt-2 font-mono-tabular text-7xl font-black tracking-tight">
                    {countdownValue}
                  </span>
                </div>
              )}

              {/* Idle / Preparing Live Readiness Stage */}
              {(status === 'idle' || status === 'preparing') && (
                <div className="relative flex h-full w-full flex-col items-center justify-center p-6 text-center text-zinc-200">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/5">
                    <Film className="h-8 w-8 text-rose-400" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-white">{ui.stageIdleTitle}</h3>
                  <p className="mt-2 max-w-md text-xs leading-relaxed text-zinc-400 sm:text-sm">
                    {ui.stageIdleDesc}
                  </p>
                  {includeWebcam && (
                    <p className="mt-3 text-[11px] text-zinc-400">{ui.previewHint}</p>
                  )}

                  {/* Live Webcam PiP Preview Box */}
                  {includeWebcam && (
                    <div
                      className={`pointer-events-none absolute overflow-hidden border-2 border-white/80 bg-zinc-900 shadow-2xl ${pipPreviewCornerClass} ${pipPreviewSizeClass} ${pipPreviewShapeClass}`}
                    >
                      <video
                        ref={idleWebcamVideoRef}
                        muted
                        playsInline
                        autoPlay
                        className={`h-full w-full object-cover ${mirrorWebcam ? '-scale-x-100' : ''}`}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Instant Playback Stage */}
              {status === 'stopped' && activeClip && (
                <video
                  key={activeClip.id}
                  src={activeClip.url}
                  controls
                  playsInline
                  className="h-full w-full bg-black object-contain"
                />
              )}
            </div>

            {/* Post-Recording Stats & Actions Bar */}
            {status === 'stopped' && activeClip && (
              <div className="border-t border-[var(--border-subtle)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">
                      {ui.recordingStatsHeading}
                    </h4>
                    <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-[var(--text-secondary)]">
                      <span>
                        {ui.durationLabel}:{' '}
                        <strong className="font-mono-tabular text-[var(--text-primary)]">
                          {formatDuration(activeClip.durationSec)}
                        </strong>
                      </span>
                      <span>
                        {ui.sizeLabel}:{' '}
                        <strong className="font-mono-tabular text-[var(--text-primary)]">
                          {formatFileSize(activeClip.sizeBytes)}
                        </strong>
                      </span>
                      <span>
                        {ui.resolutionLabel}:{' '}
                        <strong className="font-mono-tabular text-[var(--text-primary)]">
                          {activeClip.width}×{activeClip.height}
                        </strong>
                      </span>
                      <span>
                        {ui.formatStatLabel}:{' '}
                        <strong className="uppercase text-[var(--text-primary)]">
                          {activeClip.extension}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDiscardClip(activeClip.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-secondary)] transition hover:border-rose-500/40 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{ui.discardClip}</span>
                    </button>
                    <button
                      type="button"
                      onClick={startRecording}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--btn-primary)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{ui.newRecording}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadClip(activeClip)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[var(--btn-primary)] px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[var(--btn-primary-hover)]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>{ui.download}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Multi-Take Session Recordings */}
          {clips.length > 1 && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
              <h4 className="text-sm font-bold text-[var(--text-primary)]">{ui.takesHeading}</h4>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {clips.map((clip, idx) => {
                  const isCurrent = activeClip?.id === clip.id;
                  return (
                    <div
                      key={clip.id}
                      className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition ${
                        isCurrent
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-page)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveClipId(clip.id);
                          setStatus('stopped');
                        }}
                        className="min-w-0 flex-1 text-start"
                      >
                        <p className="truncate font-bold text-[var(--text-primary)]">
                          {ui.takeLabel(clips.length - idx)} · {clip.extension.toUpperCase()}
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
                          {formatDuration(clip.durationSec)} · {formatFileSize(clip.sizeBytes)}
                        </p>
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDownloadClip(clip)}
                          aria-label={ui.download}
                          className="rounded-md p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDiscardClip(clip.id)}
                          aria-label={ui.discardClip}
                          className="rounded-md p-1.5 text-[var(--text-secondary)] hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
