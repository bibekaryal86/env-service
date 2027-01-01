import { Brightness4, Brightness7, Logout } from '@mui/icons-material'
import { AppBar, Box, IconButton, Stack, Toolbar, Tooltip, Typography } from '@mui/material'
import React from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { ANIMATION, APP_TITLE, APP_TITLE_SHORT, THEME_MODES } from '@/constants'
import { useAlertStore, useAuthStore, useMobileStore, useThemeStore } from '@/stores'

const hoverSx = { '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.1)' } }

export const Header: React.FC = () => {
  const navigate = useNavigate()
  const { mode, toggleTheme } = useThemeStore()
  const { showAlert } = useAlertStore()
  const { authToken, isAuthenticated, logout } = useAuthStore()
  const { isMobile } = useMobileStore()

  const handleLogout = () => {
    void (async () => {
      if (isAuthenticated) {
        await logout()
        showAlert('success', 'Logged out successfully!')
        await navigate('/')
      }
    })()
  }

  const nextMode = mode === THEME_MODES.LIGHT ? THEME_MODES.DARK : THEME_MODES.LIGHT

  return (
    <AppBar position='static' elevation={2}>
      <Toolbar sx={{ minHeight: { xs: 56, sm: 64 } }}>
        <Typography
          variant={isMobile ? 'h6' : 'h5'}
          component={Link}
          to='/'
          sx={{ flexGrow: 1, textDecoration: 'none', color: 'inherit', fontWeight: 'bold' }}
        >
          {isMobile ? APP_TITLE_SHORT : APP_TITLE}
        </Typography>

        <Stack direction='row' spacing={1} sx={{ alignItems: 'center' }}>
          {isAuthenticated && !isMobile && authToken?.profile.email && (
            <Typography variant='body2' sx={{ mr: 1 }}>
              {authToken.profile.email}
            </Typography>
          )}

          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Tooltip title={`Switch to ${nextMode} mode`}>
              <IconButton
                onClick={toggleTheme}
                color='inherit'
                aria-label={`Switch to ${nextMode} mode`}
                sx={{ transition: `all ${ANIMATION.DURATION.SHORT} ease`, ...hoverSx }}
              >
                {mode === THEME_MODES.LIGHT ? <Brightness4 /> : <Brightness7 />}
              </IconButton>
            </Tooltip>

            {isAuthenticated && (
              <Tooltip title='Logout'>
                <IconButton onClick={handleLogout} color='inherit' aria-label='Logout' sx={hoverSx}>
                  <Logout />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        </Stack>
      </Toolbar>
    </AppBar>
  )
}
