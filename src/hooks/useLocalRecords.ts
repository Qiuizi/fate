import { useState } from 'react';
import { readRecords, writeRecords } from '../lib/recordStore';

/** Keep a snapshot per mounted module. Commit only from event handlers, never a React updater. */
export function useLocalRecords<T>(key: string, decode: (data: unknown) => T[]) {
  const [state, setState] = useState(() => readRecords(key, decode));
  function commit(next: T[]) {
    const saved = writeRecords(key, state, next);
    setState(saved);
    return !saved.warning;
  }
  return { ...state, commit };
}
