import { QueryClient } from '@tanstack/react-query';

/**
 * Shared QueryClient instance for the application.
 * Exported to allow explicit cache clearing during authentication state transitions:
 * - Logout
 * - Direct account switching
 * - 401 Session expiration
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5 * 60 * 1000,
    },
  },
});
