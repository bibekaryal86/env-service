import { type ConfigDto, type ConfigUpsertRequest, ConfigUpsertSchema, type ConfigValueType } from 'env-service-common'

import type { ConfigFormValues, FormErrors } from '@/types'

export const getNumber = (value: number | string | null | undefined): number =>
  value ? (isNaN(Number(value)) ? 0 : Number(value)) : 0

export const checkNumber = (value: number | string | null | undefined): boolean => getNumber(value) > 0

/** Which value a configuration holds. Old data may have more than one, the first filled in wins, as on screen. */
export const getValueType = (config: Pick<ConfigDto, 'stringValue' | 'listValue' | 'mapValue'>): ConfigValueType => {
  if (config.stringValue !== null && config.stringValue !== '') return 'string'
  if (config.listValue && config.listValue.length > 0) return 'list'
  if (config.mapValue && Object.keys(config.mapValue).length > 0) return 'map'
  return 'string'
}

export const emptyConfigForm = (): ConfigFormValues => ({
  name: '',
  valueType: 'string',
  stringValue: '',
  listValue: [''],
  mapValue: [{ key: '', value: '' }],
  isEncrypted: false,
})

export const configToForm = (config: ConfigDto): ConfigFormValues => {
  const listValue = config.listValue ?? []
  const mapEntries = Object.entries(config.mapValue ?? {}).map(([key, value]) => ({ key, value }))
  return {
    name: config.name,
    valueType: getValueType(config),
    stringValue: config.stringValue ?? '',
    listValue: listValue.length > 0 ? [...listValue] : [''],
    mapValue: mapEntries.length > 0 ? mapEntries : [{ key: '', value: '' }],
    isEncrypted: config.isEncrypted,
  }
}

/** Sends only the value of the chosen type, so the others are cleared. Blank list items and map rows are left out. */
export const formToRequest = (form: ConfigFormValues): ConfigUpsertRequest => {
  const request: ConfigUpsertRequest = {
    name: form.name.trim(),
    stringValue: null,
    listValue: null,
    mapValue: null,
    isEncrypted: form.isEncrypted,
  }
  switch (form.valueType) {
    case 'string':
      request.stringValue = form.stringValue
      break
    case 'list':
      request.listValue = form.listValue.map((item) => item.trim()).filter((item) => item.length > 0)
      break
    case 'map':
      request.mapValue = Object.fromEntries(
        form.mapValue
          .filter((entry) => entry.key.trim() !== '' || entry.value.trim() !== '')
          .map((entry) => [entry.key.trim(), entry.value]),
      )
      break
  }
  return request
}

const VALUE_ERROR: Record<ConfigValueType, string> = {
  string: 'Enter a value',
  list: 'Add at least one item',
  map: 'Add at least one entry',
}

/** Checks the form as the API will, with messages for the field at fault. Empty when the form can be sent. */
export const validateConfigForm = (form: ConfigFormValues, otherNames: string[] = []): FormErrors => {
  const errors: FormErrors = {}
  const name = form.name.trim()

  if (otherNames.includes(name)) errors.name = 'This app already has a configuration with this name'

  if (form.valueType === 'map') {
    const keys = form.mapValue.filter((e) => e.key.trim() !== '' || e.value.trim() !== '').map((e) => e.key.trim())
    if (keys.some((key) => key === '')) errors.value = 'Every entry needs a key'
    else if (new Set(keys).size !== keys.length) errors.value = 'Keys must be unique'
  }

  const parsed = ConfigUpsertSchema.safeParse(formToRequest(form))
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] === 'name' ? 'name' : 'value'
      errors[field] ??= field === 'value' && issue.path.length === 0 ? VALUE_ERROR[form.valueType] : issue.message
    }
  }
  return errors
}

export const matchesSearch = (config: ConfigDto, search: string): boolean => {
  const term = search.trim().toLowerCase()
  return term === '' || config.name.toLowerCase().includes(term)
}
