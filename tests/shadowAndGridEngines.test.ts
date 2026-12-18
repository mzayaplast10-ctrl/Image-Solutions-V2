import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SHADOW_MOCKUP_SETTINGS,
  computeMockupLayout,
  computeTitleBarHeight,
  getLinearGradientPoints,
  resolveMockupBackground,
} from '../src/lib/shadowMockupEngine.ts';
import {
  buildGridTilesZipPackage,
  clampGridCount,
  computeGridSplitPlan,
  formatGridTileFilename,
} from '../src/lib/gridSplitterEngine.ts';
import { parseZipArchive } from '../src/lib/zipArchive.ts';

describe('Shadow Mockup & Instagram Grid Splitter Engines', () => {
  it('computes scaled titleBarHeight and mockup card layout across frame and ratio presets', () => {
    assert.equal(computeTitleBarHeight(1200, 'none'), 0);
    assert.ok(computeTitleBarHeight(1200, 'browser-dark') > computeTitleBarHeight(1200, 'macos-dark'));

    const autoLayout = computeMockupLayout(1000, 600, {
      ...DEFAULT_SHADOW_MOCKUP_SETTINGS,
      padding: 60,
      borderRadius: 20,
      shadowSize: 50,
      frameStyle: 'macos-dark',
      aspectPreset: 'auto',
    });
    assert.equal(autoLayout.imageWidth, 1000);
    assert.equal(autoLayout.imageHeight, 600);
    assert.equal(autoLayout.canvasWidth, 1000 + 120);
    assert.equal(autoLayout.cardY + autoLayout.titleBarHeight, autoLayout.imageY);

    const squareLayout = computeMockupLayout(1200, 600, {
      ...DEFAULT_SHADOW_MOCKUP_SETTINGS,
      aspectPreset: '1:1',
    });
    assert.equal(squareLayout.canvasWidth, squareLayout.canvasHeight);
    assert.ok(squareLayout.cardX >= 0 && squareLayout.cardY >= 0);
  });

  it('resolves preset, transparent, and custom backgrounds plus gradient vectors', () => {
    const trans = resolveMockupBackground({
      ...DEFAULT_SHADOW_MOCKUP_SETTINGS,
      backgroundId: 'transparent',
    });
    assert.equal(trans.kind, 'transparent');

    const customGrad = resolveMockupBackground({
      ...DEFAULT_SHADOW_MOCKUP_SETTINGS,
      backgroundId: 'custom-gradient',
      customColor1: '#112233',
      customColor2: '#445566',
      gradientAngle: 90,
    });
    assert.equal(customGrad.kind, 'gradient');
    assert.equal(customGrad.color1, '#112233');
    assert.equal(customGrad.color2, '#445566');

    const pts = getLinearGradientPoints(800, 400, 90);
    assert.ok(Math.abs(pts.y0 - pts.y1) < 1e-6);
    assert.ok(pts.x1 > pts.x0);
  });

  it('computes contiguous Instagram grid tiles with accurate cropping and upload ordering', () => {
    assert.equal(clampGridCount(0, 1, 6), 1);
    assert.equal(clampGridCount(9, 1, 6), 6);
    assert.equal(formatGridTileFilename('my brand!', 2, 9, 'png'), 'my-brand-02.png');

    // 3x3 square crop on 3000x2000 source -> centered 2000x2000 crop split seamlessly
    const planIg = computeGridSplitPlan(3000, 2000, {
      cols: 3,
      rows: 3,
      fitMode: 'center-crop-square',
      orderMode: 'instagram-upload',
      prefix: 'ig',
      ext: 'png',
    });
    assert.equal(planIg.totalTiles, 9);
    assert.equal(planIg.cropBounds.width, 2000);
    assert.equal(planIg.cropBounds.height, 2000);
    assert.equal(planIg.cropBounds.x, 500);
    assert.equal(planIg.cropBounds.y, 0);

    // Bottom-right tile is #1 in Instagram Upload Order; Top-Left is #9
    const topLeft = planIg.tiles.find((tile) => tile.row === 0 && tile.col === 0)!;
    const bottomRight = planIg.tiles.find((tile) => tile.row === 2 && tile.col === 2)!;
    assert.equal(bottomRight.postOrder, 1);
    assert.equal(bottomRight.filename, 'ig-01.png');
    assert.equal(topLeft.postOrder, 9);
    assert.equal(topLeft.filename, 'ig-09.png');

    // Full-image mode keeps entire pixel area with zero seam gaps
    const fullPlan = computeGridSplitPlan(1000, 500, {
      cols: 3,
      rows: 2,
      fitMode: 'full-image',
      orderMode: 'reading-order',
    });
    const sumArea = fullPlan.tiles.reduce((acc, tile) => acc + tile.sw * tile.sh, 0);
    assert.equal(sumArea, 1000 * 500);
    assert.equal(fullPlan.tiles[0].postOrder, 1);
    assert.equal(fullPlan.tiles[5].postOrder, 6);
  });

  it('builds a valid ZIP archive containing numbered tiles and upload-order-guide.txt', () => {
    const sampleTile = new Uint8Array([137, 80, 78, 71, 1, 2, 3, 4]);
    const pkg = buildGridTilesZipPackage({
      cols: 3,
      rows: 1,
      orderMode: 'instagram-upload',
      tiles: [
        { filename: 'ig-03.png', postOrder: 3, row: 0, col: 0, bytes: sampleTile },
        { filename: 'ig-01.png', postOrder: 1, row: 0, col: 2, bytes: sampleTile },
        { filename: 'ig-02.png', postOrder: 2, row: 0, col: 1, bytes: sampleTile },
      ],
    });
    assert.equal(pkg.entryCount, 4);
    const parsed = parseZipArchive(pkg.zipBytes);
    assert.equal(parsed.size, 4);
    assert.ok(parsed.has('ig-01.png'));
    assert.ok(parsed.has('ig-02.png'));
    assert.ok(parsed.has('ig-03.png'));
    const guide = new TextDecoder().decode(parsed.get('upload-order-guide.txt'));
    assert.ok(guide.includes('3 columns x 1 rows'));
    assert.ok(guide.includes('ig-01.png'));
  });
});
