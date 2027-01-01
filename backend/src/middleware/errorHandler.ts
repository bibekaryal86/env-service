import type { ErrorRequestHandler, Request } from 'express'

import { type AppError, normalizeError } from '@/errors'
import { logger } from '@/lib/logger'
import { failResponse } from '@/lib/requestResponse'

/** Logs the error and returns what may be shown to the caller. Internal errors are never shown. */
export function logAndDescribe(err: unknown, req: Request): { appError: AppError; errMsg: string } {
  const appError = normalizeError(err)
  const log = req.log ?? logger

  if (appError.statusCode >= 500) {
    log.error({ err }, 'Unhandled error')
  } else {
    log.warn({ code: appError.code, reason: appError.message, details: appError.details }, 'Request failed')
  }

  const requestId = req.id ? String(req.id) : ''
  const errMsg = appError.statusCode >= 500 ? `${requestId} Internal server error` : `${requestId} ${appError.message}`
  return { appError, errMsg: errMsg.trim() }
}

export const errorHandler: ErrorRequestHandler = (err, req, res, next) => {
  const { appError, errMsg } = logAndDescribe(err, req)

  if (res.headersSent) {
    next(err)
    return
  }

  res.status(appError.statusCode).json(failResponse(errMsg))
}
