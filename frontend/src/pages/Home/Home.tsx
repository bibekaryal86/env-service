import { Add, Refresh, Search } from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Divider,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { AppNameSchema, type ConfigDto, type ConfigUpsertRequest, permissions } from 'env-service-common'
import React, { useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { AppPicker } from './AppPicker.tsx'
import { ConfigDialog } from './ConfigDialog.tsx'
import { ConfigTable } from './ConfigTable.tsx'
import { DeleteDialog } from './DeleteDialog.tsx'
import { NewAppDialog } from './NewAppDialog.tsx'

import { PageLayout } from '@/components'
import { APP_SEARCH_PARAM } from '@/constants'
import {
  useCreateConfig,
  useDeleteConfig,
  useFetchDecryptedConfigs,
  useReadApps,
  useReadConfigs,
  useUpdateConfig,
} from '@/queries'
import { useAlertStore, useConfigStore } from '@/stores'
import { matchesSearch, useHasPermission } from '@/utils'

type DialogState =
  | { type: 'newApp' }
  | { type: 'create' }
  | { type: 'edit'; config: ConfigDto; valuesHidden?: boolean }
  | { type: 'delete'; config: ConfigDto }
  | null

export const Home: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const [dialog, setDialog] = useState<DialogState>(null)
  const { showAlert } = useAlertStore()
  const { showValues, setShowValues, search, setSearch } = useConfigStore()
  // Decrypting is asked for each time, and not kept across reloads
  const [showDecrypted, setShowDecrypted] = useState(false)

  const canRead = useHasPermission(permissions.configs.read)
  const canCreate = useHasPermission(permissions.configs.create)
  const canUpdate = useHasPermission(permissions.configs.update)
  const canDelete = useHasPermission(permissions.configs.delete)
  const canDecrypt = useHasPermission(permissions.configs.decrypt)

  // The selected app is in the URL, so that the page can be reloaded or shared. A name that cannot be an app is ignored.
  const parsedAppName = AppNameSchema.safeParse(searchParams.get(APP_SEARCH_PARAM) ?? '')
  const appName = parsedAppName.success ? parsedAppName.data : null

  const appsQuery = useReadApps(canRead)
  const configsQuery = useReadConfigs(appName, canRead)
  const hasEncrypted = (configsQuery.data ?? []).some((config) => config.isEncrypted)
  const isDecrypting = canDecrypt && showValues && showDecrypted && hasEncrypted
  const decryptedQuery = useReadConfigs(appName, canRead && isDecrypting, true)
  const fetchDecryptedConfigs = useFetchDecryptedConfigs()
  const createConfig = useCreateConfig()
  const updateConfig = useUpdateConfig()
  const deleteConfig = useDeleteConfig()

  const apps = appsQuery.data ?? []
  // if decrypting fails, the API helpers show why, and the stored values stay on screen
  const shownQuery = isDecrypting && !decryptedQuery.isError ? decryptedQuery : configsQuery
  const configs = appName ? (shownQuery.data ?? []) : []
  const visibleConfigs = configs.filter((config) => matchesSearch(config, search))

  const selectApp = (name: string | null) => {
    setSearch('')
    setShowDecrypted(false)
    setSearchParams(name ? { [APP_SEARCH_PARAM]: name } : {})
  }

  const closeDialog = () => setDialog(null)

  // The form needs the plain values of an encrypted configuration: saving encrypts them again
  const handleEdit = (config: ConfigDto) => {
    if (!appName) return
    if (!config.isEncrypted || isDecrypting) {
      setDialog({ type: 'edit', config })
      return
    }
    // without the plain values, the form starts with them blank, to be entered again
    if (!canDecrypt) {
      setDialog({ type: 'edit', config, valuesHidden: true })
      return
    }
    void (async () => {
      try {
        const decrypted = (await fetchDecryptedConfigs(appName)).find((c) => c.id === config.id)
        if (decrypted) setDialog({ type: 'edit', config: decrypted })
      } catch {
        // API helpers display the backend or fallback error message.
      }
    })()
  }

  const handleSave = (request: ConfigUpsertRequest) => {
    if (!appName || !dialog) return
    void (async () => {
      try {
        if (dialog.type === 'edit') {
          await updateConfig.mutateAsync({ appName, id: dialog.config.id, request })
          showAlert('success', `Saved ${request.name}`)
        } else {
          await createConfig.mutateAsync({ appName, request })
          showAlert('success', `Added ${request.name} to ${appName}`)
        }
        closeDialog()
      } catch {
        // API helpers display the backend or fallback error message, and the dialog stays open to fix it
      }
    })()
  }

  const handleDelete = (config: ConfigDto) => {
    if (!appName) return
    void (async () => {
      try {
        await deleteConfig.mutateAsync({ appName, id: config.id })
        showAlert('success', `Deleted ${config.name} from ${appName}`)
        closeDialog()
      } catch {
        // API helpers display the backend or fallback error message.
      }
    })()
  }

  if (!canRead) {
    return (
      <PageLayout>
        <Alert severity='warning'>You do not have permission to view configurations.</Alert>
      </PageLayout>
    )
  }

  const otherNames = (except?: ConfigDto) => configs.filter((c) => c.id !== except?.id).map((c) => c.name)

  return (
    <PageLayout>
      <Typography variant='h5' component='h1' gutterBottom>
        Environment Configurations
      </Typography>
      <Typography variant='body2' color='text.secondary' sx={{ mb: 3 }}>
        Pick an app to see, add, edit and delete its configurations.
      </Typography>

      <AppPicker
        apps={apps}
        appName={appName}
        isLoading={appsQuery.isLoading}
        canCreate={canCreate}
        onSelect={selectApp}
        onNewApp={() => setDialog({ type: 'newApp' })}
      />

      <Divider sx={{ my: 3 }} />

      {!appName ? (
        <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
          <Typography>
            {appsQuery.isLoading
              ? 'Loading apps...'
              : apps.length > 0
                ? `Select one of the ${apps.length} apps to see its configurations.`
                : 'There are no apps yet.'}
          </Typography>
        </Box>
      ) : (
        <>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' }, mb: 2 }}>
            <TextField
              size='small'
              placeholder='Filter by name'
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position='start'>
                      <Search fontSize='small' />
                    </InputAdornment>
                  ),
                },
                htmlInput: { 'aria-label': 'Filter by name' },
              }}
              sx={{ width: { xs: '100%', sm: 260 } }}
            />
            <FormControlLabel
              control={<Switch checked={showValues} onChange={(e) => setShowValues(e.target.checked)} />}
              label='Show values'
            />
            {canDecrypt && showValues && hasEncrypted && (
              <FormControlLabel
                control={<Switch checked={showDecrypted} onChange={(e) => setShowDecrypted(e.target.checked)} />}
                label='Decrypt encrypted values'
              />
            )}
            <Box sx={{ flexGrow: 1 }} />
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
              <Tooltip title='Refresh'>
                <IconButton aria-label='Refresh' onClick={() => void shownQuery.refetch()}>
                  <Refresh />
                </IconButton>
              </Tooltip>
              {canCreate && (
                <Button variant='contained' startIcon={<Add />} onClick={() => setDialog({ type: 'create' })}>
                  Add configuration
                </Button>
              )}
            </Stack>
          </Stack>

          {shownQuery.isLoading ? (
            <Typography color='text.secondary'>Loading configurations...</Typography>
          ) : configs.length === 0 ? (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
              <Typography>{appName} has no configurations yet.</Typography>
            </Box>
          ) : visibleConfigs.length === 0 ? (
            <Typography color='text.secondary'>No configuration name contains &quot;{search}&quot;.</Typography>
          ) : (
            <>
              <ConfigTable
                configs={visibleConfigs}
                showValues={showValues}
                canUpdate={canUpdate}
                canDelete={canDelete}
                onEdit={handleEdit}
                onDelete={(config) => setDialog({ type: 'delete', config })}
              />
              <Typography variant='caption' color='text.secondary' sx={{ mt: 1 }}>
                {visibleConfigs.length === configs.length
                  ? `${configs.length} configuration${configs.length === 1 ? '' : 's'}`
                  : `${visibleConfigs.length} of ${configs.length} configurations`}
              </Typography>
            </>
          )}
        </>
      )}

      {dialog?.type === 'newApp' && (
        <NewAppDialog
          onClose={closeDialog}
          onSubmit={(name) => {
            selectApp(name)
            // a new app can only be saved with its first configuration, so ask for it straight away
            setDialog(apps.some((app) => app.name === name) ? null : { type: 'create' })
          }}
        />
      )}

      {appName && (dialog?.type === 'create' || dialog?.type === 'edit') && (
        <ConfigDialog
          appName={appName}
          config={dialog.type === 'edit' ? dialog.config : null}
          valuesHidden={dialog.type === 'edit' && dialog.valuesHidden === true}
          otherNames={otherNames(dialog.type === 'edit' ? dialog.config : undefined)}
          isSaving={createConfig.isPending || updateConfig.isPending}
          onClose={closeDialog}
          onSubmit={handleSave}
        />
      )}

      {appName && dialog?.type === 'delete' && (
        <DeleteDialog
          appName={appName}
          config={dialog.config}
          isLast={configs.length === 1}
          isDeleting={deleteConfig.isPending}
          onClose={closeDialog}
          onConfirm={() => handleDelete(dialog.config)}
        />
      )}
    </PageLayout>
  )
}
