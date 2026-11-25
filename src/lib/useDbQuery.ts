import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useDataVersion } from '@/stores/dataVersion';

/**
 * Runs an async database read now, again whenever data changes (see bumpData) or a dependency
 * changes, and again when the screen comes back into focus.
 *
 * Data changes re-read straight away, focused or not: a change made from a popup or sheet on top
 * of the screen (e.g. Add Subject, Delete) or arriving from Supabase must show without leaving
 * and coming back. (It used to re-read only while focused, which missed those.)
 */
export function useDbQuery<T>(query: () => Promise<T>, initial: T, refreshToken = 0): T {
  const version = useDataVersion((s) => s.version);
  const [data, setData] = useState<T>(initial);
  const [focusCount, setFocusCount] = useState(0);

  // Coming back to this screen: read again (skipping the first focus, the mount read covers it).
  const focusedBefore = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focusedBefore.current) setFocusCount((n) => n + 1);
      focusedBefore.current = true;
    }, []),
  );

  useEffect(() => {
    // These signals intentionally rerun stable database queries after writes, focus or a manual refresh.
    void version;
    void refreshToken;
    void focusCount;
    let alive = true;
    query()
      .then((result) => {
        if (alive) setData(result);
      })
      .catch((e) => console.warn('[useDbQuery]', e));
    return () => {
      alive = false;
    };
  }, [query, version, refreshToken, focusCount]);

  return data;
}
