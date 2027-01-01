import React from 'react'
import { Routes as RouterRoutes, Route, Navigate } from 'react-router-dom'

import { routes } from '@/routes'
import { useAuthStore } from '@/stores'

export const Routes: React.FC = () => {
  const { isAuthenticated } = useAuthStore()

  return (
    <RouterRoutes>
      {routes.map(({ path, component: Component, isProtected }) => {
        if (isProtected && !isAuthenticated) {
          return <Route key={path} path={path} element={<Navigate to='/' replace />} />
        }

        if (path === '/' && isAuthenticated) {
          return <Route key={path} path={path} element={<Navigate to='/home' replace />} />
        }

        return <Route key={path} path={path} element={<Component />} />
      })}
    </RouterRoutes>
  )
}
