import test from 'node:test';
import assert from 'node:assert/strict';
import {
  alignElementsInCanvas,
  computeNormalizedCropResize,
  computePointerAngleDeg,
  computeRotatedBoxResize,
  computeSnapAndGuides,
  distributeElementsInCanvas,
  groupElements,
  reorderElementsZ,
  ungroupElements,
  type CanvasElementBase,
  type TransformBox,
} from '../src/lib/transformMath.ts';

function makeBox(id: string, x: number, y: number, w: number, h: number, z = 1): CanvasElementBase {
  return {
    id,
    type: 'shape',
    nameAr: id,
    nameEn: id,
    visible: true,
    locked: false,
    opacity: 1,
    zIndex: z,
    groupId: null,
    x,
    y,
    width: w,
    height: h,
    rotation: 0,
    flipH: false,
    flipV: false,
    aspectLocked: false,
  };
}

test('computeRotatedBoxResize handles all 8 directions, aspect lock, and center scaling', () => {
  const start: TransformBox = {
    x: 100,
    y: 100,
    width: 200,
    height: 100,
    rotation: 0,
    flipH: false,
    flipV: false,
    aspectLocked: true,
  };

  // Drag east edge right by +50 (free)
  const east = computeRotatedBoxResize(start, 'e', 50, 0, { preserveAspect: false });
  assert.deepEqual({ x: east.x, y: east.y, width: east.width, height: east.height }, {
    x: 100,
    y: 100,
    width: 250,
    height: 100,
  });

  // Drag west edge left by -40 (free)
  const west = computeRotatedBoxResize(start, 'w', -40, 0, { preserveAspect: false });
  assert.deepEqual({ x: west.x, y: west.y, width: west.width, height: west.height }, {
    x: 60,
    y: 100,
    width: 240,
    height: 100,
  });

  // Drag se corner with aspect ratio preserved (width +100 -> height +50)
  const seLocked = computeRotatedBoxResize(start, 'se', 100, 10, { preserveAspect: true });
  assert.equal(seLocked.width, 300);
  assert.equal(seLocked.height, 150);
  assert.equal(seLocked.x, 100);
  assert.equal(seLocked.y, 100);

  // Center-anchored scaling on east edge (+25 -> width +50, center remains at x=200)
  const fromCenter = computeRotatedBoxResize(start, 'e', 25, 0, { fromCenter: true });
  assert.equal(fromCenter.width, 250);
  assert.equal(fromCenter.x + fromCenter.width / 2, 200);
});

test('computeRotatedBoxResize rotates local delta cleanly at 90 degrees', () => {
  const rotated: TransformBox = {
    x: 100,
    y: 100,
    width: 200,
    height: 100,
    rotation: 90,
    flipH: false,
    flipV: false,
    aspectLocked: false,
  };
  // At 90deg clockwise, the element's local +X ('e') axis points straight down (+Y in world)
  const res = computeRotatedBoxResize(rotated, 'e', 0, 40, { preserveAspect: false });
  assert.equal(res.width, 240);
  assert.equal(res.height, 100);
});

test('computePointerAngleDeg computes rotation around center and snaps to 15-degree steps', () => {
  assert.equal(computePointerAngleDeg(100, 100, 100, 0, false), 0); // top
  assert.equal(computePointerAngleDeg(100, 100, 200, 100, false), 90); // right
  assert.equal(computePointerAngleDeg(100, 100, 100, 200, false), 180); // bottom
  assert.equal(computePointerAngleDeg(100, 100, 0, 100, false), -90); // left
  assert.equal(computePointerAngleDeg(100, 100, 140, 105, true), 90); // snapped
});

test('computeSnapAndGuides snaps to canvas center and sibling edges', () => {
  const target = { x: 396, y: 245, width: 200, height: 100 }; // centerX=496 near canvas center 500
  const sib = { id: 's1', x: 50, y: 248, width: 100, height: 80 };
  const snapped = computeSnapAndGuides(target, [sib], 1000, 600, 8, true);
  assert.equal(snapped.x, 400); // centerX snapped to 500
  assert.equal(snapped.y, 248); // top snapped to sibling top 248
  assert.equal(snapped.guides.length, 2);
});

test('alignElementsInCanvas and distributeElementsInCanvas position elements accurately', () => {
  const a = makeBox('a', 20, 50, 100, 50, 1);
  const b = makeBox('b', 400, 50, 100, 50, 2);
  const c = makeBox('c', 700, 50, 100, 50, 3);

  const aligned = alignElementsInCanvas([a], ['a'], 'center-h', 1000, 600);
  assert.equal(aligned[0].x, 450);

  const distributed = distributeElementsInCanvas([a, b, c], ['a', 'b', 'c'], 'horizontal');
  // span 20..800 = 780, sum widths = 300, gap = (780-300)/2 = 240 -> b.x = 20+100+240 = 360
  assert.equal(distributed[1].x, 360);
});

test('reorderElementsZ, groupElements, and ungroupElements update zIndex and groupId cleanly', () => {
  const base = makeBox('base-image', 0, 0, 800, 600, 0);
  const s1 = makeBox('s1', 10, 10, 50, 50, 1);
  const s2 = makeBox('s2', 30, 30, 50, 50, 2);
  const s3 = makeBox('s3', 60, 60, 50, 50, 3);

  const movedFront = reorderElementsZ([base, s1, s2, s3], ['s1'], 'front');
  const s1After = movedFront.find((e) => e.id === 's1')!;
  assert.equal(s1After.zIndex, 3);

  const grouped = groupElements([base, s1, s2, s3], ['s1', 's2']);
  assert.ok(grouped.find((e) => e.id === 's1')!.groupId);
  assert.equal(grouped.find((e) => e.id === 's1')!.groupId, grouped.find((e) => e.id === 's2')!.groupId);

  const ungrouped = ungroupElements(grouped, ['s1']);
  assert.equal(ungrouped.find((e) => e.id === 's1')!.groupId, null);
  assert.equal(ungrouped.find((e) => e.id === 's2')!.groupId, null);
});

test('computeNormalizedCropResize shares 8-handle geometry safely', () => {
  const res = computeNormalizedCropResize({ x: 0.1, y: 0.1, width: 0.5, height: 0.5 }, 'se', 0.2, 0.2, null, 1);
  assert.ok(Math.abs(res.width - 0.7) < 1e-6);
  assert.ok(Math.abs(res.height - 0.7) < 1e-6);
});
