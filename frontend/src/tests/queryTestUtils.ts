import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'

// A fresh client per test keeps caches from leaking between tests. Retries are off so errors surface immediately.
export const createTestQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  })

export function renderHookWithClient<Result, Props = undefined>(
  hook: (props: Props) => Result,
  options: { client?: QueryClient; initialProps?: Props } = {},
) {
  const client = options.client ?? createTestQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children)
  return { client, ...renderHook(hook, { wrapper, initialProps: options.initialProps }) }
}

// Puts an entry in the cache without fetching, so a test can see whether a mutation marks it as invalidated.
export const seedQuery = (client: QueryClient, key: QueryKey) => client.setQueryData(key, { seeded: true })

export const isInvalidated = (client: QueryClient, key: QueryKey) => client.getQueryState(key)?.isInvalidated === true

export const mutationKeysInCache = (client: QueryClient) =>
  client
    .getMutationCache()
    .getAll()
    .map((mutation) => mutation.options.mutationKey)
