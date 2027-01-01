import { BASE_URL, BASE_URL_AUTH } from '@/constants'

// MUST MATCH vite.config.ts -> test -> environmentOptions -> jsdom -> url
const TEST_ORIGIN = 'http://localhost:3000'

export const api = (path: string) => `${TEST_ORIGIN}${BASE_URL}${path}`
export const authApi = (path: string) => `${TEST_ORIGIN}${BASE_URL_AUTH}${path}`
