import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLLAGE_LAYOUTS,
  computeCollageCells,
  computeCoverCropDrawRect,
} from '../src/lib/collageEngine.ts';
import {
  DESIGN_FONTS,
  DESIGN_TEMPLATES,
  searchDesignFonts,
} from '../src/lib/designStudio.ts';

test('searchDesignFonts filters by Arabic/English tags and categories accurately', () => {
  const cairoMatches = searchDesignFonts('القاهرة');
  assert.ok(cairoMatches.some((f) => f.id === 'cairo'));

  const serifMatches = searchDesignFonts('', 'serif');
  assert.ok(serifMatches.length >= 2);
  assert.ok(serifMatches.every((f) => f.category === 'serif'));

  const monoMatches = searchDesignFonts('code');
  assert.ok(monoMatches.some((f) => f.id === 'jetbrains-mono'));

  assert.ok(DESIGN_FONTS.length >= 10);
});

test('DESIGN_TEMPLATES produce valid CanvasElement graphs with positive geometry', () => {
  assert.ok(DESIGN_TEMPLATES.length >= 5);
  for (const tpl of DESIGN_TEMPLATES) {
    assert.ok(tpl.width >= 500 && tpl.height >= 400);
    const els = tpl.buildElements(false);
    assert.ok(els.length >= 3, `Template ${tpl.id} should contain composed elements`);
    for (const el of els) {
      assert.ok(el.width > 0 && el.height > 0, `Template element ${el.id} must have positive dimensions`);
    }
  }
});

test('computeCollageCells produces exact slot counts with non-overlapping padded bounds', () => {
  for (const def of COLLAGE_LAYOUTS) {
    const cells = computeCollageCells(def.id, 1200, 1200, 16, 24);
    assert.equal(cells.length, def.slotCount, `Layout ${def.id} count mismatch`);
    for (const cell of cells) {
      assert.ok(cell.x >= 24 && cell.y >= 24);
      assert.ok(cell.x + cell.width <= 1200 - 24 + 0.2);
      assert.ok(cell.y + cell.height <= 1200 - 24 + 0.2);
    }
    // Check pair-wise non-overlap across every cell in layout
    for (let i = 0; i < cells.length; i++) {
      for (let j = i + 1; j < cells.length; j++) {
        const a = cells[i];
        const b = cells[j];
        const overlapX = a.x < b.x + b.width - 0.5 && a.x + a.width > b.x + 0.5;
        const overlapY = a.y < b.y + b.height - 0.5 && a.y + a.height > b.y + 0.5;
        assert.equal(overlapX && overlapY, false, `Layout ${def.id} cells ${i} and ${j} must not overlap`);
      }
    }
  }
});

test('computeCoverCropDrawRect covers target cell without letterbox gaps across zoom and pan', () => {
  const rect = computeCoverCropDrawRect(2000, 1000, 500, 500, 1.5, 0.5, -0.5);
  assert.ok(rect.dw >= 500 && rect.dh >= 500);
  assert.ok(rect.dx <= 0 && rect.dx + rect.dw >= 500);
  assert.ok(rect.dy <= 0 && rect.dy + rect.dh >= 500);
});
