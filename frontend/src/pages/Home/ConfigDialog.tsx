import { Add, Close } from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormHelperText,
  IconButton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { CONFIG_VALUE_TYPES, type ConfigDto, type ConfigUpsertRequest, type ConfigValueType } from 'env-service-common'
import React, { useState } from 'react'

import { VALUE_TYPE_LABELS } from '@/constants'
import type { ConfigFormValues, FormErrors, MapEntryDraft } from '@/types'
import { configToForm, emptyConfigForm, formToRequest, validateConfigForm } from '@/utils'

interface ConfigDialogProps {
  appName: string
  /** The configuration to edit; none to add one. */
  config: ConfigDto | null
  /** The values of an encrypted configuration the user may not decrypt: they start blank, to be entered again. */
  valuesHidden?: boolean
  /** Names of the app's other configurations, which this one may not take. */
  otherNames: string[]
  isSaving: boolean
  onClose: () => void
  onSubmit: (request: ConfigUpsertRequest) => void
}

const countValues = (config: ConfigDto) =>
  [
    config.stringValue,
    config.listValue?.length ? config.listValue : null,
    config.mapValue && Object.keys(config.mapValue).length ? config.mapValue : null,
  ].filter((v) => v !== null && v !== '').length

export const ConfigDialog: React.FC<ConfigDialogProps> = ({
  appName,
  config,
  valuesHidden = false,
  otherNames,
  isSaving,
  onClose,
  onSubmit,
}) => {
  const [form, setForm] = useState<ConfigFormValues>(() => {
    if (!config) return emptyConfigForm()
    const form = configToForm(config)
    if (!valuesHidden) return form
    // map keys are not encrypted, so they stay
    return {
      ...form,
      stringValue: '',
      listValue: form.listValue.map(() => ''),
      mapValue: form.mapValue.map(({ key }) => ({ key, value: '' })),
    }
  })
  const [errors, setErrors] = useState<FormErrors>({})
  const [isSubmitted, setIsSubmitted] = useState(false)

  const update = (changes: Partial<ConfigFormValues>) => {
    const next = { ...form, ...changes }
    setForm(next)
    if (isSubmitted) setErrors(validateConfigForm(next, otherNames))
  }

  const setListItem = (index: number, value: string) =>
    update({ listValue: form.listValue.map((item, i) => (i === index ? value : item)) })
  const removeListItem = (index: number) => {
    const listValue = form.listValue.filter((_, i) => i !== index)
    update({ listValue: listValue.length > 0 ? listValue : [''] })
  }

  const setMapEntry = (index: number, changes: Partial<MapEntryDraft>) =>
    update({ mapValue: form.mapValue.map((entry, i) => (i === index ? { ...entry, ...changes } : entry)) })
  const removeMapEntry = (index: number) => {
    const mapValue = form.mapValue.filter((_, i) => i !== index)
    update({ mapValue: mapValue.length > 0 ? mapValue : [{ key: '', value: '' }] })
  }

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    setIsSubmitted(true)
    const found = validateConfigForm(form, otherNames)
    setErrors(found)
    if (Object.keys(found).length === 0) onSubmit(formToRequest(form))
  }

  const hasOldValues = config !== null && countValues(config) > 1

  return (
    <Dialog open onClose={isSaving ? undefined : onClose} fullWidth maxWidth='sm'>
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle>
          {config ? 'Edit configuration' : 'Add configuration'}
          <Typography variant='body2' color='text.secondary'>
            {appName}
          </Typography>
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            {valuesHidden && (
              <Alert severity='info'>
                The values are encrypted and you may not decrypt them. Enter them again to save this configuration.
              </Alert>
            )}

            {hasOldValues && (
              <Alert severity='warning'>
                This configuration has more than one kind of value. Saving keeps only the{' '}
                {VALUE_TYPE_LABELS[form.valueType].toLowerCase()} value.
              </Alert>
            )}

            <TextField
              fullWidth
              required
              label='Name'
              value={form.name}
              onChange={(e) => update({ name: e.target.value })}
              error={!!errors.name}
              helperText={errors.name}
              slotProps={{ htmlInput: { style: { fontFamily: 'monospace' } } }}
            />

            <Box>
              <Typography variant='body2' color='text.secondary' id='value-type-label' sx={{ mb: 1 }}>
                Value type
              </Typography>
              <ToggleButtonGroup
                exclusive
                size='small'
                color='primary'
                value={form.valueType}
                onChange={(_e, valueType: ConfigValueType | null) => valueType && update({ valueType })}
                aria-labelledby='value-type-label'
              >
                {CONFIG_VALUE_TYPES.map((type) => (
                  <ToggleButton key={type} value={type} sx={{ px: 2, textTransform: 'none' }}>
                    {VALUE_TYPE_LABELS[type]}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Box>

            {form.valueType === 'string' && (
              <TextField
                fullWidth
                multiline
                minRows={2}
                label='Value'
                value={form.stringValue}
                onChange={(e) => update({ stringValue: e.target.value })}
                error={!!errors.value}
                slotProps={{ htmlInput: { style: { fontFamily: 'monospace' } } }}
              />
            )}

            {form.valueType === 'list' && (
              <Stack spacing={1}>
                {form.listValue.map((item, i) => (
                  <Stack key={i} direction='row' spacing={1} sx={{ alignItems: 'center' }}>
                    <TextField
                      fullWidth
                      size='small'
                      label={`Item ${i + 1}`}
                      value={item}
                      onChange={(e) => setListItem(i, e.target.value)}
                      slotProps={{ htmlInput: { style: { fontFamily: 'monospace' } } }}
                    />
                    <IconButton aria-label={`Remove item ${i + 1}`} onClick={() => removeListItem(i)}>
                      <Close fontSize='small' />
                    </IconButton>
                  </Stack>
                ))}
                <Button
                  size='small'
                  startIcon={<Add />}
                  onClick={() => update({ listValue: [...form.listValue, ''] })}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  Add item
                </Button>
              </Stack>
            )}

            {form.valueType === 'map' && (
              <Stack spacing={1}>
                {form.mapValue.map((entry, i) => (
                  <Stack key={i} direction='row' spacing={1} sx={{ alignItems: 'center' }}>
                    <TextField
                      size='small'
                      label={`Key ${i + 1}`}
                      value={entry.key}
                      onChange={(e) => setMapEntry(i, { key: e.target.value })}
                      sx={{ flex: 1 }}
                      slotProps={{ htmlInput: { style: { fontFamily: 'monospace' } } }}
                    />
                    <TextField
                      size='small'
                      label={`Value ${i + 1}`}
                      value={entry.value}
                      onChange={(e) => setMapEntry(i, { value: e.target.value })}
                      sx={{ flex: 1 }}
                      slotProps={{ htmlInput: { style: { fontFamily: 'monospace' } } }}
                    />
                    <IconButton aria-label={`Remove entry ${i + 1}`} onClick={() => removeMapEntry(i)}>
                      <Close fontSize='small' />
                    </IconButton>
                  </Stack>
                ))}
                <Button
                  size='small'
                  startIcon={<Add />}
                  onClick={() => update({ mapValue: [...form.mapValue, { key: '', value: '' }] })}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  Add entry
                </Button>
              </Stack>
            )}

            {errors.value && <FormHelperText error>{errors.value}</FormHelperText>}

            <Box>
              <FormControlLabel
                label='Encrypted'
                control={
                  <Checkbox checked={form.isEncrypted} onChange={(e) => update({ isEncrypted: e.target.checked })} />
                }
              />
              <FormHelperText sx={{ mt: 0 }}>Enter the plain value: it is encrypted before it is saved.</FormHelperText>
            </Box>
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type='submit' variant='contained' disabled={isSaving}>
            {config ? 'Save' : 'Add'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
