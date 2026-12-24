import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Layers,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  MESH_PRESETS,
  buildGlassCssSnippet,
  buildMeshBackgroundImage,
  buildMeshCssSnippet,
  generateRandomMesh,
  renderMeshToPngDataUrl,
  type GlassConfig,
  type MeshGradientConfig,
} from '../../lib/meshGradientEngine.ts';
import { hexToRgb } from '../../lib/colorDesignEngine.ts';

type StudioTab = 'mesh' | 'glass';

function makeInitialMesh(): MeshGradientConfig {
  const first = MESH_PRESETS[0];
  return {
    baseHex: first.baseHex,
    blur: first.blur,
    grain: first.grain,
    blobs: first.blobs.map((b, i) => ({ ...b, id: `init-${i}` })),
  };
}

export function MeshGradientGlassWorkbench() {
  const { t } = useApp();
  const [activeTab, setActiveTab] = useState<StudioTab>('mesh');
  const [mesh, setMesh] = useState<MeshGradientConfig>(makeInitialMesh);
  const [selectedBlobId, setSelectedBlobId] = useState<string>('init-0');
  const [showHandles, setShowHandles] = useState<boolean>(true);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);

  // Glassmorphism card settings
  const [glass, setGlass] = useState<GlassConfig>({
    blur: 18,
    opacity: 18,
    tintHex: '#FFFFFF',
    borderOpacity: 32,
    radius: 22,
    saturation: 145,
    shadowStrength: 38,
  });

  const stageRef = useRef<HTMLDivElement | null>(null);

  const meshBgCss = useMemo(() => buildMeshBackgroundImage(mesh.blobs), [mesh.blobs]);
  const meshCode = useMemo(() => buildMeshCssSnippet(mesh), [mesh]);
  const glassCode = useMemo(() => buildGlassCssSnippet(glass), [glass]);

  const glassStyle = useMemo(() => {
    const rgb = hexToRgb(glass.tintHex) ?? { r: 255, g: 255, b: 255 };
    const bgAlpha = Number((glass.opacity / 100).toFixed(2));
    const borderAlpha = Number((glass.borderOpacity / 100).toFixed(2));
    const shadowAlpha = Number(((glass.shadowStrength / 100) * 0.45).toFixed(2));
    return {
      background: `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${bgAlpha})`,
      backdropFilter: `blur(${glass.blur}px) saturate(${glass.saturation}%)`,
      WebkitBackdropFilter: `blur(${glass.blur}px) saturate(${glass.saturation}%)`,
      borderRadius: `${glass.radius}px`,
      border: `1px solid rgba(255, 255, 255, ${borderAlpha})`,
      boxShadow: `0 20px 50px rgba(0, 0, 0, ${shadowAlpha})`,
    };
  }, [glass]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1500);
  };

  const updateBlobPosition = useCallback((id: string, clientX: number, clientY: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, Math.round(((clientX - rect.left) / rect.width) * 100)));
    const y = Math.max(0, Math.min(100, Math.round(((clientY - rect.top) / rect.height) * 100)));
    setMesh((prev) => ({
      ...prev,
      blobs: prev.blobs.map((b) => (b.id === id ? { ...b, x, y } : b)),
    }));
  }, []);

  const handleAddBlob = () => {
    if (mesh.blobs.length >= 8) return;
    const palette = ['#22D3EE', '#A855F7', '#F43F5E', '#FACC15', '#10B981', '#3B82F6'];
    const id = `blob-${Date.now()}`;
    setMesh((prev) => ({
      ...prev,
      blobs: [
        ...prev.blobs,
        {
          id,
          hex: palette[prev.blobs.length % palette.length],
          x: 35 + Math.floor(Math.random() * 30),
          y: 35 + Math.floor(Math.random() * 30),
          radius: 56,
          opacity: 82,
        },
      ],
    }));
    setSelectedBlobId(id);
  };

  const handleRemoveBlob = (id: string) => {
    if (mesh.blobs.length <= 2) return;
    setMesh((prev) => {
      const next = prev.blobs.filter((b) => b.id !== id);
      if (selectedBlobId === id && next[0]) setSelectedBlobId(next[0].id);
      return { ...prev, blobs: next };
    });
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = MESH_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const nextBlobs = preset.blobs.map((b, i) => ({ ...b, id: `${preset.id}-${i}-${Date.now()}` }));
    setMesh({
      baseHex: preset.baseHex,
      blur: preset.blur,
      grain: preset.grain,
      blobs: nextBlobs,
    });
    if (nextBlobs[0]) setSelectedBlobId(nextBlobs[0].id);
  };

  const handleRandomize = () => {
    const next = generateRandomMesh();
    setMesh(next);
    if (next.blobs[0]) setSelectedBlobId(next.blobs[0].id);
  };

  const handleExportPng = () => {
    setExporting(true);
    window.setTimeout(() => {
      try {
        const dataUrl = renderMeshToPngDataUrl(mesh, 1920, 1080);
        if (dataUrl) {
          const link = document.createElement('a');
          link.href = dataUrl;
          link.download = `mesh-gradient-1920x1080-${Date.now()}.png`;
          link.click();
        }
      } finally {
        setExporting(false);
      }
    }, 30);
  };

  const grainOpacity = Number(((mesh.grain / 100) * 0.42).toFixed(3));
  const noiseSvgUri =
    "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

  const selectedBlob = mesh.blobs.find((b) => b.id === selectedBlobId) ?? mesh.blobs[0];

  return (
    <div className="space-y-6">
      {/* Main Studio Mode Tabs + Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('mesh')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              activeTab === 'mesh'
                ? 'bg-[var(--btn-primary)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            {t('مولد خلفية Mesh', 'Mesh Gradient')}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('glass')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
              activeTab === 'glass'
                ? 'bg-[var(--btn-primary)] text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="h-4 w-4" />
            {t('بطاقات الزجاج (Glassmorphism)', 'Glassmorphism Cards')}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRandomize}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)]"
          >
            <Shuffle className="h-3.5 w-3.5" />
            {t('توزيع عشوائي', 'Randomize')}
          </button>
          <button
            type="button"
            onClick={handleExportPng}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--btn-primary)] px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting
              ? t('جارٍ التصدير...', 'Rendering...')
              : t('تحميل PNG (1920×1080)', 'Download 1920×1080 PNG')}
          </button>
        </div>
      </div>

      {/* Live Preview Stage (Shared across both Mesh & Glass tabs!) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="lg:sticky lg:top-[72px] lg:col-span-7 lg:self-start space-y-4">
          <div
            ref={stageRef}
            onPointerMove={(e) => {
              if (draggingId) updateBlobPosition(draggingId, e.clientX, e.clientY);
            }}
            onPointerUp={() => setDraggingId(null)}
            onPointerLeave={() => setDraggingId(null)}
            className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] shadow-lg select-none touch-none"
            style={{ backgroundColor: mesh.baseHex }}
          >
            {/* Mesh Radial Gradient Layer */}
            <div
              className="pointer-events-none absolute -inset-12 transition-none"
              style={{
                backgroundImage: meshBgCss,
                filter: mesh.blur > 0 ? `blur(${Math.round(mesh.blur * 0.55)}px) saturate(118%)` : undefined,
              }}
            />

            {/* Authentic Noise / Grain Overlay */}
            {mesh.grain > 0 && (
              <div
                className="pointer-events-none absolute inset-0 mix-blend-overlay"
                style={{
                  backgroundImage: noiseSvgUri,
                  opacity: grainOpacity,
                }}
              />
            )}

            {/* Draggable Control Nodes (Mesh Mode) */}
            {activeTab === 'mesh' && showHandles &&
              mesh.blobs.map((blob, index) => {
                const active = blob.id === selectedBlob?.id;
                return (
                  <button
                    key={blob.id}
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setSelectedBlobId(blob.id);
                      setDraggingId(blob.id);
                    }}
                    aria-label={`${t('نقطة لون', 'Color Node')} ${index + 1}`}
                    style={{
                      left: `${blob.x}%`,
                      top: `${blob.y}%`,
                      backgroundColor: blob.hex,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 cursor-grab active:cursor-grabbing items-center justify-center rounded-full border-2 text-[10px] font-extrabold text-white shadow-lg transition-transform ${
                      active ? 'scale-125 border-white ring-4 ring-white/30 z-20' : 'border-white/80 z-10 hover:scale-110'
                    }`}
                  >
                    <span className="drop-shadow">{index + 1}</span>
                  </button>
                );
              })}

            {/* Frosted Glass Card Overlay (Glassmorphism Mode) */}
            {activeTab === 'glass' && (
              <div className="absolute inset-0 flex items-center justify-center p-6">
                <div
                  className="w-full max-w-sm p-6 text-white"
                  style={{
                    ...glassStyle,
                    color: glass.tintHex.toLowerCase() === '#ffffff' ? '#FFFFFF' : '#F8FAFC',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">
                      {t('زجاج ضبابي', 'Frosted Glass')}
                    </span>
                    <span className="font-mono-tabular text-[11px] opacity-80">
                      blur({glass.blur}px)
                    </span>
                  </div>
                  <h3 className="mt-4 text-xl font-extrabold leading-snug">
                    {t('بطاقة واجهة زجاجية عصرية', 'Modern Glass UI Card')}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed opacity-90">
                    {t(
                      'معاينة حية لتأثير الشفافية والتمويه الخلفي فوق تدرج الميش مباشرة، جاهزة للنسخ في مشاريعك.',
                      'Live frosted refraction rendered directly over your active mesh gradient — ready for CSS copy.'
                    )}
                  </p>
                  <div className="mt-5 flex items-center justify-between border-t border-white/20 pt-3 text-[11px] font-semibold">
                    <span>{t('الشفافية', 'Opacity')}: {glass.opacity}%</span>
                    <span>{t('الحدود', 'Border')}: {glass.borderOpacity}%</span>
                  </div>
                </div>
              </div>
            )}

            {/* Subtle Top Bar Toggle Inside Stage */}
            {activeTab === 'mesh' && (
              <button
                type="button"
                onClick={() => setShowHandles((v) => !v)}
                className="absolute bottom-3 start-3 z-30 rounded-lg bg-black/45 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md hover:bg-black/65"
              >
                {showHandles ? t('إخفاء النقاط', 'Hide Nodes') : t('إظهار النقاط', 'Show Nodes')}
              </button>
            )}
          </div>

          {/* 8 Curated Luxury Mesh Presets */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
            <h3 className="mb-3 text-xs font-bold text-[var(--text-primary)]">
              {t('قوالب جاهزة بأسلوب Apple و Stripe', 'Curated Apple & Stripe Presets')}
            </h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {MESH_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyPreset(preset.id)}
                  className="group overflow-hidden rounded-xl border border-[var(--border-subtle)] text-start transition-transform hover:-translate-y-0.5 hover:border-[var(--btn-primary)]"
                >
                  <div
                    className="h-12 w-full"
                    style={{
                      backgroundColor: preset.baseHex,
                      backgroundImage: buildMeshBackgroundImage(
                        preset.blobs.map((b, i) => ({ ...b, id: `p-${i}` }))
                      ),
                    }}
                  />
                  <div className="bg-[var(--bg-elevated)] px-2 py-1.5 text-[11px] font-bold text-[var(--text-primary)] truncate">
                    {t(preset.nameAr, preset.nameEn)}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Controls Column */}
        <div className="lg:col-span-5 space-y-4">
          {activeTab === 'mesh' ? (
            <>
              {/* Global Mesh Settings */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  {t('إعدادات الخلفية الضبابية', 'Mesh Surface Controls')}
                </h2>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    {t('لون الخلفية الأساسي', 'Base Background')}
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={mesh.baseHex}
                      onChange={(e) => setMesh((prev) => ({ ...prev, baseHex: e.target.value.toUpperCase() }))}
                      className="h-8 w-8 cursor-pointer rounded border border-[var(--border-subtle)] bg-transparent p-0"
                    />
                    <span className="font-mono-tabular text-xs font-bold text-[var(--text-primary)]" dir="ltr">
                      {mesh.baseHex}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
                    <span>{t('درجة التمويه (Blur)', 'Blur Softness')}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">{mesh.blur}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={mesh.blur}
                    onChange={(e) => setMesh((prev) => ({ ...prev, blur: Number(e.target.value) }))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>

                <div>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
                    <span>{t('الضوضاء السينمائية (Grain / Noise)', 'Film Grain / Noise')}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">{mesh.grain}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={60}
                    value={mesh.grain}
                    onChange={(e) => setMesh((prev) => ({ ...prev, grain: Number(e.target.value) }))}
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>
              </div>

              {/* Blob Nodes Editor */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {t(`نقاط الألوان (${mesh.blobs.length}/8)`, `Color Nodes (${mesh.blobs.length}/8)`)}
                  </h3>
                  <button
                    type="button"
                    onClick={handleAddBlob}
                    disabled={mesh.blobs.length >= 8}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--btn-primary)] disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t('إضافة نقطة', 'Add Node')}
                  </button>
                </div>

                {/* Node Pills */}
                <div className="flex flex-wrap gap-2">
                  {mesh.blobs.map((b, i) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBlobId(b.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                        b.id === selectedBlob?.id
                          ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white/40"
                        style={{ backgroundColor: b.hex }}
                      />
                      <span>#{i + 1}</span>
                    </button>
                  ))}
                </div>

                {selectedBlob && (
                  <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={selectedBlob.hex}
                          onChange={(e) => {
                            const val = e.target.value.toUpperCase();
                            setMesh((prev) => ({
                              ...prev,
                              blobs: prev.blobs.map((b) =>
                                b.id === selectedBlob.id ? { ...b, hex: val } : b
                              ),
                            }));
                          }}
                          className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                        />
                        <span className="font-mono-tabular text-xs font-bold text-[var(--text-primary)]" dir="ltr">
                          {selectedBlob.hex}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveBlob(selectedBlob.id)}
                        disabled={mesh.blobs.length <= 2}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-rose-500 hover:border-rose-500 disabled:opacity-35"
                        aria-label={t('حذف النقطة', 'Remove node')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-[11px]">
                      <div>
                        <div className="mb-1 flex justify-between font-semibold text-[var(--text-secondary)]">
                          <span>{t('الحجم (Spread)', 'Radius')}</span>
                          <span className="font-mono-tabular text-[var(--text-primary)]">{selectedBlob.radius}%</span>
                        </div>
                        <input
                          type="range"
                          min={25}
                          max={95}
                          value={selectedBlob.radius}
                          onChange={(e) =>
                            setMesh((prev) => ({
                              ...prev,
                              blobs: prev.blobs.map((b) =>
                                b.id === selectedBlob.id ? { ...b, radius: Number(e.target.value) } : b
                              ),
                            }))
                          }
                          className="w-full accent-[var(--btn-primary)]"
                        />
                      </div>
                      <div>
                        <div className="mb-1 flex justify-between font-semibold text-[var(--text-secondary)]">
                          <span>{t('الشفافية', 'Opacity')}</span>
                          <span className="font-mono-tabular text-[var(--text-primary)]">{selectedBlob.opacity}%</span>
                        </div>
                        <input
                          type="range"
                          min={20}
                          max={100}
                          value={selectedBlob.opacity}
                          onChange={(e) =>
                            setMesh((prev) => ({
                              ...prev,
                              blobs: prev.blobs.map((b) =>
                                b.id === selectedBlob.id ? { ...b, opacity: Number(e.target.value) } : b
                              ),
                            }))
                          }
                          className="w-full accent-[var(--btn-primary)]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Glassmorphism Controls */
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
              <h2 className="text-base font-bold text-[var(--text-primary)]">
                {t('خصائص بطاقة الزجاج الشفاف', 'Glassmorphism Properties')}
              </h2>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {t('لون صبغة الزجاج', 'Glass Tint')}
                </span>
                <div className="flex items-center gap-1.5">
                  {['#FFFFFF', '#0F172A', '#7C3AED', '#06B6D4'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setGlass((g) => ({ ...g, tintHex: c }))}
                      className={`h-7 w-7 rounded-lg border ${
                        glass.tintHex === c
                          ? 'border-[var(--btn-primary)] ring-2 ring-[var(--btn-primary)]/40'
                          : 'border-[var(--border-subtle)]'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              {(
                [
                  { key: 'blur', labelAr: 'التمويه الخلفي (Backdrop Blur)', labelEn: 'Backdrop Blur', min: 0, max: 40, unit: 'px' },
                  { key: 'opacity', labelAr: 'شفافية الخلفية', labelEn: 'Surface Opacity', min: 4, max: 80, unit: '%' },
                  { key: 'borderOpacity', labelAr: 'وضوح الحافة الزجاجية', labelEn: 'Border Opacity', min: 0, max: 80, unit: '%' },
                  { key: 'radius', labelAr: 'استدارة الزوايا', labelEn: 'Border Radius', min: 0, max: 40, unit: 'px' },
                  { key: 'saturation', labelAr: 'تشبع الألوان خلف الزجاج', labelEn: 'Backdrop Saturation', min: 80, max: 220, unit: '%' },
                  { key: 'shadowStrength', labelAr: 'عمق الظل', labelEn: 'Shadow Depth', min: 0, max: 80, unit: '%' },
                ] as const
              ).map((ctrl) => (
                <div key={ctrl.key}>
                  <div className="mb-1 flex justify-between text-xs font-semibold text-[var(--text-secondary)]">
                    <span>{t(ctrl.labelAr, ctrl.labelEn)}</span>
                    <span className="font-mono-tabular text-[var(--text-primary)]">
                      {glass[ctrl.key]}{ctrl.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    value={glass[ctrl.key]}
                    onChange={(e) =>
                      setGlass((prev) => ({ ...prev, [ctrl.key]: Number(e.target.value) }))
                    }
                    className="w-full accent-[var(--btn-primary)]"
                  />
                </div>
              ))}
            </div>
          )}

          {/* CSS Output Box */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">
                {activeTab === 'mesh'
                  ? t('كود CSS لخلفية Mesh', 'Mesh Background CSS')
                  : t('كود CSS لبطاقة Glassmorphism', 'Glassmorphism Card CSS')}
              </h3>
              <button
                type="button"
                onClick={() =>
                  handleCopy(activeTab === 'mesh' ? meshCode : glassCode, `css-${activeTab}`)
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--btn-primary)] px-3 py-1.5 text-xs font-bold text-white hover:opacity-90"
              >
                {copiedKey === `css-${activeTab}` ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    {t('تم النسخ!', 'Copied!')}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {t('نسخ CSS', 'Copy CSS')}
                  </>
                )}
              </button>
            </div>
            <pre
              dir="ltr"
              className="max-h-48 overflow-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 font-mono-tabular text-[11px] leading-relaxed text-[var(--text-primary)]"
            >
              <code>{activeTab === 'mesh' ? meshCode : glassCode}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
