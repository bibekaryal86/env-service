import { z } from 'zod'

export const AuthTokenPlatformSchema = z.object({
  id: z.number(),
  platformName: z.string(),
})
export type AuthTokenPlatform = z.infer<typeof AuthTokenPlatformSchema>

export const AuthTokenProfileSchema = z.object({
  id: z.number(),
  email: z.string(),
})
export type AuthTokenProfile = z.infer<typeof AuthTokenProfileSchema>

export const AuthTokenRoleSchema = z.object({
  id: z.number(),
  roleName: z.string(),
})
export type AuthTokenRole = z.infer<typeof AuthTokenRoleSchema>

export const AuthTokenPermissionSchema = z.object({
  id: z.number(),
  permissionName: z.string(),
})
export type AuthTokenPermission = z.infer<typeof AuthTokenPermissionSchema>

export const AuthTokenSchema = z.object({
  platform: AuthTokenPlatformSchema,
  profile: AuthTokenProfileSchema,
  roles: z.array(AuthTokenRoleSchema),
  permissions: z.array(AuthTokenPermissionSchema),
  isSuperUser: z.boolean(),
})
export type AuthToken = z.infer<typeof AuthTokenSchema>
