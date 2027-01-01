import type { AlertColor } from '@mui/material/Alert'
import { create } from 'zustand'
import { devtools } from 'zustand/middleware'

interface AlertState {
  isOpen: boolean
  messageType: AlertColor | null
  messageText: string | null
  messageId: number // new for each message, even when its text is the same
  showAlert: (type: AlertColor, text: string) => void
  resetAlertState: () => void
}

export const useAlertStore = create<AlertState>()(
  devtools(
    (set) => ({
      isOpen: false,
      messageType: null,
      messageText: null,
      messageId: 0,

      showAlert: (type: AlertColor, text: string) =>
        set(
          (state) => ({ isOpen: true, messageType: type, messageText: text, messageId: state.messageId + 1 }),
          false,
          'alert/showAlert',
        ),

      resetAlertState: () => set({ isOpen: false, messageType: null, messageText: null }, false, 'alert/resetAlert'),
    }),
    {
      name: 'AlertStore',
      enabled: import.meta.env.MODE !== 'production',
    },
  ),
)
