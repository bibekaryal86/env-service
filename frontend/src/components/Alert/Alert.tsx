import MuiAlert, { type AlertProps } from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'
import Stack from '@mui/material/Stack'
import React, { forwardRef } from 'react'

import { INVALID_SESSION } from '@/constants'
import { useAlertStore } from '@/stores'

const Alerts = forwardRef<HTMLDivElement, AlertProps>(function Alert(props, ref) {
  return <MuiAlert elevation={6} ref={ref} variant='filled' {...props} />
})

export const Alert: React.FC = () => {
  const { isOpen, messageType, messageText, messageId, resetAlertState } = useAlertStore()

  const autoHideDuration = messageText === INVALID_SESSION ? 1000000 : 10000

  return isOpen && messageType && messageText ? (
    <Stack spacing={2} sx={{ width: '100%' }}>
      <Snackbar
        key={messageId} // so that each message gets its full time, not what was left for the one it replaces
        open={isOpen}
        autoHideDuration={autoHideDuration}
        onClose={resetAlertState}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alerts onClose={resetAlertState} severity={messageType} sx={{ width: '100%' }}>
          {messageText}
        </Alerts>
      </Snackbar>
    </Stack>
  ) : null
}
