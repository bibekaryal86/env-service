import type { ApiResponse, AppDto, ConfigDto, ConfigUpsertRequest } from 'env-service-common'

import { apiHelperCore } from '@/utils'

const configsUrl = (appName: string) => `/v2/apps/${encodeURIComponent(appName)}/configs`

export const appsService = {
  readApps: async (): Promise<ApiResponse<AppDto>> => apiHelperCore.get<ApiResponse<AppDto>>('/v2/apps'),

  /** With decrypted, the backend returns the values of encrypted configurations decrypted. */
  readConfigs: async (appName: string, decrypted = false): Promise<ApiResponse<ConfigDto>> =>
    apiHelperCore.get<ApiResponse<ConfigDto>>(configsUrl(appName), decrypted ? { decrypted: true } : undefined),

  createConfig: async (appName: string, request: ConfigUpsertRequest): Promise<ApiResponse<ConfigDto>> =>
    apiHelperCore.post<ApiResponse<ConfigDto>>(configsUrl(appName), request),

  updateConfig: async (appName: string, id: string, request: ConfigUpsertRequest): Promise<ApiResponse<ConfigDto>> =>
    apiHelperCore.put<ApiResponse<ConfigDto>>(`${configsUrl(appName)}/${id}`, request),

  deleteConfig: async (appName: string, id: string): Promise<ApiResponse<ConfigDto>> =>
    apiHelperCore.delete<ApiResponse<ConfigDto>>(`${configsUrl(appName)}/${id}`),
}
