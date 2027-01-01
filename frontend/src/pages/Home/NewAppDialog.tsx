import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, TextField } from '@mui/material'
import { AppNameSchema } from 'env-service-common'
import React, { useState } from 'react'

interface NewAppDialogProps {
  onClose: () => void
  onSubmit: (appName: string) => void
}

export const NewAppDialog: React.FC<NewAppDialogProps> = ({ onClose, onSubmit }) => {
  const [appName, setAppName] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    const parsed = AppNameSchema.safeParse(appName)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid app name')
      return
    }
    onSubmit(parsed.data)
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth='xs'>
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle>New app</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            The app is saved with its first configuration. Use the name the app asks env-service for.
          </DialogContentText>
          <TextField
            fullWidth
            required
            label='App name'
            value={appName}
            onChange={(e) => {
              setAppName(e.target.value)
              setError('')
            }}
            error={!!error}
            helperText={error || 'Letters, numbers, hyphens and underscores'}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type='submit' variant='contained'>
            Continue
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
