const configs = {
  create: 'ENVSVC_CONFIG_CREATE',
  read: 'ENVSVC_CONFIG_READ',
  update: 'ENVSVC_CONFIG_UPDATE',
  delete: 'ENVSVC_CONFIG_DELETE',
  /** Reading encrypted values decrypted. Saving a value encrypted needs only create or update. */
  decrypt: 'ENVSVC_CONFIG_DECRYPT',
} as const

export const permissions = {
  configs,
} as const
