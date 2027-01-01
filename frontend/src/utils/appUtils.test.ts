import { describe, expect, it } from 'vitest'

import {
  configToForm,
  emptyConfigForm,
  formToRequest,
  getValueType,
  matchesSearch,
  validateConfigForm,
} from './appUtils'

const config = (
  values: Partial<{
    stringValue: string | null
    listValue: string[] | null
    mapValue: Record<string, string> | null
    isEncrypted: boolean
  }>,
) => ({
  id: '1',
  name: 'n',
  stringValue: null,
  listValue: null,
  mapValue: null,
  isEncrypted: false,
  ...values,
})

describe('getValueType', () => {
  it('takes the first value that is filled in', () => {
    expect(getValueType(config({ stringValue: 'x' }))).toBe('string')
    expect(getValueType(config({ listValue: ['x'] }))).toBe('list')
    expect(getValueType(config({ mapValue: { a: 'b' } }))).toBe('map')
    expect(getValueType(config({ stringValue: '', listValue: [], mapValue: { a: 'b' } }))).toBe('map')
    expect(getValueType(config({}))).toBe('string')
  })
})

describe('configToForm and formToRequest', () => {
  it('round trip each type', () => {
    for (const values of [{ stringValue: 'x' }, { listValue: ['a', 'b'] }, { mapValue: { a: 'b' } }]) {
      const form = configToForm(config(values))
      expect(formToRequest(form)).toEqual({
        name: 'n',
        stringValue: null,
        listValue: null,
        mapValue: null,
        isEncrypted: false,
        ...values,
      })
    }
  })

  it('round trip isEncrypted', () => {
    expect(formToRequest(configToForm(config({ stringValue: 'x', isEncrypted: true })))).toMatchObject({
      isEncrypted: true,
    })
  })

  it('sends only the chosen value, trims the name and list items, and leaves out blank rows', () => {
    const form = {
      ...emptyConfigForm(),
      name: ' name ',
      valueType: 'list' as const,
      stringValue: 'left behind',
      listValue: [' a ', '', 'b'],
    }
    expect(formToRequest(form)).toEqual({
      name: 'name',
      stringValue: null,
      listValue: ['a', 'b'],
      mapValue: null,
      isEncrypted: false,
    })

    expect(
      formToRequest({
        ...form,
        valueType: 'map',
        mapValue: [
          { key: ' k ', value: ' v ' },
          { key: '', value: '' },
        ],
      }).mapValue,
    ).toEqual({ k: ' v ' })
  })
})

describe('validateConfigForm', () => {
  const valid = { ...emptyConfigForm(), name: 'n', stringValue: 'v' }

  it('accepts a valid form', () => {
    expect(validateConfigForm(valid)).toEqual({})
  })

  it('needs a name that the app does not have yet', () => {
    expect(validateConfigForm({ ...valid, name: ' ' }).name).toBe('Name is required')
    expect(validateConfigForm(valid, ['n']).name).toBe('This app already has a configuration with this name')
  })

  it('needs a value of the chosen type', () => {
    expect(validateConfigForm({ ...valid, stringValue: '  ' }).value).toBe('Enter a value')
    expect(validateConfigForm({ ...valid, valueType: 'list' }).value).toBe('Add at least one item')
    expect(validateConfigForm({ ...valid, valueType: 'map' }).value).toBe('Add at least one entry')
  })

  it('checks map keys', () => {
    const map = (...entries: [string, string][]) => ({
      ...valid,
      valueType: 'map' as const,
      mapValue: entries.map(([key, value]) => ({ key, value })),
    })
    expect(validateConfigForm(map(['', 'v'])).value).toBe('Every entry needs a key')
    expect(validateConfigForm(map(['k', '1'], [' k', '2'])).value).toBe('Keys must be unique')
    expect(validateConfigForm(map(['a.b', 'v'])).value).toContain('Map keys must not')
  })
})

describe('matchesSearch', () => {
  it('matches part of the name, ignoring case', () => {
    expect(matchesSearch(config({}), '')).toBe(true)
    expect(matchesSearch({ ...config({}), name: 'DB_PASSWORD' }, 'pass')).toBe(true)
    expect(matchesSearch({ ...config({}), name: 'DB_PASSWORD' }, 'url')).toBe(false)
  })
})
