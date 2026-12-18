import { canvasToBlob } from './imageEngine.ts';
import type { MadyProjectManifest, MadyProjectWorkbenchKind } from './madyProject.ts';

export interface PendingDecodedMadyProject {
  manifest: MadyProjectManifest;
  assetMap: Map<string, Uint8Array>;
}

let pendingProject: PendingDecodedMadyProject | null = null;

export function setPendingMadyProject(project: PendingDecodedMadyProject): void {
  pendingProject = project;
}

export function consumePendingMadyProject(
  expectedKind?: MadyProjectWorkbenchKind
): PendingDecodedMadyProject | null {
  if (!pendingProject) return null;
  if (expectedKind && pendingProject.manifest.workbench !== expectedKind) {
    return null;
  }
  const hit = pendingProject;
  pendingProject = null;
  return hit;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export async function serializeImageElementOrCanvas(
  el: HTMLImageElement | HTMLCanvasElement,
  fallbackMime = 'image/png'
): Promise<{ bytes: Uint8Array; mimeType: string; width: number; height: number }> {
  if (el instanceof HTMLImageElement) {
    const src = el.src;
    if (src && (src.startsWith('blob:') || src.startsWith('data:') || src.startsWith('/'))) {
      try {
        const res = await fetch(src);
        if (res.ok) {
          const blob = await res.blob();
          const buf = await blob.arrayBuffer();
          return {
            bytes: new Uint8Array(buf),
            mimeType: blob.type || fallbackMime,
            width: el.naturalWidth || el.width || 1,
            height: el.naturalHeight || el.height || 1,
          };
        }
      } catch {
        // fallback to canvas encoding
      }
    }
    const c = document.createElement('canvas');
    c.width = Math.max(1, el.naturalWidth || el.width);
    c.height = Math.max(1, el.naturalHeight || el.height);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(el, 0, 0);
    const blob = await canvasToBlob(c, 'image/png', 1);
    return {
      bytes: new Uint8Array(await blob.arrayBuffer()),
      mimeType: 'image/png',
      width: c.width,
      height: c.height,
    };
  }

  const blob = await canvasToBlob(el, 'image/png', 1);
  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    mimeType: 'image/png',
    width: el.width,
    height: el.height,
  };
}

export async function bytesToLoadedImage(
  bytes: Uint8Array,
  mimeType = 'image/png'
): Promise<{ image: HTMLImageElement; objectUrl: string; width: number; height: number }> {
  const blob = new Blob([bytes.slice().buffer], { type: mimeType || 'image/png' });
  const objectUrl = URL.createObjectURL(blob);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({
        image: img,
        objectUrl,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('تعذر فك الصورة المضمنة داخل ملف المشروع / Failed to decode embedded project image.'));
    };
    img.src = objectUrl;
  });
}

export function bytesToFile(bytes: Uint8Array, fileName: string, mimeType: string): File {
  return new File([bytes.slice().buffer], fileName, { type: mimeType || 'image/png' });
}
