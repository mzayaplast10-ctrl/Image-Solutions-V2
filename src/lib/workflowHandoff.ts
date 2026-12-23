export type WorkflowKind = 'image' | 'pdf' | 'data';

export interface WorkflowHandoffPayload {
  kind: WorkflowKind;
  files: File[];
  sourceLabel?: string;
  createdAt: number;
}

export interface WorkflowTarget {
  toolId: string;
  slug: string;
  kind: WorkflowKind;
  labelAr: string;
  labelEn: string;
}

export const IMAGE_HANDOFF_TARGETS: readonly WorkflowTarget[] = [
  { toolId: 'compress-image', slug: 'compress-image', kind: 'image', labelAr: 'ضغط الصورة', labelEn: 'Compress' },
  { toolId: 'resize-image', slug: 'resize-image', kind: 'image', labelAr: 'تغيير الحجم', labelEn: 'Resize' },
  { toolId: 'convert-image', slug: 'image-converter', kind: 'image', labelAr: 'تحويل الصيغة', labelEn: 'Convert Format' },
  { toolId: 'image-color-picker', slug: 'image-color-picker', kind: 'image', labelAr: 'منتقي الألوان', labelEn: 'Color Picker' },
  { toolId: 'remove-solid-background', slug: 'remove-solid-background', kind: 'image', labelAr: 'إزالة الخلفية', labelEn: 'Remove Background' },
] as const;

export const PDF_HANDOFF_TARGETS: readonly WorkflowTarget[] = [
  { toolId: 'compress-pdf', slug: 'compress-pdf', kind: 'pdf', labelAr: 'ضغط PDF', labelEn: 'Compress PDF' },
  { toolId: 'merge-pdf', slug: 'merge-pdf', kind: 'pdf', labelAr: 'دمج PDF', labelEn: 'Merge PDF' },
  { toolId: 'pdf-editor', slug: 'pdf-editor', kind: 'pdf', labelAr: 'محرر PDF', labelEn: 'PDF Editor' },
  { toolId: 'word-pdf-converter', slug: 'word-pdf-converter', kind: 'pdf', labelAr: 'تحويل إلى Word', labelEn: 'Convert to Word' },
] as const;

export const DATA_HANDOFF_TARGETS: readonly WorkflowTarget[] = [
  { toolId: 'csv-json-converter', slug: 'csv-json-converter', kind: 'data', labelAr: 'محول CSV / JSON', labelEn: 'CSV / JSON' },
  { toolId: 'excel-table-studio', slug: 'excel-table-studio', kind: 'data', labelAr: 'استوديو Excel', labelEn: 'Excel Studio' },
  { toolId: 'json-formatter-validator', slug: 'json-formatter-validator', kind: 'data', labelAr: 'منسّق JSON', labelEn: 'JSON Formatter' },
  { toolId: 'data-format-converter', slug: 'data-format-converter', kind: 'data', labelAr: 'تحويل صيغ البيانات', labelEn: 'Data Converter' },
  { toolId: 'file-metadata-inspector', slug: 'file-metadata-inspector', kind: 'data', labelAr: 'فحص الملف', labelEn: 'Inspect File' },
] as const;

// In-memory store avoids sessionStorage's 5 MB cap for large images, PDFs, and data files.
const pendingHandoffs = new Map<string, WorkflowHandoffPayload>();

export function setWorkflowHandoff(
  targetSlug: string,
  kind: WorkflowKind,
  files: File[],
  sourceLabel?: string
): void {
  if (!files.length) return;
  const payload: WorkflowHandoffPayload = {
    kind,
    files: [...files],
    sourceLabel,
    createdAt: Date.now(),
  };
  pendingHandoffs.set(targetSlug, payload);
  pendingHandoffs.set(`__kind__:${kind}`, payload);
}

export function consumeWorkflowHandoff(
  kind: WorkflowKind,
  preferredSlug?: string
): WorkflowHandoffPayload | null {
  const bySlug = preferredSlug ? pendingHandoffs.get(preferredSlug) : undefined;
  if (bySlug) {
    pendingHandoffs.delete(preferredSlug!);
    if (pendingHandoffs.get(`__kind__:${kind}`) === bySlug) {
      pendingHandoffs.delete(`__kind__:${kind}`);
    }
    return bySlug;
  }

  const byKind = pendingHandoffs.get(`__kind__:${kind}`);
  if (byKind) {
    pendingHandoffs.delete(`__kind__:${kind}`);
    for (const [k, v] of pendingHandoffs.entries()) {
      if (v === byKind) pendingHandoffs.delete(k);
    }
    return byKind;
  }

  return null;
}

export function uint8ArrayToPdfFile(bytes: Uint8Array, filename: string): File {
  const cleanName = filename.trim().toLowerCase().endsWith('.pdf')
    ? filename.trim()
    : `${filename.trim() || 'output'}.pdf`;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new File([copy.buffer], cleanName, { type: 'application/pdf' });
}

export function textToDataFile(content: string, filename: string, mimeType: string): File {
  const cleanName = filename.trim() || 'output.txt';
  return new File([content], cleanName, { type: mimeType });
}
