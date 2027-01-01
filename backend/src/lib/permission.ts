import type { Request } from 'express'

import { ForbiddenError, UnauthorizedError } from '@/errors'

export const checkPermission = (req: Request, isThrow: boolean, ...required: string[]): boolean => {
  const auth = req.auth
  if (!auth) throw new UnauthorizedError('Not authenticated...')

  const has = (p: string) => auth.isSuperUser || auth.permissions.some((permission) => permission.permissionName === p)
  const hasPermission = required.some(has)
  if (!hasPermission && isThrow) throw new ForbiddenError('Not authorized...')

  return hasPermission
}
