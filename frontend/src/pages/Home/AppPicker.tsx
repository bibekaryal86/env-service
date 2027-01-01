import { Add } from '@mui/icons-material'
import { Autocomplete, Box, Button, Chip, Stack, TextField } from '@mui/material'
import type { AppDto } from 'env-service-common'
import React from 'react'

interface AppPickerProps {
  apps: AppDto[]
  appName: string | null
  isLoading: boolean
  canCreate: boolean
  onSelect: (appName: string | null) => void
  onNewApp: () => void
}

export const AppPicker: React.FC<AppPickerProps> = ({ apps, appName, isLoading, canCreate, onSelect, onNewApp }) => {
  // An app that has no configurations yet (just named, or its last one deleted) is not in the list, but stays selected
  const options =
    appName && !apps.some((app) => app.name === appName) ? [...apps, { name: appName, configCount: 0 }] : apps
  const value = options.find((app) => app.name === appName) ?? null

  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' } }}>
      <Autocomplete
        options={options}
        value={value}
        loading={isLoading}
        onChange={(_event, app) => onSelect(app?.name ?? null)}
        getOptionLabel={(app) => app.name}
        isOptionEqualToValue={(option, selected) => option.name === selected.name}
        renderOption={({ key, ...props }, app) => (
          <Box component='li' key={key} {...props} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
            <span>{app.name}</span>
            <Chip size='small' label={app.configCount === 0 ? 'new' : app.configCount} variant='outlined' />
          </Box>
        )}
        renderInput={(params) => <TextField {...params} label='App' placeholder='Select an app' />}
        sx={{ width: { xs: '100%', sm: 360 } }}
      />
      {canCreate && (
        <Button
          variant='outlined'
          startIcon={<Add />}
          onClick={onNewApp}
          sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }}
        >
          New app
        </Button>
      )}
    </Stack>
  )
}
