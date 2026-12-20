export const DEFAULT_MAX_HISTORY = 20;

export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
}

export function createHistoryState<T>(initial: T): HistoryState<T> {
  return {
    past: [],
    present: initial,
    future: [],
  };
}

function defaultIsEqual<T>(a: T, b: T): boolean {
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

export function pushHistoryState<T>(
  state: HistoryState<T>,
  next: T,
  maxSteps = DEFAULT_MAX_HISTORY,
  isEqual: (a: T, b: T) => boolean = defaultIsEqual
): HistoryState<T> {
  if (isEqual(state.present, next)) {
    return state;
  }
  const safeMax = Math.max(1, Math.floor(maxSteps));
  const nextPast =
    state.past.length >= safeMax
      ? [...state.past.slice(state.past.length - safeMax + 1), state.present]
      : [...state.past, state.present];
  return {
    past: nextPast,
    present: next,
    future: [],
  };
}

export function undoHistoryState<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  const nextPast = state.past.slice(0, state.past.length - 1);
  return {
    past: nextPast,
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistoryState<T>(state: HistoryState<T>): HistoryState<T> {
  if (state.future.length === 0) return state;
  const [next, ...restFuture] = state.future;
  return {
    past: [...state.past, state.present],
    present: next,
    future: restFuture,
  };
}

export function resetHistoryState<T>(initial: T): HistoryState<T> {
  return createHistoryState(initial);
}
