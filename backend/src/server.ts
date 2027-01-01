import { createApp } from '@/app'
import { env } from '@/config/env'
import { connectDb, disconnectDb } from '@/database/mongodb'
import { onShutdown } from '@/lib/lifecycle'
import { listen } from '@/lib/listen'
import { logger } from '@/lib/logger'

async function main(): Promise<void> {
  await connectDb()

  const app = await createApp()
  const server = await listen(app, env.port)
  logger.info({ port: env.port, nodeEnv: env.nodeEnv }, 'Server API listening')

  onShutdown(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((e) => (e ? reject(e) : resolve()))
      server.closeIdleConnections()
    })
    await disconnectDb()
  })
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start Server API')
  process.exit(1)
})
