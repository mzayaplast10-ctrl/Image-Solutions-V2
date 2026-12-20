import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_MAX_HISTORY,
  createHistoryState,
  pushHistoryState,
  redoHistoryState,
  resetHistoryState,
  undoHistoryState,
} from '../src/lib/historyEngine.ts';

test('DEFAULT_MAX_HISTORY is 20 steps', () => {
  assert.equal(DEFAULT_MAX_HISTORY, 20);
});

test('createHistoryState initializes empty past and future stacks', () => {
  const s = createHistoryState({ zoom: 1, brightness: 0 });
  assert.deepEqual(s.past, []);
  assert.deepEqual(s.future, []);
  assert.deepEqual(s.present, { zoom: 1, brightness: 0 });
});

test('push, undo, redo flow works deterministically', () => {
  let s = createHistoryState(0);
  s = pushHistoryState(s, 1);
  s = pushHistoryState(s, 2);
  s = pushHistoryState(s, 3);

  assert.equal(s.present, 3);
  assert.deepEqual(s.past, [0, 1, 2]);
  assert.deepEqual(s.future, []);

  s = undoHistoryState(s);
  assert.equal(s.present, 2);
  assert.deepEqual(s.past, [0, 1]);
  assert.deepEqual(s.future, [3]);

  s = undoHistoryState(s);
  assert.equal(s.present, 1);
  assert.deepEqual(s.past, [0]);
  assert.deepEqual(s.future, [2, 3]);

  s = redoHistoryState(s);
  assert.equal(s.present, 2);
  assert.deepEqual(s.past, [0, 1]);
  assert.deepEqual(s.future, [3]);
});

test('pushing a new state after undo clears future stack', () => {
  let s = createHistoryState('a');
  s = pushHistoryState(s, 'b');
  s = pushHistoryState(s, 'c');
  s = undoHistoryState(s);
  assert.deepEqual(s.future, ['c']);

  s = pushHistoryState(s, 'd');
  assert.equal(s.present, 'd');
  assert.deepEqual(s.past, ['a', 'b']);
  assert.deepEqual(s.future, []);
});

test('history stack enforces 20-step cap and evicts oldest states', () => {
  let s = createHistoryState(0);
  for (let i = 1; i <= 35; i++) {
    s = pushHistoryState(s, i, 20);
  }
  assert.equal(s.present, 35);
  assert.equal(s.past.length, 20);
  assert.equal(s.past[0], 15);
  assert.equal(s.past[19], 34);
});

test('equal states are deduplicated and do not pollute history', () => {
  const initial = createHistoryState({ contrast: 10, color: '#fff' });
  const same = pushHistoryState(initial, { contrast: 10, color: '#fff' });
  assert.equal(same, initial);
  assert.equal(same.past.length, 0);
});

test('undo on empty past and redo on empty future are no-ops', () => {
  const s = createHistoryState('start');
  assert.equal(undoHistoryState(s), s);
  assert.equal(redoHistoryState(s), s);
});

test('resetHistoryState clears past and future and sets new initial state', () => {
  let s = createHistoryState(1);
  s = pushHistoryState(s, 2);
  s = undoHistoryState(s);
  s = resetHistoryState(99);
  assert.equal(s.present, 99);
  assert.deepEqual(s.past, []);
  assert.deepEqual(s.future, []);
});
