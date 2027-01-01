import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material'
import type { ConfigDto } from 'env-service-common'
import React from 'react'

interface DeleteDialogProps {
  appName: string
  config: ConfigDto
  isLast: boolean
  isDeleting: boolean
  onClose: () => void
  onConfirm: () => void
}

export const DeleteDialog: React.FC<DeleteDialogProps> = ({
  appName,
  config,
  isLast,
  isDeleting,
  onClose,
  onConfirm,
}) => (
  <Dialog open onClose={onClose} fullWidth maxWidth='xs'>
    <DialogTitle>Delete configuration</DialogTitle>
    <DialogContent>
      <DialogContentText>
        Delete <strong>{config.name}</strong> from <strong>{appName}</strong>? This cannot be undone.
      </DialogContentText>
      {isLast && (
        <DialogContentText sx={{ mt: 2 }}>
          It is the last configuration of {appName}, so the app is removed from the list too.
        </DialogContentText>
      )}
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose} disabled={isDeleting}>
        Cancel
      </Button>
      <Button onClick={onConfirm} color='error' variant='contained' disabled={isDeleting}>
        Delete
      </Button>
    </DialogActions>
  </Dialog>
)
