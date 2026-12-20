import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSignatureSvg,
  buildSmoothStrokePath,
  computeAlphaBounds,
  computeStrokesBounds,
  DEFAULT_SIGNATURE_STATE,
  hasArabicText,
  type SignatureStroke,
} from '../src/lib/signatureEngine.ts';

describe('Electronic Signature Engine', () => {
  it('builds smooth quadratic Bezier SVG paths and handles single-point strokes', () => {
    assert.equal(buildSmoothStrokePath([]), '');
    const dot = buildSmoothStrokePath([{ x: 40, y: 50 }]);
    assert.ok(dot.startsWith('M 40.00 50.00 L '));

    const curve = buildSmoothStrokePath(
      [
        { x: 10, y: 20 },
        { x: 30, y: 60 },
        { x: 60, y: 40 },
        { x: 90, y: 55 },
      ],
      true
    );
    assert.ok(curve.includes(' Q '), 'Expected smooth quadratic curve segment');
    assert.ok(curve.endsWith('L 90.00 55.00'));

    const poly = buildSmoothStrokePath(
      [
        { x: 10, y: 20 },
        { x: 30, y: 60 },
        { x: 60, y: 40 },
      ],
      false
    );
    assert.ok(!poly.includes(' Q '), 'Expected straight polyline when smoothing is disabled');
  });

  it('computes accurate stroke bounding boxes including half stroke widths', () => {
    assert.equal(computeStrokesBounds([]), null);

    const strokes: SignatureStroke[] = [
      {
        id: 's1',
        color: '#0F172A',
        width: 6,
        points: [
          { x: 100, y: 50 },
          { x: 200, y: 120 },
        ],
      },
    ];
    const bounds = computeStrokesBounds(strokes);
    assert.ok(bounds);
    assert.equal(bounds.minX, 97);
    assert.equal(bounds.minY, 47);
    assert.equal(bounds.maxX, 203);
    assert.equal(bounds.maxY, 123);
    assert.equal(bounds.width, 106);
    assert.equal(bounds.height, 76);
  });

  it('detects opaque pixel bounds inside RGBA buffers for auto-trimming', () => {
    const w = 10;
    const h = 10;
    const empty = new Uint8ClampedArray(w * h * 4);
    assert.equal(computeAlphaBounds(empty, w, h), null);

    // Paint opaque pixels at (2,3) and (6,7)
    empty[(3 * w + 2) * 4 + 3] = 255;
    empty[(7 * w + 6) * 4 + 3] = 200;
    const bounds = computeAlphaBounds(empty, w, h);
    assert.deepEqual(bounds, {
      minX: 2,
      minY: 3,
      maxX: 7,
      maxY: 8,
      width: 5,
      height: 5,
    });
  });

  it('exports valid standalone SVG for both drawn strokes and typed Arabic/English names', () => {
    const drawnSvg = buildSignatureSvg({
      ...DEFAULT_SIGNATURE_STATE,
      mode: 'draw',
      autoTrim: true,
      trimPadding: 12,
      strokes: [
        {
          id: 's1',
          color: '#1D4ED8',
          width: 4,
          points: [
            { x: 50, y: 80 },
            { x: 140, y: 60 },
            { x: 220, y: 95 },
          ],
        },
      ],
    });
    assert.ok(drawnSvg.includes('<svg xmlns="http://www.w3.org/2000/svg"'));
    assert.ok(drawnSvg.includes('stroke="#1D4ED8"'));
    assert.ok(drawnSvg.includes('<path d="M 50.00 80.00'));

    const typedArSvg = buildSignatureSvg({
      ...DEFAULT_SIGNATURE_STATE,
      mode: 'type',
      typedText: 'خالد <المنصور>',
      fontId: 'aref-ruqaa',
      addFlourish: true,
    });
    assert.equal(hasArabicText('خالد المنصور'), true);
    assert.equal(hasArabicText('Khalid Hassan'), false);
    assert.ok(typedArSvg.includes('direction="rtl"'));
    assert.ok(typedArSvg.includes('خالد &lt;المنصور&gt;'), 'Must escape special XML characters');
    assert.ok(typedArSvg.includes('<path d="M '), 'Expected flourish underline path');
  });
});
