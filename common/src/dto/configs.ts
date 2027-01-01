import { z } from 'zod'

export const APP_NAME_MAX = 64
export const CONFIG_NAME_MAX = 100
export const APP_NAME_REGEX = /^[A-Za-z0-9_-]+$/
// MongoDB field names cannot contain dots or start with $, and map keys become field names
export const MAP_KEY_REGEX = /^[^.$][^.]*$/

export const AppNameSchema = z
  .string()
  .trim()
  .min(1, 'App name is required')
  .max(APP_NAME_MAX, `App name must be at most ${APP_NAME_MAX} characters`)
  .regex(APP_NAME_REGEX, 'App name may only contain letters, numbers, hyphens and underscores')
export type AppName = z.infer<typeof AppNameSchema>

export const ConfigIdSchema = z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid config id')

export const AppNameParamSchema = z.object({ appName: AppNameSchema })
export type AppNameParam = z.infer<typeof AppNameParamSchema>

export const ConfigParamsSchema = z.object({ appName: AppNameSchema, id: ConfigIdSchema })
export type ConfigParams = z.infer<typeof ConfigParamsSchema>

export const CONFIG_VALUE_TYPES = ['string', 'list', 'map'] as const
export const ConfigValueTypeSchema = z.enum(CONFIG_VALUE_TYPES)
export type ConfigValueType = z.infer<typeof ConfigValueTypeSchema>

export const ConfigNameSchema = z
  .string()
  .trim()
  .min(1, 'Name is required')
  .max(CONFIG_NAME_MAX, `Name must be at most ${CONFIG_NAME_MAX} characters`)

// Checked on the whole record: an error on the key schema itself only says "Invalid key in record"
export const ConfigMapValueSchema = z
  .record(z.string(), z.string())
  .refine((map) => Object.keys(map).every((key) => MAP_KEY_REGEX.test(key)), {
    message: 'Map keys must not be empty, contain dots or start with $',
  })

type ConfigValues = {
  stringValue?: string | null | undefined
  listValue?: string[] | null | undefined
  mapValue?: Record<string, string> | null | undefined
}

/** The same rule the old env-service used: at least one value must be filled in. */
export const hasConfigValue = (v: ConfigValues): boolean =>
  (v.stringValue ?? '').trim().length > 0 || (v.listValue ?? []).length > 0 || Object.keys(v.mapValue ?? {}).length > 0

/** Body of create and update. An update replaces the whole config, so a value left out is cleared. */
export const ConfigUpsertSchema = z
  .object({
    name: ConfigNameSchema,
    stringValue: z.string().nullish(),
    listValue: z.array(z.string()).nullish(),
    mapValue: ConfigMapValueSchema.nullish(),
    /** Values are always sent plain. When true, the service encrypts them before saving. Left out, it is false. */
    isEncrypted: z.boolean().optional(),
  })
  .refine(hasConfigValue, { message: 'One of stringValue, listValue or mapValue is required' })
export type ConfigUpsertRequest = z.infer<typeof ConfigUpsertSchema>

/** GET of an app's configurations. With decrypted=true, encrypted values are returned decrypted. */
export const ReadConfigsQuerySchema = z.object({ decrypted: z.stringbool().optional().default(false) })
export type ReadConfigsQuery = z.infer<typeof ReadConfigsQuerySchema>

export const ConfigDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  stringValue: z.string().nullable(),
  listValue: z.array(z.string()).nullable(),
  mapValue: z.record(z.string(), z.string()).nullable(),
  isEncrypted: z.boolean(),
})
export type ConfigDto = z.infer<typeof ConfigDtoSchema>

export const AppDtoSchema = z.object({
  name: z.string(),
  configCount: z.number().int().nonnegative(),
})
export type AppDto = z.infer<typeof AppDtoSchema>
