export function getMemoryUsageMB(): Record<string, number> {
  const { rss, heapTotal, heapUsed, external, arrayBuffers } = process.memoryUsage()
  return Object.fromEntries(
    Object.entries({ rss, heapTotal, heapUsed, external, arrayBuffers }).map(([key, bytes]) => [
      key,
      Number((bytes / 1024 ** 2).toFixed(2)),
    ]),
  )
}
