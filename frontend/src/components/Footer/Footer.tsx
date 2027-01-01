import { Box, Typography, Paper } from '@mui/material'
import React from 'react'

import { COLORS, THEME_MODES } from '@/constants'
import { useThemeStore } from '@/stores'

export const Footer: React.FC = () => {
  const { mode } = useThemeStore()
  const currentYear = new Date().getFullYear()

  return (
    <Paper
      sx={{
        marginTop: 'auto',
        padding: 2,
        borderRadius: 0,
        backgroundColor: mode === THEME_MODES.LIGHT ? COLORS.BACKGROUND.LIGHT : COLORS.BACKGROUND.DARK,
      }}
      elevation={1}
    >
      <Box sx={{ textAlign: 'center' }}>
        <Typography variant='body2' color='text.secondary'>
          &copy; {currentYear} Bibek Aryal
        </Typography>
        <Typography variant='caption' color='text.secondary' sx={{ mt: 0.5, display: 'block' }}>
          Env Mgmt System
        </Typography>
      </Box>
    </Paper>
  )
}
