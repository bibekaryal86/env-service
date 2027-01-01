export const BASE_URL = '/api'
export const BASE_URL_AUTH = '/auth/api'
export const APP_ID = import.meta.env.VITE_ENVSVC_APPID || '0'
export const COMMON_HEADERS = {
  'Content-Type': 'application/json',
  'x-auth-appid': APP_ID,
}

export const INVALID_SESSION = 'Your session has expired. Please log in again.'
export const ACCESS_TOKEN_KEY = 'access_token'

export const APP_TITLE = 'Env Mgmt System'
export const APP_TITLE_SHORT = 'Env'

/** The search parameter that holds the selected app, so that a page can be reloaded or shared. */
export const APP_SEARCH_PARAM = 'app'

export const MASKED_VALUE = '••••••••'

export const VALUE_TYPE_LABELS = {
  string: 'Text',
  list: 'List',
  map: 'Map',
} as const

// Theme Constants
export const THEME_MODES = {
  LIGHT: 'light',
  DARK: 'dark',
} as const

export type ThemeMode = (typeof THEME_MODES)[keyof typeof THEME_MODES]

// Color Constants
export const COLORS = {
  PRIMARY: {
    LIGHT: '#1976d2',
    DARK: '#90caf9',
  },
  SECONDARY: {
    LIGHT: '#dc004e',
    DARK: '#f48fb1',
  },
  BACKGROUND: {
    LIGHT: '#ffffff',
    DARK: '#121212',
    PAPER_LIGHT: '#ffffff',
    PAPER_DARK: '#1e1e1e',
  },
  APP_BAR: {
    LIGHT: '#1976d2',
    DARK: '#0d47a1',
  },
  ACCENT: {
    YELLOW: '#ffeb3b',
  },
} as const

// Storage Constants
export const STORAGE_KEYS = {
  THEME: 'theme-storage',
  CONFIG: 'config-storage',
} as const

// Animation Constants
export const ANIMATION = {
  DURATION: {
    SHORT: '0.3s',
    MEDIUM: '0.5s',
    LONG: '1s',
  },
} as const

// Z-Index Constants
export const Z_INDEX = {
  SPINNER: 5555,
} as const
