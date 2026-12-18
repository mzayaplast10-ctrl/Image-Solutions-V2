import { useCallback, useState } from 'react';

export function useEditHistory<T>(initialState: T, maxSteps = 25) {
  const [history, setHistory] = useState<{ past: T[]; present: T; future: T[] }>({
    past: [],
    present: initialState,
    future: [],
  });

  const reset = useCallback((nextInitial: T) => {
    setHistory({ past: [], present: nextInitial, future: [] });
  }, []);

  const commit = useCallback(
    (updater: T | ((prev: T) => T)) => {
      setHistory((prev) => {
        const nextPresent =
          typeof updater === 'function' ? (updater as (p: T) => T)(prev.present) : updater;
        const nextPast = [...prev.past, prev.present].slice(-maxSteps);
        return {
          past: nextPast,
          present: nextPresent,
          future: [],
        };
      });
    },
    [maxSteps]
  );

  const setLive = useCallback((updater: T | ((prev: T) => T)) => {
    setHistory((prev) => {
      const nextPresent =
        typeof updater === 'function' ? (updater as (p: T) => T)(prev.present) : updater;
      return {
        ...prev,
        present: nextPresent,
      };
    });
  }, []);

  const pushPastSnapshot = useCallback(
    (snapshot: T) => {
      setHistory((prev) => ({
        past: [...prev.past, snapshot].slice(-maxSteps),
        present: prev.present,
        future: [],
      }));
    },
    [maxSteps]
  );

  const undo = useCallback(() => {
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1];
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0];
      return {
        past: [...prev.past, prev.present],
        present: next,
        future: prev.future.slice(1),
      };
    });
  }, []);

  return {
    state: history.present,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    commit,
    setLive,
    pushPastSnapshot,
    undo,
    redo,
    reset,
  };
}
