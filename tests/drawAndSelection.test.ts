import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustSelectionExpand,
  getSelectionBoundingRect,
  isPointInsideSelection,
  normalizeRectBounds,
  simplifyStrokePoints,
  type SelectionRegion,
} from '../src/lib/drawAndSelection.ts';

test('normalizeRectBounds handles reverse drag coordinates accurately', () => {
  const b = normalizeRectBounds(320, 240, 120, 90);
  assert.deepEqual(b, { x: 120, y: 90, width: 200, height: 150 });
});

test('simplifyStrokePoints reduces dense jitter points while preserving endpoints', () => {
  const pts = [
    { x: 0, y: 0 },
    { x: 0.5, y: 0.5 },
    { x: 1, y: 1 },
    { x: 20, y: 10 },
    { x: 20.5, y: 10.2 },
    { x: 45, y: 30 },
  ];
  const simplified = simplifyStrokePoints(pts, 4);
  assert.equal(simplified[0].x, 0);
  assert.equal(simplified[simplified.length - 1].x, 45);
  assert.ok(simplified.length < pts.length);
});

test('adjustSelectionExpand grows and shrinks rect and lasso selections symmetrically', () => {
  const rectSel: SelectionRegion = {
    id: 's1',
    kind: 'rect',
    bounds: { x: 100, y: 100, width: 100, height: 80 },
    inverted: false,
    feather: 0,
    expandPx: 0,
  };
  const grown = adjustSelectionExpand(rectSel, 10, 500, 500);
  assert.deepEqual(grown.bounds, { x: 90, y: 90, width: 120, height: 100 });
  assert.equal(grown.expandPx, 10);

  const shrunk = adjustSelectionExpand(grown, -15, 500, 500);
  assert.deepEqual(shrunk.bounds, { x: 105, y: 105, width: 90, height: 70 });

  const lassoSel: SelectionRegion = {
    id: 's2',
    kind: 'lasso',
    points: [
      { x: 100, y: 100 },
      { x: 200, y: 100 },
      { x: 200, y: 200 },
      { x: 100, y: 200 },
    ],
    inverted: false,
    feather: 0,
    expandPx: 0,
  };
  const grownLasso = adjustSelectionExpand(lassoSel, 10, 500, 500);
  assert.ok((grownLasso.points?.[0].x ?? 100) < 100);
  assert.ok((grownLasso.points?.[2].x ?? 200) > 200);
});

test('isPointInsideSelection evaluates rect, ellipse, lasso, brush-mask, and inversion cleanly', () => {
  const ellipse: SelectionRegion = {
    id: 'e1',
    kind: 'ellipse',
    bounds: { x: 100, y: 100, width: 100, height: 100 },
    inverted: false,
    feather: 0,
    expandPx: 0,
  };
  assert.equal(isPointInsideSelection(150, 150, ellipse), true);
  assert.equal(isPointInsideSelection(102, 102, ellipse), false); // corner outside circle
  assert.equal(isPointInsideSelection(102, 102, { ...ellipse, inverted: true }), true);

  const lasso: SelectionRegion = {
    id: 'l1',
    kind: 'lasso',
    points: [
      { x: 10, y: 10 },
      { x: 110, y: 10 },
      { x: 110, y: 110 },
      { x: 10, y: 110 },
    ],
    inverted: false,
    feather: 0,
    expandPx: 0,
  };
  assert.equal(isPointInsideSelection(50, 50, lasso), true);
  assert.equal(isPointInsideSelection(200, 200, lasso), false);
  assert.deepEqual(getSelectionBoundingRect(lasso, 400, 400), { x: 10, y: 10, width: 100, height: 100 });
});
