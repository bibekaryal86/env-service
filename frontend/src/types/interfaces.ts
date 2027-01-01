import { type AxiosRequestConfig } from 'axios'
import type { AuthToken, ResponseMetadata } from 'env-service-common'

// Utils
export interface RequestConfig extends AxiosRequestConfig {
  showSpinner?: boolean
  showError?: boolean
  noAuth?: boolean
  withCredentials?: boolean
  _retryCount?: number
}

// Auth Service
export interface ProfilePasswordRequest {
  email: string
  password: string
}

export interface ProfilePasswordTokenResponse {
  accessToken: string | null
  authToken: AuthToken | null
  responseMetadata: ResponseMetadata
}
