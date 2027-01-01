import React from 'react'

import { Home, Login, NotFound } from '@/pages'

interface RouteConfig {
  path: string
  component: React.ComponentType
  isProtected: boolean
}

export const routes: RouteConfig[] = [
  { path: '/', component: Login, isProtected: false },
  { path: '/home', component: Home, isProtected: true },
  { path: '*', component: NotFound, isProtected: false },
]
