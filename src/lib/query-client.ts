import { MutationCache, QueryClient } from '@tanstack/react-query'
import { ApiError, isTimeout } from '@/api/client'

export function createQueryClient({ retry = true } = {}) {
  const queryClient: QueryClient = new QueryClient({
    mutationCache: new MutationCache({
      onError: (error) => {
        // The change may have been made anyway, so show what the server has now.
        if (isTimeout(error)) void queryClient.invalidateQueries()
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 10_000,
        // A 4xx will not get better by asking again, and a timeout was a long wait already.
        retry: (failures, error) =>
          retry &&
          failures < 2 &&
          !isTimeout(error) &&
          !(error instanceof ApiError && error.status >= 400 && error.status < 500),
      },
    },
  })
  return queryClient
}
