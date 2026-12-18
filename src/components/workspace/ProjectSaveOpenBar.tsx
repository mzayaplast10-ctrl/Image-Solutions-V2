import React, { useRef, useState } from 'react';
import { FolderOpen, Info, Package, Save, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext.tsx';
import { formatBytes } from '../../lib/imageEngine.ts';
import {
  EDITOR_COMPAT_VERSION,
  MADY_PROJECT_SCHEMA,
  MADY_PROJECT_VERSION,
  decodeMadyProjectArchive,
  encodeMadyProjectArchive,
  resolveRouteForMadyProject,
  sanitizeProjectFilename,
  type BinaryAssetEntry,
  type MadyProjectManifest,
  type MadyProjectWorkbenchKind,
} from '../../lib/madyProject.ts';
import { setPendingMadyProject, triggerBlobDownload } from '../../lib/projectBrowserBridge.ts';

export interface ProjectBuildOutput {
  manifest: MadyProjectManifest;
  binaryAssets: BinaryAssetEntry[];
}

export interface ProjectSaveOpenBarProps {
  workbench: MadyProjectWorkbenchKind;
  defaultProjectName: string;
  canSave: boolean;
  onBuildProject: (options: {
    projectName: string;
    includeOriginalAssets: boolean;
  }) => Promise<ProjectBuildOutput>;
  onRestoreProject: (decoded: {
    manifest: MadyProjectManifest;
    assetMap: Map<string, Uint8Array>;
  }) => Promise<void>;
  onError?: (message: string) => void;
}

export function ProjectSaveOpenBar({
  workbench,
  defaultProjectName,
  canSave,
  onBuildProject,
  onRestoreProject,
  onError,
}: ProjectSaveOpenBarProps) {
  const { t } = useApp();
  const navigate = useNavigate();
  const openInputRef = useRef<HTMLInputElement>(null);

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [projectName, setProjectName] = useState(defaultProjectName);
  const [includeAssets, setIncludeAssets] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isOpening, setIsOpening] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const openSaveDialog = () => {
    setProjectName(defaultProjectName || 'image-solutions-project');
    setIncludeAssets(true);
    setModalError(null);
    setSaveModalOpen(true);
  };

  const handleSaveArchive = async (ext: '.madyproject' | '.madyproject.zip') => {
    if (isSaving) return;
    setIsSaving(true);
    setModalError(null);
    try {
      const built = await onBuildProject({
        projectName: projectName.trim() || defaultProjectName || 'image-solutions-project',
        includeOriginalAssets: includeAssets,
      });
      const bytes = encodeMadyProjectArchive(built.manifest, built.binaryAssets);
      const blob = new Blob([bytes.slice().buffer], {
        type: ext === '.madyproject.zip' ? 'application/zip' : 'application/octet-stream',
      });
      const filename = sanitizeProjectFilename(projectName || defaultProjectName, ext);
      triggerBlobDownload(blob, filename);
      setStatusNotice(
        t(
          `تم حفظ المشروع (${filename} · ${formatBytes(blob.size)})`,
          `Saved project (${filename} · ${formatBytes(blob.size)})`
        )
      );
      setSaveModalOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('تعذر حفظ المشروع', 'Failed to save project');
      setModalError(msg);
      onError?.(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenProjectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isOpening) return;
    setIsOpening(true);
    setStatusNotice(null);

    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const decoded = decodeMadyProjectArchive(bytes);
      if (decoded.manifest.workbench !== workbench) {
        setPendingMadyProject(decoded);
        navigate(resolveRouteForMadyProject(decoded.manifest));
        return;
      }
      await onRestoreProject(decoded);
      setStatusNotice(
        t(
          `تم استكمال مشروع «${decoded.manifest.projectName}» (إصدار ${decoded.manifest.editorVersion})`,
          `Resumed project "${decoded.manifest.projectName}" (v${decoded.manifest.editorVersion})`
        )
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : t('تعذر فتح ملف المشروع', 'Failed to open project file');
      onError?.(msg);
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <>
      <div className="inline-flex flex-wrap items-center gap-1.5">
        <input
          ref={openInputRef}
          type="file"
          accept=".madyproject,.zip,.json,application/zip,application/json,application/octet-stream"
          onChange={handleOpenProjectFile}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => openInputRef.current?.click()}
          disabled={isOpening}
          title={t('فتح ملف مشروع .madyproject لاستكمال العمل', 'Open a .madyproject file to resume editing')}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50 whitespace-nowrap"
        >
          <FolderOpen className="h-3.5 w-3.5 text-[var(--accent-text)]" />
          {isOpening ? t('جارٍ الفتح...', 'Opening...') : t('فتح مشروع', 'Open Project')}
        </button>

        {canSave && (
          <button
            type="button"
            onClick={openSaveDialog}
            title={t('تنزيل المشروع القابل للاستكمال (.madyproject)', 'Save resumable .madyproject archive')}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--btn-primary)] bg-[var(--purple-panel)]/35 px-3 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--purple-panel)] whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5 text-[var(--accent-text)]" />
            {t('حفظ مشروع (.madyproject)', 'Save .madyproject')}
          </button>
        )}
      </div>

      {statusNotice && (
        <span className="text-[11px] font-medium text-emerald-500">{statusNotice}</span>
      )}

      {saveModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={t('تنزيل المشروع القابل للاستكمال', 'Save Resumable Project')}
        >
          <div className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 md:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-[var(--accent-text)]" />
                <div>
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">
                    {t('ب. تنزيل المشروع القابل للاستكمال', 'B. Download Resumable Project')}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {t(
                      'احفظ كامل الطبقات والإعدادات والأصول لإعادة فتحها واستكمال التعديل لاحقًا.',
                      'Save full layers, tool settings, fonts, and embedded assets to resume editing anytime.'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                aria-label={t('إغلاق', 'Close')}
                className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-[var(--text-primary)]">
                {t('اسم المشروع', 'Project Name')}
              </label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)]"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 text-xs">
              <input
                type="checkbox"
                checked={includeAssets}
                onChange={(e) => setIncludeAssets(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#C209C1]"
              />
              <div>
                <div className="font-bold text-[var(--text-primary)]">
                  {t(
                    'تضمين الصور والأصول الأصلية داخل الحزمة',
                    'Embed Original Photos & Added Assets Inside File'
                  )}
                </div>
                <div className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {t(
                    'عند التفعيل يعمل ملف المشروع فورًا على أي جهاز دون الحاجة لإعادة رفع الصورة الأصلية.',
                    'When checked, the project file opens standalone with all source photos embedded inside.'
                  )}
                </div>
              </div>
            </label>

            <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-page)] p-3.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                <Info className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                {t('مواصفات صيغة المشروع الموثقة:', 'Documented Format & Compatibility:')}
              </div>
              <p className="font-mono-tabular">
                {MADY_PROJECT_SCHEMA} · v{MADY_PROJECT_VERSION} · Editor {EDITOR_COMPAT_VERSION}
              </p>
              <p>
                {t(
                  'يشمل ملف project.json وإحداثيات العناصر والخطوط المرخصة وإعدادات التصدير. هذه صيغة أصلية لمنصة حلول الصور ولا تدّعي التوافق مع ملفات PSD أو Canva.',
                  'Contains project.json, layer coordinates, licensed font references, and export config. Native to Image Solutions (does not claim PSD or Canva compatibility).'
                )}
              </p>
            </div>

            {modalError && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-400">
                {modalError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSaveArchive('.madyproject.zip')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 text-xs font-bold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
              >
                <Package className="h-4 w-4 text-[var(--accent-text)]" />
                {t('تنزيل .madyproject.zip', 'Download .madyproject.zip')}
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSaveArchive('.madyproject')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg brand-gradient px-5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {isSaving ? t('جارٍ الحفظ...', 'Packaging...') : t('تنزيل .madyproject', 'Download .madyproject')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
