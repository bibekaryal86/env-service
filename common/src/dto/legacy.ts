import { z } from 'zod'

import { ConfigDtoSchema } from './configs.ts'

/**
 * The response of the old Spring Boot env-service, kept as it was for the apps that read
 * their configuration from GET /api/v1/{appName}: { envDetails: [...], errMsg: null }.
 * Fields added since, such as isEncrypted, are served by /api/v2 only.
 */
export const LegacyEnvDetailsSchema = ConfigDtoSchema.omit({ isEncrypted: true })
export type LegacyEnvDetails = z.infer<typeof LegacyEnvDetailsSchema>

export const LegacyEnvDetailsResponseSchema = z.object({
  envDetails: z.array(LegacyEnvDetailsSchema).nullable(),
  errMsg: z.string().nullable(),
})
export type LegacyEnvDetailsResponse = z.infer<typeof LegacyEnvDetailsResponseSchema>
