import { logger } from '@/lib/logger'

export function onShutdown(cleanup: () => Promise<void>, timeoutMs = 15_000): void {
  let shuttingDown = false

  const handle = async (reason: string, exitCode: number): Promise<void> => {
    if (shuttingDown) return
    shuttingDown = true
    logger.info({ reason }, 'Shutting down')

    const timer = setTimeout(() => {
      logger.error('Graceful shutdown timed out, forcing exit')
      process.exit(1)
    }, timeoutMs)
    timer.unref()

    try {
      await cleanup()
      process.exit(exitCode)
    } catch (err) {
      logger.error({ err }, 'Error during shutdown')
      process.exit(1)
    }
  }

  process.on('SIGTERM', () => void handle('SIGTERM', 0))
  process.on('SIGINT', () => void handle('SIGINT', 0))

  process.on('unhandledRejection', (err) => {
    logger.fatal({ err }, 'Unhandled promise rejection')
    void handle('unhandledRejection', 1)
  })

  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'Uncaught exception')
    void handle('uncaughtException', 1)
  })
}
