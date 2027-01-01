import cors from 'cors'
import express, { type Express } from 'express'

import { env } from '@/config/env'
import { isDbReady } from '@/database/mongodb'
import { mountDocs } from '@/docs'
import { errorHandler } from '@/middleware/errorHandler'
import { notFound } from '@/middleware/notFound'
import { authProxy } from '@/middleware/proxy'
import { requestId } from '@/middleware/requestId'
import { requestLogger } from '@/middleware/requestLogger'
import { responseBody } from '@/middleware/responseBody'
import { requireAuth } from '@/middleware/security'
import { type AppDependencies, createRouters } from '@/routes'

/** Builds the Express app without starting it, so tests can import it and pass their own repository. */
export async function createApp(dependencies: AppDependencies = {}): Promise<Express> {
  const app = express()

  app.disable('x-powered-by')

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) return callback(null, true)
        if (env.cors.origin.includes(origin)) return callback(null, true)
        return callback(new Error('Not allowed by CORS'))
      },
      credentials: true,
      methods: env.cors.methods,
      allowedHeaders: env.cors.allowedHeaders,
    }),
  )

  app.use(requestId)
  app.use(authProxy)
  app.use(express.json({ limit: '1mb' }))
  app.use(responseBody)
  app.use(requestLogger)

  // Healthcheck endpoint, at the same path as in the old env-service, so needs no authentication
  app.get('/api/v1/tests/ping', async (_req, res) => {
    res.json({
      ping: 'successful',
      isDbReady: await isDbReady(),
      uptime: process.uptime(),
    })
  })

  const { v1Router, v2Router } = createRouters(dependencies)
  app.use('/api/v2', requireAuth, v2Router)
  app.use('/api/v1', v1Router)

  await mountDocs(app)
  app.use(notFound)
  app.use(errorHandler)

  return app
}
