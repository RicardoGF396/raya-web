import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const prefetchScreen = vi.fn();
vi.mock('@/app/screens', () => ({ prefetchScreen }));

const { usePrefetchIntent, INTENT_DELAY_MS } = await import('@/app/use-prefetch-intent');

const client = new QueryClient();
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
  vi.useFakeTimers();
  prefetchScreen.mockReset();
});
afterEach(() => vi.useRealTimers());

describe('fetching a screen when its link is about to be opened', () => {
  it('waits for the pointer to rest on the link', () => {
    const { result } = renderHook(() => usePrefetchIntent('/gastos'), { wrapper });
    act(() => result.current.onPointerEnter());
    expect(prefetchScreen).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(INTENT_DELAY_MS));
    expect(prefetchScreen).toHaveBeenCalledWith(client, '/gastos');
  });

  it('asks nothing when the pointer only sweeps past', () => {
    const { result } = renderHook(() => usePrefetchIntent('/gastos'), { wrapper });
    act(() => result.current.onPointerEnter());
    act(() => result.current.onPointerLeave());
    act(() => vi.advanceTimersByTime(INTENT_DELAY_MS * 2));
    expect(prefetchScreen).not.toHaveBeenCalled();
  });

  it('fetches at once for the keyboard and for a touch', () => {
    const { result } = renderHook(() => usePrefetchIntent('/obras'), { wrapper });
    act(() => result.current.onFocus());
    act(() => result.current.onTouchStart());
    expect(prefetchScreen).toHaveBeenCalledTimes(2);
  });
});
