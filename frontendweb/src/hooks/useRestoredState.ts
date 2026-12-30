import { useCallback, useState, type SetStateAction } from 'react';
import { useLocation } from 'react-router-dom';

// One entry per visit to a page (the router gives every history entry its own key).
const memory = new Map<string, unknown>();

/**
 * useState that is remembered with the browser's history entry: open a product and press Back, and the
 * filters / sort / page are as they were. A fresh visit to the same page starts from `initial`.
 */
export function useRestoredState<T>(name: string, initial: T): [T, (next: SetStateAction<T>) => void] {
  const { key, pathname } = useLocation();
  const id = `${key}|${pathname}|${name}`;
  const [value, setValue] = useState<T>(() => (memory.has(id) ? (memory.get(id) as T) : initial));
  const set = useCallback(
    (next: SetStateAction<T>) =>
      setValue((prev) => {
        const resolved = typeof next === 'function' ? (next as (prev: T) => T)(prev) : next;
        memory.set(id, resolved);
        return resolved;
      }),
    [id],
  );
  return [value, set];
}
