import React from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  Circle,
  Copy,
  Eye,
  EyeOff,
  FlipHorizontal,
  FlipVertical,
  Group,
  Hexagon,
  Image as ImageIcon,
  Lock,
  LockOpen,
  Minus,
  Square,
  Star,
  Trash2,
  Triangle,
  Type,
  Ungroup,
} from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';
import {
  alignElementsInCanvas,
  distributeElementsInCanvas,
  groupElements,
  reorderElementsZ,
  ungroupElements,
  type AlignmentKind,
  type CanvasElement,
  type ShapeKind,
} from '../../lib/transformMath.ts';
import { UploadSourceMenu } from '../upload/UploadSourceMenu.tsx';

interface TransformInspectorProps {
  elements: CanvasElement[];
  selectedIds: string[];
  canvasWidth: number;
  canvasHeight: number;
  scaleFromCenter: boolean;
  onToggleScaleFromCenter: () => void;
  onSelectIds: (ids: string[]) => void;
  onCommitElements: (updater: (prev: CanvasElement[]) => CanvasElement[]) => void;
  onAddText: () => void;
  onAddShape: (kind: ShapeKind) => void;
  onAddOverlayFiles: (files: File[]) => void;
  onDuplicateSelected: () => void;
  onDeleteSelected: () => void;
  onError: (msg: string) => void;
}

