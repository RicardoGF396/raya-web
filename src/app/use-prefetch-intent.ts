import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { prefetchScreen } from './screens';

/// How long the pointer rests on a link before its screen is fetched: long enough that sweeping
/// down the sidebar asks for nothing, short next to the time between pointing and clicking.
export const INTENT_DELAY_MS = 80;

/**
 * Handlers for a link that fetch its screen's code and first data once someone means to open it:
 * the pointer resting on it, the keyboard reaching it, or a finger touching it.
 */
export function usePrefetchIntent(to: string) {
  const queryClient = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  const now = () => {
    cancel();
    prefetchScreen(queryClient, to);
  };
  useEffect(() => cancel, []);

  return {
    onPointerEnter: () => {
      cancel();
      timer.current = setTimeout(now, INTENT_DELAY_MS);
    },
    onPointerLeave: cancel,
    onFocus: now,
    onTouchStart: now,
  };
}
