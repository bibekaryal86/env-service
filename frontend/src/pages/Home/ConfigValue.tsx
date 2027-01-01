import { Box, Chip, Stack, Typography } from '@mui/material'
import type { ConfigDto } from 'env-service-common'
import React from 'react'

import { MASKED_VALUE } from '@/constants'

const mono = { fontFamily: 'monospace', fontSize: '0.85rem' }

interface ConfigValueProps {
  config: ConfigDto
  showValues: boolean
}

/** Shows every value the configuration has. Configurations saved by the old env-service may have more than one. */
export const ConfigValue: React.FC<ConfigValueProps> = ({ config, showValues }) => {
  const mask = (value: string) => (showValues ? value : MASKED_VALUE)
  const listValue = config.listValue ?? []
  const mapEntries = Object.entries(config.mapValue ?? {})

  return (
    <Stack spacing={1}>
      {config.stringValue !== null && config.stringValue !== '' && (
        <Typography sx={{ ...mono, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
          {mask(config.stringValue)}
        </Typography>
      )}

      {listValue.length > 0 && (
        <Stack direction='row' sx={{ flexWrap: 'wrap', gap: 0.5 }}>
          {listValue.map((item, i) => (
            <Chip key={i} size='small' label={mask(item)} sx={{ ...mono, maxWidth: '100%' }} />
          ))}
        </Stack>
      )}

      {mapEntries.length > 0 && (
        <Box
          component='dl'
          sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.5, m: 0 }}
        >
          {mapEntries.map(([key, value]) => (
            <React.Fragment key={key}>
              <Box component='dt' sx={{ ...mono, fontWeight: 600 }}>
                {key}
              </Box>
              <Box component='dd' sx={{ ...mono, m: 0, wordBreak: 'break-all' }}>
                {mask(value)}
              </Box>
            </React.Fragment>
          ))}
        </Box>
      )}
    </Stack>
  )
}
