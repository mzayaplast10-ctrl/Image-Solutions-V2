import { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_MAX_HISTORY,
  createHistoryState,
  pushHistoryState,
  redoHistoryState,
  resetHistoryState,
  undoHistoryState,
  type HistoryState,
} from '../lib/historyEngine.ts';

export interface UseHistoryOptions<T> {
  maxSteps?: number;
  debounceMs?: number;
  isEqual?: (a: T, b: T) => boolean;
  enableShortcuts?: boolean;
  allowInTextInputs?: boolean;
}

export interface UseHistoryResult<T> {
  state: T;
  set: (next: T | ((prev: T) => T), options?: { immediate?: boolean }) => void;
  undo: () => void;
  redo: () => void;
  reset: (initial: T) => void;
  canUndo: boolean;
  canRedo: boolean;
  historyCount: number;
  futureCount: number;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  if (target.isContentEditable) return true;
  if (tag === 'textarea') return true;
  if (tag === 'input') {
    const type = (target as HTMLInputElement).type.toLowerCase();
    return ['text', 'search', 'url', 'email', 'password', 'tel', 'number'].includes(type);
  }
  return false;
}

function defaultEqual<T>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a === 'object' && a !== null && typeof b === 'object' && b !== null) {
    try {
      return JSON.stringify(a) === JSON.stringify(b);
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Shared React Undo/Redo history hook storing up to 20 snapshots with
 * burst-coalescing debounce for smooth sliders/typing and global
 * Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z keyboard shortcuts.
 */
export function useHistory<T>(
  initialState: T,
  options: UseHistoryOptions<T> = {}
): UseHistoryResult<T> {
  const {
    maxSteps = DEFAULT_MAX_HISTORY,
    debounceMs = 220,
    isEqual = defaultEqual,
    enableShortcuts = true,
    allowInTextInputs = false,
  } = options;

  const [history, setHistory] = useState<HistoryState<T>>(() =>
    createHistoryState(initialState)
  );
  const pendingTimerRef = useRef<number | null>(null);
  const burstBaseRef = useRef<T | null>(null);
  const latestPresentRef = useRef<T>(initialState);
  const isEqualRef = useRef(isEqual);
  isEqualRef.current = isEqual;

  const clearTimer = useCallback(() => {
    if (pendingTimerRef.current !== null) {
      window.clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
  }, []);

  const commitBurstIfNeeded = useCallback(() => {
    clearTimer();
    if (burstBaseRef.current !== null) {
      const base = burstBaseRef.current;
      burstBaseRef.current = null;
      setHistory((prev) => {
        if (isEqualRef.current(base, prev.present)) return prev;
        const safeMax = Math.max(1, Math.floor(maxSteps));
        const nextPast =
          prev.past.length >= safeMax
            ? [...prev.past.slice(prev.past.length - safeMax + 1), base]
            : [...prev.past, base];
        return {
          past: nextPast,
          present: prev.present,
          future: [],
        };
      });
    }
  }, [clearTimer, maxSteps]);

  const set = useCallback(
    (next: T | ((prev: T) => T), setOpts?: { immediate?: boolean }) => {
      const immediate = setOpts?.immediate ?? debounceMs <= 0;

      if (immediate) {
        clearTimer();
        setHistory((prev) => {
          const base = burstBaseRef.current ?? prev.present;
          burstBaseRef.current = null;
          const value = typeof next === 'function' ? (next as (p: T) => T)(prev.present) : next;
          latestPresentRef.current = value;
          const pushed = pushHistoryState(
            { past: prev.past, present: base, future: prev.future },
            value,
            maxSteps,
            isEqualRef.current
          );
          if (pushed.present === base && !isEqualRef.current(base, value)) {
            return { ...prev, present: value };
          }
          return pushed;
        });
        return;
      }

      setHistory((prev) => {
        const value = typeof next === 'function' ? (next as (p: T) => T)(prev.present) : next;
        if (isEqualRef.current(prev.present, value)) return prev;
        if (burstBaseRef.current === null) {
          burstBaseRef.current = prev.present;
        }
        latestPresentRef.current = value;
        return {
          past: prev.past,
          present: value,
          future: [],
        };
      });

      clearTimer();
      pendingTimerRef.current = window.setTimeout(() => {
        commitBurstIfNeeded();
      }, debounceMs);
    },
    [clearTimer, commitBurstIfNeeded, debounceMs, maxSteps]
  );

  const undo = useCallback(() => {
    clearTimer();
    setHistory((prev) => {
      if (burstBaseRef.current !== null && !isEqualRef.current(burstBaseRef.current, prev.present)) {
        const base = burstBaseRef.current;
        burstBaseRef.current = null;
        latestPresentRef.current = base;
        const safeMax = Math.max(1, Math.floor(maxSteps));
        const nextFuture = [prev.present, ...prev.future].slice(0, safeMax);
        return {
          past: prev.past,
          present: base,
          future: nextFuture,
        };
      }
      burstBaseRef.current = null;
      const next = undoHistoryState(prev);
      latestPresentRef.current = next.present;
      return next;
    });
  }, [clearTimer, maxSteps]);

  const redo = useCallback(() => {
    clearTimer();
    burstBaseRef.current = null;
    setHistory((prev) => {
      const next = redoHistoryState(prev);
      latestPresentRef.current = next.present;
      return next;
    });
  }, [clearTimer]);

  const reset = useCallback(
    (initial: T) => {
      clearTimer();
      burstBaseRef.current = null;
      latestPresentRef.current = initial;
      setHistory(resetHistoryState(initial));
    },
    [clearTimer]
  );

  useEffect(() => clearTimer, [clearTimer]);

  useEffect(() => {
    if (!enableShortcuts || typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const hasMod = e.ctrlKey || e.metaKey;
      if (!hasMod || e.altKey) return;
      if (!allowInTextInputs && isEditableElement(e.target)) return;

      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [allowInTextInputs, enableShortcuts, redo, undo]);

  const hasPendingBurst =
    burstBaseRef.current !== null && !isEqualRef.current(burstBaseRef.current, history.present);

  return {
    state: history.present,
    set,
    undo,
    redo,
    reset,
    canUndo: history.past.length > 0 || hasPendingBurst,
    canRedo: history.future.length > 0,
    historyCount: history.past.length + (hasPendingBurst ? 1 : 0),
    futureCount: history.future.length,
  };
}
