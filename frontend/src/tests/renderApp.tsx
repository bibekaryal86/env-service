import { configure, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { AuthToken } from 'env-service-common'
import { StrictMode } from 'react'

import App from '../App'

import { ACCESS_TOKEN_KEY } from '@/constants'
import { query } from '@/queries'
import { useAuthStore, useThemeStore } from '@/stores'
import { resetAllStores } from '@/stores'

// Page tests make real round trips (user events, MSW, axios, React Query, MUI transitions). The default one-second wait
// for findBy and waitFor is too tight when the whole suite runs in parallel. A longer wait costs time only on failure.
configure({ asyncUtilTimeout: 3000 })

// The app creates one shared QueryClient. Tests keep its defaults, except for retries, which would only slow errors down.
const originalQueryDefaults = query.getDefaultOptions()

interface SignInOptions {
  permissions?: string[]
  isSuperUser?: boolean
  email?: string
}

export const testAuthToken = ({
  permissions = [],
  isSuperUser = false,
  email = 'ada@example.com',
}: SignInOptions = {}) =>
  ({
    isSuperUser,
    permissions: permissions.map((permissionName) => ({ permissionName })),
    profile: { id: 7, email },
  }) as unknown as AuthToken

export const signIn = (options: SignInOptions = {}) => {
  localStorage.setItem(ACCESS_TOKEN_KEY, 'test-access-token')
  useAuthStore.setState({
    authToken: testAuthToken(options),
    isAuthenticated: true,
    isSuperUser: options.isSuperUser ?? false,
  })
}

const clearCookies = () => {
  for (const cookie of document.cookie.split('; ')) {
    const name = cookie.split('=')[0]
    if (name) document.cookie = `${name}=; expires=${new Date(0).toUTCString()}; path=/`
  }
}

// Call from beforeEach in every page test. Puts the shared app state back to a fresh visit.
export const resetApp = () => {
  resetAllStores() // alert, spinner and config stores, plus the query cache
  useAuthStore.setState(useAuthStore.getInitialState(), true)
  useThemeStore.setState(useThemeStore.getInitialState(), true)
  query.setDefaultOptions(originalQueryDefaults)
  localStorage.clear()
  sessionStorage.clear()
  clearCookies()
  window.history.pushState({}, '', '/')
}

// Renders the real <App /> in StrictMode, as main.tsx does (providers, theme, router, header, routes).
export function renderApp(
  route = '/',
  { signedIn = false, ...signInOptions }: SignInOptions & { signedIn?: boolean } = {},
) {
  query.setDefaultOptions({
    ...originalQueryDefaults,
    queries: { ...originalQueryDefaults.queries, retry: false },
    mutations: { ...originalQueryDefaults.mutations, retry: false },
  })
  if (signedIn) signIn(signInOptions)
  window.history.pushState({}, '', route)

  return {
    user: userEvent.setup(),
    ...render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  }
}
