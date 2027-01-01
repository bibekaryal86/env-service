import 'dotenv/config'
import { z } from 'zod'

import { NODE_ENV_PRODUCTION, NODE_ENV_SANDBOX } from '@/config/constants'

const envSchema = z.object({
  ENV_PORT: z.coerce.number().int().positive().default(7801),
  NODE_ENV: z.enum([NODE_ENV_SANDBOX, NODE_ENV_PRODUCTION]).default(NODE_ENV_SANDBOX),
  AUTH_API_BASE_URL: z.url('Must be a valid URL'),
  VITE_ENVSVC_APPID: z.coerce.number().int().positive(),
  AUTH_CACHE_TTL_MS: z.coerce.number().int().min(0).default(30000),
  ENVSVC_BASIC_USER: z.string('Must include basic auth user').min(1, 'Must include basic auth user'),
  ENVSVC_BASIC_PWD: z.string('Must include basic auth password').min(1, 'Must include basic auth password'),
  CORS_ORIGINS: z.string('Must include CORS Origins'),
  CORS_HEADERS: z.string('Must include CORS Headers'),
  CORS_METHODS: z.string('Must include CORS Methods'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  LOG_DIR: z.string().optional().default(''),
  LOG_BODY: z.stringbool().default(false),
  MONGO_URI: z.string('Must include MongoDB connection string').min(1, 'Must include MongoDB connection string'),
  MONGO_DB: z.string('Must include MongoDB database').min(1, 'Must include MongoDB database'),
  // The same three variables, with the same values, as the apps that decrypt their configuration
  SECRET_KEY: z.string('Must include secret key').min(1, 'Must include secret key'),
  SECRET_LENGTH: z.coerce
    .number('Must include secret length')
    .refine((n) => [16, 24, 32].includes(n), 'Secret length must be 16, 24 or 32 (bytes of an AES key)'),
  SECRET_ALGO1: z.literal('AES', 'Secret algorithm must be AES'),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('Invalid environment configuration:')
  console.error(JSON.stringify(z.treeifyError(parsed.error), null, 2))
  process.exit(1)
}

const config = parsed.data

// App Engine sets PORT and expects the app to listen on it, so it wins over ENV_PORT from the .env file
const runtimePort = process.env.PORT ? z.coerce.number().int().positive().parse(process.env.PORT) : undefined

const splitList = (value: string) =>
  value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)

export const env = Object.freeze({
  port: runtimePort ?? config.ENV_PORT,
  nodeEnv: config.NODE_ENV,
  isSandbox: config.NODE_ENV === NODE_ENV_SANDBOX,
  isProd: config.NODE_ENV === NODE_ENV_PRODUCTION,
  auth: {
    apiBaseUrl: config.AUTH_API_BASE_URL,
    appId: config.VITE_ENVSVC_APPID,
    cacheTtlMs: config.AUTH_CACHE_TTL_MS,
  },
  basicAuth: {
    user: config.ENVSVC_BASIC_USER,
    password: config.ENVSVC_BASIC_PWD,
  },
  cors: {
    origin: splitList(config.CORS_ORIGINS),
    methods: splitList(config.CORS_METHODS),
    allowedHeaders: splitList(config.CORS_HEADERS),
  },
  mongo: {
    uri: config.MONGO_URI,
    database: config.MONGO_DB,
  },
  log: { level: config.LOG_LEVEL, dir: config.LOG_DIR, body: config.LOG_BODY },
  secret: {
    key: config.SECRET_KEY,
    length: config.SECRET_LENGTH,
    algorithm: config.SECRET_ALGO1,
  },
})
