import axios, { AxiosError, type AxiosInstance, type AxiosResponse } from 'axios'

import { APP_ID, BASE_URL, BASE_URL_AUTH, COMMON_HEADERS } from '@/constants'
import { getAccessToken, useAlertStore, useAuthStore, useSpinnerStore } from '@/stores'
import type { RequestConfig } from '@/types'

let refreshPromise: Promise<boolean> | null = null

const getRefreshPromise = (): Promise<boolean> => {
  if (!refreshPromise) {
    refreshPromise = useAuthStore
      .getState()
      .refreshTokens()
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

const REQUEST_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\s+/i

const extractServerMessage = (status: number, errMsg: unknown): string => {
  if (status === 401 || status === 403 || status >= 500 || typeof errMsg !== 'string') return ''
  return errMsg.replace(REQUEST_ID, '').trim()
}

export const extractAxiosErrorMessage = (error: AxiosError | unknown): string => {
  if (error) {
    if (axios.isAxiosError(error)) {
      if (error.response) {
        if (error.response?.data?.responseMetadata?.responseStatusInfo?.errMsg) {
          return error.response?.data?.responseMetadata?.responseStatusInfo?.errMsg
        }

        const status = error.response.status
        const serverMessage = extractServerMessage(status, error.response.data?.metadata?.responseStatusInfo?.errMsg)
        if (serverMessage) return serverMessage

        switch (status) {
          case 401:
            return 'Unauthorized - Please login again'
          case 403:
            return 'Forbidden - You do not have permission'
          case 404:
            return 'Resource not found'
          case 500:
            return 'Server error - Please try again later'
          case 502:
            return 'Bad gateway - Service temporarily unavailable'
          case 503:
            return 'Service unavailable - Please try again later'
          case 504:
            return 'Gateway timeout - Service took too long to respond'
        }

        if (status >= 400 && status < 500) {
          return 'Client error - Please check your request'
        }

        if (status >= 500) {
          return 'Server error - Please try again later'
        }
      } else if (error.request) {
        return 'Network error - Please check your connection'
      }
    }
  }
  return 'An unexpected error occurred'
}

const createAxiosInstance = (baseUrl: string): AxiosInstance => {
  const instance = axios.create({
    paramsSerializer: { indexes: null }, // lists as `a=1&a=2`: the server ignores the default `a[]=1`
    baseURL: baseUrl,
    headers: COMMON_HEADERS,
    timeout: 15000,
  })

  instance.interceptors.request.use(
    (config) => {
      const requestConfig = config as RequestConfig
      config.headers = config.headers ?? {}
      if (config.withCredentials) {
        config.withCredentials = true
      }

      const noAuth = requestConfig.noAuth ?? false

      if (!noAuth) {
        const token = getAccessToken()
        if (token) {
          ;(config.headers as Record<string, string>).Authorization = `Bearer ${token}`
        }
      }

      const showSpinner = requestConfig.showSpinner ?? true
      if (showSpinner) {
        useSpinnerStore.getState().showSpinner()
      }

      return config
    },
    (error) => {
      useSpinnerStore.getState().hideSpinner()
      return Promise.reject(error)
    },
  )

  instance.interceptors.response.use(
    (response) => {
      useSpinnerStore.getState().hideSpinner()
      return response
    },
    async (error: AxiosError) => {
      useSpinnerStore.getState().hideSpinner()

      const responseStatus = error.response?.status || 0
      const requestUrl = error.config?.url || ''
      console.log(`Error RequestUrl: ${requestUrl}, Response: ${responseStatus}`)

      const originalRequest = error.config as RequestConfig
      const noAuth = originalRequest.noAuth ?? false
      if (!originalRequest._retryCount) {
        originalRequest._retryCount = 0
      }

      if (
        originalRequest._retryCount < 2 &&
        responseStatus &&
        requestUrl &&
        responseStatus === 401 &&
        !noAuth &&
        !(requestUrl.endsWith('logout') || requestUrl.endsWith('refresh'))
      ) {
        originalRequest._retryCount += 1
        console.log('Access token expired, attempting refresh...')
        const refreshSuccess = await getRefreshPromise()

        if (refreshSuccess) {
          // Inject new token
          const newToken = getAccessToken()
          originalRequest.headers = originalRequest.headers ?? {}
          if (newToken) {
            ;(originalRequest.headers as Record<string, string>).Authorization = `Bearer ${newToken}`
          }

          // Retry the original request
          return instance.request(originalRequest)
        }
      }

      return Promise.reject(error)
    },
  )

  return instance
}

const axiosInstanceCore = createAxiosInstance(BASE_URL)
const axiosInstanceAuth = createAxiosInstance(BASE_URL_AUTH)

class ApiHelper {
  private readonly axiosInstance: AxiosInstance

  constructor(instance: AxiosInstance) {
    this.axiosInstance = instance
  }

  private async request<T>(config: RequestConfig): Promise<T> {
    const { ...axiosConfig } = config

    try {
      if (config.showSpinner) {
        useSpinnerStore.getState().showSpinner()
      }

      if (axiosConfig.url?.includes('{platformId}')) {
        axiosConfig.url = axiosConfig.url.replace('{platformId}', APP_ID)
      }

      const response: AxiosResponse<T> = await this.axiosInstance(axiosConfig)

      return response.data
    } catch (error) {
      const showError = config.showError !== false
      if (showError) {
        const { showAlert } = useAlertStore.getState()
        const errorMessage = extractAxiosErrorMessage(error)
        showAlert('error', errorMessage)
      }
      throw error
    } finally {
      useSpinnerStore.getState().hideSpinner()
    }
  }

  async get<T, P = Record<string, unknown>>(url: string, params?: P, config: RequestConfig = {}): Promise<T> {
    return this.request<T>({
      method: 'GET',
      url,
      params,
      ...config,
    })
  }

  async post<T>(url: string, data?: unknown, config: RequestConfig = {}): Promise<T> {
    return this.request<T>({
      method: 'POST',
      url,
      data,
      ...config,
    })
  }

  async put<T>(url: string, data?: unknown, config: RequestConfig = {}): Promise<T> {
    return this.request<T>({
      method: 'PUT',
      url,
      data,
      ...config,
    })
  }

  async patch<T>(url: string, data?: unknown, config: RequestConfig = {}): Promise<T> {
    return this.request<T>({
      method: 'PATCH',
      url,
      data,
      ...config,
    })
  }

  async delete<T>(url: string, config: RequestConfig = {}): Promise<T> {
    return this.request<T>({
      method: 'DELETE',
      url,
      ...config,
    })
  }

  setBaseURL(baseURL: string): void {
    this.axiosInstance.defaults.baseURL = baseURL
  }
}

export const apiHelperCore = new ApiHelper(axiosInstanceCore)
export const apiHelperAuth = new ApiHelper(axiosInstanceAuth)
