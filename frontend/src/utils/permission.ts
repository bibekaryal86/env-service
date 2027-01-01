import { useAuthStore } from '@/stores'

export const useHasPermission = (permissionName: string): boolean =>
  useAuthStore((state) => {
    const auth = state.authToken
    return (
      !!auth &&
      (auth.isSuperUser || (auth.permissions ?? []).some((permission) => permission.permissionName === permissionName))
    )
  })
