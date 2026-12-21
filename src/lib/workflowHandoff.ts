export type WorkflowKind = 'image' | 'pdf';

export interface WorkflowHandoffPayload {
  kind: WorkflowKind;
  files: File[];
  sourceLabel?: string;
  createdAt: number;
}

export interface WorkflowTarget {
  slug: string;
  kind: WorkflowKind;
  labelAr: string;
  labelEn: string;
}

export const IMAGE_HANDOFF_TARGETS: readonly WorkflowTarget[] = [
  { slug: 'compress-image', kind: 'image', labelAr: 'ضغط الصورة', labelEn: 'Compress' },
  { slug: 'image-converter', kind: 'image', labelAr: 'تحويل الصيغة', labelEn: 'Convert' },
  { slug: 'resize-image', kind: 'image', labelAr: 'تغيير الحجم', labelEn: 'Resize' },
  { slug: 'crop-image', kind: 'image', labelAr: 'قص الصورة', labelEn: 'Crop' },
  { slug: 'images-to-pdf', kind: 'image', labelAr: 'تحويل إلى PDF', labelEn: 'To PDF' },
] as const;

export const PDF_HANDOFF_TARGETS: readonly WorkflowTarget[] = [
  { slug: 'compress-pdf', kind: 'pdf', labelAr: 'ضغط PDF', labelEn: 'Compress PDF' },
  { slug: 'split-pdf', kind: 'pdf', labelAr: 'تقسيم PDF', labelEn: 'Split PDF' },
  { slug: 'pdf-to-images', kind: 'pdf', labelAr: 'تحويل إلى صور', labelEn: 'To Images' },
  { slug: 'merge-pdf', kind: 'pdf', labelAr: 'دمج PDF', labelEn: 'Merge PDF' },
  { slug: 'edit-pdf', kind: 'pdf', labelAr: 'تعديل PDF', labelEn: 'Edit PDF' },
] as const;

// In-memory store avoids sessionStorage's 5 MB cap for large images and PDFs.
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
