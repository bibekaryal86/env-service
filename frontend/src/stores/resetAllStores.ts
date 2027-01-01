import { useAlertStore } from './useAlertStore.ts'
import { useConfigStore } from './useConfigStore.ts'
import { useSpinnerStore } from './useSpinnerStore.ts'

import { query } from '@/queries'

export const resetAllStores = () => {
  useAlertStore.getState().resetAlertState()
  useSpinnerStore.getState().resetSpinnerState()
  useConfigStore.getState().resetConfigState()

  query.clear()
}
