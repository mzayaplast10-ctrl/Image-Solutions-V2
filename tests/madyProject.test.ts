import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeJpegBytesToPdf } from '../src/lib/imageCodecBinary.ts';
import {
  MADY_PROJECT_SCHEMA,
  MADY_PROJECT_VERSION,
  createBaseManifestMeta,
  decodeMadyProjectArchive,
  encodeMadyProjectArchive,
  extractLicensedFontsUsed,
  resolveRouteForMadyProject,
  sanitizeProjectFilename,
  type ImageEditorProjectPayload,
  type CollageProjectPayload,
} from '../src/lib/madyProject.ts';
import { createInitialEditState, createTextDesignElement } from '../src/lib/imageEngine.ts';
import { buildZipArchive, parseZipArchive } from '../src/lib/zipArchive.ts';

test('parseZipArchive round-trips multi-entry STORE archives and rejects corrupted payloads', () => {
  const bytesA = new Uint8Array([1, 2, 3, 4, 5]);
  const bytesB = new TextEncoder().encode('hello madyproject');
  const zipBytes = buildZipArchive([
    { name: 'project.json', data: bytesB },
    { name: 'assets/source.png', data: bytesA },
  ]);

  const extracted = parseZipArchive(zipBytes);
  assert.deepEqual(extracted.get('project.json'), bytesB);
  assert.deepEqual(extracted.get('assets/source.png'), bytesA);

  // Corrupt one byte inside the payload -> CRC check must fail
  const tampered = zipBytes.slice();
  tampered[zipBytes.length - 100] ^= 0xff;
  assert.throws(() => parseZipArchive(tampered));
});

test('encodeJpegBytesToPdf wraps JPEG stream in valid PDF 1.4 with accurate xref and EOF', () => {
  const fakeJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
  const pdfBytes = encodeJpegBytesToPdf(fakeJpeg, 800, 600);
  const text = new TextDecoder('latin1').decode(pdfBytes);

  assert.ok(text.startsWith('%PDF-1.4\n'));
  assert.ok(text.includes('/Type /XObject /Subtype /Image /Width 800 /Height 600'));
  assert.ok(text.includes('/Filter /DCTDecode'));
  assert.ok(text.includes('/MediaBox [0 0 600 450]'));
  assert.ok(text.includes('xref\n0 6\n'));
  assert.ok(text.trimEnd().endsWith('%%EOF'));
});

test('encodeMadyProjectArchive and decodeMadyProjectArchive preserve layers, fonts, assets, and compatibility meta', () => {
  const editState = createInitialEditState(1200, 900, 'image/webp');
  const txt = createTextDesignElement('عنوان عربي للتجربة', 1200, 900, 3);
  txt.fontFamily = '"Cairo", sans-serif';
  editState.elements.push(txt);
  editState.contrast = 22;

  const fonts = extractLicensedFontsUsed([txt.fontFamily, '"IBM Plex Sans Arabic", sans-serif']);
  assert.equal(fonts[0].family, 'Cairo');
  assert.equal(fonts[0].license, 'SIL Open Font License 1.1');

  const payload: ImageEditorProjectPayload = {
    kind: 'image-editor',
    activeTab: 'text',
    sourceName: 'hero-photo',
    isBlankDesign: false,
    sourceDims: { w: 1200, h: 900 },
    originalBytes: 42000,
    cropRect: { x: 0.1, y: 0.1, width: 0.8, height: 0.8 },
    cropRatio: null,
    editState,
    paintStrokes: [
      {
        id: 'stroke-1',
        tool: 'brush',
        color: '#FF47FF',
        size: 18,
        opacity: 0.9,
        blurStrength: 0,
        points: [
          { x: 100, y: 120 },
          { x: 240, y: 180 },
        ],
      },
    ],
    imageMask: null,
    overlayAssetIds: {},
  };

  const sampleImgBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 10, 20, 30, 40]);
  const manifest = createBaseManifestMeta({
    projectName: 'حملة المنتج 2026',
    workbench: 'image-editor',
    toolSlug: 'add-text-image',
    includeOriginalAssets: true,
    requiresSourceRebind: false,
    fonts,
    assets: [
      {
        id: 'source-main',
        role: 'source',
        zipPath: 'assets/source-main.png',
        fileName: 'hero-photo.png',
        mimeType: 'image/png',
        width: 1200,
        height: 900,
        byteLength: sampleImgBytes.length,
      },
    ],
    exportSettings: {
      format: 'image/webp',
      quality: 0.88,
      fileName: 'hero-final.webp',
    },
    payload,
  });

  const archiveBytes = encodeMadyProjectArchive(manifest, [
    { zipPath: 'assets/source-main.png', bytes: sampleImgBytes },
  ]);
  const reopened = decodeMadyProjectArchive(archiveBytes);

  assert.equal(reopened.manifest.schema, MADY_PROJECT_SCHEMA);
  assert.equal(reopened.manifest.version, MADY_PROJECT_VERSION);
  assert.equal(reopened.manifest.includeOriginalAssets, true);
  assert.deepEqual(reopened.assetMap.get('assets/source-main.png'), sampleImgBytes);

  const restoredPayload = reopened.manifest.payload as ImageEditorProjectPayload;
  assert.equal(restoredPayload.editState.contrast, 22);
  assert.equal(restoredPayload.editState.elements.length, 2);
  assert.equal(restoredPayload.paintStrokes.length, 1);
  assert.equal(resolveRouteForMadyProject(reopened.manifest), '/tools/image/add-text-image');
});

test('decodeMadyProjectArchive supports metadata-only projects without embedded assets and routes collage projects', () => {
  const collagePayload: CollageProjectPayload = {
    kind: 'collage',
    layoutId: 'grid-2x2',
    canvasW: 1200,
    canvasH: 1200,
    gap: 12,
    padding: 16,
    cornerRadius: 20,
    bgColor: '#111111',
    useGradient: true,
    bgGradientEnd: '#4A045F',
    slots: [null, null, null, null],
  };

  const manifest = createBaseManifestMeta({
    projectName: 'Collage Preset',
    workbench: 'collage',
    toolSlug: 'collage-maker',
    includeOriginalAssets: false,
    requiresSourceRebind: true,
    fonts: [],
    assets: [],
    exportSettings: { format: 'image/png', quality: 0.9, fileName: 'collage.png' },
    payload: collagePayload,
  });

  const archiveBytes = encodeMadyProjectArchive(manifest, []);
  const reopened = decodeMadyProjectArchive(archiveBytes);
  assert.equal(reopened.manifest.includeOriginalAssets, false);
  assert.equal(reopened.manifest.requiresSourceRebind, true);
  assert.equal(resolveRouteForMadyProject(reopened.manifest), '/tools/image/collage-maker');
  assert.equal(sanitizeProjectFilename('../../test/my project.madyproject'), 'test-my project.madyproject');
});
