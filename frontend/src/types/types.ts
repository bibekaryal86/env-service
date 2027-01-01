import type { ConfigValueType } from 'env-service-common'

export type FormErrors = Record<string, string>

export type MapEntryDraft = { key: string; value: string }

/** What the configuration form holds. The value of each type is kept, so switching type loses nothing typed. */
export type ConfigFormValues = {
  name: string
  valueType: ConfigValueType
  stringValue: string
  listValue: string[]
  mapValue: MapEntryDraft[]
  isEncrypted: boolean
}
