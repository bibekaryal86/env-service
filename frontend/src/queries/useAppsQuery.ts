import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ConfigDto, ConfigUpsertRequest } from 'env-service-common'

import { appsService } from '@/services'

export const appsQueryKeys = {
  all: ['apps'] as const,
  lists: () => [...appsQueryKeys.all, 'list'] as const,
  configs: (appName: string, decrypted = false) =>
    [...appsQueryKeys.all, 'configs', appName, decrypted ? 'decrypted' : 'stored'] as const,
}

export const useReadApps = (enabled = true) =>
  useQuery({
    queryKey: appsQueryKeys.lists(),
    queryFn: async () => (await appsService.readApps()).data,
    enabled,
  })

export const useReadConfigs = (appName: string | null, enabled = true, decrypted = false) =>
  useQuery({
    queryKey: appsQueryKeys.configs(appName ?? '', decrypted),
    queryFn: async () => (await appsService.readConfigs(appName ?? '', decrypted)).data,
    enabled: enabled && !!appName,
  })

/** The decrypted configurations of an app, fetched when needed, such as to edit an encrypted one. */
export const useFetchDecryptedConfigs = () => {
  const queryClient = useQueryClient()
  return (appName: string): Promise<ConfigDto[]> =>
    queryClient.fetchQuery({
      queryKey: appsQueryKeys.configs(appName, true),
      queryFn: async () => (await appsService.readConfigs(appName, true)).data,
    })
}

// A change to one configuration changes the app list too (counts, a new or removed app), so both are refetched
const useInvalidateApps = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: appsQueryKeys.all })
}

export const useCreateConfig = () => {
  const invalidate = useInvalidateApps()
  return useMutation({
    mutationFn: ({ appName, request }: { appName: string; request: ConfigUpsertRequest }) =>
      appsService.createConfig(appName, request),
    onSuccess: invalidate,
  })
}

export const useUpdateConfig = () => {
  const invalidate = useInvalidateApps()
  return useMutation({
    mutationFn: ({ appName, id, request }: { appName: string; id: string; request: ConfigUpsertRequest }) =>
      appsService.updateConfig(appName, id, request),
    onSuccess: invalidate,
  })
}

export const useDeleteConfig = () => {
  const invalidate = useInvalidateApps()
  return useMutation({
    mutationFn: ({ appName, id }: { appName: string; id: string }) => appsService.deleteConfig(appName, id),
    onSuccess: invalidate,
  })
}
