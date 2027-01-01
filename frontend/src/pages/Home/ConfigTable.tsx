import { Delete, Edit, Lock } from '@mui/icons-material'
import {
  Box,
  Chip,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material'
import type { ConfigDto } from 'env-service-common'
import React from 'react'

import { ConfigValue } from './ConfigValue.tsx'

import { VALUE_TYPE_LABELS } from '@/constants'
import { useMobileStore } from '@/stores'
import { getValueType } from '@/utils'

interface ConfigTableProps {
  configs: ConfigDto[]
  showValues: boolean
  canUpdate: boolean
  canDelete: boolean
  onEdit: (config: ConfigDto) => void
  onDelete: (config: ConfigDto) => void
}

export const ConfigTable: React.FC<ConfigTableProps> = ({
  configs,
  showValues,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
}) => {
  const hasActions = canUpdate || canDelete

  const encrypted = (config: ConfigDto) =>
    config.isEncrypted && (
      <Tooltip title='Encrypted'>
        <Lock fontSize='small' color='action' aria-label='Encrypted' sx={{ verticalAlign: 'middle' }} />
      </Tooltip>
    )
  const { isMobile } = useMobileStore()

  const actions = (config: ConfigDto) => (
    <>
      {canUpdate && (
        <Tooltip title='Edit'>
          <IconButton size='small' aria-label={`Edit ${config.name}`} onClick={() => onEdit(config)}>
            <Edit fontSize='small' />
          </IconButton>
        </Tooltip>
      )}
      {canDelete && (
        <Tooltip title='Delete'>
          <IconButton size='small' color='error' aria-label={`Delete ${config.name}`} onClick={() => onDelete(config)}>
            <Delete fontSize='small' />
          </IconButton>
        </Tooltip>
      )}
    </>
  )

  // A table has no room for its columns on a phone, so each configuration is a card
  if (isMobile) {
    return (
      <Stack spacing={1.5} aria-label='Configurations' role='list'>
        {configs.map((config) => (
          <Paper key={config.id} variant='outlined' sx={{ p: 1.5 }} role='listitem'>
            <Stack direction='row' spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
              <Typography sx={{ fontFamily: 'monospace', fontWeight: 600, overflowWrap: 'anywhere', flexGrow: 1 }}>
                {config.name}
              </Typography>
              {encrypted(config)}
              <Chip size='small' variant='outlined' label={VALUE_TYPE_LABELS[getValueType(config)]} />
              {hasActions && <Box sx={{ whiteSpace: 'nowrap' }}>{actions(config)}</Box>}
            </Stack>
            <ConfigValue config={config} showValues={showValues} />
          </Paper>
        ))}
      </Stack>
    )
  }

  return (
    <TableContainer>
      <Table size='small' aria-label='Configurations'>
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: '30%' }}>Name</TableCell>
            <TableCell sx={{ width: 90 }}>Type</TableCell>
            <TableCell>Value</TableCell>
            {hasActions && (
              <TableCell align='right' sx={{ width: 110 }}>
                Actions
              </TableCell>
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {configs.map((config) => (
            <TableRow key={config.id} hover sx={{ verticalAlign: 'top' }}>
              <TableCell>
                <Stack direction='row' spacing={0.75} sx={{ alignItems: 'center' }}>
                  <Typography sx={{ fontFamily: 'monospace', fontWeight: 600, overflowWrap: 'anywhere' }}>
                    {config.name}
                  </Typography>
                  {encrypted(config)}
                </Stack>
              </TableCell>
              <TableCell>
                <Chip size='small' variant='outlined' label={VALUE_TYPE_LABELS[getValueType(config)]} />
              </TableCell>
              <TableCell>
                <ConfigValue config={config} showValues={showValues} />
              </TableCell>
              {hasActions && (
                <TableCell align='right' sx={{ whiteSpace: 'nowrap' }}>
                  {actions(config)}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  )
}
