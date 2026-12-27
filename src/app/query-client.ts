import { QueryClient } from '@tanstack/react-query';
import { ApiError } from '@/lib/api-client';

/// One cache for the app, shared by the screens and by the router, which fetches a screen's first
/// data while its code loads (see `screens.ts`).
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // A screen visited in the last half hour opens with what it showed, and refreshes behind it,
      // instead of a spinner. (The default, five minutes, is shorter than a coffee break.)
      gcTime: 30 * 60_000,
      retry: (failureCount, error) =>
        // A rejected session or a missing record never gets better by retrying.
        !(error instanceof ApiError && error.status >= 400 && error.status < 500) &&
        failureCount < 2,
    },
  },
});