export function TransformInspector({
  elements,
  selectedIds,
  canvasWidth,
  canvasHeight,
  scaleFromCenter,
  onToggleScaleFromCenter,
  onSelectIds,
  onCommitElements,
  onAddText,
  onAddShape,
  onAddOverlayFiles,
  onDuplicateSelected,
  onDeleteSelected,
  onError,
}: TransformInspectorProps) {
  const { t } = useApp();

  const sortedLayers = [...elements].sort((a, b) => b.zIndex - a.zIndex);
  const selectedElements = elements.filter((e) => selectedIds.includes(e.id));
  const primary = selectedElements.length === 1 ? selectedElements[0] : null;
  const hasGroup = selectedElements.some((e) => Boolean(e.groupId));
  const canGroup = selectedElements.filter((e) => e.id !== 'base-image').length >= 2;
  const hasDeletable = selectedElements.some((e) => e.id !== 'base-image' && !e.locked);

  const updatePrimaryNumber = (field: 'x' | 'y' | 'width' | 'height' | 'rotation' | 'opacity', val: number) => {
    if (!primary || primary.locked || !Number.isFinite(val)) return;
    onCommitElements((prev) =>
      prev.map((el) => {
        if (el.id !== primary.id) return el;
        if (field === 'width') {
          const nw = Math.max(12, Math.min(12000, Math.round(val * 10) / 10));
          const ratio = el.height > 0 ? el.width / el.height : 1;
          return {
            ...el,
            width: nw,
            height: el.aspectLocked ? Math.max(12, Math.round((nw / ratio) * 10) / 10) : el.height,
          };
        }
        if (field === 'height') {
          const nh = Math.max(12, Math.min(12000, Math.round(val * 10) / 10));
          const ratio = el.height > 0 ? el.width / el.height : 1;
          return {
            ...el,
            height: nh,
            width: el.aspectLocked ? Math.max(12, Math.round(nh * ratio * 10) / 10) : el.width,
          };
        }
        if (field === 'opacity') {
          return { ...el, opacity: Math.max(0.05, Math.min(1, val / 100)) };
        }
        if (field === 'rotation') {
          return { ...el, rotation: Math.max(-180, Math.min(180, Math.round(val * 10) / 10)) };
        }
        return { ...el, [field]: Math.round(val * 10) / 10 };
      })
    );
  };

  const applyAlignment = (kind: AlignmentKind) => {
    onCommitElements((prev) => alignElementsInCanvas(prev, selectedIds, kind, canvasWidth, canvasHeight));
  };

  return (
    <div className="space-y-4">
      {/* Quick Add Elements Bar */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
        <div className="mb-2 text-xs font-bold text-[var(--accent-text)]">
          {t('إضافة عناصر للتصميم', 'Add Design Elements')}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onAddText}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Type className="h-3.5 w-3.5" />
            {t('نص', 'Text')}
          </button>
          <button
            type="button"
            onClick={() => onAddShape('rect')}
            title={t('إضافة مستطيل', 'Add Rectangle')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Square className="h-3.5 w-3.5" />
            {t('مستطيل', 'Rect')}
          </button>
          <button
            type="button"
            onClick={() => onAddShape('circle')}
            title={t('إضافة دائرة', 'Add Circle')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Circle className="h-3.5 w-3.5" />
            {t('دائرة', 'Circle')}
          </button>
          <button
            type="button"
            onClick={() => onAddShape('triangle')}
            title={t('إضافة مثلث', 'Add Triangle')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Triangle className="h-3.5 w-3.5" />
            {t('مثلث', 'Triangle')}
          </button>
          <button
            type="button"
            onClick={() => onAddShape('star')}
            title={t('إضافة نجمة', 'Add Star')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Star className="h-3.5 w-3.5" />
            {t('نجمة', 'Star')}
          </button>
          <button
            type="button"
            onClick={() => onAddShape('arrow')}
            title={t('إضافة سهم', 'Add Arrow')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <span>→</span>
            {t('سهم', 'Arrow')}
          </button>
          <button
            type="button"
            onClick={() => onAddShape('hexagon')}
            title={t('إضافة سداسي', 'Add Hexagon')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Hexagon className="h-3.5 w-3.5" />
            {t('سداسي', 'Hex')}
          </button>
          <button
            type="button"
            onClick={() => onAddShape('line')}
            title={t('إضافة خط فاصل', 'Add Line')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Minus className="h-3.5 w-3.5" />
            {t('خط', 'Line')}
          </button>
          <button
            type="button"
            onClick={() => onAddShape('badge')}
            title={t('إضافة شارة', 'Add Pill Badge')}
            className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <span>▭</span>
            {t('شارة', 'Badge')}
          </button>
        </div>

        <div className="mt-2.5">
          <UploadSourceMenu
            primaryLabelAr="إضافة شعار / صورة فوق التصميم"
            primaryLabelEn="Add Logo / Overlay Image"
            onFilesSelected={onAddOverlayFiles}
            onError={onError}
          />
        </div>
      </div>

      {/* Selected Element Numeric Transform & Controls */}
      {selectedElements.length > 0 && (
        <div className="space-y-3 rounded-lg border border-[var(--btn-primary)]/50 bg-[var(--bg-page)] p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[var(--text-primary)]">
              {primary
                ? t(`تحويل: ${primary.nameAr}`, `Transform: ${primary.nameEn}`)
                : t(`${selectedElements.length} عناصر محددة`, `${selectedElements.length} Selected`)}
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onDuplicateSelected}
                title={t('تكرار (Ctrl+D)', 'Duplicate (Ctrl+D)')}
                className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              {hasDeletable && (
                <button
                  type="button"
                  onClick={onDeleteSelected}
                  title={t('حذف (Delete)', 'Delete')}
                  className="rounded p-1.5 text-red-400 hover:bg-red-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {primary && (
            <>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className="block">
                  <span className="mb-0.5 block text-[11px] text-[var(--text-secondary)]">X (px)</span>
                  <input
                    type="number"
                    disabled={primary.locked}
                    value={Math.round(primary.x)}
                    onChange={(e) => updatePrimaryNumber('x', Number(e.target.value))}
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono-tabular text-[var(--text-primary)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] text-[var(--text-secondary)]">Y (px)</span>
                  <input
                    type="number"
                    disabled={primary.locked}
                    value={Math.round(primary.y)}
                    onChange={(e) => updatePrimaryNumber('y', Number(e.target.value))}
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono-tabular text-[var(--text-primary)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] text-[var(--text-secondary)]">{t('العرض W', 'Width')}</span>
                  <input
                    type="number"
                    min={12}
                    disabled={primary.locked}
                    value={Math.round(primary.width)}
                    onChange={(e) => updatePrimaryNumber('width', Number(e.target.value))}
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono-tabular text-[var(--text-primary)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] text-[var(--text-secondary)]">{t('الارتفاع H', 'Height')}</span>
                  <input
                    type="number"
                    min={12}
                    disabled={primary.locked}
                    value={Math.round(primary.height)}
                    onChange={(e) => updatePrimaryNumber('height', Number(e.target.value))}
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono-tabular text-[var(--text-primary)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] text-[var(--text-secondary)]">{t('الدوران °', 'Angle °')}</span>
                  <input
                    type="number"
                    min={-180}
                    max={180}
                    disabled={primary.locked}
                    value={Math.round(primary.rotation)}
                    onChange={(e) => updatePrimaryNumber('rotation', Number(e.target.value))}
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono-tabular text-[var(--text-primary)]"
                  />
                </label>
                <label className="block">
                  <span className="mb-0.5 block text-[11px] text-[var(--text-secondary)]">{t('الشفافية %', 'Opacity %')}</span>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    disabled={primary.locked}
                    value={Math.round(primary.opacity * 100)}
                    onChange={(e) => updatePrimaryNumber('opacity', Number(e.target.value))}
                    className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 font-mono-tabular text-[var(--text-primary)]"
                  />
                </label>
              </div>

              {/* Shape color customization if shape */}
              {primary.type === 'shape' && !primary.locked && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2 text-xs">
                  <label className="flex items-center gap-1.5">
                    <span>{t('التعبئة', 'Fill')}</span>
                    <input
                      type="color"
                      value={primary.fillColor}
                      onChange={(e) =>
                        onCommitElements((prev) =>
                          prev.map((el) =>
                            el.id === primary.id && el.type === 'shape' ? { ...el, fillColor: e.target.value } : el
                          )
                        )
                      }
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span>{t('الحد', 'Stroke')}</span>
                    <input
                      type="color"
                      value={primary.strokeColor}
                      onChange={(e) =>
                        onCommitElements((prev) =>
                          prev.map((el) =>
                            el.id === primary.id && el.type === 'shape' ? { ...el, strokeColor: e.target.value } : el
                          )
                        )
                      }
                    />
                  </label>
                </div>
              )}

              {/* Aspect Lock, Flip H/V, Center Scale */}
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() =>
                    onCommitElements((prev) =>
                      prev.map((el) => (el.id === primary.id ? { ...el, aspectLocked: !el.aspectLocked } : el))
                    )
                  }
                  className={`rounded border px-2 py-1 font-semibold ${
                    primary.aspectLocked
                      ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  {t('قفل النسبة', 'Lock Ratio')}
                </button>
                <button
                  type="button"
                  onClick={onToggleScaleFromCenter}
                  className={`rounded border px-2 py-1 font-semibold ${
                    scaleFromCenter
                      ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  {t('من المركز (Alt)', 'From Center')}
                </button>
                <button
                  type="button"
                  disabled={primary.locked}
                  onClick={() =>
                    onCommitElements((prev) =>
                      prev.map((el) => (el.id === primary.id ? { ...el, flipH: !el.flipH } : el))
                    )
                  }
                  title={t('قلب أفقي', 'Flip Horizontal')}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold ${
                    primary.flipH
                      ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  <FlipHorizontal className="h-3 w-3" />
                  H
                </button>
                <button
                  type="button"
                  disabled={primary.locked}
                  onClick={() =>
                    onCommitElements((prev) =>
                      prev.map((el) => (el.id === primary.id ? { ...el, flipV: !el.flipV } : el))
                    )
                  }
                  title={t('قلب رأسي', 'Flip Vertical')}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 font-semibold ${
                    primary.flipV
                      ? 'border-[var(--btn-primary)] bg-[var(--btn-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                  }`}
                >
                  <FlipVertical className="h-3 w-3" />
                  V
                </button>
              </div>

              {primary.type === 'shape' && (
                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[var(--text-secondary)]">{t('التعبئة', 'Fill')}</span>
                      <input
                        type="color"
                        value={primary.fillColor.startsWith('#') ? primary.fillColor : '#C209C1'}
                        onChange={(e) =>
                          onCommitElements((prev) =>
                            prev.map((el) =>
                              el.id === primary.id && el.type === 'shape' ? { ...el, fillColor: e.target.value } : el
                            )
                          )
                        }
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[var(--text-secondary)]">{t('الحد', 'Stroke')}</span>
                      <input
                        type="color"
                        value={primary.strokeColor.startsWith('#') ? primary.strokeColor : '#FFFFFF'}
                        onChange={(e) =>
                          onCommitElements((prev) =>
                            prev.map((el) =>
                              el.id === primary.id && el.type === 'shape' ? { ...el, strokeColor: e.target.value } : el
                            )
                          )
                        }
                      />
                    </label>
                    <label className="flex items-center gap-1">
                      <span className="text-[11px] text-[var(--text-secondary)]">{t('سمك', 'W')}</span>
                      <input
                        type="number"
                        min={0}
                        max={24}
                        value={primary.strokeWidth}
                        onChange={(e) =>
                          onCommitElements((prev) =>
                            prev.map((el) =>
                              el.id === primary.id && el.type === 'shape'
                                ? { ...el, strokeWidth: Math.max(0, Math.min(24, Number(e.target.value) || 0)) }
                                : el
                            )
                          )
                        }
                        className="w-12 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono-tabular"
                      />
                    </label>
                  </div>
                </div>
              )}

              {primary.type === 'sticker' && (
                <div className="space-y-2 border-t border-[var(--border-subtle)] pt-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[var(--text-secondary)]">{t('اللون الأساسي', 'Primary')}</span>
                      <input
                        type="color"
                        value={primary.primaryColor}
                        onChange={(e) =>
                          onCommitElements((prev) =>
                            prev.map((el) =>
                              el.id === primary.id && el.type === 'sticker'
                                ? { ...el, primaryColor: e.target.value }
                                : el
                            )
                          )
                        }
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span className="text-[11px] text-[var(--text-secondary)]">{t('لون التمييز', 'Accent')}</span>
                      <input
                        type="color"
                        value={primary.accentColor}
                        onChange={(e) =>
                          onCommitElements((prev) =>
                            prev.map((el) =>
                              el.id === primary.id && el.type === 'sticker'
                                ? { ...el, accentColor: e.target.value }
                                : el
                            )
                          )
                        }
                      />
                    </label>
                  </div>
                  {(primary.stickerKind === 'badge-sale' ||
                    primary.stickerKind === 'badge-new' ||
                    primary.stickerKind === 'price-tag') && (
                    <input
                      type="text"
                      value={primary.label ?? ''}
                      maxLength={12}
                      placeholder={t('نص الشارة (مثال: عرض / -30%)', 'Badge label (e.g. SALE)')}
                      onChange={(e) =>
                        onCommitElements((prev) =>
                          prev.map((el) =>
                            el.id === primary.id && el.type === 'sticker' ? { ...el, label: e.target.value } : el
                          )
                        )
                      }
                      className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-primary)]"
                    />
                  )}
                </div>
              )}
            </>
          )}

          {/* Group / Ungroup & Z-Order */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-2">
            {canGroup && (
              <button
                type="button"
                onClick={() => onCommitElements((prev) => groupElements(prev, selectedIds))}
                className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Group className="h-3 w-3" />
                {t('تجميع', 'Group')}
              </button>
            )}
            {hasGroup && (
              <button
                type="button"
                onClick={() => onCommitElements((prev) => ungroupElements(prev, selectedIds))}
                className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <Ungroup className="h-3 w-3" />
                {t('فك التجميع', 'Ungroup')}
              </button>
            )}

            <button
              type="button"
              title={t('إحضار للأمام', 'Bring to Front')}
              onClick={() => onCommitElements((prev) => reorderElementsZ(prev, selectedIds, 'front'))}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <ArrowUpToLine className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t('تقديم طبقة', 'Bring Forward')}
              onClick={() => onCommitElements((prev) => reorderElementsZ(prev, selectedIds, 'forward'))}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t('إرجاع طبقة', 'Send Backward')}
              onClick={() => onCommitElements((prev) => reorderElementsZ(prev, selectedIds, 'backward'))}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t('إرسال للخلف', 'Send to Back')}
              onClick={() => onCommitElements((prev) => reorderElementsZ(prev, selectedIds, 'back'))}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Alignment & Distribution */}
          <div className="flex flex-wrap items-center gap-1 border-t border-[var(--border-subtle)] pt-2">
            <button
              type="button"
              title={t('محاذاة لليسار', 'Align Left')}
              onClick={() => applyAlignment('left')}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 hover:bg-[var(--bg-elevated)]"
            >
              <AlignStartVertical className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t('توسيط أفقي', 'Align Center')}
              onClick={() => applyAlignment('center-h')}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 hover:bg-[var(--bg-elevated)]"
            >
              <AlignCenterVertical className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t('محاذاة لليمين', 'Align Right')}
              onClick={() => applyAlignment('right')}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 hover:bg-[var(--bg-elevated)]"
            >
              <AlignEndVertical className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t('محاذاة للأعلى', 'Align Top')}
              onClick={() => applyAlignment('top')}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 hover:bg-[var(--bg-elevated)]"
            >
              <AlignStartHorizontal className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t('توسيط رأسي', 'Align Middle')}
              onClick={() => applyAlignment('center-v')}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 hover:bg-[var(--bg-elevated)]"
            >
              <AlignCenterHorizontal className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title={t('محاذاة للأسفل', 'Align Bottom')}
              onClick={() => applyAlignment('bottom')}
              className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 hover:bg-[var(--bg-elevated)]"
            >
              <AlignEndHorizontal className="h-3.5 w-3.5" />
            </button>

            {selectedElements.length >= 3 && (
              <>
                <button
                  type="button"
                  title={t('توزيع أفقي متساوٍ', 'Distribute Horizontally')}
                  onClick={() =>
                    onCommitElements((prev) => distributeElementsInCanvas(prev, selectedIds, 'horizontal'))
                  }
                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 hover:bg-[var(--bg-elevated)]"
                >
                  <AlignHorizontalDistributeCenter className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title={t('توزيع رأسي متساوٍ', 'Distribute Vertically')}
                  onClick={() =>
                    onCommitElements((prev) => distributeElementsInCanvas(prev, selectedIds, 'vertical'))
                  }
                  className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 hover:bg-[var(--bg-elevated)]"
                >
                  <AlignVerticalDistributeCenter className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Layers List */}
      <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-bold text-[var(--text-primary)]">{t('الطبقات والعناصر', 'Layers & Elements')}</span>
          <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)]">
            {sortedLayers.length}
          </span>
        </div>

        <div className="max-h-56 space-y-1.5 overflow-y-auto">
          {sortedLayers.map((el) => {
            const selected = selectedIds.includes(el.id);
            return (
              <div
                key={el.id}
                className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                  selected
                    ? 'border-[var(--btn-primary)] bg-[var(--purple-panel)]/35'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    if (e.shiftKey) {
                      onSelectIds(
                        selected ? selectedIds.filter((id) => id !== el.id) : [...selectedIds, el.id]
                      );
                    } else {
                      onSelectIds([el.id]);
                    }
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2 text-start font-medium text-[var(--text-primary)]"
                >
                  {el.type === 'base-image' || el.type === 'overlay-image' ? (
                    <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
                  ) : el.type === 'text' || el.type === 'watermark' ? (
                    <Type className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
                  ) : (
                    <Square className="h-3.5 w-3.5 shrink-0 text-[var(--accent-text)]" />
                  )}
                  <span className="truncate">{t(el.nameAr, el.nameEn)}</span>
                  {el.groupId && (
                    <span className="shrink-0 rounded bg-[var(--bg-elevated)] px-1 text-[9px] text-[var(--text-secondary)]">
                      G
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={el.visible ? t('إخفاء', 'Hide') : t('إظهار', 'Show')}
                    onClick={() =>
                      onCommitElements((prev) =>
                        prev.map((item) => (item.id === el.id ? { ...item, visible: !item.visible } : item))
                      )
                    }
                    className="rounded p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                  >
                    {el.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 opacity-50" />}
                  </button>
                  <button
                    type="button"
                    aria-label={el.locked ? t('فتح القفل', 'Unlock') : t('قفل', 'Lock')}
                    onClick={() =>
                      onCommitElements((prev) =>
                        prev.map((item) => (item.id === el.id ? { ...item, locked: !item.locked } : item))
                      )
                    }
                    className={`rounded p-1 hover:bg-[var(--bg-elevated)] ${
                      el.locked ? 'text-amber-400' : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {el.locked ? <Lock className="h-3.5 w-3.5" /> : <LockOpen className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
