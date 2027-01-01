import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'

import { STORAGE_KEYS } from '@/constants'

interface ConfigState {
  /** Values are often secrets, so they are hidden until asked for. */
  showValues: boolean
  search: string
  setShowValues: (show: boolean) => void
  setSearch: (search: string) => void
  resetConfigState: () => void
}

export const useConfigStore = create<ConfigState>()(
  devtools(
    persist(
      (set) => ({
        showValues: false,
        search: '',
        setShowValues: (showValues) => set({ showValues }, false, 'config/setShowValues'),
        setSearch: (search) => set({ search }, false, 'config/setSearch'),
        resetConfigState: () => set({ showValues: false, search: '' }, false, 'config/resetConfigState'),
      }),
      {
        name: STORAGE_KEYS.CONFIG,
        partialize: (state) => ({ showValues: state.showValues }),
        storage: {
          getItem: (name) => {
            const str = sessionStorage.getItem(name)
            return str ? JSON.parse(str) : null
          },
          setItem: (name, value) => sessionStorage.setItem(name, JSON.stringify(value)),
          removeItem: (name) => sessionStorage.removeItem(name),
        },
      },
    ),
    {
      name: 'ConfigStore',
      enabled: import.meta.env.MODE !== 'production',
    },
  ),
)
